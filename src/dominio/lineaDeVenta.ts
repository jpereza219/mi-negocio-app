import { aUnidadBase, leerCantidad, precioDePresentacion } from './cantidades';
import { leerMonto } from './dinero';
import { cantidadPorMonto, totalPorCantidad } from './precio';
import { masRepetidos } from './sugerencias';
import type { Centavos, Milesimas, Producto, Unidad, Venta } from './tipos';

/** Unidades que se venden enteras: no tiene sentido vender "L 50 de viaje". */
const SIN_MONTO: Unidad[] = ['unidad', 'frasco', 'servicio', 'cilindro', 'viaje'];

/** Lo que se está vendiendo de un producto: se escribe la cantidad o el monto, y lo otro se calcula con el precio. */
export function calcularLinea(producto: Producto, unidad: Unidad | undefined, modo: 'cantidad' | 'monto', texto: string, precioEspecial?: Centavos) {
  const presentacion = producto.presentaciones.find((p) => p.unidad === unidad);
  const unidadVenta = presentacion?.unidad ?? producto.unidad;
  const conMonto = !SIN_MONTO.includes(unidadVenta);
  const modoReal = conMonto ? modo : 'cantidad';
  const precioLista = precioDePresentacion(producto, presentacion);
  const precioUnidad = precioEspecial ?? precioLista;
  const escrito = modoReal === 'cantidad' ? leerCantidad(texto) : leerMonto(texto);
  const cantidadEnUnidad = escrito === null ? 0 : modoReal === 'cantidad' ? escrito : cantidadPorMonto(precioUnidad, escrito);
  const cantidad = aUnidadBase(cantidadEnUnidad, presentacion);
  const total = escrito === null ? 0 : modoReal === 'cantidad' ? totalPorCantidad(precioUnidad, escrito) : escrito;
  const enUnidad = (base: Milesimas) => (presentacion ? Math.round((base * 1000) / presentacion.equivale) : base);
  return { presentacion, unidadVenta, conMonto, modoReal, precioLista, precioUnidad, escrito, cantidadEnUnidad, cantidad, total, enUnidad };
}

/** Los cuatro valores que más se repiten en las ventas recientes de un producto, en cantidad (milésimas) o en monto (centavos). */
export function valoresRapidos(producto: Producto, l: ReturnType<typeof calcularLinea>, recientes: Venta[]): number[] {
  const ventas = recientes.filter((v) => v.productoId === producto.id);
  const medios = (n: number) => n % 500 === 0;
  if (l.modoReal === 'monto') {
    return masRepetidos(ventas.map((v) => v.total), l.precioUnidad >= 10000 ? [1, 2, 3, 5].map((x) => x * l.precioUnidad) : [5000, 10000, 20000, 50000], 4, medios);
  }
  return masRepetidos(ventas.map((v) => l.enUnidad(v.cantidad)), l.presentacion || producto.unidad !== 'litro' ? [1000, 2000, 3000, 5000] : [1000, 5000, 10000, 20000], 4, medios);
}

/** Billetes y monedas de Honduras, en lempiras. */
export const BILLETES = [500, 200, 100, 50, 20, 10, 5, 2, 1];

/** Billetes con los que un cliente podría pagar un total: el pago justo no hace falta, no hay vuelto. */
export function pagosPosibles(total: Centavos): Centavos[] {
  const opciones = new Set<number>();
  for (const b of [500, 200, 100, 50, 20]) {
    const c = Math.ceil(total / (b * 100)) * b * 100;
    if (c > total) opciones.add(c);
  }
  return [...opciones].sort((a, b) => a - b).slice(0, 4);
}
