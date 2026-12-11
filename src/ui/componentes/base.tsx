import { useEffect, useId, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { repo } from '../../datos';
import { t } from '../../textos/es';
import { Icono, type NombreIcono } from './Icono';

type Variante = 'primario' | 'secundario' | 'peligro' | 'exito' | 'plano';
const ESTILOS: Record<Variante, string> = {
  primario: 'bg-blue-700 text-white active:brightness-90',
  exito: 'bg-green-700 text-white active:brightness-90',
  peligro: 'bg-red-700 text-white active:brightness-90',
  secundario: 'bg-superficie text-slate-900 border-2 border-slate-400 active:bg-slate-200',
  plano: 'bg-transparent text-enlace underline active:bg-slate-200',
};

interface PropsBoton extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  icono?: NombreIcono;
  ancho?: boolean;
}

/** Botón de al menos 48 px de alto, con ícono y texto. */
export function Boton({ variante = 'primario', icono, ancho = true, className = '', children, ...resto }: PropsBoton) {
  return (
    <button type="button" {...resto}
      className={`min-h-12 px-4 py-2 rounded-xl font-semibold text-base flex items-center justify-center gap-2 text-center
        disabled:opacity-50 ${ancho ? 'w-full' : ''} ${ESTILOS[variante]} ${className}`}>
      {icono && <Icono nombre={icono} />}
      <span>{children}</span>
    </button>
  );
}

type TipoAviso = 'error' | 'exito' | 'alerta' | 'info';
const AVISOS: Record<TipoAviso, { clase: string; icono: NombreIcono }> = {
  error: { clase: 'bg-red-50 border-red-700 text-red-900', icono: 'error' },
  alerta: { clase: 'bg-red-50 border-red-700 text-red-900', icono: 'alerta' },
  exito: { clase: 'bg-green-50 border-green-700 text-green-900', icono: 'ok' },
  info: { clase: 'bg-superficie border-slate-400 text-slate-900', icono: 'info' },
};

/** Mensaje con ícono y texto: el color nunca es la única señal. */
export function Aviso({ tipo, children }: { tipo: TipoAviso; children: ReactNode }) {
  const a = AVISOS[tipo];
  return (
    <div role={tipo === 'error' || tipo === 'alerta' ? 'alert' : 'status'}
      className={`flex items-start gap-2 border-2 rounded-xl p-3 font-medium ${a.clase}`}>
      <Icono nombre={a.icono} className="size-6 mt-0.5" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`bg-superficie rounded-2xl border border-slate-300 p-4 ${className}`}>{children}</section>;
}

export function Titulo({ children }: { children: ReactNode }) {
  return <h2 className="text-lg font-bold mb-2">{children}</h2>;
}

/** Fila de etiqueta y valor, para resúmenes. */
export function Fila({ etiqueta, valor, fuerte, tono }: { etiqueta: ReactNode; valor: ReactNode; fuerte?: boolean; tono?: 'verde' | 'rojo' }) {
  const color = tono === 'verde' ? 'text-green-800' : tono === 'rojo' ? 'text-red-800' : '';
  // Los montos y cantidades cortos no se parten en dos líneas.
  const corto = typeof valor === 'number' || (typeof valor === 'string' && valor.length <= 18) ? 'whitespace-nowrap' : '';
  return (
    <div className={`flex justify-between gap-3 py-1.5 ${fuerte ? 'font-bold text-lg' : ''}`}>
      <span className="text-slate-700">{etiqueta}</span>
      <span className={`text-right font-semibold tabular-nums ${color} ${corto}`}>{valor}</span>
    </div>
  );
}

interface PropsCampo {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  ayuda?: string;
  opcional?: boolean;
  tipo?: 'text' | 'tel' | 'date';
  maximo?: number;
}

export function Campo({ etiqueta, valor, onCambio, ayuda, opcional, tipo = 'text', maximo }: PropsCampo) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block font-semibold mb-1">
        {etiqueta}{opcional && <span className="font-normal text-slate-600"> ({t.comun.opcional})</span>}
      </label>
      <input id={id} type={tipo} value={valor} maxLength={maximo} onChange={(e) => onCambio(e.target.value)}
        aria-describedby={ayuda ? `${id}-a` : undefined} autoComplete="off"
        className="w-full min-h-12 px-3 rounded-xl border-2 border-slate-400 bg-superficie" />
      {ayuda && <p id={`${id}-a`} className="text-sm text-slate-600 mt-1">{ayuda}</p>}
    </div>
  );
}

export function Selector<T extends string>({ etiqueta, valor, onCambio, opciones }: {
  etiqueta: string; valor: T; onCambio: (v: T) => void; opciones: { valor: T; texto: string }[];
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block font-semibold mb-1">{etiqueta}</label>
      <select id={id} value={valor} onChange={(e) => onCambio(e.target.value as T)}
        className="w-full min-h-12 px-3 rounded-xl border-2 border-slate-400 bg-superficie">
        {opciones.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
      </select>
    </div>
  );
}

/** Grupo de opciones excluyentes como botones grandes. La elegida lleva marca y borde, no solo color. */
export function Opciones<T extends string>({ etiqueta, valor, onCambio, opciones, columnas = 2, oculta }: {
  etiqueta: string; valor: T; onCambio: (v: T) => void; columnas?: 1 | 2 | 3; oculta?: boolean;
  opciones: { valor: T; texto: string; icono?: NombreIcono }[];
}) {
  const cols = columnas === 1 ? 'grid-cols-1' : columnas === 3 ? 'grid-cols-3' : 'grid-cols-2';
  return (
    <fieldset>
      <legend className={oculta ? 'sr-only' : 'font-semibold mb-1'}>{etiqueta}</legend>
      <div className={`grid gap-2 ${cols}`}>
        {opciones.map((o) => {
          const elegida = o.valor === valor;
          return (
            <button key={o.valor} type="button" aria-pressed={elegida} onClick={() => onCambio(o.valor)}
              className={`min-h-12 px-2 py-1.5 rounded-xl border-2 font-semibold flex items-center justify-center gap-1.5 text-center leading-tight
                ${elegida ? 'bg-blue-700 border-blue-700 text-white' : 'bg-superficie border-slate-400 text-slate-900'}`}>
              {elegida ? <Icono nombre="ok" className="size-5" /> : o.icono && <Icono nombre={o.icono} className="size-5" />}
              <span className="min-w-0 break-words">{o.texto}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Elemento de lista que lleva a otra pantalla o abre un detalle. */
export function ElementoLista({ titulo, detalle, derecha, onClick, icono }: {
  titulo: ReactNode; detalle?: ReactNode; derecha?: ReactNode; onClick?: () => void; icono?: NombreIcono;
}) {
  const contenido = (
    <>
      {icono && <Icono nombre={icono} className="size-6 text-enlace" />}
      <span className="min-w-0 flex-1 text-left">
        <span className="block font-semibold break-words">{titulo}</span>
        {detalle && <span className="block text-sm text-slate-700 break-words">{detalle}</span>}
      </span>
      {derecha && <span className="text-right font-semibold tabular-nums shrink-0">{derecha}</span>}
      {onClick && <Icono nombre="siguiente" className="size-5 text-slate-500" />}
    </>
  );
  const clase = 'w-full min-h-14 flex items-center gap-3 px-4 py-2 bg-superficie border border-slate-300 rounded-xl';
  return onClick
    ? <button type="button" onClick={onClick} className={`${clase} active:bg-slate-100`}>{contenido}</button>
    : <div className={clase}>{contenido}</div>;
}

export function Etiqueta({ tono, icono, children }: { tono: 'verde' | 'rojo' | 'gris'; icono?: NombreIcono; children: ReactNode }) {
  const clase = tono === 'verde' ? 'bg-green-100 text-green-900 border-green-700'
    : tono === 'rojo' ? 'bg-red-100 text-red-900 border-red-700' : 'bg-slate-100 text-slate-800 border-slate-500';
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-sm font-semibold ${clase}`}>
      {icono && <Icono nombre={icono} className="size-4" />}{children}
    </span>
  );
}

/** Elegir o tomar una foto opcional. Devuelve el archivo. */
export function CampoFoto({ etiqueta, archivo, onCambio }: { etiqueta: string; archivo?: Blob; onCambio: (b?: Blob) => void }) {
  const id = useId();
  const url = useUrlDeBlob(archivo);
  return (
    <div>
      <p className="font-semibold mb-1">{etiqueta} <span className="font-normal text-slate-600">({t.comun.opcional})</span></p>
      {url && <img src={url} alt={etiqueta} className="max-h-40 rounded-xl border border-slate-300 mb-2" />}
      <div className="flex gap-2">
        <label htmlFor={id} className="flex-1 min-h-12 px-4 rounded-xl border-2 border-slate-400 bg-superficie font-semibold
          flex items-center justify-center gap-2 cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-amber-500">
          <Icono nombre="foto" />{archivo ? t.comun.cambiarFoto : t.comun.agregarFoto}
          <input id={id} type="file" accept="image/*" className="sr-only"
            onChange={(e) => { onCambio(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {archivo && <Boton variante="secundario" ancho={false} onClick={() => onCambio(undefined)}>{t.comun.quitarFoto}</Boton>}
      </div>
    </div>
  );
}

export function useUrlDeBlob(blob?: Blob): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) { setUrl(undefined); return; }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

/** Muestra una imagen guardada (recibo, comprobante, QR). */
export function ImagenAdjunta({ id, alt, className = 'max-h-64 rounded-xl border border-slate-300' }: { id?: string; alt: string; className?: string }) {
  const [blob, setBlob] = useState<Blob>();
  useEffect(() => {
    let vigente = true;
    setBlob(undefined);
    if (id) void repo.obtener('adjuntos', id).then((a) => { if (vigente) setBlob(a?.blob); });
    return () => { vigente = false; };
  }, [id]);
  const url = useUrlDeBlob(blob);
  return url ? <img src={url} alt={alt} className={className} /> : null;
}
