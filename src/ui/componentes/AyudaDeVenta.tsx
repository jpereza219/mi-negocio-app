import { useEffect, useLayoutEffect, useState } from 'react';
import { t } from '../../textos/es';
import { Boton } from './base';

/**
 * Guía corta la primera vez que alguien abre la venta: señala cada parte de la pantalla
 * (producto, teclado, forma de pago, registrar) con un borde y explica qué tocar.
 * Se guarda en el celular que ya la vio; se puede volver a ver desde Más o Mi día.
 */
const PASOS = ['producto', 'teclado', 'pago', 'registrar'] as const;
type Paso = (typeof PASOS)[number];
const clave = (usuarioId: string) => `ayuda-venta:${usuarioId}`;

export const ayudaVista = (usuarioId: string) => { try { return localStorage.getItem(clave(usuarioId)) === '1'; } catch { return true; } };
const marcarVista = (usuarioId: string) => { try { localStorage.setItem(clave(usuarioId), '1'); } catch { /* sin espacio: no pasa nada */ } };
export const verAyudaDeNuevo = (usuarioId: string) => { try { localStorage.removeItem(clave(usuarioId)); } catch { /* nada */ } };

export function AyudaDeVenta({ usuarioId }: { usuarioId: string }) {
  const [abierta, setAbierta] = useState(() => !ayudaVista(usuarioId));
  const [pasos, setPasos] = useState<Paso[]>([]);
  const [i, setI] = useState(0);
  const [arriba, setArriba] = useState(false);

  // Solo los pasos cuya parte está en la pantalla (con un solo producto no hay que elegirlo).
  useLayoutEffect(() => {
    if (abierta) setPasos(PASOS.filter((p) => document.querySelector(`[data-ayuda="${p}"]`)));
  }, [abierta]);

  const paso = pasos[i];
  useEffect(() => {
    if (!paso) return;
    const el = document.querySelector<HTMLElement>(`[data-ayuda="${paso}"]`);
    if (!el) return;
    el.classList.add('ayuda-resaltada');
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const r = el.getBoundingClientRect();
    setArriba(r.top + r.height / 2 > window.innerHeight / 2);
    return () => el.classList.remove('ayuda-resaltada');
  }, [paso]);

  if (!abierta || !paso) return null;
  const cerrar = () => { marcarVista(usuarioId); setAbierta(false); };
  const ultimo = i === pasos.length - 1;
  return (
    <div role="dialog" aria-live="polite" aria-label={t.ayudaVenta.titulo}
      className={`fixed inset-x-0 z-40 mx-auto max-w-md px-3 aparece ${arriba ? 'ayuda-arriba' : 'ayuda-abajo'}`}>
      <div className="rounded-2xl bg-slate-900 text-white p-3 shadow-xl flex flex-col gap-2 dark:bg-slate-100 dark:text-slate-900">
        <p className="text-sm font-semibold opacity-80">{t.ayudaVenta.paso(i + 1, pasos.length)}</p>
        <p className="text-lg leading-snug">{t.ayudaVenta.pasos[paso]}</p>
        <div className="flex gap-2">
          <Boton variante="secundario" onClick={cerrar} className="flex-1">{t.ayudaVenta.saltar}</Boton>
          <Boton icono={ultimo ? 'ok' : undefined} onClick={() => (ultimo ? cerrar() : setI(i + 1))} className="flex-1">
            {ultimo ? t.ayudaVenta.entendido : t.ayudaVenta.siguiente}
          </Boton>
        </div>
      </div>
    </div>
  );
}
