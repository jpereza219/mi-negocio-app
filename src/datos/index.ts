import { useLiveQuery } from 'dexie-react-hooks';
import { abrirBase } from './dexie/bd';
import { RepositorioDexie } from './dexie/repositorioDexie';
import type { Repositorio } from './repositorio';

/** El repositorio que usa toda la app. Para pasar a la nube, se cambia aquí. */
export const almacen = new RepositorioDexie(abrirBase());
export const repo: Repositorio = almacen;

/**
 * Consulta que se vuelve a ejecutar sola cuando cambian los datos.
 * Devuelve undefined mientras carga.
 */
export function useConsulta<T>(consulta: () => Promise<T>, dependencias: unknown[] = []): T | undefined {
  return useLiveQuery(consulta, dependencias);
}

export * from './repositorio';
export * from './errores';
export * from './operaciones';
