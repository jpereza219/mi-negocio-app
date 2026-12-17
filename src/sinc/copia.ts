import type { Id } from '../dominio/tipos';
import { aBase64, cifrar, deBase64, descifrar } from './cifrado';
import { aTexto, deTexto } from './motor';
import type { AlmacenDeSinc, RegistrosEnTexto } from './tipos';

/**
 * Copia de seguridad: todo el negocio en un archivo, comprimido y cifrado con una contraseña que elige el dueño.
 * El archivo se guarda donde la persona quiera (Drive, OneDrive, WhatsApp, el celular). Sin la contraseña no se puede abrir.
 */
export const FORMATO_COPIA = 'caja-clara-copia';
const ITERACIONES = 210_000;

interface Archivo { formato: typeof FORMATO_COPIA; v: 1; sal: string; iteraciones: number; datos: string }
interface Contenido { negocioId: Id; nombre: string; creadoEn: string; registros: RegistrosEnTexto }

export class ErrorDeCopia extends Error {
  constructor(public clave: 'archivoInvalido' | 'contrasenaIncorrecta' | 'contrasenaCorta') { super(clave); }
}

export const contrasenaValida = (c: string) => c.length >= 6;

async function llaveDe(contrasena: string, sal: Uint8Array<ArrayBuffer>, iteraciones: number): Promise<string> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(contrasena), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteraciones }, base, 256);
  return aBase64(new Uint8Array(bits), true);
}

export async function crearCopia(almacen: AlmacenDeSinc, negocioId: Id, nombre: string, contrasena: string, ahora = new Date()): Promise<string> {
  if (!contrasenaValida(contrasena)) throw new ErrorDeCopia('contrasenaCorta');
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const contenido: Contenido = { negocioId, nombre, creadoEn: ahora.toISOString(), registros: await aTexto(await almacen.todo(negocioId)) };
  const archivo: Archivo = {
    formato: FORMATO_COPIA, v: 1, sal: aBase64(sal), iteraciones: ITERACIONES,
    datos: await cifrar(await llaveDe(contrasena, sal, ITERACIONES), contenido),
  };
  return JSON.stringify(archivo);
}

/** Lee el archivo y suma sus registros a este celular. Lo que ya está aquí y es más nuevo no se reemplaza. */
export async function restaurarCopia(almacen: AlmacenDeSinc, texto: string, contrasena: string): Promise<{ negocioId: Id; nombre: string; creadoEn: string }> {
  let archivo: Archivo;
  try { archivo = JSON.parse(texto); } catch { throw new ErrorDeCopia('archivoInvalido'); }
  if (archivo?.formato !== FORMATO_COPIA || typeof archivo.datos !== 'string' || typeof archivo.sal !== 'string') throw new ErrorDeCopia('archivoInvalido');
  let contenido: Contenido;
  try {
    contenido = (await descifrar(await llaveDe(contrasena, deBase64(archivo.sal), archivo.iteraciones || ITERACIONES), archivo.datos)) as Contenido;
  } catch { throw new ErrorDeCopia('contrasenaIncorrecta'); }
  if (!contenido?.negocioId || !contenido.registros) throw new ErrorDeCopia('archivoInvalido');
  await almacen.aplicar(contenido.negocioId, deTexto(contenido.registros));
  return { negocioId: contenido.negocioId, nombre: contenido.nombre, creadoEn: contenido.creadoEn };
}

/** Fecha de la última copia hecha en este celular (solo vive aquí). */
const claveUltima = (negocioId: Id) => `copia:${negocioId}`;
export const ultimaCopia = (negocioId: Id): string | undefined => localStorage.getItem(claveUltima(negocioId)) ?? undefined;
export const anotarCopia = (negocioId: Id, ahora = new Date()) => localStorage.setItem(claveUltima(negocioId), ahora.toISOString());

/** Hay que recordar la copia: el negocio tiene más de 7 días y nunca se hizo una, o la última tiene más de 7 días. */
export function copiaVencida(negocioCreadoEn: string, ultima: string | undefined, ahora = new Date()): boolean {
  const semana = 7 * 24 * 3600 * 1000;
  return ahora.getTime() - new Date(ultima ?? negocioCreadoEn).getTime() > semana;
}
