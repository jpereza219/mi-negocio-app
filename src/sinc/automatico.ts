import { URL_WEB } from '../config';
import { almacen, repo } from '../datos';
import type { Id, Negocio } from '../dominio/tipos';
import { activar, codigoDeInvitacion, ErrorDeSinc, quitarAcceso, sincronizar, subirCopia, unirse, usuarioDe } from './motor';
import { PuenteHttp } from './puente';

/** Servidor puente publicado (carpeta puente/). Solo recibe texto cifrado. */
const PUENTE_PUBLICADO = 'https://mi-negocio-puente.mi-negocio-puente.workers.dev';
/** Dirección del servidor puente. VITE_PUENTE_URL permite usar otro, por ejemplo uno local al desarrollar. */
export const URL_PUENTE = ((import.meta.env.VITE_PUENTE_URL as string | undefined) || PUENTE_PUBLICADO).trim();
export const hayPuente = URL_PUENTE !== '';
const puente = new PuenteHttp(URL_PUENTE);

/** Una cosa a la vez: invitar, unirse, quitar un acceso y ponerse al día cambian las mismas llaves. */
let fila: Promise<unknown> = Promise.resolve();
function enFila<T>(tarea: () => Promise<T>): Promise<T> {
  const r = fila.then(tarea, tarea);
  fila = r.catch(() => undefined);
  return r;
}

let enCurso: Promise<void> | null = null;
let repetir = false;

/** Envía y recibe los cambios de todos los negocios conectados en este celular. Nunca corre dos veces a la vez. */
export function ponerAlDia(): Promise<void> {
  if (!hayPuente) return Promise.resolve();
  if (enCurso) { repetir = true; return enCurso; }
  enCurso = enFila(async () => {
    do {
      repetir = false;
      for (const e of await almacen.listarSinc()) {
        const r = await sincronizar(almacen, puente, e.negocioId).catch(() => undefined);
        if (r?.quitado) avisarQuitado(e.negocioId);
      }
    } while (repetir);
  }).finally(() => { enCurso = null; });
  return enCurso;
}

/** El dueño le quitó el acceso a este celular: se anota para avisar en la entrada y se vuelve a ella. */
const QUITADO = 'negocio-quitado';
function avisarQuitado(negocioId: Id) {
  try { localStorage.setItem(QUITADO, negocioId); } catch { /* nada */ }
  location.hash = '#/';
  location.reload();
}
/** Si a este celular le quitaron el acceso a un negocio. `olvidar` borra la nota una vez mostrada. */
export function negocioQuitado(): boolean {
  try { return !!localStorage.getItem(QUITADO); } catch { return false; }
}
export function olvidarQuitado() {
  try { localStorage.removeItem(QUITADO); } catch { /* nada */ }
}

/** El dueño le quita el acceso a otro celular. */
export async function quitarAccesoA(negocioId: Id, dispositivoId: string, porUsuarioId: Id) {
  await enFila(() => quitarAcceso(almacen, puente, negocioId, dispositivoId, porUsuarioId));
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

/**
 * Enlace de invitación para otro celular. Sube una copia completa del negocio, que el servidor guarda 7 días.
 * Con `usuarioId` es la invitación de un vendedor: en ese celular solo podrá entrar él.
 */
export function invitar(negocioId: Id, usuarioId?: Id): Promise<{ codigo: string; enlace: string; ruta: string }> {
  return enFila(() => prepararInvitacion(negocioId, usuarioId));
}
async function prepararInvitacion(negocioId: Id, usuarioId?: Id) {
  const previo = await almacen.leerSinc(negocioId);
  if (!previo) await activar(almacen, puente, negocioId);
  else await sincronizar(almacen, puente, negocioId);
  const e = await almacen.leerSinc(negocioId);
  if (!e || e.desconectado) throw new ErrorDeSinc('codigoInvalido');
  if (previo) await subirCopia(almacen, puente, e);
  const codigo = codigoDeInvitacion(e, usuarioId);
  const ruta = `unir/${codigo}`;
  return { codigo, ruta, enlace: `${URL_WEB}#/${ruta}` };
}

/** Se une al negocio y devuelve sus datos ya recibidos (con el nombre al día) y, si es de un vendedor, quién. */
export async function unirseConCodigo(texto: string): Promise<{ negocio: Negocio; usuarioId?: Id }> {
  const visto = await enFila(() => unirse(almacen, puente, texto));
  const negocio = (await repo.obtener('negocios', visto.id)) ?? visto;
  return { negocio, usuarioId: usuarioDe(texto) };
}

/** Usuario fijo de este celular para el negocio, si es el celular de un vendedor. */
export async function usuarioFijo(negocioId: Id): Promise<Id | undefined> {
  return (await almacen.leerSinc(negocioId))?.usuarioId;
}
