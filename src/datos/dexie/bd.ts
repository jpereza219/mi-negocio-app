import Dexie, { type Table } from 'dexie';
import type { Tabla, Tablas } from '../repositorio';
import type { AvisoDeCambio, EstadoSinc, Pendiente } from '../../sinc/tipos';

export type BaseDeDatos = Dexie & { [K in Tabla]: Table<Tablas[K], string> } & {
  /** Conexión con otros celulares: estado por negocio, cambios por enviar y hora del último cambio de cada registro. */
  sinc: Table<EstadoSinc, string>;
  cola: Table<Omit<Pendiente, 'n'> & { n?: number }, number>;
  /** aqui: el último cambio se hizo en este celular. */
  versiones: Table<{ clave: string; negocioId: string; t: number; aqui?: boolean; sinCosto?: boolean }, string>;
  avisos: Table<AvisoDeCambio, string>;
};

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
  bd.version(2).stores({ sinc: 'negocioId', cola: '++n, negocioId', versiones: 'clave, negocioId' });
  bd.version(3).stores({ avisos: 'id, negocioId' });
  bd.version(4).stores({ movimientosCaja: conDia, pagosProveedores: conDia });
  bd.version(5).stores({ dispositivos: simple });
  return bd;
}
