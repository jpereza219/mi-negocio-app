import { costoTrasCompra } from './costo';
import { idExistencia, type Ajuste, type Compra, type CostoUnitario, type Existencia, type Id, type Venta } from './tipos';

/**
 * Repasa los movimientos en el orden en que se registraron y lleva el inventario y el costo por unidad
 * de cada producto en cada punto. Las ventas anuladas y los servicios (sin inventario) no cuentan.
 * `alVender` recibe cada venta con el costo por unidad que había en ese momento.
 */
function repasar(negocioId: Id, compras: Compra[], ventas: Venta[], ajustes: Ajuste[], servicios: Set<Id>, alVender?: (v: Venta, costo: CostoUnitario) => void) {
  type Paso = { cuando: string; puntoId: Id; productoId: Id; aplicar: (e: Existencia) => void };
  const pasos: Paso[] = [
    ...compras.map((c): Paso => ({
      cuando: c.creadoEn, puntoId: c.puntoId, productoId: c.productoId,
      aplicar: (e) => {
        // Sin saber lo que costó, se supone el costo que ya había: contarla en cero bajaría el costo de todo lo demás.
        if (c.sinCosto) e.sinCosto = true;
        else e.costo = costoTrasCompra(e.cantidad, e.costo, c.cantidad, c.costoTotal);
        e.cantidad += c.cantidad;
      },
    })),
    ...ventas.filter((v) => !v.anulada && !servicios.has(v.productoId)).map((v): Paso => ({
      cuando: v.creadoEn, puntoId: v.puntoId, productoId: v.productoId, aplicar: (e) => { alVender?.(v, e.costo); e.cantidad -= v.cantidad; },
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

/**
 * Vuelve a calcular el inventario y el costo por unidad de cada producto en cada punto.
 * Se usa cuando llegan movimientos de otro celular: el inventario no se copia, se calcula.
 * Si alguna compra llegó sin costo (celular de un vendedor), el inventario queda marcado `sinCosto`.
 */
export function recalcularExistencias(negocioId: Id, compras: Compra[], ventas: Venta[], ajustes: Ajuste[], servicios: Set<Id> = new Set()): Existencia[] {
  return repasar(negocioId, compras, ventas, ajustes, servicios);
}

/** Costo por unidad que tenía cada venta al momento de hacerla, calculado con las compras. */
export function costosDeVentas(compras: Compra[], ventas: Venta[], ajustes: Ajuste[], servicios: Set<Id> = new Set()): Map<Id, CostoUnitario> {
  const costos = new Map<Id, CostoUnitario>();
  repasar('', compras, ventas, ajustes, servicios, (v, costo) => costos.set(v.id, costo));
  return costos;
}
