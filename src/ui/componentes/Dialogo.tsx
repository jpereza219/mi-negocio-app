import { useEffect, useId, useRef, type ReactNode } from 'react';
import { t } from '../../textos/es';
import { Aviso, Boton } from './base';

/** Ventana sobre la pantalla. Se cierra con "Cancelar" o con la tecla Escape. */
export function Dialogo({ titulo, onCerrar, children, completa }: { titulo: string; onCerrar: () => void; children: ReactNode; completa?: boolean }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [onCerrar]);
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center">
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}
        className={`bg-slate-50 w-full max-w-md overflow-y-auto p-4 flex flex-col gap-3 outline-none
          ${completa ? 'h-full' : 'max-h-[94dvh] rounded-t-3xl sm:rounded-3xl'}`}>
        <h2 id={id} className="text-xl font-bold">{titulo}</h2>
        {children}
      </div>
    </div>
  );
}

/** Resumen antes de guardar: toda acción que guarda dinero o inventario pide confirmar. */
export function Confirmacion({ titulo, children, onConfirmar, onCancelar, textoConfirmar = t.comun.confirmar, error, ocupado, variante = 'primario' }: {
  titulo: string; children: ReactNode; onConfirmar: () => void; onCancelar: () => void;
  textoConfirmar?: string; error?: string; ocupado?: boolean; variante?: 'primario' | 'peligro';
}) {
  return (
    <Dialogo titulo={titulo} onCerrar={onCancelar}>
      <div className="bg-superficie rounded-2xl border border-slate-300 px-4 py-2 divide-y divide-slate-200">{children}</div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Boton icono="ok" variante={variante} disabled={ocupado} onClick={onConfirmar}>{textoConfirmar}</Boton>
      <Boton variante="secundario" onClick={onCancelar}>{t.comun.cancelar}</Boton>
    </Dialogo>
  );
}
