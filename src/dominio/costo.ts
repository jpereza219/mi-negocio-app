import type { Centavos, CostoUnitario, Milesimas } from './tipos';

/**
 * Costo por unidad después de una compra.
 * costo_nuevo = (inventario × costo_actual + costo_total_compra) / (inventario + comprado)
 * Si el inventario está en cero o negativo, el costo nuevo es el de la compra.
 */
export function costoTrasCompra(
  inventario: Milesimas,
  costoActual: CostoUnitario,
  comprado: Milesimas,
  costoTotalCompra: Centavos,
): CostoUnitario {
  if (comprado <= 0) return costoActual;
  // centavos × 100 = diezmilésimas de lempira; × 1000 porque la cantidad va en milésimas.
  const valorCompra = costoTotalCompra * 100 * 1000;
  if (inventario <= 0) return Math.round(valorCompra / comprado);
  return Math.round((inventario * costoActual + valorCompra) / (inventario + comprado));
}

/** Costo en centavos de una cantidad a un costo por unidad dado. */
export function costoDe(costo: CostoUnitario, cantidad: Milesimas): Centavos {
  return Math.round((costo * cantidad) / 100000);
}

/** Costo por unidad en centavos (redondeado), para mostrarlo como monto. */
export const costoEnCentavos = (costo: CostoUnitario): Centavos => Math.round(costo / 100);
