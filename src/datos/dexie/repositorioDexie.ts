import Dexie from 'dexie';
import type { Filtro, Lote, Repositorio, Tabla, Tablas } from '../repositorio';
import { costosDeVentas, recalcularExistencias } from '../../dominio/existencias';
import { TABLAS_EDITABLES, TABLAS_ENVIADAS, type AlmacenDeSinc, type AvisoDeCambio, type EstadoSinc, type Pendiente, type Registros, type TablaEnviada } from '../../sinc/tipos';
import type { Venta } from '../../dominio/tipos';
import type { BaseDeDatos } from './bd';

const TABLAS_CON_DIA = new Set<string>(['compras', 'gastos', 'ventas', 'abonos', 'cierres', 'ajustes', 'movimientosCaja', 'pagosProveedores']);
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
        // Cada cambio lleva la versión que este celular conocía (b), para notar cambios cruzados.
        const enviados = TABLAS_ENVIADAS.flatMap((n) => (registros[n] ?? []).map((x) => ({ n, x: x as { r: { id: string }; t: number; b?: number } })));
        const previas = await this.bd.versiones.bulkGet(enviados.map(({ n, x }) => clave(n, x.r.id)));
        enviados.forEach(({ x }, i) => {
          x.b = previas[i]?.t ?? 0;
          // Siempre posterior a lo que ya había aquí, aunque el reloj del otro celular esté adelantado.
          x.t = Math.max(t, x.b + 1);
        });
        await this.bd.cola.add({ negocioId, t, registros });
        await this.bd.versiones.bulkPut(enviados.map(({ n, x }) => ({ clave: clave(n, x.r.id), negocioId, t: x.t, aqui: true })));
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
    const avisos: AvisoDeCambio[] = [];
    await this.bd.transaction('rw', [...tablas, this.bd.versiones, this.bd.avisos], async () => {
      for (const n of nombres) {
        const entrantes = registros[n]!.filter((x) => (n === 'negocios' ? x.r.id : (x.r as { negocioId: string }).negocioId) === negocioId);
        const ids = entrantes.map((x) => x.r.id);
        const [locales, versiones] = await Promise.all([this.bd.table(n).bulkGet(ids), this.bd.versiones.bulkGet(ids.map((id) => clave(n, id)))]);
        // Entra lo que no existe aquí o lo que cambió después que la copia de este celular.
        // La copia con costos reemplaza a la copia sin costos del mismo cambio (llegan por buzones distintos).
        const conCosto = (x: { r: unknown }, i: number) => (!!(locales[i] as { sinCosto?: boolean } | undefined)?.sinCosto || !!versiones[i]?.sinCosto) && !(x.r as { sinCosto?: boolean }).sinCosto;
        let nuevos: { r: { id: string }; t: number; sinCosto?: boolean }[] = entrantes.filter((x, i) => !locales[i] || x.t > (versiones[i]?.t ?? 0) || (x.t === versiones[i]?.t && conCosto(x, i)));
        if (n === 'ventas') {
          // Una venta anulada en cualquier celular queda anulada en todos, sin importar qué cambio llegó después.
          // Y el costo ya conocido no se pierde al recibir la copia sin costo.
          const elegidas = new Set(nuevos.map((x) => x.r.id));
          nuevos = (entrantes as typeof nuevos).flatMap((x, i): typeof nuevos => {
            const local = locales[i] as Venta | undefined, llega = x.r as unknown as Venta;
            if (!local) return [x];
            const base = elegidas.has(llega.id) ? llega : llega.anulada && !local.anulada ? local : undefined;
            if (!base) return [];
            const r: Venta = { ...base, anulada: local.anulada ?? llega.anulada };
            // El costo de aquí se conserva, pero si llega el que puso el otro celular en ese mismo cambio, queda aquel: así todos terminan iguales.
            const conservado = !!r.sinCosto && !local.sinCosto;
            if (conservado) { r.costo = local.costo; delete r.sinCosto; }
            if (!r.anulada) delete r.anulada;
            return [{ r, t: Math.max(x.t, versiones[i]?.t ?? 0), sinCosto: conservado || undefined }];
          });
        }
        if (!nuevos.length) continue;
        if (TABLAS_EDITABLES.includes(n)) {
          entrantes.forEach((x, i) => {
            const local = locales[i] as Record<string, unknown> | undefined;
            const v = versiones[i];
            // Cambio cruzado: este celular lo cambió después de la versión que conocía el otro, y gana el otro.
            if (!local || !v?.aqui || x.b === undefined || v.t <= x.b || x.t <= v.t) return;
            if (JSON.stringify(local) === JSON.stringify(x.r)) return;
            const otro = x.r as unknown as Record<string, unknown>;
            const precio = n === 'productos' && local.precio !== otro.precio;
            avisos.push({
              id: `${n}|${x.r.id}|${x.t}`, negocioId, tabla: n, registroId: x.r.id, nombre: String(otro.nombre ?? local.nombre ?? ''),
              precioAntes: precio ? Number(local.precio) : undefined, precioAhora: precio ? Number(otro.precio) : undefined,
              creadoEn: new Date().toISOString(),
            });
          });
        }
        await this.bd.table(n).bulkPut(nuevos.map((x) => x.r));
        await this.bd.versiones.bulkPut(nuevos.map((x) => ({ clave: clave(n, x.r.id), negocioId, t: x.t, ...(x.sinCosto ? { sinCosto: true } : {}) })));
        cambiados += nuevos.length;
      }
      if (cambiados && nombres.some((n) => MOVIMIENTOS.includes(n))) {
        const [compras, ventas, ajustes] = await Promise.all(MOVIMIENTOS.map((n) => this.bd.table(n).where('negocioId').equals(negocioId).toArray()));
        const servicios = new Set((await this.bd.productos.where('negocioId').equals(negocioId).toArray()).filter((p) => p.servicio).map((p) => p.id));
        await this.bd.existencias.bulkPut(recalcularExistencias(negocioId, compras, ventas, ajustes, servicios));
      }
      if (avisos.length) await this.bd.avisos.bulkPut(avisos);
    });
    return cambiados;
  }

  /** Cambios de este celular que quedaron reemplazados por los de otro, sin ver todavía. */
  async avisosDeCambios(negocioId: string): Promise<AvisoDeCambio[]> {
    return (await this.bd.avisos.where('negocioId').equals(negocioId).toArray()).filter((a) => !a.visto)
      .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));
  }
  async marcarAvisosVistos(ids: string[]) {
    await this.bd.avisos.bulkUpdate(ids.map((id) => ({ key: id, changes: { visto: true } })));
  }

  async completarCostos(negocioId: string): Promise<number> {
    const [compras, ventas, ajustes, productos] = await Promise.all([
      this.bd.compras.where('negocioId').equals(negocioId).toArray(), this.bd.ventas.where('negocioId').equals(negocioId).toArray(),
      this.bd.ajustes.where('negocioId').equals(negocioId).toArray(), this.bd.productos.where('negocioId').equals(negocioId).toArray(),
    ]);
    const pendientes = ventas.filter((v) => v.sinCosto);
    const servicios = new Set(productos.filter((p) => p.servicio).map((p) => p.id));
    const costos = costosDeVentas(compras, ventas, ajustes, servicios);
    if (compras.some((c) => c.sinCosto)) {
      // Falta el costo de una compra: aquí se usa el costo estimado y la venta sigue pendiente hasta saber el de verdad.
      const estimadas = pendientes.filter((v) => v.costo !== (costos.get(v.id) ?? 0)).map((v) => ({ ...v, costo: costos.get(v.id) ?? 0 }));
      if (estimadas.length) await this.bd.ventas.bulkPut(estimadas);
      return 0;
    }
    await this.bd.existencias.bulkPut(recalcularExistencias(negocioId, compras, ventas, ajustes, servicios));
    if (!pendientes.length) return 0;
    await this.guardar({ ventas: pendientes.map(({ sinCosto: _, ...v }) => ({ ...v, costo: costos.get(v.id) ?? 0 })) });
    return pendientes.length;
  }

  async borrarNegocio(negocioId: string): Promise<void> {
    const tablas = this.bd.tables.filter((t) => !['negocios', 'sinc'].includes(t.name));
    await this.bd.transaction('rw', this.bd.tables, async () => {
      for (const t of tablas) if (t.schema.indexes.some((i) => i.name === 'negocioId')) await t.where('negocioId').equals(negocioId).delete();
      await this.bd.negocios.delete(negocioId);
      await this.bd.sinc.delete(negocioId);
    });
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
