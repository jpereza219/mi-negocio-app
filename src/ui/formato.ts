import { ErrorDeNegocio } from '../datos/errores';
import { esFaltaDeEspacio } from './espacio';
import { formatearCantidad } from '../dominio/cantidades';
import type { Milesimas, Unidad } from '../dominio/tipos';
import { t } from '../textos/es';

/** "12.5 litros" */
export const cant = (milesimas: Milesimas, unidad: Unidad): string =>
  formatearCantidad(milesimas, t.unidades[unidad][0], t.unidades[unidad][1]);

export const unidadSingular = (unidad: Unidad): string => t.unidades[unidad][0];
export const unidadPlural = (unidad: Unidad): string => t.unidades[unidad][1];

/** Mensaje para mostrar a partir de cualquier error. */
export function mensajeDeError(e: unknown): string {
  if (e instanceof ErrorDeNegocio) return t.errores[e.clave];
  if (esFaltaDeEspacio(e)) return t.errores.sinEspacio;
  console.error(e);
  return t.errores.desconocido;
}
