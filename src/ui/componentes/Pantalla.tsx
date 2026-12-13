import { useEffect, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Icono, type NombreIcono } from './Icono';
import { useEspacio } from '../espacio';
import { Aviso } from './base';

export function Encabezado({ titulo, volver, derecha }: { titulo: string; volver?: boolean | (() => void); derecha?: ReactNode }) {
  const navegar = useNavigate();
  useEffect(() => { document.title = titulo === t.app ? t.app : `${titulo} · ${t.app}`; }, [titulo]);
  return (
    <header className="bg-acento text-white sticky top-0 z-10 seguro-arriba">
      <div className="px-2 min-h-14 flex items-center gap-1">
      {volver && (
        <button type="button" onClick={typeof volver === 'function' ? volver : () => navegar(-1)}
          className="min-h-12 px-2 flex items-center gap-1 font-semibold rounded-lg active:brightness-75">
          <Icono nombre="volver" /><span>{t.comun.volver}</span>
        </button>
      )}
      <h1 className="text-xl font-bold px-2 flex-1 min-w-0 break-words">{titulo}</h1>
      {derecha}
      </div>
    </header>
  );
}

function Enlace({ a, icono, texto }: { a: string; icono: NombreIcono; texto: string }) {
  return (
    <NavLink to={a} className={({ isActive }) =>
      `flex-1 min-h-14 flex flex-col items-center justify-center gap-0.5 text-sm font-semibold border-t-4
       ${isActive ? 'border-blue-700 text-enlace bg-blue-50' : 'border-transparent text-slate-700'}`}>
      <Icono nombre={icono} /><span>{texto}</span>
    </NavLink>
  );
}

/** Barra inferior: 3 opciones para el vendedor, 4 para el dueño. */
export function BarraInferior() {
  const { esDueno } = useSesion();
  return (
    <nav aria-label={t.nav.principal}
      className="fixed bottom-0 inset-x-0 z-20 bg-superficie border-t border-slate-400 seguro-abajo">
      <div className="max-w-md mx-auto flex">
        <Enlace a="/venta" icono="venta" texto={t.nav.venta} />
        {esDueno ? (
          <>
            <Enlace a="/panel" icono="panel" texto={t.nav.panel} />
            <Enlace a="/credito" icono="credito" texto={t.nav.credito} />
            <Enlace a="/mas" icono="mas" texto={t.nav.mas} />
          </>
        ) : (
          <>
            <Enlace a="/mi-dia" icono="dia" texto={t.nav.miDia} />
            <Enlace a="/cierre" icono="cierre" texto={t.nav.cierre} />
          </>
        )}
      </div>
    </nav>
  );
}

/** Aviso amarillo cuando queda poco espacio en el celular. */
export function AvisoDeEspacio() {
  const { bajo, sinEspacio } = useEspacio();
  if (!bajo) return null;
  return <Aviso tipo={sinEspacio ? 'error' : 'alerta'}>{sinEspacio ? t.comun.sinEspacio : t.comun.espacioBajo}</Aviso>;
}

/** Botón de la barra de arriba para cambiar de usuario. Está en todas las pantallas principales. */
function BotonSalir() {
  const { usuario, salir } = useSesion();
  return (
    <button type="button" onClick={salir} aria-label={t.mas.salirDe(usuario.nombre)}
      className="min-h-12 px-3 flex items-center gap-1 font-semibold rounded-lg active:brightness-75">
      <Icono nombre="salir" /><span>{t.mas.salirCorto}</span>
    </button>
  );
}

/** Estructura común de una pantalla: encabezado, contenido y barra inferior. */
export function Pantalla({ titulo, volver, derecha, children, sinBarra, apretada }: {
  titulo: string; volver?: boolean | (() => void); derecha?: ReactNode; children: ReactNode; sinBarra?: boolean;
  /** Menos espacio entre bloques: para la venta, que debe caber sin desplazarse. */
  apretada?: boolean;
}) {
  return (
    <div className="min-h-dvh max-w-md mx-auto flex flex-col">
      <Encabezado titulo={titulo} volver={volver} derecha={derecha ?? (!volver && !sinBarra ? <BotonSalir /> : undefined)} />
      <main className={`flex-1 p-3 flex flex-col ${apretada ? 'gap-2 pt-2' : 'gap-3'} ${sinBarra ? 'pb-6' : 'seguro-contenido'}`}>
        <AvisoDeEspacio />
        {children}
      </main>
      {!sinBarra && <BarraInferior />}
    </div>
  );
}
