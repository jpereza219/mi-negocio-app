import { ErrorDeNegocio } from '../errores';
import type { Repositorio } from '../repositorio';
import { generarEjemplo } from './generar';

/** Crea los negocios de demostración. Solo se pueden cargar una vez. */
export async function cargarEjemplo(repo: Repositorio, ahora = new Date()): Promise<void> {
  if ((await repo.negocios()).some((n) => n.esEjemplo)) throw new ErrorDeNegocio('ejemploYaCargado');
  for (const lote of generarEjemplo(ahora)) await repo.guardar(lote);
}
