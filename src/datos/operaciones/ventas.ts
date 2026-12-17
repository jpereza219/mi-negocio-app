import { ErrorDeNegocio } from '../errores';
import type { Repositorio } from '../repositorio';
import { haySuficiente } from '../../dominio/inventario';
import type { Ajuste, Centavos, Cliente, Existencia, FormaPago, Id, Milesimas, Producto, Usuario, Venta } from '../../dominio/tipos';
import { exigirDiaAbierto, exigirDueno, exigirPunto, existenciaDe, guardarAdjunto, nuevoId, sello } from './comunes';

/** Un producto dentro de una venta. */
export interface LineaDeVenta {
  productoId: Id;
  cantidad: Milesimas;
  total: Centavos;
  /** Precio por unidad base distinto del de lista. Solo el dueño puede cambiarlo. */
  precio?: Centavos;
}

interface DatosComunes {
  puntoId: Id;
  formaPago: FormaPago;
  referencia?: string;
  captura?: Blob;
  clienteId?: Id;
  /** Para crear el cliente en el mismo paso. */
  clienteNuevo?: { nombre: string; telefono?: string };
  ahora?: Date;
}

export interface DatosDeVenta extends DatosComunes, LineaDeVenta {}
export interface DatosDeVentaMultiple extends DatosComunes { lineas: LineaDeVenta[] }

export async function registrarVenta(repo: Repositorio, usuario: Usuario, d: DatosDeVenta): Promise<Venta> {
  const { productoId, cantidad, total, precio, ...comunes } = d;
  return (await registrarVentas(repo, usuario, { ...comunes, lineas: [{ productoId, cantidad, total, precio }] }))[0];
}

/**
 * Registra una venta de uno o varios productos: una sola forma de pago y un solo cliente.
 * Cada producto queda como una venta propia; si son varios, comparten `ticketId`.
 * Nunca se vende más de lo que hay en inventario, salvo los servicios, que no llevan inventario.
 */
export async function registrarVentas(repo: Repositorio, usuario: Usuario, d: DatosDeVentaMultiple): Promise<Venta[]> {
  exigirPunto(usuario, d.puntoId);
  if (!d.lineas.length) throw new ErrorDeNegocio('cantidadInvalida');
  for (const l of d.lineas) {
    if (!(l.cantidad > 0)) throw new ErrorDeNegocio('cantidadInvalida');
    if (!(l.total > 0)) throw new ErrorDeNegocio('montoInvalido');
    if (l.precio !== undefined) {
      exigirDueno(usuario);
      if (!(l.precio > 0)) throw new ErrorDeNegocio('precioObligatorio');
    }
  }
  const nombreNuevo = d.clienteNuevo?.nombre.trim();
  if (d.formaPago === 'credito' && !d.clienteId && !nombreNuevo) throw new ErrorDeNegocio('clienteObligatorio');

  const negocio = await repo.obtener('negocios', usuario.negocioId);
  if (!negocio) throw new ErrorDeNegocio('noEncontrado');
  const base = sello(usuario, d.puntoId, d.ahora);
  await exigirDiaAbierto(repo, base.negocioId, d.puntoId, base.dia);

  // Inventario: se suma lo pedido de cada producto, por si aparece en dos líneas.
  const productos = new Map<Id, Producto>();
  const existencias = new Map<Id, Existencia>();
  const pedido = new Map<Id, Milesimas>();
  for (const l of d.lineas) {
    if (!productos.has(l.productoId)) {
      const producto = await repo.obtener('productos', l.productoId);
      if (!producto) throw new ErrorDeNegocio('noEncontrado');
      productos.set(l.productoId, producto);
      existencias.set(l.productoId, await existenciaDe(repo, base.negocioId, d.puntoId, l.productoId));
    }
    pedido.set(l.productoId, (pedido.get(l.productoId) ?? 0) + l.cantidad);
  }
  for (const [id, cantidad] of pedido) {
    if (!productos.get(id)!.servicio && !haySuficiente(existencias.get(id)!.cantidad, cantidad)) {
      throw new ErrorDeNegocio('inventarioInsuficiente');
    }
  }

  let clienteId = d.clienteId;
  const clientes: Cliente[] = [];
  if (!clienteId && nombreNuevo) {
    clienteId = nuevoId();
    clientes.push({
      id: clienteId, negocioId: base.negocioId, usuarioId: usuario.id, nombre: nombreNuevo,
      telefono: d.clienteNuevo?.telefono?.trim() || undefined, creadoEn: base.creadoEn,
    });
  }

  const capturaAdjuntoId = await guardarAdjunto(repo, base.negocioId, d.captura);
  const ticketId = d.lineas.length > 1 ? nuevoId() : undefined;
  const ventas: Venta[] = d.lineas.map((l, i) => {
    const producto = productos.get(l.productoId)!;
    const cambiado = l.precio !== undefined && l.precio !== producto.precio;
    return {
      ...base,
      id: i === 0 ? base.id : nuevoId(),
      productoId: l.productoId,
      cantidad: l.cantidad,
      precio: cambiado ? l.precio! : producto.precio,
      precioLista: cambiado ? producto.precio : undefined,
      costo: existencias.get(l.productoId)!.costo,
      sinCosto: existencias.get(l.productoId)!.sinCosto || undefined,
      total: l.total,
      formaPago: d.formaPago,
      referencia: d.referencia?.trim() || undefined,
      capturaAdjuntoId,
      clienteId,
      ticketId,
    };
  });
  await repo.guardar({
    ventas,
    clientes,
    existencias: [...pedido].filter(([id]) => !productos.get(id)!.servicio)
      .map(([id, cantidad]) => ({ ...existencias.get(id)!, cantidad: existencias.get(id)!.cantidad - cantidad })),
  });
  return ventas;
}

/** Anular: solo antes del cierre del día y con motivo. La venta se conserva marcada. */
export async function anularVenta(repo: Repositorio, usuario: Usuario, ventaId: Id, motivo: string, ahora = new Date()): Promise<Venta> {
  const venta = await repo.obtener('ventas', ventaId);
  if (!venta) throw new ErrorDeNegocio('noEncontrado');
  exigirPunto(usuario, venta.puntoId);
  if (venta.anulada) throw new ErrorDeNegocio('ventaYaAnulada');
  if (!motivo.trim()) throw new ErrorDeNegocio('motivoObligatorio');
  await exigirDiaAbierto(repo, venta.negocioId, venta.puntoId, venta.dia);

  const existencia = await existenciaDe(repo, venta.negocioId, venta.puntoId, venta.productoId);
  const anulada: Venta = { ...venta, anulada: { por: usuario.id, cuando: ahora.toISOString(), motivo: motivo.trim() } };
  await repo.guardar({
    ventas: [anulada],
    existencias: [{ ...existencia, cantidad: existencia.cantidad + venta.cantidad }],
  });
  return anulada;
}

/**
 * Corrección de una venta de un día ya cerrado (solo dueño). No cambia la venta:
 * crea un ajuste con motivo. `monto` corrige el total vendido y `cantidad` el inventario
 * (positivo: el producto regresa al inventario).
 */
export async function ajustarVentaCerrada(
  repo: Repositorio, usuario: Usuario, ventaId: Id,
  d: { monto: Centavos; cantidad: Milesimas; motivo: string }, ahora = new Date(),
): Promise<Ajuste> {
  exigirDueno(usuario);
  const venta = await repo.obtener('ventas', ventaId);
  if (!venta) throw new ErrorDeNegocio('noEncontrado');
  if (!d.motivo.trim()) throw new ErrorDeNegocio('motivoObligatorio');
  if (d.monto === 0 && d.cantidad === 0) throw new ErrorDeNegocio('montoInvalido');
  const existencia = await existenciaDe(repo, venta.negocioId, venta.puntoId, venta.productoId);
  const ajuste: Ajuste = {
    ...sello(usuario, venta.puntoId, ahora), dia: venta.dia, tipo: 'venta', productoId: venta.productoId,
    monto: d.monto, cantidad: d.cantidad, ventaId, motivo: d.motivo.trim(),
  };
  await repo.guardar({
    ajustes: [ajuste],
    existencias: d.cantidad ? [{ ...existencia, cantidad: existencia.cantidad + d.cantidad }] : [],
  });
  return ajuste;
}
