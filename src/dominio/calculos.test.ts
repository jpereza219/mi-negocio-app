import { describe, expect, it } from 'vitest';
import { formatearMonto, leerMonto, montoATexto } from './dinero';
import { aUnidadBase, formatearCantidad, formatearNumero, leerCantidad, precioDePresentacion } from './cantidades';
import { cantidadPorMonto, totalPorCantidad } from './precio';
import { costoDe, costoEnCentavos, costoTrasCompra } from './costo';
import { gananciaDeVenta, gananciaEstimadaDeCompra, resumenPeriodo } from './ganancia';
import { diferenciaDeCaja, estadoDeDiferencia, resumenCaja } from './caja';
import { diferenciaDeInventario, haySuficiente, inventarioBajo, inventarioEsperado } from './inventario';
import { clientesConSaldo, historialDeCliente, saldosPorCliente } from './credito';
import { diasDe, diaDe, formatearDia, rangoDe, sumarDias, rangoAnterior } from './periodos';
import { ventasPorDia, ventasPorPunto, ventasPorVendedor } from './reportes';
import { aCsv, montoCsv } from './csv';
import { abono, ajuste, anulada, compra, gasto, venta } from './fabricas.prueba';
import type { Producto } from './tipos';

describe('dinero', () => {
  it('muestra los montos como "L 1,250.00"', () => {
    expect(formatearMonto(125000)).toBe('L 1,250.00');
    expect(formatearMonto(0)).toBe('L 0.00');
    expect(formatearMonto(5)).toBe('L 0.05');
    expect(formatearMonto(123456789)).toBe('L 1,234,567.89');
    expect(formatearMonto(-3500)).toBe('-L 35.00');
  });
  it('lee montos escritos sin usar decimales flotantes', () => {
    expect(leerMonto('12.5')).toBe(1250);
    expect(leerMonto('1,250')).toBe(125000);
    expect(leerMonto('0.1')).toBe(10);
    expect(leerMonto('19.99')).toBe(1999);
    expect(leerMonto('1.005')).toBe(101);
    expect(leerMonto('.5')).toBe(50);
    expect(leerMonto('')).toBeNull();
    expect(leerMonto('abc')).toBeNull();
    expect(leerMonto('1.2.3')).toBeNull();
    expect(montoATexto(1250)).toBe('12.50');
  });
});

describe('cantidades', () => {
  it('muestra la cantidad con su unidad y sin ceros sobrantes', () => {
    expect(formatearCantidad(12500, 'litro', 'litros')).toBe('12.5 litros');
    expect(formatearCantidad(1000, 'litro', 'litros')).toBe('1 litro');
    expect(formatearCantidad(333, 'litro', 'litros')).toBe('0.333 litros');
    expect(formatearNumero(1250000)).toBe('1,250');
    expect(formatearNumero(-500)).toBe('-0.5');
  });
  it('lee cantidades con 3 decimales', () => {
    expect(leerCantidad('12.5')).toBe(12500);
    expect(leerCantidad('0.3335')).toBe(334);
    expect(leerCantidad('3')).toBe(3000);
  });
  it('convierte presentaciones a la unidad base', () => {
    const galon = { unidad: 'galon' as const, equivale: 3785 };
    expect(aUnidadBase(2000, galon)).toBe(7570);
    expect(aUnidadBase(2000)).toBe(2000);
    const p = { precio: 3000 } as Producto;
    expect(precioDePresentacion(p, galon)).toBe(11355);
    expect(precioDePresentacion(p)).toBe(3000);
  });
});

describe('precio y cantidad', () => {
  it('calcula el total a partir de la cantidad', () => {
    expect(totalPorCantidad(3000, 12500)).toBe(37500);
    expect(totalPorCantidad(2875, 333)).toBe(957); // 9.57375 → 9.57
    expect(totalPorCantidad(3000, 0)).toBe(0);
  });
  it('calcula la cantidad a partir del monto', () => {
    expect(cantidadPorMonto(3000, 10000)).toBe(3333); // L 100 a L 30 = 3.333 litros
    expect(cantidadPorMonto(2500, 5000)).toBe(2000);
    expect(cantidadPorMonto(0, 5000)).toBe(0);
  });
});

describe('costo por unidad', () => {
  it('aplica la fórmula del costo promedio', () => {
    // 100 litros a L 25 + compra de 100 litros por L 2,700 → L 26 por litro
    expect(costoTrasCompra(100000, 250000, 100000, 270000)).toBe(260000);
  });
  it('con inventario en cero, el costo es el de la compra', () => {
    expect(costoTrasCompra(0, 250000, 200000, 540000)).toBe(270000);
  });
  it('con inventario negativo, el costo es el de la compra', () => {
    expect(costoTrasCompra(-5000, 250000, 200000, 540000)).toBe(270000);
  });
  it('conserva decimales del costo para no acumular error', () => {
    // 3 litros por L 10 → L 3.3333 por litro
    expect(costoTrasCompra(0, 0, 3000, 1000)).toBe(33333);
    expect(costoEnCentavos(33333)).toBe(333);
    expect(costoDe(33333, 3000)).toBe(1000);
  });
  it('una compra sin cantidad no cambia el costo', () => {
    expect(costoTrasCompra(1000, 250000, 0, 0)).toBe(250000);
  });
});

describe('ganancia', () => {
  it('ganancia de una venta = total − costo vigente × cantidad', () => {
    expect(gananciaDeVenta(venta({ cantidad: 10000, total: 30000, costo: 250000 }))).toBe(5000);
  });
  it('una venta anulada no cuenta', () => {
    expect(gananciaDeVenta(venta({ anulada }))).toBe(0);
  });
  it('resume un periodo con gastos, anuladas y ajustes', () => {
    const r = resumenPeriodo(
      [
        venta({ cantidad: 10000, total: 30000 }),
        venta({ cantidad: 5000, total: 15000, formaPago: 'credito' }),
        venta({ cantidad: 2000, total: 6000, anulada }),
        venta({ productoId: 'prod2', cantidad: 1000, total: 4000, costo: 300000 }),
      ],
      [gasto({ monto: 2000 }), gasto({ monto: 1500, deCaja: false })],
      [ajuste({ tipo: 'venta', monto: -500 })],
    );
    expect(r.totalVendido).toBe(48500);
    expect(r.costoVendido).toBe(25000 + 12500 + 3000);
    expect(r.ganancia).toBe(8000);
    expect(r.gastos).toBe(3500);
    expect(r.gananciaDespuesDeGastos).toBe(4500);
    expect(r.numeroDeVentas).toBe(3);
    expect(r.unidadesPorProducto).toEqual({ prod1: 15000, prod2: 1000 });
  });
  it('un periodo sin movimientos da cero', () => {
    const r = resumenPeriodo([], []);
    expect(r).toMatchObject({ totalVendido: 0, ganancia: 0, gastos: 0, gananciaDespuesDeGastos: 0 });
  });
  it('estima la ganancia de una compra', () => {
    expect(gananciaEstimadaDeCompra({ cantidad: 100000, precioVigente: 3000, costoTotal: 250000 })).toBe(50000);
  });
});

describe('cierre de caja', () => {
  it('dinero esperado = fondo + efectivo + abonos en efectivo − gastos de caja', () => {
    const r = resumenCaja(
      50000,
      [
        venta({ total: 30000 }),
        venta({ total: 20000, formaPago: 'transferencia' }),
        venta({ total: 10000, formaPago: 'tarjeta' }),
        venta({ total: 6000, formaPago: 'sinContacto' }),
        venta({ total: 15000, formaPago: 'credito' }),
        venta({ total: 9000, anulada }),
      ],
      [abono({ monto: 5000 }), abono({ monto: 7000, formaPago: 'transferencia' })],
      [gasto({ monto: 4000 }), gasto({ monto: 9999, deCaja: false })],
    );
    expect(r.totalVendido).toBe(81000);
    expect(r.porFormaPago).toEqual({ efectivo: 30000, transferencia: 20000, tarjeta: 10000, sinContacto: 6000, credito: 15000, otro: 0 });
    expect(r.abonosEfectivo).toBe(5000);
    expect(r.abonosOtros).toBe(7000);
    expect(r.gastosCaja).toBe(4000);
    expect(r.esperado).toBe(50000 + 30000 + 5000 - 4000);
  });
  it('un cierre sin ventas espera solo el fondo inicial', () => {
    const r = resumenCaja(50000, [], [], []);
    expect(r.esperado).toBe(50000);
    expect(r.totalVendido).toBe(0);
  });
  it('la diferencia indica si cuadra, sobra o falta', () => {
    expect(diferenciaDeCaja(81000, 81000)).toBe(0);
    expect(estadoDeDiferencia(0)).toBe('cuadra');
    expect(estadoDeDiferencia(diferenciaDeCaja(81500, 81000))).toBe('sobra');
    expect(diferenciaDeCaja(80000, 81000)).toBe(-1000);
    expect(estadoDeDiferencia(-1000)).toBe('falta');
  });
});

describe('inventario', () => {
  it('esperado = inicial + compras − ventas ± ajustes', () => {
    const esperado = inventarioEsperado(
      50000,
      [compra({ cantidad: 100000 }), compra({ productoId: 'otro', cantidad: 999000 })],
      [venta({ cantidad: 20000 }), venta({ cantidad: 5000, anulada }), venta({ productoId: 'otro', cantidad: 7000 })],
      [ajuste({ productoId: 'prod1', cantidad: -1500 }), ajuste({ tipo: 'venta', monto: 100 })],
      'prod1',
    );
    expect(esperado).toBe(50000 + 100000 - 20000 - 1500);
  });
  it('marca alerta solo fuera de la tolerancia', () => {
    expect(diferenciaDeInventario(99000, 100000, 1)).toMatchObject({ diferencia: -1000, alerta: false });
    expect(diferenciaDeInventario(98999, 100000, 1)).toMatchObject({ diferencia: -1001, alerta: true });
    expect(diferenciaDeInventario(101500, 100000, 1).alerta).toBe(true);
    expect(diferenciaDeInventario(100000, 100000, 0)).toMatchObject({ diferencia: 0, alerta: false });
  });
  it('con inventario esperado en cero, cualquier diferencia es alerta', () => {
    expect(diferenciaDeInventario(500, 0, 1).alerta).toBe(true);
    expect(diferenciaDeInventario(0, 0, 1).alerta).toBe(false);
  });
  it('revisa si hay suficiente y si está bajo', () => {
    expect(haySuficiente(10000, 10000)).toBe(true);
    expect(haySuficiente(10000, 10001)).toBe(false);
    expect(haySuficiente(0, 1)).toBe(false);
    expect(inventarioBajo(5000, 5000)).toBe(true);
    expect(inventarioBajo(5001, 5000)).toBe(false);
  });
});

describe('ventas a crédito', () => {
  const ventas = [
    venta({ formaPago: 'credito', clienteId: 'c1', total: 20000 }),
    venta({ formaPago: 'credito', clienteId: 'c2', total: 50000 }),
    venta({ formaPago: 'credito', clienteId: 'c3', total: 8000 }),
    venta({ formaPago: 'credito', clienteId: 'c1', total: 9000, anulada }),
    venta({ formaPago: 'efectivo', clienteId: 'c1', total: 7000 }),
  ];
  it('un abono parcial reduce el saldo', () => {
    const saldos = saldosPorCliente(ventas, [abono({ clienteId: 'c1', monto: 5000 })]);
    expect(saldos.get('c1')).toBe(15000);
  });
  it('ordena por monto y oculta a quien ya pagó todo', () => {
    const lista = clientesConSaldo(ventas, [abono({ clienteId: 'c3', monto: 8000 }), abono({ clienteId: 'c1', monto: 5000 })]);
    expect(lista).toEqual([{ clienteId: 'c2', saldo: 50000 }, { clienteId: 'c1', saldo: 15000 }]);
  });
  it('arma el historial del cliente', () => {
    const h = historialDeCliente('c1', ventas, [abono({ clienteId: 'c1', monto: 5000 })]);
    expect(h.map((m) => m.tipo)).toEqual(['abono', 'venta']);
  });
});

describe('periodos', () => {
  it('calcula hoy, semana (lunes a domingo) y mes', () => {
    expect(rangoDe('hoy', '2026-12-10')).toEqual({ desde: '2026-12-10', hasta: '2026-12-10' });
    expect(rangoDe('semana', '2026-12-10')).toEqual({ desde: '2026-12-07', hasta: '2026-12-13' });
    expect(rangoDe('semana', '2026-12-13')).toEqual({ desde: '2026-12-07', hasta: '2026-12-13' });
    expect(rangoDe('mes', '2026-02-10')).toEqual({ desde: '2026-02-01', hasta: '2026-02-28' });
    expect(rangoDe('mes', '2028-02-10').hasta).toBe('2028-02-29');
  });
  it('suma días cruzando meses y años', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(diasDe({ desde: '2026-12-30', hasta: '2027-01-02' })).toHaveLength(4);
    expect(diaDe(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(formatearDia('2026-12-10')).toBe('10/12/2026');
  });
});

describe('reportes', () => {
  const ventas = [
    venta({ dia: '2026-12-08', total: 10000, puntoId: 'p1', usuarioId: 'u1' }),
    venta({ dia: '2026-12-08', total: 5000, puntoId: 'p2', usuarioId: 'u2' }),
    venta({ dia: '2026-12-10', total: 20000, puntoId: 'p2', usuarioId: 'u2' }),
    venta({ dia: '2026-12-10', total: 99999, anulada }),
  ];
  it('agrupa por día, incluidos los días sin ventas', () => {
    expect(ventasPorDia(ventas, { desde: '2026-12-08', hasta: '2026-12-10' })).toEqual([
      { dia: '2026-12-08', total: 15000 }, { dia: '2026-12-09', total: 0 }, { dia: '2026-12-10', total: 20000 },
    ]);
  });
  it('agrupa por punto y por vendedor, del mayor al menor', () => {
    expect(ventasPorPunto(ventas).map((g) => [g.clave, g.totalVendido])).toEqual([['p2', 25000], ['p1', 10000]]);
    expect(ventasPorVendedor(ventas)[0]).toMatchObject({ clave: 'u2', numeroDeVentas: 2 });
  });
});

describe('csv', () => {
  it('escapa comas, comillas y saltos de línea', () => {
    expect(aCsv(['a', 'b'], [['x,y', 'dijo "sí"'], [1, 'z']])).toBe('a,b\r\n"x,y","dijo ""sí"""\r\n1,z\r\n');
    expect(montoCsv(125000)).toBe('1250.00');
  });
});

it('el periodo anterior es el que va justo antes, también al cambiar de mes y de año', () => {
  expect(rangoAnterior('hoy', '2027-01-01')).toEqual({ desde: '2026-12-31', hasta: '2026-12-31' });
  expect(rangoAnterior('semana', '2026-12-24')).toEqual({ desde: '2026-12-14', hasta: '2026-12-20' });
  expect(rangoAnterior('mes', '2027-03-31')).toEqual({ desde: '2027-02-01', hasta: '2027-02-28' });
});
