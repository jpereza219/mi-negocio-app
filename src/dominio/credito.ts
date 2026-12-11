import { vigentes } from './ganancia';
import type { Abono, Centavos, Id, Venta } from './tipos';

/** Saldo pendiente por cliente = ventas a crédito no anuladas − abonos. */
export function saldosPorCliente(ventas: Venta[], abonos: Abono[]): Map<Id, Centavos> {
  const saldos = new Map<Id, Centavos>();
  for (const v of vigentes(ventas)) {
    if (v.formaPago !== 'credito' || !v.clienteId) continue;
    saldos.set(v.clienteId, (saldos.get(v.clienteId) ?? 0) + v.total);
  }
  for (const a of abonos) saldos.set(a.clienteId, (saldos.get(a.clienteId) ?? 0) - a.monto);
  return saldos;
}

/** Clientes con saldo pendiente, del mayor al menor. */
export function clientesConSaldo(ventas: Venta[], abonos: Abono[]): { clienteId: Id; saldo: Centavos }[] {
  return [...saldosPorCliente(ventas, abonos)]
    .filter(([, saldo]) => saldo > 0)
    .map(([clienteId, saldo]) => ({ clienteId, saldo }))
    .sort((a, b) => b.saldo - a.saldo);
}

export type MovimientoDeCliente =
  | { tipo: 'venta'; fecha: string; monto: Centavos; venta: Venta }
  | { tipo: 'abono'; fecha: string; monto: Centavos; abono: Abono };

/** Historial de un cliente, del más reciente al más antiguo. */
export function historialDeCliente(clienteId: Id, ventas: Venta[], abonos: Abono[]): MovimientoDeCliente[] {
  const movs: MovimientoDeCliente[] = [
    ...vigentes(ventas)
      .filter((v) => v.clienteId === clienteId && v.formaPago === 'credito')
      .map((v) => ({ tipo: 'venta' as const, fecha: v.creadoEn, monto: v.total, venta: v })),
    ...abonos
      .filter((a) => a.clienteId === clienteId)
      .map((a) => ({ tipo: 'abono' as const, fecha: a.creadoEn, monto: a.monto, abono: a })),
  ];
  return movs.sort((a, b) => b.fecha.localeCompare(a.fecha));
}
