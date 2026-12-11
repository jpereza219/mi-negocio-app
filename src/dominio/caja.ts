import { vigentes } from './ganancia';
import type { Abono, Ajuste, Centavos, FormaPago, Gasto, Venta } from './tipos';

export interface ResumenCaja {
  totalVendido: Centavos;
  porFormaPago: Record<FormaPago, Centavos>;
  abonosEfectivo: Centavos;
  abonosOtros: Centavos;
  gastosCaja: Centavos;
  esperado: Centavos;
}

/**
 * Dinero esperado en caja = fondo inicial + ventas en efectivo
 * + abonos en efectivo − gastos pagados de la caja.
 * Recibe los movimientos de un punto en un día.
 */
export function resumenCaja(
  fondoInicial: Centavos, ventas: Venta[], abonos: Abono[], gastos: Gasto[], ajustes: Ajuste[] = [],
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
  return {
    totalVendido, porFormaPago, abonosEfectivo, abonosOtros, gastosCaja,
    esperado: fondoInicial + porFormaPago.efectivo + abonosEfectivo - gastosCaja,
  };
}

/** Diferencia = dinero contado − dinero esperado. Negativa: falta dinero. */
export const diferenciaDeCaja = (contado: Centavos, esperado: Centavos): Centavos => contado - esperado;

export type EstadoDiferencia = 'cuadra' | 'sobra' | 'falta';
export function estadoDeDiferencia(diferencia: number): EstadoDiferencia {
  return diferencia === 0 ? 'cuadra' : diferencia > 0 ? 'sobra' : 'falta';
}
