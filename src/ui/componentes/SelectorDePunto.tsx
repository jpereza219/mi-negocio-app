import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Selector } from './base';

/** El dueño elige el punto en el que trabaja. El vendedor solo tiene el suyo, así que no se muestra. */
export function SelectorDePunto({ etiqueta = t.comun.puntoDeVenta }: { etiqueta?: string }) {
  const { puntos, punto, elegirPunto } = useSesion();
  if (puntos.length < 2 || !punto) return null;
  return <Selector etiqueta={etiqueta} valor={punto.id} onCambio={elegirPunto}
    opciones={puntos.map((p) => ({ valor: p.id, texto: p.nombre }))} />;
}
