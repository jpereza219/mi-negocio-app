/**
 * Planes de Caja Clara. Hoy están apagados: la app es gratis y sin límites mientras se valida.
 * Para activarlos se pone la fecha en INICIO_DE_PLANES (src/config.ts).
 *
 * Reglas decididas (docs/decisiones.md, décima ronda):
 * - Plan gratis: 1 negocio y hasta 2 vendedores por negocio.
 * - Plan de pago: hasta 5 negocios y vendedores sin límite. Precio por decidir.
 * - Lo que el dueño ya tenga cuando empiecen los planes lo conserva gratis para siempre.
 * - Un límite solo impide agregar otro negocio o vendedor. Nunca bloquea vender, cerrar ni sacar los datos.
 */
export type Plan = 'gratis' | 'pago';

/** Sin número = sin límite. */
export interface Limites { negocios?: number; vendedoresPorNegocio?: number }

export const PLANES: Record<Plan, Limites> = {
  gratis: { negocios: 1, vendedoresPorNegocio: 2 },
  pago: { negocios: 5 },
};

/**
 * Cuántos se permiten de algo. undefined = sin límite.
 * Lo creado antes del inicio de los planes se conserva: el cupo nunca es menor que eso.
 */
export function cupo(limite: number | undefined, inicio: string | undefined, creadosEn: string[]): number | undefined {
  if (inicio === undefined || limite === undefined) return undefined;
  return Math.max(limite, creadosEn.filter((c) => c < inicio).length);
}

/** true si ya no se puede agregar otro. */
export const lleno = (cupoActual: number | undefined, cantidad: number) => cupoActual !== undefined && cantidad >= cupoActual;
