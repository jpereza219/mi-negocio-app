import Dexie, { type Table } from 'dexie';
import type { Tabla, Tablas } from '../repositorio';

export type BaseDeDatos = Dexie & { [K in Tabla]: Table<Tablas[K], string> };

const conDia = 'id, negocioId, [negocioId+dia]';
const simple = 'id, negocioId';

export function abrirBase(nombre = 'mi-negocio'): BaseDeDatos {
  const bd = new Dexie(nombre) as BaseDeDatos;
  bd.version(1).stores({
    negocios: 'id',
    usuarios: simple,
    puntos: simple,
    productos: simple,
    cambiosDePrecio: simple,
    existencias: simple,
    clientes: simple,
    adjuntos: simple,
    compras: conDia,
    gastos: conDia,
    ventas: conDia,
    abonos: conDia,
    cierres: conDia,
    ajustes: conDia,
  });
  return bd;
}
