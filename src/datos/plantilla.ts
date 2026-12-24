import { aCsv } from '../dominio/csv';
import { leerCantidad } from '../dominio/cantidades';
import { leerMonto } from '../dominio/dinero';
import type { DatosIniciales } from '../dominio/inicio';
import { UNIDADES, type Unidad } from '../dominio/tipos';
import { t } from '../textos/es';

/**
 * Formulario en archivo (CSV) para crear un negocio sin escribir en el celular.
 * Una fila por dato: negocio, dueño, puntos de venta, productos y vendedores.
 */
const P = t.plantilla;
const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** El formulario vacío, con filas de ejemplo, listo para abrir en una hoja de cálculo. */
export function generarPlantilla(): string {
  const e = P.ejemplo;
  return aCsv(P.columnas, [
    ...P.instrucciones.map((i) => [i]),
    [P.tipos.negocio, e.negocio],
    [P.tipos.dueno, e.dueno, '', '', '', '', '1234'],
    [P.tipos.punto, e.punto, 'fijo'],
    [P.tipos.producto, e.productos[0], t.unidades.litro[0], '32.00', '100', '2500.00'],
    [P.tipos.producto, e.productos[1], t.unidades.litro[0], '29.00'],
    [P.tipos.vendedor, e.vendedor, e.punto, '', '', '', '1111'],
  ]);
}

/** Separa un CSV en filas y celdas. Acepta comillas, y coma, punto y coma o tabulador como separador. */
export function separarCsv(texto: string): { filas: string[][]; separador: string } {
  const limpio = texto.replace(/^﻿/, '');
  const primera = limpio.split(/\r?\n/).find((l) => l.trim() && !/^"?#/.test(l.trim())) ?? '';
  const separador = [',', ';', '\t'].map((s) => ({ s, n: primera.split(s).length })).sort((a, b) => b.n - a.n)[0].s;
  const filas: string[][] = [];
  let fila: string[] = [], celda = '', comillas = false;
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i];
    if (comillas) {
      if (c === '"' && limpio[i + 1] === '"') { celda += '"'; i++; } else if (c === '"') comillas = false; else celda += c;
    } else if (c === '"') comillas = true;
    else if (c === separador) { fila.push(celda); celda = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && limpio[i + 1] === '\n') i++;
      fila.push(celda); filas.push(fila); fila = []; celda = '';
    } else celda += c;
  }
  if (celda || fila.length) { fila.push(celda); filas.push(fila); }
  return { filas: filas.map((f) => f.map((x) => x.trim().replace(/^'(?=[=+\-@])/, ''))), separador };
}

/** "1.250,50", "1,250.50", "L 32" → texto con punto decimal. En dinero, "1,250" son mil doscientos cincuenta. */
export function numero(texto: string, dinero = false): string {
  let s = texto.replace(/[Ll$\s]/g, '');
  if (dinero && /^[1-9]\d{0,2}(,\d{3})+$/.test(s)) return s.replace(/,/g, '');
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(',', '.');
  return s;
}

function unidadDe(texto: string): Unidad | undefined {
  const n = normal(texto);
  return UNIDADES.find((u) => u === n || t.unidades[u].some((nombre) => normal(nombre) === n));
}

/** Lee el formulario lleno. Si hay errores, los devuelve con el número de fila y no devuelve datos. */
export function leerPlantilla(texto: string): { datos: DatosIniciales | null; errores: string[] } {
  const { filas } = separarCsv(texto);
  const numeradas = filas.map((f, i) => ({ f, n: i + 1 })).filter(({ f }) => f.some((c) => c) && !f[0].startsWith('#'));
  const titulos = numeradas.shift()?.f.map(normal) ?? [];
  const col = Object.fromEntries(P.columnas.map((c) => [c, titulos.indexOf(c)])) as Record<string, number>;
  if (col.tipo < 0 || col.nombre < 0) return { datos: null, errores: [P.sinTitulos] };

  const errores: string[] = [];
  const d: DatosIniciales = { negocio: '', dueno: '', pin: '', puntos: [], productos: [], vendedores: [] };
  const vendedores: { nombre: string; pin: string; punto: string; n: number }[] = [];
  const pin = (s: string) => (/^\d{1,4}$/.test(s) ? s.padStart(4, '0') : null);

  for (const { f, n } of numeradas) {
    const celda = (c: string) => (col[c] >= 0 ? f[col[c]] ?? '' : '');
    const error = (m: string) => { errores.push(P.fila(n, m)); };
    const tipo = normal(celda('tipo')).replace('ñ', 'n');
    const nombre = celda('nombre');
    if (!Object.values(P.tipos).includes(tipo)) { error(P.tipoDesconocido(celda('tipo'))); continue; }
    if (!nombre) { error(P.sinNombre); continue; }
    if (tipo === P.tipos.negocio) d.negocio = nombre;
    else if (tipo === P.tipos.dueno) {
      d.dueno = nombre;
      const p = pin(celda('pin'));
      if (p) d.pin = p; else error(P.pinInvalido);
    } else if (tipo === P.tipos.punto) d.puntos.push({ nombre, tipo: normal(celda('detalle')).startsWith('mov') ? 'movil' : 'fijo' });
    else if (tipo === P.tipos.producto) {
      const unidad = unidadDe(celda('detalle') || 'unidad');
      if (!unidad) { error(P.unidadDesconocida(celda('detalle'))); continue; }
      const precio = leerMonto(numero(celda('precio'), true));
      if (!precio || precio <= 0) { error(P.precioInvalido); continue; }
      const inventario = celda('inventario') ? leerCantidad(numero(celda('inventario'))) : 0;
      const costo = celda('costo') ? leerMonto(numero(celda('costo'), true)) : 0;
      if (inventario === null) { error(P.numeroInvalido('inventario')); continue; }
      if (costo === null) { error(P.numeroInvalido('costo')); continue; }
      if (inventario > 0 && costo <= 0) { error(P.costoFaltante); continue; }
      d.productos.push({ nombre, unidad, precio, presentaciones: [], inventario, costoInventario: inventario > 0 ? costo : 0 });
    } else {
      const p = pin(celda('pin'));
      if (!p) { error(P.pinInvalido); continue; }
      vendedores.push({ nombre, pin: p, punto: celda('detalle'), n });
    }
  }
  if (d.puntos.length === 0) d.puntos.push({ nombre: P.puntoPorDefecto, tipo: 'fijo' });
  for (const v of vendedores) {
    const punto = v.punto ? d.puntos.findIndex((p) => normal(p.nombre) === normal(v.punto)) : 0;
    if (punto < 0) errores.push(P.fila(v.n, P.puntoDesconocido(v.punto)));
    else d.vendedores.push({ nombre: v.nombre, pin: v.pin, punto });
  }
  if (!d.negocio) errores.push(P.faltaNegocio);
  if (!d.dueno && !errores.length) errores.push(P.faltaDueno);
  if (d.productos.length === 0 && !errores.length) errores.push(P.faltaProducto);
  return errores.length ? { datos: null, errores } : { datos: d, errores };
}
