import { vigentes } from './ganancia';
import type { Abono, Centavos, Compra, Id, PagoProveedor, Venta } from './tipos';
import { normal } from './sugerencias';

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

/** Lo que el negocio le debe a cada proveedor = compras a crédito − pagos. Se agrupan por nombre, sin importar mayúsculas ni tildes. */
export interface DeudaConProveedor {
  clave: string;
  proveedor: string;
  saldo: Centavos;
  compras: Compra[];
  pagos: PagoProveedor[];
}

export const claveDeProveedor = (nombre: string) => normal(nombre.trim());

export function deudasConProveedores(compras: Compra[], pagos: PagoProveedor[]): DeudaConProveedor[] {
  const porClave = new Map<string, DeudaConProveedor>();
  // El nombre que se muestra es el de la compra más reciente; con la misma hora, el primero en orden de letras (mayúsculas antes).
  const fechaDelNombre = new Map<string, string>();
  const de = (nombre: string, fecha: string) => {
    const clave = claveDeProveedor(nombre);
    let d = porClave.get(clave);
    if (!d) { d = { clave, proveedor: nombre.trim(), saldo: 0, compras: [], pagos: [] }; porClave.set(clave, d); fechaDelNombre.set(clave, fecha); }
    const previa = fechaDelNombre.get(clave)!;
    if (fecha > previa || (fecha === previa && nombre.trim() < d.proveedor)) { d.proveedor = nombre.trim(); fechaDelNombre.set(clave, fecha); }
    return d;
  };
  for (const c of compras) {
    if (!c.aCredito || !c.proveedor) continue;
    const d = de(c.proveedor, c.creadoEn); d.saldo += c.costoTotal; d.compras.push(c);
  }
  for (const p of pagos) { const d = de(p.proveedor, ''); d.saldo -= p.monto; d.pagos.push(p); }
  return [...porClave.values()].sort((a, b) => b.saldo - a.saldo || a.proveedor.localeCompare(b.proveedor));
}
