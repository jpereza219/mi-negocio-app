import type { Giro } from '../dominio/tipos';
import { fijarPalabras } from '../textos/palabras';
import type { NombreIcono } from './componentes/Icono';

/**
 * Color de cada tipo de negocio: pinta toda la app (barra, botones, opciones elegidas).
 * Todos oscuros, para que el texto blanco se lea bien, y distintos del verde y el rojo,
 * que se reservan para "a favor" y "en contra".
 */
const ACENTOS: Record<Giro, string> = {
  combustible: '#1e40af', agua: '#155e75', gas: '#9a3412', mototaxi: '#854d0e',
  repuestos: '#334155', perfumes: '#9d174d', tienda: '#5b21b6',
};
const NORMAL = '#1e40af';

export const ICONO_GIRO: Record<Giro, NombreIcono> = {
  combustible: 'surtidor', agua: 'pipa', gas: 'cilindro', mototaxi: 'mototaxi', repuestos: 'llave', perfumes: 'perfume', tienda: 'tienda',
};

/** Adapta palabras y color al tipo de negocio. Se llama al entrar a un negocio y en el asistente. */
export function aplicarGiro(giro?: Giro) {
  fijarPalabras(giro);
  const color = (giro && ACENTOS[giro]) ?? NORMAL;
  document.documentElement.style.setProperty('--acento', color);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}
