import { costoTrasCompra } from './costo';
import { idExistencia, type Ajuste, type Compra, type Existencia, type Id, type Venta } from './tipos';

/**
 * Vuelve a calcular el inventario y el costo por unidad de cada producto en cada punto,
 * repasando los movimientos en el orden en que se registraron.
 * Se usa cuando llegan movimientos de otro celular: el inventario no se copia, se calcula.
 * Las ventas anuladas no cuentan.
 * Los servicios (sin inventario) no se cuentan.
 */
export function recalcularExistencias(negocioId: Id, compras: Compra[], ventas: Venta[], ajustes: Ajuste[], servicios: Set<Id> = new Set()): Existencia[] {
  type Paso = { cuando: string; puntoId: Id; productoId: Id; aplicar: (e: Existencia) => void };
  const pasos: Paso[] = [
    ...compras.map((c): Paso => ({
      cuando: c.creadoEn, puntoId: c.puntoId, productoId: c.productoId,
      aplicar: (e) => { e.costo = costoTrasCompra(e.cantidad, e.costo, c.cantidad, c.costoTotal); e.cantidad += c.cantidad; },
    })),
    ...ventas.filter((v) => !v.anulada && !servicios.has(v.productoId)).map((v): Paso => ({
      cuando: v.creadoEn, puntoId: v.puntoId, productoId: v.productoId, aplicar: (e) => { e.cantidad -= v.cantidad; },
    })),
    ...ajustes.filter((a) => a.productoId && a.cantidad).map((a): Paso => ({
      cuando: a.creadoEn, puntoId: a.puntoId, productoId: a.productoId!, aplicar: (e) => { e.cantidad += a.cantidad!; },
    })),
  ].sort((a, b) => a.cuando.localeCompare(b.cuando));

  const existencias = new Map<string, Existencia>();
  for (const p of pasos) {
    const id = idExistencia(p.puntoId, p.productoId);
    let e = existencias.get(id);
    if (!e) existencias.set(id, e = { id, negocioId, puntoId: p.puntoId, productoId: p.productoId, cantidad: 0, costo: 0 });
    p.aplicar(e);
  }
  return [...existencias.values()];
}
