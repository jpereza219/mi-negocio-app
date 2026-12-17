import { vigentes } from './ganancia';
import type { Abono, Ajuste, Centavos, FormaPago, Gasto, MovimientoCaja, PagoProveedor, Venta } from './tipos';

export interface ResumenCaja {
  totalVendido: Centavos;
  porFormaPago: Record<FormaPago, Centavos>;
  abonosEfectivo: Centavos;
  abonosOtros: Centavos;
  gastosCaja: Centavos;
  retiros: Centavos;
  ingresos: Centavos;
  pagosProveedores: Centavos;
  /** Cuota diaria del punto, si tiene. */
  cuota?: Centavos;
  esperado: Centavos;
}

/**
 * Dinero esperado en caja = fondo inicial + ventas en efectivo + abonos en efectivo + entradas
 * − gastos pagados de la caja − retiros y depósitos − pagos a proveedores hechos de la caja.
 * Recibe los movimientos de un punto en un día.
 */
export function resumenCaja(
  fondoInicial: Centavos, ventas: Venta[], abonos: Abono[], gastos: Gasto[], ajustes: Ajuste[] = [],
  movimientos: MovimientoCaja[] = [], pagos: PagoProveedor[] = [],
): ResumenCaja {
  const porFormaPago: Record<FormaPago, Centavos> = { efectivo: 0, transferencia: 0, tarjeta: 0, sinContacto: 0, credito: 0, otro: 0 };
  let totalVendido = 0;
  for (const v of vigentes(ventas)) {
    porFormaPago[v.formaPago] += v.total;
    totalVendido += v.total;
  }
  for (const a of ajustes) if (a.tipo === 'venta') totalVendido += a.monto ?? 0;
  const abonosEfectivo = abonos.filter((a) => a.formaPago === 'efectivo').reduce((s, a) => s + a.monto, 0);
  const abonosOtros = abonos.filter((a) => a.formaPago !== 'efectivo').reduce((s, a) => s + a.monto, 0);
  const gastosCaja = gastos.filter((g) => g.deCaja).reduce((s, g) => s + g.monto, 0);
  const retiros = movimientos.filter((m) => m.tipo !== 'ingreso').reduce((s, m) => s + m.monto, 0);
  const ingresos = movimientos.filter((m) => m.tipo === 'ingreso').reduce((s, m) => s + m.monto, 0);
  const pagosProveedores = pagos.filter((p) => p.deCaja).reduce((s, p) => s + p.monto, 0);
  return {
    totalVendido, porFormaPago, abonosEfectivo, abonosOtros, gastosCaja, retiros, ingresos, pagosProveedores,
    esperado: fondoInicial + porFormaPago.efectivo + abonosEfectivo + ingresos - gastosCaja - retiros - pagosProveedores,
  };
}

/** Diferencia = dinero contado − dinero esperado. Negativa: falta dinero. */
export const diferenciaDeCaja = (contado: Centavos, esperado: Centavos): Centavos => contado - esperado;

export type EstadoDiferencia = 'cuadra' | 'sobra' | 'falta';
export function estadoDeDiferencia(diferencia: number): EstadoDiferencia {
  return diferencia === 0 ? 'cuadra' : diferencia > 0 ? 'sobra' : 'falta';
}
