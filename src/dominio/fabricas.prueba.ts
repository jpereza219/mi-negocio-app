// Ayudas para construir registros en las pruebas.
import type { Abono, Ajuste, Compra, Gasto, Venta } from './tipos';

let n = 0;
const base = () => ({ id: `id-${++n}`, negocioId: 'n1', puntoId: 'p1', usuarioId: 'u1', dia: '2026-12-10', creadoEn: `2026-12-10T10:00:${String(n % 60).padStart(2, '0')}.000Z` });

export const venta = (d: Partial<Venta> = {}): Venta => ({
  ...base(), productoId: 'prod1', cantidad: 1000, precio: 3000, costo: 250000, total: 3000, formaPago: 'efectivo', ...d,
});
export const compra = (d: Partial<Compra> = {}): Compra => ({
  ...base(), productoId: 'prod1', cantidad: 100000, cantidadEscrita: 100000, unidadEscrita: 'litro', costoTotal: 250000,
  inventarioAntes: 0, costoAntes: 0, costoDespues: 250000, precioVigente: 3000, ...d,
});
export const gasto = (d: Partial<Gasto> = {}): Gasto => ({ ...base(), concepto: 'Flete', monto: 10000, deCaja: true, ...d });
export const abono = (d: Partial<Abono> = {}): Abono => ({ ...base(), clienteId: 'c1', monto: 5000, formaPago: 'efectivo', ...d });
export const ajuste = (d: Partial<Ajuste> = {}): Ajuste => ({ ...base(), tipo: 'inventario', motivo: 'Derrame', ...d });
export const anulada = { por: 'u1', cuando: '2026-12-10T11:00:00.000Z', motivo: 'Error al escribir' };
