import type { Dia } from './tipos';

const dos = (n: number) => n.toString().padStart(2, '0');

/** Día local 'AAAA-MM-DD' de una fecha. */
export function diaDe(fecha: Date): Dia {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

export const hoy = (): Dia => diaDe(new Date());

/** Fecha local al mediodía, para sumar días sin problemas de cambio de hora. */
export function fechaDe(dia: Dia): Date {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(a, m - 1, d, 12);
}

export function sumarDias(dia: Dia, n: number): Dia {
  const f = fechaDe(dia);
  f.setDate(f.getDate() + n);
  return diaDe(f);
}

export type Periodo = 'hoy' | 'semana' | 'mes';
export interface Rango { desde: Dia; hasta: Dia }

/** La semana va de lunes a domingo. */
export function rangoDe(periodo: Periodo, referencia: Dia): Rango {
  if (periodo === 'hoy') return { desde: referencia, hasta: referencia };
  const f = fechaDe(referencia);
  if (periodo === 'semana') {
    const desdeLunes = (f.getDay() + 6) % 7;
    const desde = sumarDias(referencia, -desdeLunes);
    return { desde, hasta: sumarDias(desde, 6) };
  }
  const ultimo = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate();
  const base = referencia.slice(0, 8);
  return { desde: `${base}01`, hasta: `${base}${dos(ultimo)}` };
}

/** El periodo completo que va justo antes: ayer, la semana pasada o el mes pasado. */
export function rangoAnterior(periodo: Periodo, referencia: Dia): Rango {
  return rangoDe(periodo, sumarDias(rangoDe(periodo, referencia).desde, -1));
}

/** Todos los días de un rango, incluidos los extremos. */
export function diasDe(rango: Rango): Dia[] {
  const dias: Dia[] = [];
  for (let d = rango.desde; d <= rango.hasta && dias.length < 400; d = sumarDias(d, 1)) dias.push(d);
  return dias;
}

/** "10/12/2026" */
export function formatearDia(dia: Dia): string {
  const [a, m, d] = dia.split('-');
  return `${d}/${m}/${a}`;
}

/** "3:45 p. m." a partir de un texto ISO. */
export function formatearHora(iso: string): string {
  const f = new Date(iso);
  const h = f.getHours();
  return `${h % 12 === 0 ? 12 : h % 12}:${dos(f.getMinutes())} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}
