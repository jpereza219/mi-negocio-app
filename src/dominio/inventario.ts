import { vigentes } from './ganancia';
import type { Ajuste, Compra, Id, Milesimas, Venta } from './tipos';

/** Inventario esperado = inicial + compras − ventas ± ajustes (de un punto y un producto). */
export function inventarioEsperado(
  inicial: Milesimas, compras: Compra[], ventas: Venta[], ajustes: Ajuste[], productoId: Id,
): Milesimas {
  const suma = <T extends { productoId?: Id }>(xs: T[], f: (x: T) => number) =>
    xs.filter((x) => x.productoId === productoId).reduce((s, x) => s + f(x), 0);
  return inicial
    + suma(compras, (c) => c.cantidad)
    - suma(vigentes(ventas), (v) => v.cantidad)
    + suma(ajustes, (a) => a.cantidad ?? 0);
}

export interface DiferenciaInventario {
  diferencia: Milesimas;
  /** Diferencia como porcentaje del inventario esperado (valor absoluto). */
  porcentaje: number;
  alerta: boolean;
}

/**
 * Diferencia de inventario = medición física − inventario esperado.
 * Hay alerta cuando la diferencia supera la tolerancia (en % del esperado).
 * Con inventario esperado en cero o negativo, cualquier diferencia es alerta.
 */
export function diferenciaDeInventario(medido: Milesimas, esperado: Milesimas, toleranciaPct: number): DiferenciaInventario {
  const diferencia = medido - esperado;
  if (diferencia === 0) return { diferencia, porcentaje: 0, alerta: false };
  if (esperado <= 0) return { diferencia, porcentaje: 100, alerta: true };
  const porcentaje = (Math.abs(diferencia) / esperado) * 100;
  return { diferencia, porcentaje, alerta: porcentaje > toleranciaPct + 1e-9 };
}

export const haySuficiente = (inventario: Milesimas, cantidad: Milesimas): boolean => cantidad <= inventario;

export const inventarioBajo = (inventario: Milesimas, umbral: Milesimas): boolean => inventario <= umbral;
