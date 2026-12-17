import { ErrorDeNegocio } from '../errores';
import type { Repositorio } from '../repositorio';
import { diaDe } from '../../dominio/periodos';
import { idExistencia, type Dia, type Existencia, type Id, type Usuario } from '../../dominio/tipos';

export const nuevoId = (): Id => crypto.randomUUID();

export function sello(usuario: Usuario, puntoId: Id, ahora = new Date()) {
  return { id: nuevoId(), negocioId: usuario.negocioId, puntoId, usuarioId: usuario.id, dia: diaDe(ahora), creadoEn: ahora.toISOString() };
}

export function exigirDueno(usuario: Usuario) {
  if (usuario.rol !== 'dueno') throw new ErrorDeNegocio('soloDueno');
}

/** El vendedor solo trabaja en su punto asignado. */
export function exigirPunto(usuario: Usuario, puntoId: Id) {
  if (usuario.rol === 'vendedor' && usuario.puntoId !== puntoId) throw new ErrorDeNegocio('otroPunto');
}

export async function existenciaDe(repo: Repositorio, negocioId: Id, puntoId: Id, productoId: Id): Promise<Existencia> {
  return (await repo.obtener('existencias', idExistencia(puntoId, productoId)))
    ?? { id: idExistencia(puntoId, productoId), negocioId, puntoId, productoId, cantidad: 0, costo: 0 };
}

export async function cierreDe(repo: Repositorio, negocioId: Id, puntoId: Id, dia: Dia) {
  return (await repo.listar('cierres', { negocioId, puntoId, desde: dia, hasta: dia }))[0];
}

/** Después del cierre, el día queda bloqueado para ese punto. */
export async function exigirDiaAbierto(repo: Repositorio, negocioId: Id, puntoId: Id, dia: Dia) {
  if (await cierreDe(repo, negocioId, puntoId, dia)) throw new ErrorDeNegocio('diaCerrado');
}

export async function guardarAdjunto(repo: Repositorio, negocioId: Id, blob?: Blob, privado?: boolean): Promise<Id | undefined> {
  if (!blob) return undefined;
  const id = nuevoId();
  await repo.guardar({ adjuntos: [{ id, negocioId, blob, creadoEn: new Date().toISOString(), privado: privado || undefined }] });
  return id;
}
