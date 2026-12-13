import { useState, type ReactNode } from 'react';
import { t } from '../../textos/es';
import { Boton } from './base';
import { Dialogo } from './Dialogo';
import { Icono } from './Icono';

/** Agrega una tecla al texto, respetando el máximo de decimales. */
export function pulsar(valor: string, tecla: string, decimales: number, maxEnteros = 7): string {
  if (tecla === 'borrar') return valor.slice(0, -1);
  if (tecla === '.') return decimales === 0 || valor.includes('.') ? valor : (valor || '0') + '.';
  const [ent, dec] = valor.split('.');
  if (dec !== undefined) return dec.length >= decimales ? valor : valor + tecla;
  if (ent === '0') return tecla;
  return ent.length >= maxEnteros ? valor : valor + tecla;
}

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'borrar'];

/** Teclado numérico propio y grande, para montos y cantidades. */
/** compacto: teclas de 48 px de alto, para que la pantalla de venta quepa sin desplazarse. */
export function Teclado({ valor, onCambio, decimales, maxEnteros, compacto }: { valor: string; onCambio: (v: string) => void; decimales: number; maxEnteros?: number; compacto?: boolean }) {
  return (
    <div className={`grid grid-cols-3 ${compacto ? 'gap-1.5' : 'gap-2'}`} role="group" aria-label={t.comun.tocarParaEscribir}>
      {TECLAS.map((k) => (
        <button key={k} type="button" disabled={k === '.' && decimales === 0}
          aria-label={k === 'borrar' ? t.comun.borrar : k === '.' ? t.comun.punto : k}
          onClick={() => onCambio(pulsar(valor, k, decimales, maxEnteros))}
          className={`relieve ${compacto ? 'h-12' : 'h-14'} rounded-xl bg-superficie border-2 border-slate-400 text-2xl font-bold flex items-center justify-center
            active:bg-slate-300 disabled:opacity-30`}>
          {k === 'borrar' ? <Icono nombre="borrar" className="size-7" /> : k}
        </button>
      ))}
    </div>
  );
}

/**
 * Campo de monto o cantidad. Al tocarlo se abre el teclado propio.
 * `mostrar` convierte el texto escrito en lo que se ve ("L 1,250.00", "12.5 litros").
 */
export function CampoNumerico({ etiqueta, valor, onCambio, decimales, mostrar, ayuda, extra }: {
  etiqueta: string; valor: string; onCambio: (v: string) => void; decimales: number;
  mostrar: (v: string) => string; ayuda?: string; extra?: ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  const [borrador, setBorrador] = useState('');
  return (
    <div>
      <p className="font-semibold mb-1">{etiqueta}</p>
      <button type="button" aria-label={`${etiqueta}: ${valor ? mostrar(valor) : t.comun.tocarParaEscribir}`}
        onClick={() => { setBorrador(''); setAbierto(true); }}
        className="relieve w-full min-h-12 px-3 rounded-xl border-2 border-slate-400 bg-superficie text-left text-lg font-semibold tabular-nums">
        {valor ? mostrar(valor) : <span className="text-slate-500 font-normal text-base">{t.comun.tocarParaEscribir}</span>}
      </button>
      {ayuda && <p className="text-sm text-slate-600 mt-1">{ayuda}</p>}
      {extra}
      {abierto && (
        <Dialogo titulo={etiqueta} onCerrar={() => setAbierto(false)}>
          <p aria-live="polite" className="min-h-14 px-3 rounded-xl bg-superficie border-2 border-blue-700 text-3xl font-bold tabular-nums flex items-center justify-end">
            {mostrar(borrador || '0')}
          </p>
          <Teclado valor={borrador} onCambio={setBorrador} decimales={decimales} />
          <Boton icono="ok" onClick={() => { onCambio(borrador); setAbierto(false); }}>{t.comun.listo}</Boton>
          <Boton variante="secundario" onClick={() => setAbierto(false)}>{t.comun.cancelar}</Boton>
        </Dialogo>
      )}
    </div>
  );
}
