import type { Centavos, Milesimas } from './tipos';

/** Total de una venta al escribir la cantidad. Redondea al centavo. */
export function totalPorCantidad(precio: Centavos, cantidad: Milesimas): Centavos {
  return Math.round((precio * cantidad) / 1000);
}

/** Cantidad que corresponde a un monto. Redondea a la milésima. */
export function cantidadPorMonto(precio: Centavos, monto: Centavos): Milesimas {
  if (precio <= 0) return 0;
  return Math.round((monto * 1000) / precio);
}
