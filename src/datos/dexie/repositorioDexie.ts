import Dexie from 'dexie';
import type { Filtro, Lote, Repositorio, Tabla, Tablas } from '../repositorio';
import type { BaseDeDatos } from './bd';

const TABLAS_CON_DIA = new Set<string>(['compras', 'gastos', 'ventas', 'abonos', 'cierres', 'ajustes']);

export class RepositorioDexie implements Repositorio {
  constructor(private bd: BaseDeDatos) {}

  negocios() {
    return this.bd.negocios.toArray();
  }

  obtener<K extends Tabla>(tabla: K, id: string) {
    return this.bd[tabla].get(id) as Promise<Tablas[K] | undefined>;
  }

  async listar<K extends Exclude<Tabla, 'negocios'>>(tabla: K, filtro: Filtro): Promise<Tablas[K][]> {
    const t = this.bd.table(tabla);
    let filas: Tablas[K][];
    if (TABLAS_CON_DIA.has(tabla)) {
      filas = await t
        .where('[negocioId+dia]')
        .between([filtro.negocioId, filtro.desde ?? Dexie.minKey], [filtro.negocioId, filtro.hasta ?? Dexie.maxKey], true, true)
        .toArray();
    } else {
      filas = await t.where('negocioId').equals(filtro.negocioId).toArray();
    }
    if (filtro.puntoId) filas = filas.filter((f) => (f as { puntoId?: string }).puntoId === filtro.puntoId);
    return filas;
  }

  async guardar(lote: Lote): Promise<void> {
    const nombres = (Object.keys(lote) as Tabla[]).filter((n) => lote[n]?.length);
    if (!nombres.length) return;
    await this.bd.transaction('rw', nombres.map((n) => this.bd.table(n)), async () => {
      for (const n of nombres) await this.bd.table(n).bulkPut(lote[n]!);
    });
  }
}
