import { URL_WEB } from '../config';
import { almacen, repo } from '../datos';
import type { Id, Negocio } from '../dominio/tipos';
import { activar, sincronizar, subirCopia, unirse, usuarioDe } from './motor';
import { PuenteHttp } from './puente';

/** Servidor puente publicado (carpeta puente/). Solo recibe texto cifrado. */
const PUENTE_PUBLICADO = 'https://mi-negocio-puente.mi-negocio-puente.workers.dev';
/** Dirección del servidor puente. VITE_PUENTE_URL permite usar otro, por ejemplo uno local al desarrollar. */
export const URL_PUENTE = ((import.meta.env.VITE_PUENTE_URL as string | undefined) || PUENTE_PUBLICADO).trim();
export const hayPuente = URL_PUENTE !== '';
const puente = new PuenteHttp(URL_PUENTE);

let enCurso: Promise<void> | null = null;
let repetir = false;

/** Envía y recibe los cambios de todos los negocios conectados en este celular. Nunca corre dos veces a la vez. */
export function ponerAlDia(): Promise<void> {
  if (!hayPuente) return Promise.resolve();
  if (enCurso) { repetir = true; return enCurso; }
  enCurso = (async () => {
    do {
      repetir = false;
      for (const e of await almacen.listarSinc()) await sincronizar(almacen, puente, e.negocioId).catch(() => undefined);
    } while (repetir);
  })().finally(() => { enCurso = null; });
  return enCurso;
}

/** Se pone al día sola: al abrir la app, al guardar algo, al volver la red, al volver a la app y cada medio minuto. */
export function iniciarConexion() {
  if (!hayPuente) return;
  let reloj: ReturnType<typeof setTimeout> | undefined;
  almacen.alGuardar = () => { clearTimeout(reloj); reloj = setTimeout(() => void ponerAlDia(), 1500); };
  window.addEventListener('online', () => void ponerAlDia());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void ponerAlDia(); });
  setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine) void ponerAlDia(); }, 30_000);
  void ponerAlDia();
}

/** Enlace de invitación para otro celular. Sube una copia completa del negocio, que el servidor guarda 7 días. */
/**
 * Enlace de invitación para otro celular. Sube una copia completa del negocio, que el servidor guarda 7 días.
 * Con `usuarioId` es la invitación de un vendedor: en ese celular solo podrá entrar él.
 */
export async function invitar(negocioId: Id, usuarioId?: Id): Promise<{ codigo: string; enlace: string; ruta: string }> {
  const previo = await almacen.leerSinc(negocioId);
  const codigo = previo?.llave ?? await activar(almacen, puente, negocioId);
  if (previo) { await sincronizar(almacen, puente, negocioId); await subirCopia(almacen, puente, previo); }
  const ruta = `unir/${codigo}${usuarioId ? `/v/${usuarioId}` : ''}`;
  return { codigo, ruta, enlace: `${URL_WEB}#/${ruta}` };
}

/** Se une al negocio y devuelve sus datos ya recibidos (con el nombre al día) y, si es de un vendedor, quién. */
export async function unirseConCodigo(texto: string): Promise<{ negocio: Negocio; usuarioId?: Id }> {
  const visto = await unirse(almacen, puente, texto);
  const negocio = (await repo.obtener('negocios', visto.id)) ?? visto;
  return { negocio, usuarioId: usuarioDe(texto) };
}

/** Usuario fijo de este celular para el negocio, si es el celular de un vendedor. */
export async function usuarioFijo(negocioId: Id): Promise<Id | undefined> {
  return (await almacen.leerSinc(negocioId))?.usuarioId;
}
