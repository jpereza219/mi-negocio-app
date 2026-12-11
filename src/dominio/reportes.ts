import { gananciaDeVenta, vigentes } from './ganancia';
import { diasDe, type Rango } from './periodos';
import type { Centavos, Dia, Id, Venta } from './tipos';

export interface Grupo { clave: Id; totalVendido: Centavos; ganancia: Centavos; numeroDeVentas: number }

function agrupar(ventas: Venta[], clave: (v: Venta) => Id): Grupo[] {
  const mapa = new Map<Id, Grupo>();
  for (const v of vigentes(ventas)) {
    const k = clave(v);
    const g = mapa.get(k) ?? { clave: k, totalVendido: 0, ganancia: 0, numeroDeVentas: 0 };
    g.totalVendido += v.total;
    g.ganancia += gananciaDeVenta(v);
    g.numeroDeVentas += 1;
    mapa.set(k, g);
  }
  return [...mapa.values()].sort((a, b) => b.totalVendido - a.totalVendido);
}

export const ventasPorPunto = (ventas: Venta[]) => agrupar(ventas, (v) => v.puntoId);
export const ventasPorVendedor = (ventas: Venta[]) => agrupar(ventas, (v) => v.usuarioId);

/** Total vendido por cada día del rango (los días sin ventas van en cero). */
export function ventasPorDia(ventas: Venta[], rango: Rango): { dia: Dia; total: Centavos }[] {
  const totales = new Map<Dia, Centavos>();
  for (const v of vigentes(ventas)) totales.set(v.dia, (totales.get(v.dia) ?? 0) + v.total);
  return diasDe(rango).map((dia) => ({ dia, total: totales.get(dia) ?? 0 }));
}
