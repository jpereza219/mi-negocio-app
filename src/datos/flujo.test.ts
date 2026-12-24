import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { abrirBase } from './dexie/bd';
import { RepositorioDexie } from './dexie/repositorioDexie';
import { ErrorDeNegocio } from './errores';
import type { Repositorio } from './repositorio';
import {
  diaSinCerrar, llegoDespuesDelCierre, prepararCierre, usoDeNegocios, usoDeVendedores,
  aceptarDiferenciaDeInventario, ajustarVentaCerrada, anularVenta, cerrarDia, crearNegocio, guardarProducto,
  guardarPunto, guardarUsuario, marcarRevisado, nuevoId, registrarAbono, registrarCompra, registrarGasto, registrarMovimientoCaja, registrarPagoProveedor,
  registrarVenta, registrarVentas, restablecerPin, nuevoCodigoDelNegocio,
} from './operaciones';
import { cantidadPorMonto, totalPorCantidad } from '../dominio/precio';
import { corregirVentas, resumenPeriodo } from '../dominio/ganancia';
import { inventarioEsperado } from '../dominio/inventario';
import { clientesConSaldo, deudasConProveedores } from '../dominio/credito';
import { idExistencia, type FormaPago, type Negocio, type Producto, type Punto, type Usuario } from '../dominio/tipos';

let repo: Repositorio;
let negocio: Negocio, dueno: Usuario, vendedor: Usuario, punto: Punto, gasolina: Producto;
let n = 0;
const ahora = new Date(2026, 11, 10, 9, 0);
const DIA = '2026-12-10';

beforeEach(async () => {
  repo = new RepositorioDexie(abrirBase(`prueba-${++n}`));
  ({ negocio, dueno, punto } = await crearNegocio(repo, { negocio: 'Combustible', punto: 'Casa', dueno: 'Ana', pin: '1234' }, ahora));
  vendedor = { id: nuevoId(), negocioId: negocio.id, nombre: 'Luis', rol: 'vendedor', pin: '1111', puntoId: punto.id, activo: true, creadoEn: ahora.toISOString() };
  await guardarUsuario(repo, dueno, vendedor);
  gasolina = { id: nuevoId(), negocioId: negocio.id, nombre: 'Gasolina', unidad: 'litro', precio: 3000, umbralBajo: 20000, presentaciones: [], activo: true, creadoEn: ahora.toISOString() };
  await guardarProducto(repo, dueno, gasolina, ahora);
});

const existencia = async () => (await repo.obtener('existencias', idExistencia(punto.id, gasolina.id)))!;
const falla = async (p: Promise<unknown>, clave: string) => {
  await expect(p).rejects.toBeInstanceOf(ErrorDeNegocio);
  await expect(p).rejects.toMatchObject({ clave });
};
const surtir = () => registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 100000, costoTotal: 250000, ahora });
const vender = (litros: number, formaPago: FormaPago = 'efectivo', extra: object = {}) =>
  registrarVenta(repo, vendedor, {
    puntoId: punto.id, productoId: gasolina.id, cantidad: litros * 1000, total: totalPorCantidad(3000, litros * 1000), formaPago, ahora, ...extra,
  });

describe('flujo completo de un día (números revisados a mano)', () => {
  it('una compra, diez ventas mixtas, una anulación, un abono y un cierre con faltante', async () => {
    // Compra: 200 litros por L 5,000 → L 25 por litro.
    const compra = await registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 200000, costoTotal: 500000, ahora });
    expect(compra.costoDespues).toBe(250000);
    expect((await existencia()).cantidad).toBe(200000);

    // Diez ventas a L 30 por litro.
    await vender(10); //                    1. efectivo       L 300
    const v2 = await vender(5); //          2. efectivo       L 150 (se anula)
    await vender(20, 'transferencia', { referencia: 'TR-889' }); // 3. L 600
    await vender(8, 'tarjeta'); //          4. tarjeta        L 240
    const v5 = await vender(15, 'credito', { clienteNuevo: { nombre: 'Don Mario', telefono: '9999-0000' } }); // 5. L 450
    const litrosPorMonto = cantidadPorMonto(3000, 10000); // 6. efectivo por monto: L 100 → 3.333 litros
    expect(litrosPorMonto).toBe(3333);
    await registrarVenta(repo, vendedor, { puntoId: punto.id, productoId: gasolina.id, cantidad: litrosPorMonto, total: 10000, formaPago: 'efectivo', ahora });
    await vender(2.5); //                   7. efectivo       L 75
    await vender(4, 'otro'); //             8. otro           L 120
    await vender(12); //                    9. efectivo       L 360
    await vender(6, 'credito', { clienteId: v5.clienteId }); // 10. crédito L 180

    // Anulación de la venta 2: regresa 5 litros al inventario.
    await anularVenta(repo, vendedor, v2.id, 'Cantidad equivocada', ahora);

    // Abono de L 200 en efectivo y un gasto de L 50 pagado de la caja.
    await registrarAbono(repo, dueno, { clienteId: v5.clienteId!, puntoId: punto.id, monto: 20000, formaPago: 'efectivo', ahora });
    await registrarGasto(repo, dueno, { puntoId: punto.id, concepto: 'Embudo', monto: 5000, deCaja: true, ahora });

    // Inventario: 200 − (10 + 20 + 8 + 15 + 3.333 + 2.5 + 4 + 12 + 6) = 119.167 litros.
    expect((await existencia()).cantidad).toBe(119167);
    const filtro = { negocioId: negocio.id };
    const [ventas, compras, abonos, gastos] = await Promise.all([
      repo.listar('ventas', filtro), repo.listar('compras', filtro), repo.listar('abonos', filtro), repo.listar('gastos', filtro),
    ]);
    expect(ventas).toHaveLength(10); // la anulada se conserva
    expect(ventas.filter((v) => v.anulada)).toHaveLength(1);
    expect(inventarioEsperado(0, compras, ventas, [], gasolina.id)).toBe(119167);

    // Cierre: fondo L 500. Efectivo 300 + 100 + 75 + 360 = 835.
    // Esperado = 500 + 835 + 200 − 50 = L 1,485. Contado L 1,450 → faltan L 35.
    // Medición: 117 litros contra 119.167 → −2.167 litros (1.82 %), fuera de la tolerancia de 1 %.
    const cierre = await cerrarDia(repo, vendedor, {
      puntoId: punto.id, fondoInicial: 50000, contado: 145000, mediciones: [{ productoId: gasolina.id, medido: 117000 }], ahora,
    });
    expect(cierre.totalVendido).toBe(242500);
    expect(cierre.porFormaPago).toEqual({ efectivo: 83500, transferencia: 60000, tarjeta: 24000, sinContacto: 0, credito: 63000, otro: 12000 });
    expect(cierre.abonosEfectivo).toBe(20000);
    expect(cierre.gastosCaja).toBe(5000);
    expect(cierre.esperado).toBe(148500);
    expect(cierre.diferencia).toBe(-3500);
    expect(cierre.inventario[0]).toMatchObject({ esperado: 119167, medido: 117000, diferencia: -2167, alerta: true });

    // Ganancia: vendido L 2,425.00 − costo L 2,020.83 = L 404.17; menos gastos L 50 = L 354.17.
    const r = resumenPeriodo(ventas, gastos);
    expect(r.totalVendido).toBe(242500);
    expect(r.costoVendido).toBe(202083);
    expect(r.ganancia).toBe(40417);
    expect(r.gananciaDespuesDeGastos).toBe(35417);

    // Crédito: 450 + 180 − 200 = L 430 pendientes.
    expect(clientesConSaldo(ventas, abonos)).toEqual([{ clienteId: v5.clienteId, saldo: 43000 }]);

    // Después del cierre, el día queda bloqueado.
    await falla(vender(1), 'diaCerrado');
    await falla(anularVenta(repo, vendedor, v5.id, 'Tarde', ahora), 'diaCerrado');
    await falla(cerrarDia(repo, vendedor, { puntoId: punto.id, fondoInicial: 0, contado: 0, ahora }), 'cierreYaHecho');
    await falla(registrarAbono(repo, dueno, { clienteId: v5.clienteId!, puntoId: punto.id, monto: 1000, formaPago: 'efectivo', ahora }), 'diaCerrado');

    // El dueño revisa, acepta la diferencia de inventario y corrige una venta con un ajuste.
    expect((await marcarRevisado(repo, dueno, cierre.id, ahora)).revisado?.por).toBe(dueno.id);
    const ajuste = await aceptarDiferenciaDeInventario(repo, dueno, cierre.id, gasolina.id, 'Evaporación y derrame', ahora);
    expect(ajuste.cantidad).toBe(-2167);
    expect((await existencia()).cantidad).toBe(117000);
    await falla(aceptarDiferenciaDeInventario(repo, dueno, cierre.id, gasolina.id, 'Otra vez', ahora), 'diferenciaYaAceptada');
    await ajustarVentaCerrada(repo, dueno, v5.id, { monto: -3000, cantidad: 1000, motivo: 'Se cobró un litro de más' }, ahora);
    expect((await existencia()).cantidad).toBe(118000);
    const ajustes = await repo.listar('ajustes', { negocioId: negocio.id, desde: DIA, hasta: DIA });
    expect(ajustes).toHaveLength(2);
    expect(resumenPeriodo(ventas, gastos, ajustes).totalVendido).toBe(239500);
  });
});

describe('reglas', () => {
  it('la venta guarda el costo vigente y no cambia con una compra posterior', async () => {
    await registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 100000, costoTotal: 250000, ahora });
    const v1 = await vender(10);
    await registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 90000, costoTotal: 252000, ahora });
    const v2 = await vender(10);
    expect(v1.costo).toBe(250000);
    expect(v2.costo).toBe(265000); // (90 × 25 + 2,520) / 180 = 26.50
    expect((await repo.obtener('ventas', v1.id))!.costo).toBe(250000);
  });

  it('nunca vende más de lo que hay en inventario, ni siquiera el dueño ni con el negocio en "avisar"', async () => {
    await repo.guardar({ negocios: [{ ...negocio, inventarioInsuficiente: 'avisar' }] });
    await registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 5000, costoTotal: 12500, ahora });
    await falla(vender(6), 'inventarioInsuficiente');
    await falla(registrarVenta(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 6000, total: 18000, formaPago: 'efectivo', ahora }), 'inventarioInsuficiente');
    await vender(5);
    expect((await existencia()).cantidad).toBe(0);
    await falla(vender(0.001), 'inventarioInsuficiente');
  });

  it('venta de varios productos: suma lo pedido de cada producto y comparte el número de venta', async () => {
    const viaje: Producto = { ...gasolina, id: nuevoId(), nombre: 'Viaje', unidad: 'viaje', precio: 2500, servicio: true };
    await guardarProducto(repo, dueno, viaje, ahora);
    await registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 10000, costoTotal: 25000, ahora });
    // 6 + 6 litros del mismo producto en dos líneas: no alcanza aunque cada línea sola sí.
    const linea = { productoId: gasolina.id, cantidad: 6000, total: 18000 };
    await falla(registrarVentas(repo, vendedor, { puntoId: punto.id, formaPago: 'efectivo', ahora, lineas: [linea, linea] }), 'inventarioInsuficiente');
    // El servicio no lleva inventario.
    const ventas = await registrarVentas(repo, vendedor, {
      puntoId: punto.id, formaPago: 'efectivo', ahora, lineas: [linea, { productoId: viaje.id, cantidad: 3000, total: 7500 }],
    });
    expect(ventas).toHaveLength(2);
    expect(ventas[0].ticketId).toBeDefined();
    expect(ventas[1].ticketId).toBe(ventas[0].ticketId);
    expect((await existencia()).cantidad).toBe(4000);
    expect(await repo.obtener('existencias', idExistencia(punto.id, viaje.id))).toBeUndefined();
    expect(resumenPeriodo(ventas, []).totalVendido).toBe(25500);
  });

  it('solo el dueño vende a otro precio, y queda el precio de lista', async () => {
    await registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 10000, costoTotal: 25000, ahora });
    await falla(registrarVenta(repo, vendedor, { puntoId: punto.id, productoId: gasolina.id, cantidad: 1000, total: 2800, precio: 2800, formaPago: 'efectivo', ahora }), 'soloDueno');
    const v = await registrarVenta(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 2000, total: 5600, precio: 2800, formaPago: 'efectivo', ahora });
    expect(v).toMatchObject({ precio: 2800, precioLista: 3000, total: 5600 });
  });

  it('compra con inventario negativo (datos antiguos): el costo nuevo es el de la compra', async () => {
    await repo.guardar({ existencias: [{ id: idExistencia(punto.id, gasolina.id), negocioId: negocio.id, puntoId: punto.id, productoId: gasolina.id, cantidad: -1000, costo: 250000 }] });
    const c = await registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 10000, costoTotal: 28000, ahora });
    expect(c.costoDespues).toBe(280000);
    expect((await existencia()).cantidad).toBe(9000);
  });

  it('el vendedor no registra compras, gastos ni abonos, y no vende en otro punto', async () => {
    await falla(registrarCompra(repo, vendedor, { puntoId: punto.id, productoId: gasolina.id, cantidad: 1000, costoTotal: 100, ahora }), 'soloDueno');
    // El vendedor anota gastos de su caja, pero no los pagados de otra parte ni los de otro día o punto.
    await falla(registrarGasto(repo, vendedor, { puntoId: punto.id, concepto: 'x', monto: 100, deCaja: false, ahora }), 'soloDueno');
    await falla(registrarGasto(repo, vendedor, { puntoId: punto.id, concepto: 'x', monto: 100, deCaja: true, dia: '2026-12-01', ahora }), 'soloDueno');
    await falla(registrarGasto(repo, vendedor, { puntoId: 'otro', concepto: 'x', monto: 100, deCaja: true, ahora }), 'otroPunto');
    await falla(registrarAbono(repo, vendedor, { clienteId: 'c', puntoId: punto.id, monto: 100, formaPago: 'efectivo', ahora }), 'soloDueno');
    await falla(registrarVenta(repo, vendedor, { puntoId: 'otro', productoId: gasolina.id, cantidad: 1000, total: 3000, formaPago: 'efectivo', ahora }), 'otroPunto');
  });

  it('valida crédito sin cliente, anulación sin motivo y abono mayor que el saldo', async () => {
    await surtir();
    await falla(vender(1, 'credito'), 'clienteObligatorio');
    const v = await vender(2, 'credito', { clienteNuevo: { nombre: 'Rosa' } });
    await falla(anularVenta(repo, vendedor, v.id, '  ', ahora), 'motivoObligatorio');
    await falla(registrarAbono(repo, dueno, { clienteId: v.clienteId!, puntoId: punto.id, monto: 6001, formaPago: 'efectivo', ahora }), 'abonoMayorQueSaldo');
    await registrarAbono(repo, dueno, { clienteId: v.clienteId!, puntoId: punto.id, monto: 6000, formaPago: 'transferencia', ahora });
    await anularVenta(repo, vendedor, (await vender(1)).id, 'Prueba', ahora);
    await falla(anularVenta(repo, vendedor, v.id, 'x', ahora).then(() => anularVenta(repo, vendedor, v.id, 'x', ahora)), 'ventaYaAnulada');
  });

  it('un cierre sin ventas espera solo el fondo inicial', async () => {
    const c = await cerrarDia(repo, vendedor, { puntoId: punto.id, fondoInicial: 30000, contado: 30000, ahora });
    expect(c).toMatchObject({ totalVendido: 0, esperado: 30000, diferencia: 0, inventario: [] });
  });

  it('cada cambio de precio queda en el historial', async () => {
    await guardarProducto(repo, dueno, { ...gasolina, precio: 3200 }, ahora);
    await guardarProducto(repo, dueno, { ...gasolina, precio: 3200, nombre: 'Gasolina súper' }, ahora);
    const cambios = await repo.listar('cambiosDePrecio', { negocioId: negocio.id });
    expect(cambios.map((c) => [c.anterior, c.nuevo]).sort()).toEqual([[0, 3000], [3000, 3200]]);
  });

  it('filtra por punto y por rango de días', async () => {
    await surtir();
    await vender(1, 'efectivo', { ahora: new Date(2026, 11, 8, 10) });
    await vender(1, 'efectivo', { ahora: new Date(2026, 11, 9, 10) });
    await vender(1);
    expect(await repo.listar('ventas', { negocioId: negocio.id, desde: '2026-12-09', hasta: DIA })).toHaveLength(2);
    expect(await repo.listar('ventas', { negocioId: negocio.id, puntoId: 'otro' })).toHaveLength(0);
    expect(await repo.listar('ventas', { negocioId: 'otro' })).toHaveLength(0);
  });
});

describe('caja y proveedores', () => {
  it('retiros, depósitos y entradas cambian el dinero esperado del cierre', async () => {
    await surtir();
    await vender(10); // L 300 en efectivo
    await registrarMovimientoCaja(repo, vendedor, { puntoId: punto.id, tipo: 'retiro', monto: 10000, ahora });
    await registrarMovimientoCaja(repo, dueno, { puntoId: punto.id, tipo: 'deposito', monto: 5000, ahora });
    await registrarMovimientoCaja(repo, dueno, { puntoId: punto.id, tipo: 'ingreso', monto: 2000, nota: 'cambio', ahora });
    const cierre = await cerrarDia(repo, vendedor, { puntoId: punto.id, fondoInicial: 50000, contado: 67000, ahora });
    expect(cierre.retiros).toBe(15000);
    expect(cierre.ingresos).toBe(2000);
    expect(cierre.esperado).toBe(50000 + 30000 + 2000 - 15000);
    expect(cierre.diferencia).toBe(0);
    await falla(registrarMovimientoCaja(repo, dueno, { puntoId: punto.id, tipo: 'retiro', monto: 100, ahora }), 'diaCerrado');
  });

  it('cuota diaria: el cierre espera la cuota y el panel la cuenta como ingreso', async () => {
    await guardarPunto(repo, dueno, { ...punto, fondoInicial: 0, cuotaDiaria: 60000 });
    const cierre = await cerrarDia(repo, vendedor, { puntoId: punto.id, fondoInicial: 0, contado: 55000, ahora });
    expect(cierre.cuota).toBe(60000);
    expect(cierre.esperado).toBe(60000);
    expect(cierre.diferencia).toBe(-5000);
    const r = resumenPeriodo([], [], [], await repo.listar('cierres', { negocioId: negocio.id }));
    expect(r.cuotas).toBe(60000);
    expect(r.totalVendido).toBe(60000);
    expect(r.ganancia).toBe(60000);
  });

  it('el vendedor no registra movimientos de otro punto ni montos en cero', async () => {
    const otro = { ...punto, id: nuevoId(), nombre: 'Otro' };
    await falla(registrarMovimientoCaja(repo, vendedor, { puntoId: otro.id, tipo: 'retiro', monto: 100, ahora }), 'otroPunto');
    await falla(registrarMovimientoCaja(repo, vendedor, { puntoId: punto.id, tipo: 'retiro', monto: 0, ahora }), 'montoInvalido');
  });

  it('compras a crédito: deuda por proveedor, pagos parciales y pago de caja en el cierre', async () => {
    await registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 100000, costoTotal: 250000, proveedor: 'Distribuidora Sur', aCredito: true, ahora });
    await registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 10000, costoTotal: 30000, proveedor: 'distribuidora sur ', aCredito: true, ahora });
    await registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 10000, costoTotal: 30000, proveedor: 'Otro', ahora });
    await falla(registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 1000, costoTotal: 3000, aCredito: true, ahora }), 'proveedorObligatorio');

    const deudas = async () => deudasConProveedores(await repo.listar('compras', { negocioId: negocio.id }), await repo.listar('pagosProveedores', { negocioId: negocio.id }));
    expect((await deudas()).map((d) => [d.proveedor, d.saldo])).toEqual([['Distribuidora Sur', 280000]]);

    await registrarPagoProveedor(repo, dueno, { puntoId: punto.id, proveedor: 'DISTRIBUIDORA SUR', monto: 80000, deCaja: false, ahora });
    await registrarPagoProveedor(repo, dueno, { puntoId: punto.id, proveedor: 'Distribuidora Sur', monto: 20000, deCaja: true, ahora });
    expect((await deudas())[0].saldo).toBe(180000);
    await falla(registrarPagoProveedor(repo, dueno, { puntoId: punto.id, proveedor: 'Distribuidora Sur', monto: 180001, deCaja: false, ahora }), 'pagoMayorQueDeuda');
    await falla(registrarPagoProveedor(repo, dueno, { puntoId: punto.id, proveedor: 'Nadie', monto: 100, deCaja: false, ahora }), 'pagoMayorQueDeuda');
    await falla(registrarPagoProveedor(repo, vendedor, { puntoId: punto.id, proveedor: 'Distribuidora Sur', monto: 100, deCaja: false, ahora }), 'soloDueno');

    const cierre = await cerrarDia(repo, dueno, { puntoId: punto.id, fondoInicial: 50000, contado: 30000, ahora });
    expect(cierre.pagosProveedores).toBe(20000);
    expect(cierre.esperado).toBe(30000);
  });
});

describe('código de recuperación del dueño', () => {
  it('el negocio nace con código; con él, el dueño pone un PIN nuevo', async () => {
    const r = await crearNegocio(repo, { negocio: 'Otro', punto: 'Casa', dueno: 'Rosa', pin: '1234' }, ahora);
    expect(r.codigo).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}$/);
    expect(r.negocio.recuperacion).toBeTruthy();
    expect(r.negocio.recuperacion).not.toContain(r.codigo);
    await falla(restablecerPin(repo, r.dueno.id, 'AAAA-BBBB-CCCC', '5678'), 'codigoIncorrecto');
    const nuevo = await restablecerPin(repo, r.dueno.id, r.codigo.toLowerCase().replace(/-/g, ' '), '5678');
    expect(nuevo.pin).toBe('5678');
    await falla(restablecerPin(repo, r.dueno.id, r.codigo, '12'), 'pinInvalido');
  });
  it('un código nuevo reemplaza al anterior; el vendedor no puede usarlo', async () => {
    const viejo = (await crearNegocio(repo, { negocio: 'Otro', punto: 'Casa', dueno: 'Rosa', pin: '1234' }, ahora));
    const codigo = await nuevoCodigoDelNegocio(repo, viejo.dueno);
    await falla(restablecerPin(repo, viejo.dueno.id, viejo.codigo, '5678'), 'codigoIncorrecto');
    expect((await restablecerPin(repo, viejo.dueno.id, codigo, '5678')).pin).toBe('5678');
    await falla(nuevoCodigoDelNegocio(repo, vendedor), 'soloDueno');
    await falla(restablecerPin(repo, vendedor.id, codigo, '5678'), 'soloDueno');
  });
});

describe('planes (apagados hasta que haya fecha de inicio)', () => {
  it('cuenta lo que tiene y conserva lo creado antes del inicio', async () => {
    // Hoy no hay límites.
    expect(await usoDeVendedores(repo, negocio.id)).toEqual({ cantidad: 1, cupo: undefined });
    expect((await usoDeNegocios(repo)).cupo).toBeUndefined();
    // Con planes desde el día siguiente: el plan gratis permite 2 vendedores y 1 negocio.
    const inicio = '2026-12-11T00:00:00.000Z';
    expect(await usoDeVendedores(repo, negocio.id, inicio)).toEqual({ cantidad: 1, cupo: 2 });
    expect(await usoDeNegocios(repo, inicio)).toEqual({ cantidad: 1, cupo: 1 });
    // Tres vendedores creados antes del inicio: los conserva todos.
    for (const nombre of ['Rosa', 'Pedro']) {
      await guardarUsuario(repo, dueno, { ...vendedor, id: nuevoId(), nombre });
    }
    expect(await usoDeVendedores(repo, negocio.id, inicio)).toEqual({ cantidad: 3, cupo: 3 });
  });
});

describe('dinero que sale de la caja', () => {
  it('el gasto del vendedor y la compra pagada de la caja se descuentan del dinero esperado', async () => {
    await registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 100000, costoTotal: 20000, deCaja: true, ahora });
    await registrarGasto(repo, vendedor, { puntoId: punto.id, concepto: 'Combustible', monto: 5000, deCaja: true, ahora });
    const caja = await prepararCierre(repo, negocio.id, punto.id, DIA, 100000);
    expect(caja).toMatchObject({ retiros: 20000, gastosCaja: 5000, esperado: 75000 });
    // A crédito no sale dinero de la caja.
    await registrarCompra(repo, dueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 1000, costoTotal: 3000, proveedor: 'Sur', aCredito: true, deCaja: true, ahora });
    expect((await prepararCierre(repo, negocio.id, punto.id, DIA, 100000)).retiros).toBe(20000);
  });
});

describe('correcciones y cierres atrasados', () => {
  it('corregir del todo una venta a crédito ya cerrada quita su costo y la deuda', async () => {
    await surtir();
    const v = await vender(10, 'credito', { clienteNuevo: { nombre: 'Doña Marta' } });
    await cerrarDia(repo, dueno, { puntoId: punto.id, fondoInicial: 0, contado: 0, ahora });
    await ajustarVentaCerrada(repo, dueno, v.id, { monto: -v.total, cantidad: v.cantidad, motivo: 'No fue' }, ahora);
    const f = { negocioId: negocio.id };
    const [ventas, ajustes] = [await repo.listar('ventas', f), await repo.listar('ajustes', f)];
    expect(resumenPeriodo(ventas, [], ajustes)).toMatchObject({ totalVendido: 0, costoVendido: 0, ganancia: 0, numeroDeVentas: 0 });
    expect(clientesConSaldo(corregirVentas(ventas, ajustes), [])).toEqual([]);
    await falla(registrarAbono(repo, dueno, { clienteId: v.clienteId!, puntoId: punto.id, monto: 100, formaPago: 'efectivo', ahora }), 'abonoMayorQueSaldo');
  });

  it('un día que quedó sin cerrar se puede cerrar al día siguiente', async () => {
    await surtir();
    await vender(1);
    expect(await diaSinCerrar(repo, negocio.id, punto.id, '2026-12-11')).toBeUndefined(); // Nunca ha cerrado: no se le reclama.
    await cerrarDia(repo, dueno, { puntoId: punto.id, fondoInicial: 0, contado: 3000, ahora });
    const jueves = new Date(2026, 11, 11, 9), viernes = new Date(2026, 11, 12, 0, 10);
    await vender(2, 'efectivo', { ahora: jueves });
    expect(await diaSinCerrar(repo, negocio.id, punto.id, '2026-12-11')).toBeUndefined();
    expect(await diaSinCerrar(repo, negocio.id, punto.id, '2026-12-12')).toBe('2026-12-11');
    const c = await cerrarDia(repo, vendedor, { puntoId: punto.id, fondoInicial: 0, contado: 6000, dia: '2026-12-11', ahora: viernes });
    expect(c).toMatchObject({ dia: '2026-12-11', diferencia: 0 });
    expect(await diaSinCerrar(repo, negocio.id, punto.id, '2026-12-12')).toBeUndefined();
    await falla(cerrarDia(repo, dueno, { puntoId: punto.id, fondoInicial: 0, contado: 0, dia: '2026-12-20', ahora: viernes }), 'noEncontrado');
  });

  it('avisa si llegan ventas de otro celular después del cierre', async () => {
    await surtir();
    const c = await cerrarDia(repo, dueno, { puntoId: punto.id, fondoInicial: 0, contado: 3000, ahora });
    expect(await llegoDespuesDelCierre(repo, c)).toEqual({ vendido: 0, esperado: 0 });
    const otra = { id: nuevoId(), negocioId: negocio.id, puntoId: punto.id, usuarioId: vendedor.id, creadoEn: ahora.toISOString(), dia: DIA, productoId: gasolina.id, cantidad: 1000, precio: 3000, costo: 0, total: 3000, formaPago: 'efectivo' as const };
    await repo.guardar({ ventas: [otra] });
    expect(await llegoDespuesDelCierre(repo, c)).toEqual({ vendido: 3000, esperado: 3000 });
  });
});
