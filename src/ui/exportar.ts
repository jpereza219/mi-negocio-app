import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { aCsv, cantidadCsv, montoCsv } from '../dominio/csv';
import { costoEnCentavos } from '../dominio/costo';
import { formatearMonto } from '../dominio/dinero';
import type { ResumenPeriodo } from '../dominio/ganancia';
import { formatearDia, formatearHora, type Rango } from '../dominio/periodos';
import type { Cierre, Cliente, Compra, Producto, Punto, Usuario, Venta } from '../dominio/tipos';
import { t } from '../textos/es';
import { cant, unidadPlural } from './formato';

interface Catalogos { productos: Producto[]; puntos: Punto[]; usuarios: Usuario[]; clientes: Cliente[] }
const nombre = <T extends { id: string; nombre: string }>(lista: T[], id?: string) => lista.find((x) => x.id === id)?.nombre ?? '';

/** Texto del resumen, listo para pegar en WhatsApp. */
export function textoDeResumen(negocio: string, rango: Rango, punto: string, r: ResumenPeriodo, productos: Producto[]): string {
  const lineas = [
    `*${t.resumen.titulo(negocio)}*`,
    t.resumen.periodo(formatearDia(rango.desde), formatearDia(rango.hasta)),
    t.resumen.punto(punto),
    '',
    `${t.panel.totalVendido}: ${formatearMonto(r.totalVendido)}`,
    `${t.panel.ganancia}: ${formatearMonto(r.ganancia)}`,
    `${t.panel.gastos}: ${formatearMonto(r.gastos)}`,
    `${t.panel.gananciaDespues}: ${formatearMonto(r.gananciaDespuesDeGastos)}`,
  ];
  const unidades = productos.filter((p) => r.unidadesPorProducto[p.id]);
  if (unidades.length) {
    lineas.push('', `${t.panel.unidadesVendidas}:`);
    for (const p of unidades) lineas.push(`- ${p.nombre}: ${cant(r.unidadesPorProducto[p.id], p.unidad)}`);
  }
  lineas.push('', t.resumen.enviadoDesde);
  return lineas.join('\n');
}

/** Comparte con la hoja del sistema (WhatsApp y otras). Si no existe, copia al portapapeles. */
export async function compartir(texto: string): Promise<'compartido' | 'copiado' | 'cancelado' | 'error'> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ text: texto });
      return 'compartido';
    }
    if (navigator.share) {
      await navigator.share({ text: texto });
      return 'compartido';
    }
    await navigator.clipboard.writeText(texto);
    return 'copiado';
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'cancelado';
    if (Capacitor.isNativePlatform()) return 'cancelado';
    try { await navigator.clipboard.writeText(texto); return 'copiado'; } catch { return 'error'; }
  }
}

export function descargarCsv(nombreArchivo: string, rango: Rango, contenido: string) {
  descargarArchivo(`${nombreArchivo}_${rango.desde}_${rango.hasta}.csv`, contenido);
}

/** Guarda un archivo binario (PDF, copia). En la app instalada abre la hoja de compartir. Devuelve false si la persona la cerró sin guardar. */
export async function descargarBinario(nombre: string, blob: Blob): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    const data = await new Promise<string>((ok, mal) => {
      const lector = new FileReader();
      lector.onload = () => ok(String(lector.result).split(',')[1] ?? '');
      lector.onerror = () => mal(lector.error);
      lector.readAsDataURL(blob);
    });
    const archivo = await Filesystem.writeFile({ path: nombre, data, directory: Directory.Cache });
    return Share.share({ title: nombre, files: [archivo.uri] }).then(() => true, () => false);
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function descargarArchivo(nombre: string, contenido: string) {
  // En la app instalada no hay descargas del navegador: se guarda el archivo y se abre la hoja de compartir.
  if (Capacitor.isNativePlatform()) {
    void Filesystem.writeFile({ path: nombre, data: '\uFEFF' + contenido, directory: Directory.Cache, encoding: Encoding.UTF8 })
      .then((archivo) => Share.share({ title: nombre, files: [archivo.uri] }))
      .catch(() => undefined);
    return;
  }
  // El BOM inicial hace que Excel lea bien los acentos.
  const url = URL.createObjectURL(new Blob(['﻿', contenido], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function csvDeVentas(ventas: Venta[], c: Catalogos): string {
  const e = t.csv;
  return aCsv(
    [e.fecha, e.hora, e.punto, e.usuario, e.producto, e.cantidad, e.unidad, e.precio, e.costo, e.total, e.formaPago, e.referencia, e.cliente, e.estado, e.motivo],
    [...ventas].sort((a, b) => a.creadoEn.localeCompare(b.creadoEn)).map((v) => {
      const p = c.productos.find((x) => x.id === v.productoId);
      return [
        formatearDia(v.dia), formatearHora(v.creadoEn), nombre(c.puntos, v.puntoId), nombre(c.usuarios, v.usuarioId), p?.nombre ?? '',
        cantidadCsv(v.cantidad), p ? unidadPlural(p.unidad) : '', montoCsv(v.precio), montoCsv(costoEnCentavos(v.costo)), montoCsv(v.total),
        t.formasPago[v.formaPago], v.referencia ?? '', nombre(c.clientes, v.clienteId), v.anulada ? e.anulada : e.registrada, v.anulada?.motivo ?? '',
      ];
    }),
  );
}

export function csvDeCompras(compras: Compra[], c: Catalogos): string {
  const e = t.csv;
  return aCsv(
    [e.fecha, e.punto, e.usuario, e.producto, e.cantidad, e.unidad, e.costoTotal, e.costo, e.proveedor, e.nota],
    [...compras].sort((a, b) => a.dia.localeCompare(b.dia)).map((x) => {
      const p = c.productos.find((y) => y.id === x.productoId);
      return [
        formatearDia(x.dia), nombre(c.puntos, x.puntoId), nombre(c.usuarios, x.usuarioId), p?.nombre ?? '', cantidadCsv(x.cantidad),
        p ? unidadPlural(p.unidad) : '', montoCsv(x.costoTotal), montoCsv(costoEnCentavos(x.costoDespues)), x.proveedor ?? '', x.nota ?? '',
      ];
    }),
  );
}

export function csvDeCierres(cierres: Cierre[], c: Catalogos): string {
  const e = t.csv;
  return aCsv(
    [e.fecha, e.punto, e.usuario, e.fondo, e.totalVendido, t.formasPago.efectivo, t.formasPago.transferencia, t.formasPago.tarjeta, t.formasPago.sinContacto,
      t.formasPago.credito, t.formasPago.otro, t.cierre.abonosEfectivo, t.cierre.gastosCaja, e.esperado, e.contado, e.diferencia, e.alertaInventario, e.revisado],
    [...cierres].sort((a, b) => a.dia.localeCompare(b.dia)).map((x) => [
      formatearDia(x.dia), nombre(c.puntos, x.puntoId), nombre(c.usuarios, x.usuarioId), montoCsv(x.fondoInicial), montoCsv(x.totalVendido),
      montoCsv(x.porFormaPago.efectivo), montoCsv(x.porFormaPago.transferencia), montoCsv(x.porFormaPago.tarjeta), montoCsv(x.porFormaPago.sinContacto ?? 0), montoCsv(x.porFormaPago.credito),
      montoCsv(x.porFormaPago.otro), montoCsv(x.abonosEfectivo), montoCsv(x.gastosCaja), montoCsv(x.esperado), montoCsv(x.contado), montoCsv(x.diferencia),
      x.inventario.some((m) => m.alerta) ? t.comun.si : t.comun.no, x.revisado ? t.comun.si : t.comun.no,
    ]),
  );
}
