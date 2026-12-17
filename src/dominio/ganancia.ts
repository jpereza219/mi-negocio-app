import { costoDe } from './costo';
import { totalPorCantidad } from './precio';
import type { Ajuste, Centavos, Cierre, Compra, Gasto, Milesimas, Venta } from './tipos';

export const vigentes = (ventas: Venta[]): Venta[] => ventas.filter((v) => !v.anulada);

/** Ganancia de una venta = total − costo de lo vendido. Una venta anulada no cuenta. */
export function gananciaDeVenta(v: Venta): Centavos {
  if (v.anulada) return 0;
  return v.total - costoDe(v.costo, v.cantidad);
}

export interface ResumenPeriodo {
  /** Incluye las cuotas diarias de los cierres. */
  totalVendido: Centavos;
  /** Cuotas diarias de los cierres del periodo (mototaxis con cuota). */
  cuotas: Centavos;
  costoVendido: Centavos;
  ganancia: Centavos;
  gastos: Centavos;
  gananciaDespuesDeGastos: Centavos;
  numeroDeVentas: number;
  /** Cantidad vendida por producto. */
  unidadesPorProducto: Record<string, Milesimas>;
}

/**
 * Resumen de un periodo. Los ajustes de venta corrigen el total vendido
 * (y por lo tanto la ganancia) sin tocar las ventas ya cerradas.
 * Las cuotas diarias de los cierres cuentan como ingreso sin costo.
 */
export function resumenPeriodo(ventas: Venta[], gastos: Gasto[], ajustes: Ajuste[] = [], cierres: Pick<Cierre, 'cuota'>[] = []): ResumenPeriodo {
  const r: ResumenPeriodo = {
    totalVendido: 0, cuotas: 0, costoVendido: 0, ganancia: 0, gastos: 0,
    gananciaDespuesDeGastos: 0, numeroDeVentas: 0, unidadesPorProducto: {},
  };
  for (const v of vigentes(ventas)) {
    r.totalVendido += v.total;
    r.costoVendido += costoDe(v.costo, v.cantidad);
    r.numeroDeVentas += 1;
    r.unidadesPorProducto[v.productoId] = (r.unidadesPorProducto[v.productoId] ?? 0) + v.cantidad;
  }
  for (const a of ajustes) if (a.tipo === 'venta') r.totalVendido += a.monto ?? 0;
  r.cuotas = cierres.reduce((s, c) => s + (c.cuota ?? 0), 0);
  r.totalVendido += r.cuotas;
  r.gastos = gastos.reduce((s, g) => s + g.monto, 0);
  r.ganancia = r.totalVendido - r.costoVendido;
  r.gananciaDespuesDeGastos = r.ganancia - r.gastos;
  return r;
}

/**
 * Ganancia estimada de una compra: lo que se obtendría al vender todo lo comprado
 * al precio vigente el día de la compra, menos lo que costó.
 */
export function gananciaEstimadaDeCompra(c: Pick<Compra, 'cantidad' | 'precioVigente' | 'costoTotal'>): Centavos {
  return totalPorCantidad(c.precioVigente, c.cantidad) - c.costoTotal;
}
