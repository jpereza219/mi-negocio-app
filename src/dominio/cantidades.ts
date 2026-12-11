import { leerDecimal } from './dinero';
import type { Milesimas, Presentacion, Producto } from './tipos';

/** "12.5", "1,250", "0.333": hasta 3 decimales, sin ceros sobrantes. */
export function formatearNumero(milesimas: Milesimas): string {
  const negativo = milesimas < 0;
  const abs = Math.abs(Math.round(milesimas));
  const enteros = Math.floor(abs / 1000).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const dec = (abs % 1000).toString().padStart(3, '0').replace(/0+$/, '');
  return `${negativo ? '-' : ''}${enteros}${dec ? '.' + dec : ''}`;
}

/** "12.5 litros", "1 litro". Recibe el nombre de la unidad en singular y plural. */
export function formatearCantidad(milesimas: Milesimas, singular: string, plural: string): string {
  return `${formatearNumero(milesimas)} ${Math.abs(milesimas) === 1000 ? singular : plural}`;
}

/** "12.5" → 12500 milésimas. */
export const leerCantidad = (texto: string): Milesimas | null => leerDecimal(texto, 3);

export const cantidadATexto = (milesimas: Milesimas): string =>
  formatearNumero(milesimas).replace(/,/g, '');

/** Convierte una cantidad escrita en una presentación a la unidad base. 2 galones × 3.785 = 7.57 litros. */
export function aUnidadBase(cantidad: Milesimas, presentacion?: Presentacion): Milesimas {
  if (!presentacion) return cantidad;
  return Math.round((cantidad * presentacion.equivale) / 1000);
}

/** Precio de una presentación a partir del precio por unidad base. */
export function precioDePresentacion(producto: Producto, presentacion?: Presentacion): number {
  if (!presentacion) return producto.precio;
  return Math.round((producto.precio * presentacion.equivale) / 1000);
}
