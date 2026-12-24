import { costoDe } from './costo';
import { totalPorCantidad } from './precio';
import type { Ajuste, Centavos, Cierre, Compra, Gasto, Milesimas, Venta } from './tipos';

export const vigentes = (ventas: Venta[]): Venta[] => ventas.filter((v) => !v.anulada);

/**
 * Las ventas con sus correcciones de después del cierre ya aplicadas (monto y cantidad).
 * Las ventas guardadas no cambian. Una venta corregida a cero deja de contar.
 */
export function corregirVentas(ventas: Venta[], ajustes: Ajuste[]): Venta[] {
  const porVenta = new Map<string, { monto: Centavos; cantidad: Milesimas }>();
  for (const a of ajustes) {
    if (a.tipo !== 'venta' || !a.ventaId) continue;
    const c = porVenta.get(a.ventaId) ?? { monto: 0, cantidad: 0 };
    porVenta.set(a.ventaId, { monto: c.monto + (a.monto ?? 0), cantidad: c.cantidad + (a.cantidad ?? 0) });
  }
  if (!porVenta.size) return ventas;
  return ventas.flatMap((v) => {
    const c = porVenta.get(v.id);
    if (!c) return [v];
    const total = v.total + c.monto, cantidad = v.cantidad - c.cantidad;
    return total === 0 && cantidad === 0 && !v.anulada ? [] : [{ ...v, total, cantidad }];
  });
}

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
 * Resumen de un periodo. Los ajustes de venta corrigen el total vendido, el costo
 * y la cantidad sin tocar las ventas ya cerradas.
 * Las cuotas diarias de los cierres cuentan como ingreso sin costo.
 */
export function resumenPeriodo(ventas: Venta[], gastos: Gasto[], ajustes: Ajuste[] = [], cierres: Pick<Cierre, 'cuota'>[] = []): ResumenPeriodo {
  const r: ResumenPeriodo = {
    totalVendido: 0, cuotas: 0, costoVendido: 0, ganancia: 0, gastos: 0,
    gananciaDespuesDeGastos: 0, numeroDeVentas: 0, unidadesPorProducto: {},
  };
  for (const v of vigentes(corregirVentas(ventas, ajustes))) {
    r.totalVendido += v.total;
    r.costoVendido += costoDe(v.costo, v.cantidad);
    r.numeroDeVentas += 1;
    r.unidadesPorProducto[v.productoId] = (r.unidadesPorProducto[v.productoId] ?? 0) + v.cantidad;
  }
  // Corrección de una venta que no está en la lista: al menos corrige el total.
  const conocidas = new Set(ventas.map((v) => v.id));
  for (const a of ajustes) if (a.tipo === 'venta' && !conocidas.has(a.ventaId ?? '')) r.totalVendido += a.monto ?? 0;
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
