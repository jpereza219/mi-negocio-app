import type { Giro } from '../dominio/tipos';

/**
 * Palabras que cambian según el tipo de negocio: en una empresa de agua el vendedor es el chofer
 * y el punto de venta es la pipa. Se fijan al entrar a un negocio (o al elegir el tipo en el asistente).
 */
export interface Palabras {
  vendedor: string; vendedores: string;
  punto: string; puntos: string;
  /** Con artículo, para que concuerde: "un punto de venta", "una pipa". */
  unPunto: string; elPunto: string; otroPunto: string;
  /** "asignado" o "asignada", según el punto. */
  asignado: string;
}

const NORMALES: Palabras = {
  vendedor: 'vendedor', vendedores: 'vendedores',
  punto: 'punto de venta', puntos: 'puntos de venta', unPunto: 'un punto de venta', elPunto: 'el punto de venta', otroPunto: 'otro punto de venta', asignado: 'asignado',
};

const POR_GIRO: Partial<Record<Giro, Palabras>> = {
  agua: { vendedor: 'chofer', vendedores: 'choferes', punto: 'pipa', puntos: 'pipas', unPunto: 'una pipa', elPunto: 'la pipa', otroPunto: 'otra pipa', asignado: 'asignada' },
  mototaxi: { vendedor: 'chofer', vendedores: 'choferes', punto: 'mototaxi', puntos: 'mototaxis', unPunto: 'un mototaxi', elPunto: 'el mototaxi', otroPunto: 'otro mototaxi', asignado: 'asignado' },
};

/** Las palabras vigentes. Los textos de es.ts las leen cada vez que se muestran. */
export const P: Palabras = { ...NORMALES };

/** Primera letra en mayúscula. */
export const may = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function fijarPalabras(giro?: Giro) {
  Object.assign(P, (giro && POR_GIRO[giro]) ?? NORMALES);
}
