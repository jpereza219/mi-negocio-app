/** Cómo se vende en este celular: una pregunta por pantalla (lo normal) o todo en una sola pantalla. */
export type ModoVenta = 'pasos' | 'una';
const CLAVE = 'modo-venta';

export function leerModoVenta(): ModoVenta {
  try { return localStorage.getItem(CLAVE) === 'una' ? 'una' : 'pasos'; } catch { return 'pasos'; }
}
export function guardarModoVenta(m: ModoVenta) {
  try { localStorage.setItem(CLAVE, m); } catch { /* sin espacio: queda el modo normal */ }
}
export const rutaDeVenta = () => (leerModoVenta() === 'una' ? '/venta' : '/vender');
