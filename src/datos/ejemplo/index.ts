import { ErrorDeNegocio } from '../errores';
import type { Repositorio } from '../repositorio';
import { generarEjemplo } from './generar';

/** Crea los negocios de demostración que todavía no estén en este celular. */
export async function cargarEjemplo(repo: Repositorio, ahora = new Date()): Promise<void> {
  const existentes = new Set((await repo.negocios()).filter((n) => n.esEjemplo).map((n) => n.nombre));
  const faltan = generarEjemplo(ahora).filter((l) => !existentes.has(l.negocios![0].nombre));
  if (!faltan.length) throw new ErrorDeNegocio('ejemploYaCargado');
  for (const lote of faltan) await repo.guardar(lote);
}
