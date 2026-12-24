import { useEffect, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { t } from '../../textos/es';
import { Boton, Icono, Teclado, type NombreIcono } from '../componentes';
import { callar, decir, hayVoz } from '../voz';

/** Paso actual de una tarea. Va en la dirección, para que el botón "atrás" del celular regrese a la pregunta anterior. */
export function usePasos(ultimoValido: number) {
  const [buscar, setBuscar] = useSearchParams();
  const con = (n: number) => { const p = new URLSearchParams(buscar); if (n === 1) p.delete('paso'); else p.set('paso', String(n)); return p; };
  // Si se vuelve a una pregunta sin tener lo anterior, se empieza por la primera que falta.
  const paso = Math.min(Math.max(1, Number(buscar.get('paso')) || 1), ultimoValido);
  return { paso, // Un segundo toque muy rápido no agrega otro paso al historial.
    ir: (n: number) => { if (new URLSearchParams(location.hash.split('?')[1]).get('paso') !== String(n)) setBuscar(con(n)); },
    reiniciar: () => setBuscar(con(1), { replace: true }) };
}

export function BotonEscuchar({ texto }: { texto: string }) {
  if (!hayVoz()) return null;
  return (
    <button type="button" onClick={() => void decir(texto)}
      className="min-h-12 px-3 flex items-center gap-1 font-semibold rounded-lg active:brightness-75">
      <Icono nombre="voz" /><span>{t.facil.escuchar}</span>
    </button>
  );
}

/** Una sola pregunta por pantalla: letra grande, un botón para escucharla y el botón de seguir siempre abajo. */
export function Pregunta({ pregunta, ayuda, leer, paso, pasos, children, pie }: {
  pregunta: string; ayuda?: string; leer?: string; paso: number; pasos: number; children: ReactNode; pie?: ReactNode;
}) {
  const navegar = useNavigate();
  useEffect(() => { document.title = `${pregunta} · ${t.app}`; window.scrollTo(0, 0); return () => void callar(); }, [pregunta]);
  return (
    <div className="h-dvh max-w-md mx-auto flex flex-col">
      <header className="bg-acento text-white seguro-arriba shrink-0">
        <div className="px-2 min-h-14 flex items-center justify-between">
          <button type="button" onClick={() => navegar(-1)} className="min-h-12 px-2 flex items-center gap-1 font-semibold rounded-lg active:brightness-75">
            <Icono nombre="volver" /><span>{t.comun.volver}</span>
          </button>
          <BotonEscuchar texto={[pregunta, ayuda, leer].filter(Boolean).join('. ')} />
        </div>
        {pasos > 1 && (
          <div role="img" aria-label={t.facil.paso(paso, pasos)} className="flex gap-1.5 px-4 pb-2">
            {Array.from({ length: pasos }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full bg-white ${i < paso ? '' : 'opacity-30'}`} />)}
          </div>
        )}
      </header>
      <main className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-tight">{pregunta}</h1>
          {ayuda && <p className="text-slate-700 mt-1">{ayuda}</p>}
        </div>
        {children}
      </main>
      {pie && <div className="shrink-0 px-4 pt-2 seguro-pie-paso flex flex-col gap-2 border-t border-slate-300 bg-fondo">{pie}</div>}
    </div>
  );
}

/** Botón muy grande con dibujo, para elegir una cosa entre pocas. */
export function Elegir({ icono, texto, detalle, onClick, elegido, apagado }: {
  icono?: NombreIcono; texto: string; detalle?: string; onClick: () => void; elegido?: boolean; apagado?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={elegido} disabled={apagado}
      className={`min-h-[5.5rem] px-2 py-2 rounded-2xl border-2 font-bold leading-tight text-center flex flex-col items-center justify-center gap-1 disabled:opacity-50
        ${elegido ? 'bg-blue-700 border-blue-700 text-white' : 'relieve bg-superficie border-slate-400'}`}>
      {icono && <Icono nombre={icono} className={`size-8 ${elegido ? '' : 'text-enlace'}`} />}
      <span className="max-w-full break-words">{texto}</span>
      {detalle && <span className={`text-sm font-semibold tabular-nums ${elegido ? '' : 'text-slate-700'}`}>{detalle}</span>}
    </button>
  );
}

/** Lo escrito, en grande, con el teclado debajo. */
export function Cuanto({ mostrado, vacio, detalle, valor, onCambio, decimales }: {
  mostrado: string; vacio: boolean; detalle?: ReactNode; valor: string; onCambio: (v: string) => void; decimales: number;
}) {
  return (
    <>
      <div aria-live="polite" className="bg-superficie rounded-2xl border-2 border-blue-700 px-3 py-2 text-center">
        <p className={`text-4xl font-bold tabular-nums break-words leading-tight ${vacio ? 'text-slate-400' : ''}`}>{mostrado}</p>
        {detalle && <div className="font-semibold text-slate-700">{detalle}</div>}
      </div>
      <Teclado valor={valor} onCambio={onCambio} decimales={decimales} compacto />
    </>
  );
}

/** Pantalla final: dice en grande que quedó guardado y qué se puede hacer después. */
export function Listo({ titulo, detalle, leer, children, alerta }: { alerta?: boolean; titulo: string; detalle?: ReactNode; leer?: string; children: ReactNode }) {
  const navegar = useNavigate();
  useEffect(() => { document.title = `${titulo} · ${t.app}`; window.scrollTo(0, 0); }, [titulo]);
  return (
    <div className="min-h-dvh max-w-md mx-auto flex flex-col">
      <header className={`${alerta ? 'bg-red-700' : 'bg-green-700'} text-white seguro-arriba`}>
        <div className="flex justify-end px-2"><BotonEscuchar texto={leer ?? titulo} /></div>
        <div role="status" className="sube px-4 pb-6 flex flex-col items-center text-center gap-1">
          <span className={`rounded-full bg-white p-3 ${alerta ? 'text-[#7f1d1d]' : 'text-[#14532d]'}`}><Icono nombre={alerta ? 'alerta' : 'ok'} className="size-12" /></span>
          <h1 className="text-2xl font-bold">{titulo}</h1>
          {detalle && <div className="text-3xl font-bold tabular-nums">{detalle}</div>}
        </div>
      </header>
      <main className="flex-1 p-4 seguro-pie flex flex-col gap-3">
        {children}
        <Boton icono="tienda" variante="secundario" onClick={() => navegar('/inicio')}>{t.facil.irAlInicio}</Boton>
      </main>
    </div>
  );
}
