import { diferenciaDeCaja, resumenCaja } from '../../dominio/caja';
import { aUnidadBase } from '../../dominio/cantidades';
import { costoTrasCompra } from '../../dominio/costo';
import { saldosPorCliente } from '../../dominio/credito';
import { diferenciaDeInventario } from '../../dominio/inventario';
import { diaDe, fechaDe, sumarDias } from '../../dominio/periodos';
import { cantidadPorMonto, totalPorCantidad } from '../../dominio/precio';
import {
  type Giro, idExistencia, type Abono, type Ajuste, type Cierre, type Cliente, type Compra, type Dia, type Existencia, type FormaPago, type Gasto,
  type Negocio, type Producto, type Punto, type Unidad, type Usuario, type Venta,
} from '../../dominio/tipos';
import type { Lote } from '../repositorio';

/** Generador de números con semilla fija: los datos de ejemplo salen iguales cada vez. */
function azar(semilla: number) {
  let a = semilla >>> 0;
  const sig = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  return {
    sig,
    entre: (min: number, max: number) => min + Math.floor(sig() * (max - min + 1)),
    uno: <T>(xs: T[]): T => xs[Math.floor(sig() * xs.length)],
    prob: (p: number) => sig() < p,
  };
}

const DIAS = 30;
const PIN_EJEMPLO = '1234';

/** Lleva el inventario, el costo y los movimientos de un negocio de ejemplo, día por día. */
class Simulador {
  lote: Required<Pick<Lote, 'usuarios' | 'puntos' | 'productos' | 'cambiosDePrecio' | 'clientes' | 'compras' | 'gastos' | 'ventas' | 'abonos' | 'cierres' | 'ajustes' | 'movimientosCaja' | 'pagosProveedores'>> = {
    usuarios: [], puntos: [], productos: [], cambiosDePrecio: [], clientes: [], compras: [], gastos: [], ventas: [], abonos: [], cierres: [], ajustes: [],
    movimientosCaja: [], pagosProveedores: [],
  };
  existencias = new Map<string, Existencia>();
  private n = 0;
  private minuto = 0;
  dia: Dia = '';

  constructor(public negocio: Negocio, public r: ReturnType<typeof azar>) {}

  id() { return crypto.randomUUID(); }

  empezarDia(dia: Dia) { this.dia = dia; this.minuto = 7 * 60 + this.r.entre(0, 20); }

  /** Hora siguiente dentro del día, siempre creciente. */
  private hora(avance: number): string {
    this.minuto = Math.min(this.minuto + avance, 20 * 60);
    const f = fechaDe(this.dia);
    f.setHours(Math.floor(this.minuto / 60), this.minuto % 60, this.n++ % 60, 0);
    return f.toISOString();
  }

  private sello(usuario: Usuario, puntoId: string, avance = 12) {
    return { id: this.id(), negocioId: this.negocio.id, puntoId, usuarioId: usuario.id, dia: this.dia, creadoEn: this.hora(avance) };
  }

  usuario(nombre: string, rol: Usuario['rol'], punto?: Punto, telefono?: string): Usuario {
    const u: Usuario = { id: this.id(), negocioId: this.negocio.id, nombre, rol, pin: PIN_EJEMPLO, puntoId: punto?.id, telefono, activo: true, creadoEn: this.negocio.creadoEn };
    this.lote.usuarios.push(u);
    return u;
  }

  punto(nombre: string, tipo: Punto['tipo'], fondoInicial: number, extra: Partial<Punto> = {}): Punto {
    const p: Punto = { id: this.id(), negocioId: this.negocio.id, nombre, tipo, fondoInicial, activo: true, creadoEn: this.negocio.creadoEn, ...extra };
    this.lote.puntos.push(p);
    return p;
  }

  producto(dueno: Usuario, d: Pick<Producto, 'nombre' | 'unidad' | 'precio' | 'umbralBajo' | 'presentaciones'> & Partial<Pick<Producto, 'servicio' | 'codigo'>>): Producto {
    const p: Producto = { id: this.id(), negocioId: this.negocio.id, activo: true, creadoEn: this.negocio.creadoEn, ...d };
    this.lote.productos.push(p);
    this.lote.cambiosDePrecio.push({ id: this.id(), negocioId: this.negocio.id, productoId: p.id, anterior: 0, nuevo: p.precio, usuarioId: dueno.id, creadoEn: this.negocio.creadoEn });
    return p;
  }

  cliente(dueno: Usuario, nombre: string, telefono: string): Cliente {
    const c: Cliente = { id: this.id(), negocioId: this.negocio.id, usuarioId: dueno.id, nombre, telefono, creadoEn: this.negocio.creadoEn };
    this.lote.clientes.push(c);
    return c;
  }

  existencia(punto: Punto, producto: Producto): Existencia {
    const id = idExistencia(punto.id, producto.id);
    let e = this.existencias.get(id);
    if (!e) {
      e = { id, negocioId: this.negocio.id, puntoId: punto.id, productoId: producto.id, cantidad: 0, costo: 0 };
      this.existencias.set(id, e);
    }
    return e;
  }

  comprar(dueno: Usuario, punto: Punto, producto: Producto, cantidadEscrita: number, unidad: Unidad, costoTotal: number, proveedor: string, aCredito?: boolean) {
    const e = this.existencia(punto, producto);
    const cantidad = aUnidadBase(cantidadEscrita, producto.presentaciones.find((p) => p.unidad === unidad));
    const costoDespues = costoTrasCompra(e.cantidad, e.costo, cantidad, costoTotal);
    const compra: Compra = {
      ...this.sello(dueno, punto.id, 3), productoId: producto.id, cantidad, cantidadEscrita, unidadEscrita: unidad, costoTotal, proveedor,
      inventarioAntes: e.cantidad, costoAntes: e.costo, costoDespues, precioVigente: producto.precio, aCredito: aCredito || undefined,
    };
    e.cantidad += cantidad;
    e.costo = costoDespues;
    this.lote.compras.push(compra);
  }

  vender(vendedor: Usuario, punto: Punto, producto: Producto, cantidad: number, total: number, formaPago: FormaPago, cliente?: Cliente, ticketId?: string, avance?: number) {
    const e = producto.servicio ? { cantidad: 0, costo: 0 } : this.existencia(punto, producto);
    const venta: Venta = {
      ...this.sello(vendedor, punto.id, avance ?? this.r.entre(4, 28)), productoId: producto.id, cantidad, precio: producto.precio, costo: e.costo, total, formaPago,
      clienteId: cliente?.id, ticketId,
      referencia: formaPago === 'transferencia' ? `TR-${this.r.entre(100000, 999999)}` : formaPago === 'tarjeta' || formaPago === 'sinContacto' ? `${this.r.entre(1000, 9999)}` : undefined,
    };
    e.cantidad -= cantidad;
    this.lote.ventas.push(venta);
    return venta;
  }

  gastar(dueno: Usuario, punto: Punto, concepto: string, monto: number, deCaja: boolean) {
    const g: Gasto = { ...this.sello(dueno, punto.id, 5), concepto, monto, deCaja };
    this.lote.gastos.push(g);
  }

  /** Retiro del dueño o depósito al banco desde la caja del punto. */
  retirar(dueno: Usuario, punto: Punto, tipo: 'retiro' | 'deposito', monto: number, nota?: string) {
    this.lote.movimientosCaja.push({ ...this.sello(dueno, punto.id, 7), tipo, monto, nota });
  }

  /** Pago a un proveedor de una compra a crédito. */
  pagarProveedor(dueno: Usuario, punto: Punto, proveedor: string, monto: number, deCaja: boolean) {
    this.lote.pagosProveedores.push({ ...this.sello(dueno, punto.id, 7), proveedor, monto, deCaja });
  }

  /** Abono parcial de un cliente con saldo. */
  abonar(dueno: Usuario, punto: Punto, formaPago: Abono['formaPago']) {
    const saldos = [...saldosPorCliente(this.lote.ventas, this.lote.abonos)].filter(([, s]) => s >= 10000);
    if (!saldos.length) return;
    const [clienteId, saldo] = this.r.uno(saldos);
    const monto = Math.min(saldo, Math.max(5000, Math.round((saldo * this.r.entre(40, 100)) / 100 / 1000) * 1000));
    this.lote.abonos.push({ ...this.sello(dueno, punto.id, 6), clienteId, monto, formaPago });
  }

  /**
   * Cierre del día de un punto. `faltaCaja` es lo que falta (o sobra, si es negativo) al contar.
   * `mermaPct` es el porcentaje de producto que falta al medir; undefined = no se midió.
   */
  cerrar(vendedor: Usuario, dueno: Usuario, punto: Punto, productos: Producto[], faltaCaja: number, mermaPct: number | undefined, revisar: boolean) {
    const delDia = <T extends { dia: Dia; puntoId: string }>(xs: T[]) => xs.filter((x) => x.dia === this.dia && x.puntoId === punto.id);
    const base = resumenCaja(punto.fondoInicial, delDia(this.lote.ventas), delDia(this.lote.abonos), delDia(this.lote.gastos), [],
      delDia(this.lote.movimientosCaja), delDia(this.lote.pagosProveedores));
    const caja = punto.cuotaDiaria ? { ...base, cuota: punto.cuotaDiaria, esperado: base.esperado + punto.cuotaDiaria } : base;
    const contado = Math.max(0, caja.esperado - faltaCaja);
    this.minuto = Math.max(this.minuto, 18 * 60);
    const cierre: Cierre = {
      ...this.sello(vendedor, punto.id, 10), fondoInicial: punto.fondoInicial, ...caja, contado, diferencia: diferenciaDeCaja(contado, caja.esperado), inventario: [],
    };
    if (mermaPct !== undefined) {
      for (const p of productos) {
        const e = this.existencia(punto, p);
        if (p.servicio || e.cantidad <= 0) continue;
        const medido = Math.round((e.cantidad * (1 - mermaPct / 100)) / 100) * 100;
        const d = diferenciaDeInventario(medido, e.cantidad, this.negocio.toleranciaInventarioPct);
        cierre.inventario.push({ productoId: p.id, esperado: e.cantidad, medido, diferencia: d.diferencia, alerta: d.alerta });
      }
    }
    if (revisar) {
      const cuando = fechaDe(sumarDias(this.dia, 1));
      cuando.setHours(8, 15);
      cierre.revisado = { por: dueno.id, cuando: cuando.toISOString() };
      // El dueño acepta las diferencias dentro de lo permitido: se genera un ajuste con motivo.
      for (const m of cierre.inventario) {
        if (m.alerta || m.diferencia === 0) continue;
        // El ajuste queda al cierre del mismo día, para que el inventario de la mañana siguiente ya lo incluya.
        const ajuste: Ajuste = {
          id: this.id(), negocioId: this.negocio.id, puntoId: punto.id, usuarioId: dueno.id, dia: this.dia, creadoEn: this.hora(1),
          tipo: 'inventario', productoId: m.productoId, cantidad: m.diferencia, cierreId: cierre.id, motivo: 'Diferencia normal al medir',
        };
        m.ajusteId = ajuste.id;
        this.existencias.get(idExistencia(punto.id, m.productoId))!.cantidad += m.diferencia;
        this.lote.ajustes.push(ajuste);
      }
    }
    this.lote.cierres.push(cierre);
  }
}

function formaDePago(r: ReturnType<typeof azar>): FormaPago {
  const x = r.sig();
  return x < 0.7 ? 'efectivo' : x < 0.8 ? 'transferencia' : x < 0.85 ? 'tarjeta' : x < 0.91 ? 'sinContacto' : x < 0.98 ? 'credito' : 'otro';
}

/** Diferencia de caja de un día normal: casi siempre cuadra; a veces falta o sobra poco. */
function faltaNormal(r: ReturnType<typeof azar>): number {
  if (r.prob(0.65)) return 0;
  return r.uno([500, 1000, 1500, 2000, -500, -1000]);
}

function negocioBase(nombre: string, creadoEn: string, transferencia: Negocio['transferencia'], giro: Giro): Negocio {
  return { id: crypto.randomUUID(), nombre, giro, moneda: 'HNL', toleranciaInventarioPct: 1, inventarioInsuficiente: 'bloquear', transferencia, esEjemplo: true, creadoEn };
}

function combustible(hoy: Dia, r: ReturnType<typeof azar>): Lote {
  const inicio = fechaDe(sumarDias(hoy, -DIAS)).toISOString();
  const negocio = negocioBase('Combustible La Esperanza (ejemplo)', inicio, { banco: 'Banco de ejemplo', tipoCuenta: 'Ahorro', numeroCuenta: '0000-0000-0000', titular: 'Carlos Mejía' }, 'combustible');
  const s = new Simulador(negocio, r);
  const casa = s.punto('Casa', 'fijo', 50000);
  const dueno = s.usuario('Carlos Mejía', 'dueno', undefined, '9900-0001');
  const vendedora = s.usuario('María López', 'vendedor', casa, '9900-0002');
  const presentaciones = [{ unidad: 'barril' as const, equivale: 208198 }, { unidad: 'galon' as const, equivale: 3785 }];
  const superG = s.producto(dueno, { nombre: 'Gasolina súper', unidad: 'litro', precio: 3200, umbralBajo: 60000, presentaciones });
  const regular = s.producto(dueno, { nombre: 'Gasolina regular', unidad: 'litro', precio: 2900, umbralBajo: 60000, presentaciones });
  const diesel = s.producto(dueno, { nombre: 'Diésel', unidad: 'litro', precio: 2800, umbralBajo: 60000, presentaciones });
  const costoBarril = new Map([[superG.id, 572500], [regular.id, 520000], [diesel.id, 500000]]);
  const clientes = [s.cliente(dueno, 'Mototaxi Juan Ramírez', '9811-0001'), s.cliente(dueno, 'Mototaxi Pedro Díaz', '9811-0002'),
    s.cliente(dueno, 'Don Mario Fúnez', '9811-0003'), s.cliente(dueno, 'Taller Hermanos Paz', '9811-0004')];

  for (let i = DIAS; i >= 0; i--) {
    s.empezarDia(sumarDias(hoy, -i));
    for (const p of [superG, regular, diesel]) {
      if (s.existencia(casa, p).cantidad < 70000) {
        const barriles = p === superG ? 2000 : 1000;
        const variacion = r.entre(-6, 8) * 2500;
        // El diésel de las últimas dos semanas se compra a crédito a la distribuidora.
        const credito = p === diesel && i <= 14;
        s.comprar(dueno, casa, p, barriles, 'barril', (barriles / 1000) * (costoBarril.get(p.id)! + variacion),
          credito ? 'Distribuidora del Valle' : 'Gasolinera El Carmen', credito);
      }
    }
    if (i === 4 && s.lote.compras.some((c) => c.aCredito)) s.pagarProveedor(dueno, casa, 'Distribuidora del Valle', 300000, true);
    if (i % 7 === 5) s.retirar(dueno, casa, 'deposito', 400000, 'Banco Atlántida');
    if (i % 7 === 3) s.gastar(dueno, casa, 'Flete de los barriles', 15000, true);
    if (i === 18) s.gastar(dueno, casa, 'Embudos y mangueras', 28000, false);
    const ventas = i === 0 ? r.entre(5, 8) : r.entre(18, 30);
    for (let v = 0; v < ventas; v++) {
      const x = r.sig();
      const p = x < 0.5 ? superG : x < 0.8 ? regular : diesel;
      const forma = formaDePago(r);
      let cantidad: number, total: number;
      if (r.prob(0.55)) { total = r.uno([5000, 10000, 10000, 15000, 20000, 30000]); cantidad = cantidadPorMonto(p.precio, total); }
      else { cantidad = r.uno([1000, 2000, 2000, 3000, 4000, 5000, 3785]); total = totalPorCantidad(p.precio, cantidad); }
      if (s.existencia(casa, p).cantidad < cantidad) continue;
      const venta = s.vender(vendedora, casa, p, cantidad, total, forma, forma === 'credito' ? r.uno(clientes) : undefined);
      if (i === 9 && v === 4) venta.anulada = anular(s, casa, p, venta, vendedora, 'Se escribió una cantidad equivocada');
    }
    if (i % 4 === 1) s.abonar(dueno, casa, r.prob(0.75) ? 'efectivo' : 'transferencia');
    if (i === 0) break; // el día de hoy queda abierto
    // Hace 6 días: faltante de dinero y de producto fuera de lo permitido, todavía sin revisar.
    if (i === 6) s.cerrar(vendedora, dueno, casa, [superG, regular, diesel], 18000, 4.2, false);
    else s.cerrar(vendedora, dueno, casa, [superG, regular, diesel], faltaNormal(r), i % 3 === 0 ? r.entre(1, 6) / 10 : undefined, i > 3);
  }
  return { negocios: [negocio], ...s.lote, existencias: [...s.existencias.values()] };
}

function anular(s: Simulador, punto: Punto, producto: Producto, venta: Venta, quien: Usuario, motivo: string) {
  s.existencia(punto, producto).cantidad += venta.cantidad;
  return { por: quien.id, cuando: venta.creadoEn, motivo };
}

function agua(hoy: Dia, r: ReturnType<typeof azar>): Lote {
  const inicio = fechaDe(sumarDias(hoy, -DIAS)).toISOString();
  const negocio = negocioBase('Agua Los Pinos (ejemplo)', inicio, { banco: 'Banco de ejemplo', tipoCuenta: 'Cheques', numeroCuenta: '1111-1111-1111', titular: 'Rosa Hernández' }, 'agua');
  const s = new Simulador(negocio, r);
  const pipas = [s.punto('Pipa 1', 'movil', 30000), s.punto('Pipa 2', 'movil', 30000)];
  const duena = s.usuario('Rosa Hernández', 'dueno', undefined, '9700-0001');
  const choferes = [s.usuario('José Pineda', 'vendedor', pipas[0], '9700-0002'), s.usuario('Marvin Castro', 'vendedor', pipas[1], '9700-0003')];
  // Una pipa llena (un viaje) equivale a 50 barriles.
  const aguaP = s.producto(duena, { nombre: 'Agua', unidad: 'barril', precio: 2500, umbralBajo: 10000, presentaciones: [{ unidad: 'viaje', equivale: 50000 }] });
  const clientes = [s.cliente(duena, 'Pulpería Karla', '9622-0001'), s.cliente(duena, 'Comedor Lupita', '9622-0002'), s.cliente(duena, 'Taller Ramos', '9622-0003')];

  for (let i = DIAS; i >= 0; i--) {
    const dia = sumarDias(hoy, -i);
    pipas.forEach((pipa, k) => {
      s.empezarDia(dia);
      const chofer = choferes[k];
      const llenados = i === 0 ? 1 : r.entre(2, 3);
      for (let l = 0; l < llenados; l++) {
        s.comprar(duena, pipa, aguaP, 1000, 'viaje', 40000 + r.entre(0, 2) * 2500, 'Pozo San Rafael');
        // Se vende la pipa: a veces el viaje completo, casi siempre por barriles.
        if (r.prob(0.25)) {
          const forma = r.prob(0.6) ? 'efectivo' : r.prob(0.6) ? 'transferencia' : 'credito';
          s.vender(chofer, pipa, aguaP, 50000, totalPorCantidad(aguaP.precio, 50000), forma, forma === 'credito' ? r.uno(clientes) : undefined);
          continue;
        }
        // Se vende todo; solo en el último llenado del día pueden sobrar uno o dos barriles.
        const sobra = l === llenados - 1 ? r.entre(0, 2) * 1000 : 0;
        let quedan = s.existencia(pipa, aguaP).cantidad - (i === 0 ? 30000 : sobra);
        while (quedan > 0) {
          const cantidad = Math.min(quedan, r.uno([1000, 2000, 2000, 3000, 4000, 5000, 6000, 8000]));
          const forma = formaDePago(r);
          s.vender(chofer, pipa, aguaP, cantidad, totalPorCantidad(aguaP.precio, cantidad), forma, forma === 'credito' ? r.uno(clientes) : undefined);
          quedan -= cantidad;
        }
      }
      if ((i + k) % 2 === 0) s.gastar(duena, pipa, 'Combustible de la pipa', r.entre(12, 18) * 5000, true);
      if (i === 12 && k === 0) s.gastar(duena, pipa, 'Mantenimiento: cambio de aceite', 150000, false);
      if (i % 5 === 2 && k === 1) s.abonar(duena, pipa, r.prob(0.7) ? 'efectivo' : 'transferencia');
      if (i === 0) return;
      // Un día sí y otro no, el chofer mide lo que quedó en la pipa.
      const medir = i % 2 === 0 ? 0 : undefined;
      s.cerrar(chofer, duena, pipa, [aguaP], i === 11 && k === 1 ? 25000 : faltaNormal(r), medir, i > 2);
    });
  }
  return { negocios: [negocio], ...s.lote, existencias: [...s.existencias.values()] };
}

/** Mototaxis: cada mototaxi es un punto móvil; se venden viajes (servicios, sin inventario). */
function mototaxis(hoy: Dia, r: ReturnType<typeof azar>): Lote {
  const inicio = fechaDe(sumarDias(hoy, -DIAS)).toISOString();
  const negocio = negocioBase('Mototaxis El Sitio (ejemplo)', inicio, undefined, 'mototaxi');
  const s = new Simulador(negocio, r);
  // Mototaxi 2 trabaja por cuota diaria: el chofer no registra cada viaje, entrega L 600 al día.
  const motos = [s.punto('Mototaxi 1', 'movil', 20000), s.punto('Mototaxi 2', 'movil', 0, { cuotaDiaria: 60000 })];
  const dueno = s.usuario('Óscar Zelaya', 'dueno', undefined, '9500-0001');
  const choferes = [s.usuario('Kevin Mejía', 'vendedor', motos[0], '9500-0002'), s.usuario('Luis Andino', 'vendedor', motos[1], '9500-0003')];
  const corto = s.producto(dueno, { nombre: 'Viaje en la colonia', unidad: 'viaje', precio: 2500, umbralBajo: 0, presentaciones: [], servicio: true });
  const largo = s.producto(dueno, { nombre: 'Viaje largo', unidad: 'viaje', precio: 5000, umbralBajo: 0, presentaciones: [], servicio: true });
  const mandado = s.producto(dueno, { nombre: 'Mandado', unidad: 'servicio', precio: 3000, umbralBajo: 0, presentaciones: [], servicio: true });
  const clientes = [s.cliente(dueno, 'Doña Marta (viajes al mercado)', '9433-0001'), s.cliente(dueno, 'Escuela Morazán', '9433-0002')];

  for (let i = DIAS; i >= 0; i--) {
    const dia = sumarDias(hoy, -i);
    motos.forEach((moto, k) => {
      s.empezarDia(dia);
      const chofer = choferes[k];
      const viajes = moto.cuotaDiaria ? 0 : i === 0 ? r.entre(6, 10) : r.entre(22, 38);
      for (let v = 0; v < viajes; v++) {
        const x = r.sig();
        const p = x < 0.75 ? corto : x < 0.92 ? largo : mandado;
        const credito = r.prob(0.03);
        const forma: FormaPago = credito ? 'credito' : r.prob(0.92) ? 'efectivo' : 'transferencia';
        s.vender(chofer, moto, p, 1000, p.precio, forma, credito ? r.uno(clientes) : undefined, undefined, r.entre(8, 22));
      }
      if (!moto.cuotaDiaria) s.gastar(dueno, moto, 'Gasolina', r.entre(5, 7) * 5000, true);
      if (i % 9 === k) s.gastar(dueno, moto, 'Cambio de aceite', 22000, false);
      if (i === 14 && k === 1) s.gastar(dueno, moto, 'Llanta trasera', 48000, false);
      if (i % 6 === 2 && k === 0) s.abonar(dueno, moto, 'efectivo');
      if (i === 0) return;
      s.cerrar(chofer, dueno, moto, [], i === 8 && k === 0 ? 10000 : faltaNormal(r), undefined, i > 2);
    });
  }
  return { negocios: [negocio], ...s.lote, existencias: [...s.existencias.values()] };
}

/** Artículo de un catálogo de tienda: nombre, código, precio y costo por unidad (centavos), inventario inicial. */
type Articulo = [nombre: string, codigo: string, precio: number, costo: number, inicial: number];

interface Tienda {
  nombre: string; giro: Giro; punto: string; dueno: [string, string]; vendedor: [string, string]; unidad: Unidad;
  articulos: Articulo[]; servicios: [string, number][]; proveedores: string[]; clientes: [string, string][];
  gastos: [concepto: string, monto: number, cadaDias: number][]; ventasPorDia: [number, number]; banco: string;
}

/** Tienda con muchos productos (repuestos, perfumes): ventas de varios productos a la vez y compras cuando baja el inventario. */
function tienda(hoy: Dia, r: ReturnType<typeof azar>, d: Tienda): Lote {
  const inicio = fechaDe(sumarDias(hoy, -DIAS)).toISOString();
  const negocio: Negocio = {
    ...negocioBase(d.nombre, inicio, { banco: 'Banco de ejemplo', tipoCuenta: 'Ahorro', numeroCuenta: d.banco, titular: d.dueno[0] }, d.giro), variosProductos: true,
  };
  const s = new Simulador(negocio, r);
  const local = s.punto(d.punto, 'fijo', 100000);
  const dueno = s.usuario(d.dueno[0], 'dueno', undefined, d.dueno[1]);
  const vendedor = s.usuario(d.vendedor[0], 'vendedor', local, d.vendedor[1]);
  const productos = d.articulos.map(([nombre, codigo, precio, , inicial]) =>
    s.producto(dueno, { nombre, codigo, unidad: d.unidad, precio, umbralBajo: Math.max(1000, Math.round(inicial / 4) * 1000), presentaciones: [] }));
  const servicios = d.servicios.map(([nombre, precio]) => s.producto(dueno, { nombre, unidad: 'servicio', precio, umbralBajo: 0, presentaciones: [], servicio: true }));
  const clientes = d.clientes.map(([nombre, tel]) => s.cliente(dueno, nombre, tel));

  for (let i = DIAS; i >= 0; i--) {
    s.empezarDia(sumarDias(hoy, -i));
    // Compras: al inicio, todo el inventario; después, lo que bajó de la cuarta parte.
    d.articulos.forEach(([, , , costo, inicial], k) => {
      const p = productos[k];
      const hay = s.existencia(local, p).cantidad;
      if (i === DIAS || hay < p.umbralBajo) {
        const unidades = i === DIAS ? inicial : Math.max(1, inicial - Math.floor(hay / 1000));
        s.comprar(dueno, local, p, unidades * 1000, d.unidad, Math.round(unidades * costo * (1 + r.entre(-3, 3) / 100)), r.uno(d.proveedores));
      }
    });
    for (const [concepto, monto, cada] of d.gastos) if (i % cada === 0) s.gastar(dueno, local, concepto, monto, true);
    const ventas = i === 0 ? r.entre(2, 4) : r.entre(...d.ventasPorDia);
    for (let v = 0; v < ventas; v++) {
      const credito = r.prob(0.06);
      const forma: FormaPago = credito ? 'credito' : r.uno<FormaPago>(['efectivo', 'efectivo', 'efectivo', 'transferencia', 'tarjeta', 'sinContacto']);
      const cliente = credito ? r.uno(clientes) : undefined;
      const lineas = r.prob(0.45) ? r.entre(2, 3) : 1;
      const ticket = lineas > 1 ? s.id() : undefined;
      const usados = new Set<string>();
      for (let l = 0; l < lineas; l++) {
        if (servicios.length && l > 0 && r.prob(0.3)) {
          const sv = r.uno(servicios);
          s.vender(vendedor, local, sv, 1000, sv.precio, forma, cliente, ticket, l ? 0 : undefined);
          continue;
        }
        const p = r.uno(productos);
        if (usados.has(p.id)) continue;
        const cantidad = r.prob(0.8) ? 1000 : 2000;
        if (s.existencia(local, p).cantidad < cantidad) continue;
        usados.add(p.id);
        s.vender(vendedor, local, p, cantidad, totalPorCantidad(p.precio, cantidad), forma, cliente, ticket, l ? 0 : undefined);
      }
    }
    if (i % 5 === 3) s.abonar(dueno, local, r.prob(0.6) ? 'efectivo' : 'transferencia');
    if (i === 0) break;
    s.cerrar(vendedor, dueno, local, productos, i === 10 ? 30000 : faltaNormal(r), i % 7 === 0 ? 0 : undefined, i > 2);
  }
  return { negocios: [negocio], ...s.lote, existencias: [...s.existencias.values()] };
}

const perfumes = (hoy: Dia, r: ReturnType<typeof azar>) => tienda(hoy, r, {
  nombre: 'Perfumería Aroma (ejemplo)', giro: 'perfumes', punto: 'Tienda centro', unidad: 'frasco', banco: '2222-2222-2222',
  dueno: ['Daniela Fúnez', '9300-0001'], vendedor: ['Sofía Matute', '9300-0002'],
  articulos: [
    ['Perfume Brisa Marina 100 ml', 'PF-101', 85000, 52000, 10], ['Perfume Noche Elegante 100 ml', 'PF-102', 120000, 76000, 8],
    ['Perfume Flor de Azahar 50 ml', 'PF-103', 55000, 33000, 12], ['Perfume Madera y Cuero 100 ml', 'PF-104', 140000, 90000, 6],
    ['Perfume Vainilla Dulce 50 ml', 'PF-105', 48000, 28000, 12], ['Colonia Fresca 200 ml', 'CL-201', 35000, 19000, 15],
    ['Splash Coco 250 ml', 'SP-301', 25000, 13000, 18], ['Crema corporal 400 ml', 'CR-401', 30000, 17000, 12],
    ['Estuche de regalo', 'ES-501', 180000, 115000, 5], ['Perfume de bolsillo 10 ml', 'PF-110', 15000, 7000, 25],
  ],
  servicios: [['Envoltura de regalo', 5000]], proveedores: ['Distribuidora Fragancias', 'Importadora del Norte'],
  clientes: [['Licda. Karen Paz', '9311-0001'], ['Salón Bella', '9311-0002']],
  gastos: [['Bolsas y papel de regalo', 15000, 10], ['Luz del local', 85000, 30]], ventasPorDia: [4, 9],
});

const repuestosCarro = (hoy: Dia, r: ReturnType<typeof azar>) => tienda(hoy, r, {
  nombre: 'Repuestos El Motor (ejemplo)', giro: 'repuestos', punto: 'Local', unidad: 'unidad', banco: '3333-3333-3333',
  dueno: ['Roberto Cálix', '9200-0001'], vendedor: ['Andrés Lagos', '9200-0002'],
  articulos: [
    ['Filtro de aceite Toyota', '90915-YZZD2', 18000, 11000, 12], ['Filtro de aceite Nissan', '15208-65F0E', 17000, 10500, 10],
    ['Filtro de aire Hilux', '17801-0C010', 42000, 27000, 6], ['Bujía NGK BKR5E', 'BKR5E', 9000, 5000, 40],
    ['Pastillas de freno delanteras Hilux', 'D2023', 95000, 62000, 6], ['Pastillas de freno Sentra', 'D1060', 75000, 48000, 6],
    ['Aceite 15W40 galón', 'AC-15W40', 72000, 52000, 15], ['Aceite 20W50 galón', 'AC-20W50', 70000, 50000, 12],
    ['Líquido de frenos DOT 4', 'DOT4', 15000, 9000, 15], ['Refrigerante galón', 'REF-01', 32000, 20000, 10],
    ['Banda de alternador', '6PK1200', 38000, 23000, 8], ['Bombillo H4', 'H4-12V', 12000, 6500, 20],
    ['Escobillas 20 pulgadas', 'ESC-20', 16000, 9000, 14], ['Batería 12V 45 Ah', 'BAT-45', 260000, 190000, 4],
    ['Amortiguador delantero Corolla', 'KYB-333', 135000, 92000, 4], ['Rótula Hilux', 'RT-0105', 48000, 30000, 6],
    ['Termostato', 'TS-82', 28000, 16000, 6], ['Fusibles (paquete)', 'FS-10', 6000, 2500, 25],
    ['Cable de bujía Toyota', 'CB-4AF', 85000, 55000, 4], ['Empaque de tapa de válvulas', 'EMP-11213', 26000, 15000, 6],
  ],
  servicios: [['Instalación (mano de obra)', 15000]], proveedores: ['Repuestos Tegucigalpa', 'Importadora Japón Parts'],
  clientes: [['Taller Hermanos Paz', '9211-0001'], ['Transportes Lempira', '9211-0002'], ['Don Mario Fúnez', '9211-0003']],
  gastos: [['Flete de repuestos', 25000, 7], ['Luz del local', 120000, 30]], ventasPorDia: [6, 12],
});

const repuestosMoto = (hoy: Dia, r: ReturnType<typeof azar>) => tienda(hoy, r, {
  nombre: 'MotoRepuestos Don Beto (ejemplo)', giro: 'repuestos', punto: 'Taller', unidad: 'unidad', banco: '4444-4444-4444',
  dueno: ['Alberto Rivera', '9100-0001'], vendedor: ['Josué Ramos', '9100-0002'],
  articulos: [
    ['Kit de arrastre (cadena y piñones)', 'KA-428', 65000, 42000, 8], ['Llanta 3.00-18', 'LL-30018', 75000, 50000, 6],
    ['Llanta 2.75-18', 'LL-27518', 68000, 45000, 6], ['Neumático (tubo) 18', 'TB-18', 12000, 6500, 15],
    ['Bujía C7HSA', 'C7HSA', 6000, 3000, 30], ['Aceite 4T litro', 'AC-4T', 18000, 12000, 24],
    ['Aceite 2T litro', 'AC-2T', 15000, 9500, 12], ['Zapatas de freno trasero', 'ZP-125', 14000, 8000, 12],
    ['Pastillas de freno delanteras', 'PT-150', 16000, 9000, 10], ['Cable de clutch', 'CC-125', 9000, 4500, 12],
    ['Cable de acelerador', 'CA-125', 8000, 4000, 12], ['Foco delantero 12V', 'FC-12V', 7000, 3500, 20],
    ['Filtro de aire mototaxi', 'FA-TVS', 15000, 8500, 8], ['Retrovisores (par)', 'RV-01', 18000, 10000, 8],
    ['Batería 12V 7 Ah', 'BT-7', 85000, 60000, 5], ['Manigueta de freno', 'MG-01', 10000, 5000, 10],
  ],
  servicios: [['Mano de obra', 10000], ['Cambio de aceite (servicio)', 5000]], proveedores: ['Moto Partes Honduras', 'Distribuidora Rueda Libre'],
  clientes: [['Mototaxis El Sitio', '9111-0001'], ['Carlos (mototaxi 14)', '9111-0002']],
  gastos: [['Flete', 15000, 7], ['Luz del taller', 60000, 30]], ventasPorDia: [6, 14],
});

/** Seis negocios de demostración con 30 días de movimientos. */
export function generarEjemplo(ahora = new Date()): Lote[] {
  const hoy = diaDe(ahora);
  return [
    agua(hoy, azar(20261211)), combustible(hoy, azar(20261210)), mototaxis(hoy, azar(20261212)),
    perfumes(hoy, azar(20261213)), repuestosCarro(hoy, azar(20261214)), repuestosMoto(hoy, azar(20261215)),
  ];
}
