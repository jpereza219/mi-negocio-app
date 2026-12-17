import { aBase64, canalDe, cifrar, deBase64, descifrar, llaveValida, nuevaLlave } from './cifrado';
import { TABLAS_ENVIADAS, type AlmacenDeSinc, type EstadoSinc, type Mensaje, type Puente, type Registros, type RegistrosEnTexto } from './tipos';
import type { Id, Negocio } from '../dominio/tipos';

/** El servidor borra los mensajes a los 7 días. Con medio día de margen se pide una copia completa. */
export const DIAS_EN_SERVIDOR = 7;
const LIMITE_SIN_CONEXION = (DIAS_EN_SERVIDOR - 0.5) * 24 * 3600 * 1000;
/** Tamaño máximo de un mensaje antes de comprimir y cifrar (en letras). El servidor acepta hasta 1,000,000 ya cifrado. */
const MAX_MENSAJE = 450_000;

export class ErrorDeSinc extends Error {
  constructor(public clave: 'codigoInvalido' | 'sinDatos' | 'sinConexion' | 'servidor') { super(clave); }
}

type Foto = { __foto: string; tipo: string };
const esFoto = (v: unknown): v is Foto => !!v && typeof v === 'object' && '__foto' in v;

/** Convierte las fotos a texto para poder enviarlas dentro del mensaje. */
export async function aTexto(registros: Registros): Promise<RegistrosEnTexto> {
  const salida: RegistrosEnTexto = {};
  for (const n of TABLAS_ENVIADAS) {
    const lista = registros[n];
    if (!lista?.length) continue;
    salida[n] = await Promise.all(lista.map(async ({ r, t, b }) => {
      const copia: Record<string, unknown> = { ...r };
      for (const [k, v] of Object.entries(copia)) {
        if (v instanceof Blob) copia[k] = { __foto: aBase64(new Uint8Array(await v.arrayBuffer())), tipo: v.type } satisfies Foto;
      }
      return b === undefined ? { r: copia, t } : { r: copia, t, b };
    }));
  }
  return salida;
}
export function deTexto(registros: RegistrosEnTexto): Registros {
  const salida: Record<string, unknown> = {};
  for (const n of TABLAS_ENVIADAS) {
    const lista = registros[n];
    if (!Array.isArray(lista)) continue;
    salida[n] = lista.filter((x) => x && typeof x.t === 'number' && x.r && typeof (x.r as { id?: unknown }).id === 'string').map(({ r, t, b }) => {
      const copia: Record<string, unknown> = { ...(r as object) };
      for (const [k, v] of Object.entries(copia)) if (esFoto(v)) copia[k] = new Blob([deBase64(v.__foto)], { type: v.tipo });
      return typeof b === 'number' ? { r: copia, t, b } : { r: copia, t };
    });
  }
  return salida as Registros;
}

/** Parte los registros en mensajes que no pasen del tamaño máximo. Un registro más grande que el máximo no se envía. */
function enPartes(registros: RegistrosEnTexto): RegistrosEnTexto[] {
  const partes: RegistrosEnTexto[] = [];
  let actual: RegistrosEnTexto = {}, peso = 0;
  for (const n of TABLAS_ENVIADAS) {
    for (const x of registros[n] ?? []) {
      const p = JSON.stringify(x).length;
      if (p > MAX_MENSAJE * 1.4) continue;
      if (peso && peso + p > MAX_MENSAJE) { partes.push(actual); actual = {}; peso = 0; }
      (actual[n] ??= []).push(x);
      peso += p;
    }
  }
  if (peso) partes.push(actual);
  return partes;
}

async function enviarRegistros(puente: Puente, e: EstadoSinc, tipo: 'cambios' | 'copia', registros: Registros) {
  for (const parte of enPartes(await aTexto(registros))) {
    await puente.enviar(e.canal, await cifrar(e.llave, { v: 1, de: e.dispositivo, tipo, registros: parte } satisfies Mensaje));
  }
}

/** Sube una copia completa del negocio. Sirve 7 días: con ella se conecta un celular nuevo o se pone al día uno atrasado. */
export async function subirCopia(almacen: AlmacenDeSinc, puente: Puente, e: EstadoSinc) {
  await enviarRegistros(puente, e, 'copia', await almacen.todo(e.negocioId));
}

/** El dueño activa la conexión: se crea la llave en este celular y se sube la primera copia. Devuelve el código de invitación. */
export async function activar(almacen: AlmacenDeSinc, puente: Puente, negocioId: Id): Promise<string> {
  const previo = await almacen.leerSinc(negocioId);
  if (previo) return previo.llave;
  const llave = nuevaLlave();
  const e: EstadoSinc = { negocioId, llave, canal: await canalDe(llave), dispositivo: crypto.randomUUID(), cursor: 0 };
  await subirCopia(almacen, puente, e);
  await almacen.guardarSinc({ ...e, ultimaVez: new Date().toISOString() });
  return llave;
}

/** Recibe todo lo nuevo del buzón y lo aplica. Devuelve el estado con el cursor avanzado y si otro celular pidió una copia. */
async function recibir(almacen: AlmacenDeSinc, puente: Puente, e: EstadoSinc, negocioId?: Id) {
  let cursor = e.cursor, pidieronCopia = false, leidos = 0, cambiados = 0;
  let negocio: Negocio | undefined;
  for (let hayMas = true; hayMas;) {
    const lote = await puente.recibir(e.canal, cursor);
    for (const m of lote.mensajes) {
      cursor = Math.max(cursor, m.id);
      let mensaje: Mensaje;
      try { mensaje = await descifrar(e.llave, m.datos) as Mensaje; } catch { continue; } // No es de este negocio o llegó dañado.
      leidos++;
      if (mensaje.de === e.dispositivo) continue;
      if (mensaje.tipo === 'pedirCopia') { pidieronCopia = true; continue; }
      if (!mensaje.registros) continue;
      const registros = deTexto(mensaje.registros);
      negocio ??= registros.negocios?.[0]?.r;
      const id = negocioId ?? negocio?.id;
      if (id) cambiados += await almacen.aplicar(id, registros);
    }
    hayMas = lote.hayMas && lote.mensajes.length > 0;
  }
  return { cursor, pidieronCopia, leidos, cambiados, negocio };
}

/** Un celular nuevo se une con el código de invitación: baja la copia del negocio y queda conectado. */
export async function unirse(almacen: AlmacenDeSinc, puente: Puente, codigo: string): Promise<Negocio> {
  const llave = codigoDe(codigo);
  const usuarioId = usuarioDe(codigo);
  if (!llave) throw new ErrorDeSinc('codigoInvalido');
  const e: EstadoSinc = { negocioId: '', llave, canal: await canalDe(llave), dispositivo: crypto.randomUUID(), cursor: 0, usuarioId };
  // Primera pasada sin guardar nada: solo para saber de qué negocio es el código.
  const visto = await recibir({ ...almacen, aplicar: async () => 0 } as AlmacenDeSinc, puente, e);
  if (!visto.negocio) throw new ErrorDeSinc(visto.leidos ? 'sinDatos' : 'codigoInvalido');
  const negocioId = visto.negocio.id;
  const previo = await almacen.leerSinc(negocioId);
  if (previo) { // Este celular ya estaba conectado a ese negocio.
    if (previo.usuarioId !== usuarioId) await almacen.guardarSinc({ ...previo, usuarioId });
    return visto.negocio;
  }
  await almacen.guardarSinc({ ...e, negocioId });
  const { cursor } = await recibir(almacen, puente, { ...e, negocioId }, negocioId);
  await almacen.guardarSinc({ ...e, negocioId, cursor, ultimaVez: new Date().toISOString() });
  return visto.negocio;
}

/** Acepta el código solo o el enlace completo de invitación. */
export function codigoDe(textoPegado: string): string | null {
  return textoPegado.trim().split(/[/\s=?&#]/).find(llaveValida) ?? null;
}

/** Invitación de vendedor: el enlace termina en /v/<id del usuario>. */
export function usuarioDe(textoPegado: string): string | undefined {
  return textoPegado.match(/\/v\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i)?.[1];
}

/**
 * Envía lo pendiente y recibe lo nuevo. Se puede llamar las veces que haga falta:
 * repetir un envío o recibir dos veces lo mismo no duplica nada.
 */
export async function sincronizar(almacen: AlmacenDeSinc, puente: Puente, negocioId: Id, ahora = new Date()): Promise<{ enviados: number; recibidos: number }> {
  const e = await almacen.leerSinc(negocioId);
  if (!e) return { enviados: 0, recibidos: 0 };
  try {
    const atrasado = !!e.ultimaVez && ahora.getTime() - new Date(e.ultimaVez).getTime() > LIMITE_SIN_CONEXION;
    const pendientes = await almacen.pendientes(negocioId);
    for (const p of pendientes) await enviarRegistros(puente, e, 'cambios', p.registros);
    await almacen.quitarPendientes(pendientes.map((p) => p.n));

    const { cursor, pidieronCopia, cambiados } = await recibir(almacen, puente, e, negocioId);
    if (atrasado) {
      // Estuvo sin conexión más tiempo del que el servidor guarda: pide una copia a los demás y sube la suya.
      await puente.enviar(e.canal, await cifrar(e.llave, { v: 1, de: e.dispositivo, tipo: 'pedirCopia' } satisfies Mensaje));
    }
    if (atrasado || pidieronCopia) await subirCopia(almacen, puente, e);
    await almacen.guardarSinc({ ...e, cursor, ultimaVez: ahora.toISOString(), error: undefined });
    return { enviados: pendientes.length, recibidos: cambiados };
  } catch (error) {
    const clave = error instanceof ErrorDeSinc ? error.clave : 'sinConexion';
    await almacen.guardarSinc({ ...(await almacen.leerSinc(negocioId) ?? e), error: clave === 'servidor' ? 'servidor' : 'sinConexion' });
    throw error instanceof ErrorDeSinc ? error : new ErrorDeSinc('sinConexion');
  }
}
