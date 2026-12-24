import type { ReactNode } from 'react';
import { Icono, type NombreIcono } from './Icono';

/** Grupo de botones cuadrados, tres por fila: muchas opciones a la vista sin desplazarse. */
export function Mosaico({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: ReactNode }) {
  return (
    <section aria-label={titulo}>
      <h2 className="font-bold mb-1.5">{titulo}{ayuda && <span className="block text-sm font-normal text-slate-700">{ayuda}</span>}</h2>
      <div className="grid grid-cols-3 gap-2">{children}</div>
    </section>
  );
}

export function Cuadro({ icono, texto, onClick }: { icono: NombreIcono; texto: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="relieve min-h-[5.25rem] px-1 py-2 rounded-xl bg-superficie border border-slate-300 text-[0.85rem] font-semibold leading-tight
        flex flex-col items-center justify-start gap-1.5 text-center active:bg-slate-100">
      <span className="rounded-full bg-blue-50 text-enlace p-1.5"><Icono nombre={icono} className="size-6" /></span>
      <span className="max-w-full break-words">{texto}</span>
    </button>
  );
}

/** Logotipo de la app: el toldo y las barras del ícono. */
export function Logo({ className = 'size-16' }: { className?: string }) {
  return <img src={`${import.meta.env.BASE_URL}icono.svg`} alt="" className={className} />;
}
