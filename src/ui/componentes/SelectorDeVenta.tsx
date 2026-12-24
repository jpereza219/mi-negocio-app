import { useState } from 'react';
import { t } from '../../textos/es';
import { guardarModoVenta, leerModoVenta } from '../modoVenta';
import { Opciones } from './base';

/** Vender paso a paso (lo más fácil) o todo en una pantalla (más rápido). Se guarda en este celular. */
export function SelectorDeVenta() {
  const [modo, setModo] = useState(leerModoVenta);
  return (
    <div>
      <Opciones etiqueta={t.facil.modoTitulo} valor={modo} onCambio={(m) => { guardarModoVenta(m); setModo(m); }}
        opciones={[{ valor: 'pasos', texto: t.facil.modoPasos }, { valor: 'una', texto: t.facil.modoUna }]} />
      <p className="text-sm text-slate-600 mt-1">{t.facil.modoAyuda}</p>
    </div>
  );
}
