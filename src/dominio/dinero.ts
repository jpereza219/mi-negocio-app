import type { Centavos } from './tipos';

/** "L 1,250.00". Los negativos llevan el signo delante: "-L 35.00". */
export function formatearMonto(centavos: Centavos): string {
  const negativo = centavos < 0;
  const abs = Math.abs(Math.round(centavos));
  const enteros = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const dec = (abs % 100).toString().padStart(2, '0');
  return `${negativo ? '-' : ''}L ${enteros}.${dec}`;
}

/** Convierte un texto con hasta `decimales` decimales en un entero escalado. Devuelve null si no es válido. */
export function leerDecimal(texto: string, decimales: number): number | null {
  const limpio = texto.replace(/,/g, '').trim();
  if (!/^\d*(\.\d*)?$/.test(limpio) || limpio === '' || limpio === '.') return null;
  const [ent, dec = ''] = limpio.split('.');
  const d = (dec + '0'.repeat(decimales + 1)).slice(0, decimales + 1);
  const base = Number(ent || '0') * 10 ** decimales + Number(d.slice(0, decimales));
  return base + (Number(d[decimales]) >= 5 ? 1 : 0);
}

/** "12.5" → 1250 centavos. */
export const leerMonto = (texto: string): Centavos | null => leerDecimal(texto, 2);

/** 1250 → "12.50", para llenar un campo de texto. */
export const montoATexto = (centavos: Centavos): string => (centavos / 100).toFixed(2);
