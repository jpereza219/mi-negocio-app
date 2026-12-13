/** Ayudas para escribir menos: valores usados antes y valores frecuentes. */

/** Sin tildes, en minúsculas y sin espacios a los lados: para comparar lo que se escribe. */
export const normal = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/**
 * Textos usados antes, sin repetidos (sin distinguir mayúsculas ni tildes).
 * Primero los más usados; si empatan, el más reciente. `valores` va del más reciente al más antiguo.
 */
export function masUsados(valores: (string | undefined)[], porDefecto: string[] = []): string[] {
  const vistos = new Map<string, { texto: string; veces: number; orden: number }>();
  valores.forEach((v, i) => {
    const texto = v?.trim();
    if (!texto) return;
    const k = normal(texto);
    const previo = vistos.get(k);
    if (previo) previo.veces += 1; else vistos.set(k, { texto, veces: 1, orden: i });
  });
  const usados = [...vistos.values()].sort((a, b) => b.veces - a.veces || a.orden - b.orden).map((x) => x.texto);
  return [...usados, ...porDefecto.filter((d) => !vistos.has(normal(d)))];
}

/** Sugerencias que contienen lo escrito. No se sugiere lo que ya está escrito igual. */
export function filtrarSugerencias(sugerencias: string[], escrito: string, max = 6): string[] {
  const e = normal(escrito);
  return sugerencias.filter((s) => normal(s) !== e && normal(s).includes(e)).slice(0, max);
}

/**
 * Números frecuentes para botones rápidos: los que se repiten al menos dos veces entre los
 * válidos, completados con los valores por defecto. Se devuelven de menor a mayor.
 */
export function masRepetidos(numeros: number[], porDefecto: number[], max = 4, valido: (n: number) => boolean = () => true): number[] {
  const veces = new Map<number, number>();
  for (const n of numeros) if (n > 0 && valido(n)) veces.set(n, (veces.get(n) ?? 0) + 1);
  const frecuentes = [...veces.entries()].filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([n]) => n);
  const elegidos = [...frecuentes, ...porDefecto.filter((d) => !frecuentes.includes(d))].slice(0, max);
  return elegidos.sort((a, b) => a - b);
}
