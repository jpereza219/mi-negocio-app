import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { repo } from '../../datos';
import { filtrarSugerencias } from '../../dominio/sugerencias';
import { reducirImagen } from '../imagen';
import { useEspacioBajo } from '../espacio';
import { vibrar } from '../vibrar';
import { t } from '../../textos/es';
import { Icono, type NombreIcono } from './Icono';

type Variante = 'primario' | 'secundario' | 'peligro' | 'exito' | 'plano';
const ESTILOS: Record<Variante, string> = {
  primario: 'relieve [--relieve:var(--acento-hondo)] bg-blue-700 text-white active:brightness-90',
  exito: 'relieve [--relieve:#14532d] bg-green-700 text-white active:brightness-90',
  peligro: 'relieve [--relieve:#7f1d1d] bg-red-700 text-white active:brightness-90',
  secundario: 'relieve bg-superficie text-slate-900 border-2 border-slate-400 active:bg-slate-200',
  plano: 'bg-transparent text-enlace underline active:bg-slate-200',
};

interface PropsBoton extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  icono?: NombreIcono;
  ancho?: boolean;
}

/** Botón de al menos 48 px de alto, con ícono y texto. */
export function Boton({ variante = 'primario', icono, ancho = true, className = '', children, onClick, ...resto }: PropsBoton) {
  // Mientras una acción se está guardando, un segundo toque no la repite.
  const guardando = useRef(false);
  const alTocar = (e: MouseEvent<HTMLButtonElement>) => {
    if (guardando.current) return;
    const r = onClick?.(e) as unknown;
    if (r instanceof Promise) { guardando.current = true; void r.catch(() => undefined).finally(() => { guardando.current = false; }); }
  };
  return (
    <button type="button" {...resto} onClick={alTocar}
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
  tipo?: 'text' | 'tel' | 'date' | 'password';
  /** La etiqueta solo la leen los lectores de pantalla; se ve como texto de ayuda dentro del campo. */
  etiquetaOculta?: boolean;
  maximo?: number;
  /** Valores usados antes. Se muestran como botones para no tener que escribir. */
  sugerencias?: string[];
  onSugerencia?: (v: string) => void;
}

export function Campo({ etiqueta, valor, onCambio, ayuda, opcional, tipo = 'text', maximo, sugerencias, onSugerencia, etiquetaOculta }: PropsCampo) {
  const id = useId();
  // Pocas sugerencias a la vista; el resto, con "Ver más" o escribiendo para filtrar.
  const [todas, setTodas] = useState(false);
  const posibles = sugerencias ? filtrarSugerencias(sugerencias, valor, 30) : [];
  const limite = todas ? 30 : valor.trim() ? 6 : 4;
  const visibles = posibles.slice(0, limite);
  return (
    <div>
      <label htmlFor={id} className={etiquetaOculta ? 'sr-only' : 'block font-semibold mb-1'}>
        {etiqueta}{opcional && <span className="font-normal text-slate-600"> ({t.comun.opcional})</span>}
      </label>
      <input id={id} type={tipo} value={valor} maxLength={maximo} onChange={(e) => onCambio(e.target.value)}
        placeholder={etiquetaOculta ? etiqueta : undefined}
        aria-describedby={ayuda ? `${id}-a` : undefined} autoComplete="off"
        className="w-full min-h-12 px-3 rounded-xl border-2 border-slate-400 bg-superficie" />
      {ayuda && <p id={`${id}-a`} className="text-sm text-slate-600 mt-1">{ayuda}</p>}
      {visibles.length > 0 && (
        <div role="group" aria-label={t.comun.usadosAntes} className="flex flex-wrap gap-2 mt-2">
          {visibles.map((s) => (
            <button key={s} type="button" onClick={() => (onSugerencia ?? onCambio)(s)}
              className="relieve min-h-12 px-3 rounded-full border-2 border-slate-400 bg-superficie font-semibold text-left break-words">{s}</button>
          ))}
          {posibles.length > visibles.length && (
            <button type="button" onClick={() => setTodas(true)}
              className="min-h-12 px-3 rounded-full text-enlace underline font-semibold">{t.comun.verMas(posibles.length - visibles.length)}</button>
          )}
        </div>
      )}
    </div>
  );
}

/** "2 servicios" en dos líneas: el número grande y la unidad pequeña. Los montos ("L 100") van en una. */
function Pildora({ texto }: { texto: string }) {
  const partes = texto.match(/^([\d.,/½¼¾]+) (.+)$/);
  if (!partes) return <span className="text-[0.95rem] whitespace-nowrap">{texto}</span>;
  return (
    <>
      <span className="text-[1.05rem]">{partes[1]}{' '}</span>
      <span className="text-[0.7rem] font-semibold whitespace-nowrap">{partes[2]}</span>
    </>
  );
}

/** Botones de valores frecuentes: un toque llena el campo. */
export function ValoresRapidos({ etiqueta, valores, onElegir }: { etiqueta: string; valores: { clave: string; texto: string }[]; onElegir: (clave: string) => void }) {
  if (valores.length === 0) return null;
  return (
    // Píldoras azules con la unidad o la "L": se distinguen de las teclas grises de números.
    <div role="group" aria-label={etiqueta} className="grid grid-cols-4 gap-2">
      {valores.map((v) => (
        <button key={v.clave} type="button" onClick={() => onElegir(v.clave)}
          className="min-h-12 px-0.5 rounded-full border-2 border-blue-700 bg-blue-50 text-enlace font-bold tabular-nums leading-none overflow-hidden
            flex flex-col items-center justify-center text-center active:brightness-90">
          <Pildora texto={v.texto} />
        </button>
      ))}
    </div>
  );
}

/** Aviso breve de que algo se guardó. Queda sobre la barra inferior y se quita solo. */
/** Aviso verde que se cierra solo. Con `accion`, muestra un botón (por ejemplo, enviar el recibo) y dura más. */
export function AvisoFlotante({ texto, onCerrar, accion }: {
  texto: string; onCerrar: () => void; accion?: { texto: string; icono?: NombreIcono; onClick: () => void };
}) {
  const cerrar = useRef(onCerrar);
  cerrar.current = onCerrar;
  useEffect(() => {
    if (!texto) return;
    vibrar([15, 60, 25]);
    const reloj = setTimeout(() => cerrar.current(), accion ? 9000 : 4000);
    return () => clearTimeout(reloj);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto]);
  if (!texto) return null;
  return (
    <div role="status" className="sube fixed inset-x-0 seguro-aviso z-30 px-3 pointer-events-none">
      <div className="max-w-md mx-auto flex items-center gap-2 rounded-2xl bg-green-700 text-white font-semibold p-3 shadow-lg">
        <Icono nombre="ok" className="size-7" /><span className="min-w-0 flex-1">{texto}</span>
        {accion && (
          <button type="button" onClick={accion.onClick}
            className="pointer-events-auto relieve [--relieve:#14532d] min-h-12 px-3 rounded-xl bg-white text-green-900 font-bold flex items-center gap-1 shrink-0">
            {accion.icono && <Icono nombre={accion.icono} className="size-5" />}{accion.texto}
          </button>
        )}
      </div>
    </div>
  );
}

export function Selector<T extends string>({ etiqueta, valor, onCambio, opciones, oculta }: {
  etiqueta: string; valor: T; onCambio: (v: T) => void; opciones: { valor: T; texto: string }[]; oculta?: boolean;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={oculta ? 'sr-only' : 'block font-semibold mb-1'}>{etiqueta}</label>
      <select id={id} value={valor} onChange={(e) => onCambio(e.target.value as T)}
        className="w-full min-h-12 px-3 rounded-xl border-2 border-slate-400 bg-superficie">
        {opciones.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
      </select>
    </div>
  );
}

/** Grupo de opciones excluyentes como botones grandes. La elegida lleva marca y borde, no solo color. */
export function Opciones<T extends string>({ etiqueta, valor, onCambio, opciones, columnas = 2, oculta }: {
  etiqueta: string; valor: T; onCambio: (v: T) => void; columnas?: 1 | 2 | 3 | 4; oculta?: boolean;
  opciones: { valor: T; texto: string; icono?: NombreIcono }[];
}) {
  // En 3 o 4 columnas: ícono arriba y sin palomita (el relleno ya marca la elegida).
  const angosta = columnas >= 3;
  const cols = columnas === 1 ? 'grid-cols-1' : columnas === 3 ? 'grid-cols-3' : columnas === 4 ? 'grid-cols-4' : 'grid-cols-2';
  return (
    <fieldset>
      <legend className={oculta ? 'sr-only' : 'font-semibold mb-1'}>{etiqueta}</legend>
      <div className={`grid gap-2 ${cols}`}>
        {opciones.map((o) => {
          const elegida = o.valor === valor;
          return (
            <button key={o.valor} type="button" aria-pressed={elegida} onClick={() => onCambio(o.valor)}
              className={`min-h-12 rounded-xl border-2 font-semibold flex items-center justify-center gap-1 text-center leading-tight ${angosta ? 'flex-col py-1 px-1 text-[0.85rem]' : 'py-1.5 px-2'}
                ${elegida ? 'bg-blue-700 border-blue-700 text-white' : 'relieve bg-superficie border-slate-400 text-slate-900'}`}>
              {elegida && !angosta && !o.icono && <Icono nombre="ok" className="size-5" />}
              {o.icono && <Icono nombre={o.icono} className="size-5" />}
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
    ? <button type="button" onClick={onClick} className={`${clase} relieve active:bg-slate-100`}>{contenido}</button>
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

/** Foto opcional: se puede tomar con la cámara o elegir una imagen guardada. Devuelve el archivo. */
export function CampoFoto({ etiqueta, archivo, onCambio }: { etiqueta: string; archivo?: Blob; onCambio: (b?: Blob) => void }) {
  const id = useId();
  const url = useUrlDeBlob(archivo);
  const espacioBajo = useEspacioBajo();
  const [error, setError] = useState(false);
  const clase = `relieve flex-1 min-h-12 px-2 rounded-xl border-2 border-slate-400 bg-superficie font-semibold leading-tight text-center
    flex items-center justify-center gap-2 cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-amber-500`;
  const alElegir = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; setError(false); if (f) void reducirImagen(f).then(onCambio, () => setError(true)); e.target.value = ''; };
  return (
    <div>
      <p className="font-semibold mb-1">{etiqueta} <span className="font-normal text-slate-600">({t.comun.opcional})</span></p>
      {url && <img src={url} alt={etiqueta} className="max-h-40 rounded-xl border border-slate-300 mb-2" />}
      {espacioBajo && !archivo ? <Aviso tipo="info">{t.comun.fotoSinEspacio}</Aviso> : (
      <div className="flex gap-2">
        <label htmlFor={`${id}-c`} className={clase}>
          <Icono nombre="foto" />{t.comun.tomarFoto}
          <input id={`${id}-c`} type="file" accept="image/*" capture="environment" className="sr-only" onChange={alElegir} />
        </label>
        <label htmlFor={`${id}-g`} className={clase}>
          <Icono nombre="imagen" />{t.comun.elegirImagen}
          <input id={`${id}-g`} type="file" accept="image/*" className="sr-only" onChange={alElegir} />
        </label>
      </div>
      )}
      {error && <Aviso tipo="error">{t.comun.fotoNoSirve}</Aviso>}
      {archivo && <Boton variante="plano" ancho={false} className="px-0" onClick={() => onCambio(undefined)}>{t.comun.quitarFoto}</Boton>}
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

/** Botón que abre el selector de archivos del celular (Drive, descargas, WhatsApp…). */
export function BotonArchivo({ texto, icono = 'archivo', accept, onArchivo, variante = 'primario' }: {
  texto: string; icono?: NombreIcono; accept?: string; onArchivo: (archivo: File) => void; variante?: 'primario' | 'secundario';
}) {
  return (
    <label className={`min-h-12 px-4 py-2 rounded-xl font-semibold flex items-center justify-center gap-2 cursor-pointer text-center
      has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-amber-500 ${ESTILOS[variante]}`}>
      <Icono nombre={icono} />{texto}
      <input type="file" accept={accept} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onArchivo(f); e.target.value = ''; }} />
    </label>
  );
}
