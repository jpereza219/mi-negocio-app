import Dexie from 'dexie';
import type { Filtro, Lote, Repositorio, Tabla, Tablas } from '../repositorio';
import { recalcularExistencias } from '../../dominio/existencias';
import { TABLAS_ENVIADAS, type AlmacenDeSinc, type EstadoSinc, type Pendiente, type Registros, type TablaEnviada } from '../../sinc/tipos';
import type { BaseDeDatos } from './bd';

const TABLAS_CON_DIA = new Set<string>(['compras', 'gastos', 'ventas', 'abonos', 'cierres', 'ajustes']);
const MOVIMIENTOS: Tabla[] = ['compras', 'ventas', 'ajustes'];
const clave = (tabla: string, id: string) => `${tabla}|${id}`;

export class RepositorioDexie implements Repositorio, AlmacenDeSinc {
  /** Se llama después de guardar un cambio que hay que enviar a los otros celulares. */
  alGuardar?: () => void;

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

  /** Guarda el lote. Si el negocio está conectado con otros celulares, deja el cambio en la cola de envío, en la misma transacción. */
  async guardar(lote: Lote): Promise<void> {
    const nombres = (Object.keys(lote) as Tabla[]).filter((n) => lote[n]?.length);
    if (!nombres.length) return;
    let encolado = false;
    await this.bd.transaction('rw', [...nombres.map((n) => this.bd.table(n)), this.bd.sinc, this.bd.cola, this.bd.versiones], async () => {
      for (const n of nombres) await this.bd.table(n).bulkPut(lote[n]!);
      const t = Date.now();
      const porNegocio = new Map<string, Registros>();
      for (const n of nombres) {
        if (n === 'existencias') continue;
        for (const r of lote[n]!) {
          const negocioId = n === 'negocios' ? r.id : (r as { negocioId: string }).negocioId;
          const registros = porNegocio.get(negocioId) ?? {};
          porNegocio.set(negocioId, registros);
          ((registros[n] ??= []) as { r: unknown; t: number }[]).push({ r, t });
        }
      }
      for (const [negocioId, registros] of porNegocio) {
        if (!(await this.bd.sinc.get(negocioId))) continue;
        await this.bd.cola.add({ negocioId, t, registros });
        await this.bd.versiones.bulkPut(TABLAS_ENVIADAS.flatMap((n) => (registros[n] ?? []).map((x) => ({ clave: clave(n, x.r.id), negocioId, t }))));
        encolado = true;
      }
    });
    if (encolado) this.alGuardar?.();
  }

  // ----- Conexión con otros celulares -----

  leerSinc(negocioId: string) { return this.bd.sinc.get(negocioId); }
  listarSinc() { return this.bd.sinc.toArray(); }
  async guardarSinc(estado: EstadoSinc) { await this.bd.sinc.put(estado); }
  pendientes(negocioId: string) { return this.bd.cola.where('negocioId').equals(negocioId).sortBy('n') as Promise<Pendiente[]>; }
  contarPendientes(negocioId: string) { return this.bd.cola.where('negocioId').equals(negocioId).count(); }
  async quitarPendientes(ns: number[]) { await this.bd.cola.bulkDelete(ns); }

  async aplicar(negocioId: string, registros: Registros): Promise<number> {
    const nombres = TABLAS_ENVIADAS.filter((n) => registros[n]?.length);
    if (!nombres.length) return 0;
    let cambiados = 0;
    const tablas = [...new Set<Tabla>([...nombres, ...MOVIMIENTOS, 'existencias', 'productos'])].map((n) => this.bd.table(n));
    await this.bd.transaction('rw', [...tablas, this.bd.versiones], async () => {
      for (const n of nombres) {
        const entrantes = registros[n]!.filter((x) => (n === 'negocios' ? x.r.id : (x.r as { negocioId: string }).negocioId) === negocioId);
        const ids = entrantes.map((x) => x.r.id);
        const [locales, versiones] = await Promise.all([this.bd.table(n).bulkGet(ids), this.bd.versiones.bulkGet(ids.map((id) => clave(n, id)))]);
        // Entra lo que no existe aquí o lo que cambió después que la copia de este celular.
        const nuevos = entrantes.filter((x, i) => !locales[i] || x.t > (versiones[i]?.t ?? 0));
        if (!nuevos.length) continue;
        await this.bd.table(n).bulkPut(nuevos.map((x) => x.r));
        await this.bd.versiones.bulkPut(nuevos.map((x) => ({ clave: clave(n, x.r.id), negocioId, t: x.t })));
        cambiados += nuevos.length;
      }
      if (cambiados && nombres.some((n) => MOVIMIENTOS.includes(n))) {
        const [compras, ventas, ajustes] = await Promise.all(MOVIMIENTOS.map((n) => this.bd.table(n).where('negocioId').equals(negocioId).toArray()));
        const servicios = new Set((await this.bd.productos.where('negocioId').equals(negocioId).toArray()).filter((p) => p.servicio).map((p) => p.id));
        await this.bd.existencias.bulkPut(recalcularExistencias(negocioId, compras, ventas, ajustes, servicios));
      }
    });
    return cambiados;
  }

  async todo(negocioId: string): Promise<Registros> {
    const registros: Registros = {};
    const versiones = new Map((await this.bd.versiones.where('negocioId').equals(negocioId).toArray()).map((v) => [v.clave, v.t]));
    for (const n of TABLAS_ENVIADAS) {
      const filas: { id: string }[] = n === 'negocios'
        ? await this.bd.negocios.where('id').equals(negocioId).toArray()
        : await this.bd.table(n).where('negocioId').equals(negocioId).toArray();
      if (filas.length) (registros as Record<TablaEnviada, unknown>)[n] = filas.map((r) => ({ r, t: versiones.get(clave(n, r.id)) ?? 0 }));
    }
    return registros;
  }
}
