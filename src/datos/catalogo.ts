import { aCsv } from '../dominio/csv';
import { leerCantidad } from '../dominio/cantidades';
import { leerMonto, montoATexto } from '../dominio/dinero';
import { UNIDADES, type Centavos, type Milesimas, type Producto, type Unidad, type Usuario } from '../dominio/tipos';
import { t } from '../textos/es';
import type { Repositorio } from './repositorio';
import { guardarProducto, nuevoId, registrarCompra } from './operaciones';
import { numero, separarCsv } from './plantilla';

/**
 * Lista de productos en archivo (CSV): el dueño la descarga, cambia precios o agrega productos
 * en una hoja de cálculo y la vuelve a cargar. Pensado para repuestos y perfumes, con cientos de productos.
 */
const C = t.catalogo;
const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

function unidadDe(texto: string): Unidad | undefined {
  const n = normal(texto);
  return UNIDADES.find((u) => u === n || t.unidades[u].some((nombre) => normal(nombre) === n));
}

/** La lista actual, lista para abrir en una hoja de cálculo. Inventario y costo van vacíos: solo sirven para productos nuevos. */
export function generarCatalogo(productos: Producto[]): string {
  const activos = productos.filter((p) => p.activo).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const filas = activos.map((p) => [p.nombre, p.codigo ?? '', t.unidades[p.unidad][0], montoATexto(p.precio), '', '', p.servicio ? C.si : '']);
  if (!filas.length) filas.push([C.ejemplo.nombre, C.ejemplo.codigo, t.unidades.unidad[0], '150.00', '10', '1000.00', '']);
  return aCsv(C.columnas, [...C.instrucciones.map((i) => [i]), ...filas]);
}

export interface FilaCatalogo { n: number; nombre: string; codigo?: string; unidad: Unidad; precio: Centavos; inventario: Milesimas; costo: Centavos; servicio: boolean }

/** Lee el archivo. Las filas con error se informan con su número y no se cargan. */
export function leerCatalogo(texto: string): { filas: FilaCatalogo[]; errores: string[] } {
  const { filas } = separarCsv(texto);
  const numeradas = filas.map((f, i) => ({ f, n: i + 1 })).filter(({ f }) => f.some((c) => c) && !f[0].startsWith('#'));
  const titulos = numeradas.shift()?.f.map(normal) ?? [];
  const col = Object.fromEntries(C.columnas.map((c) => [c, titulos.indexOf(normal(c))])) as Record<string, number>;
  if (col.nombre < 0 || col.precio < 0) return { filas: [], errores: [C.sinTitulos] };
  const errores: string[] = [];
  const leidas: FilaCatalogo[] = [];
  const vistos = new Set<string>();
  for (const { f, n } of numeradas) {
    const celda = (c: string) => (col[c] >= 0 ? f[col[c]] ?? '' : '');
    const error = (m: string) => { errores.push(t.plantilla.fila(n, m)); };
    const nombre = celda('nombre');
    if (!nombre) { error(t.plantilla.sinNombre); continue; }
    const clave = celda('codigo') ? `c:${normal(celda('codigo'))}` : `n:${normal(nombre)}`;
    if (vistos.has(clave)) { error(C.repetido(nombre)); continue; }
    vistos.add(clave);
    const unidad = unidadDe(celda('unidad') || 'unidad');
    if (!unidad) { error(t.plantilla.unidadDesconocida(celda('unidad'))); continue; }
    const precio = leerMonto(numero(celda('precio'), true));
    if (!precio || precio <= 0) { error(t.plantilla.precioInvalido); continue; }
    const inventario = celda('inventario') ? leerCantidad(numero(celda('inventario'))) : 0;
    const costo = celda('costo') ? leerMonto(numero(celda('costo'), true)) : 0;
    if (inventario === null || inventario < 0) { error(t.plantilla.numeroInvalido('inventario')); continue; }
    if (costo === null || costo < 0) { error(t.plantilla.numeroInvalido('costo')); continue; }
    if (inventario > 0 && costo <= 0) { error(t.plantilla.costoFaltante); continue; }
    const servicio = ['si', 's', 'x', '1'].includes(normal(celda('servicio')));
    if (servicio && inventario > 0) { error(C.servicioSinInventario); continue; }
    leidas.push({ n, nombre, codigo: celda('codigo') || undefined, unidad, precio, inventario, costo, servicio });
  }
  return { filas: leidas, errores };
}

export interface PlanDeCatalogo {
  nuevos: FilaCatalogo[];
  /** Productos que ya existen y cambian de precio o de código. */
  cambios: { producto: Producto; fila: FilaCatalogo }[];
  sinCambios: number;
  /** Filas de productos existentes que traían inventario: no se usa (el inventario se suma con una compra). */
  inventarioIgnorado: number;
}

/** Compara el archivo con los productos guardados: por código si lo hay, si no por nombre. */
export function planDeCatalogo(filas: FilaCatalogo[], productos: Producto[]): PlanDeCatalogo {
  const plan: PlanDeCatalogo = { nuevos: [], cambios: [], sinCambios: 0, inventarioIgnorado: 0 };
  // Excel quita los ceros del principio: "0750100" y "750100" son el mismo código.
  const sinCeros = (c: string) => normal(c).replace(/^0+(?=.)/, '');
  for (const fila of filas) {
    const producto = (fila.codigo && productos.find((p) => p.codigo && normal(p.codigo) === normal(fila.codigo!)))
      || (fila.codigo && productos.find((p) => p.codigo && sinCeros(p.codigo) === sinCeros(fila.codigo!) && normal(p.nombre) === normal(fila.nombre)))
      // Por nombre solo si falta alguno de los códigos: con códigos distintos son dos productos ("Filtro de aceite" F1 y F2).
      || productos.find((p) => normal(p.nombre) === normal(fila.nombre) && (!fila.codigo || !p.codigo));
    if (!producto) { plan.nuevos.push(fila); continue; }
    if (fila.inventario > 0) plan.inventarioIgnorado++;
    const cambia = producto.precio !== fila.precio || (fila.codigo && !(producto.codigo && sinCeros(producto.codigo) === sinCeros(fila.codigo))) || !producto.activo;
    if (cambia) plan.cambios.push({ producto, fila }); else plan.sinCambios++;
  }
  return plan;
}

/** Aplica el plan: crea los nuevos (con su inventario inicial como compra en el punto elegido) y actualiza precios y códigos. */
export async function aplicarCatalogo(repo: Repositorio, usuario: Usuario, plan: PlanDeCatalogo, puntoId: string, ahora = new Date()) {
  for (const { producto, fila } of plan.cambios) {
    await guardarProducto(repo, usuario, { ...producto, precio: fila.precio, codigo: producto.codigo ?? fila.codigo, activo: true }, ahora);
  }
  for (const fila of plan.nuevos) {
    const producto: Producto = {
      id: nuevoId(), negocioId: usuario.negocioId, nombre: fila.nombre.trim(), codigo: fila.codigo, unidad: fila.unidad, precio: fila.precio,
      umbralBajo: 0, presentaciones: [], servicio: fila.servicio || undefined, activo: true, creadoEn: ahora.toISOString(),
    };
    await guardarProducto(repo, usuario, producto, ahora);
    if (fila.inventario > 0) {
      await registrarCompra(repo, usuario, { puntoId, productoId: producto.id, cantidad: fila.inventario, costoTotal: fila.costo, nota: C.notaInventario, ahora });
    }
  }
}
