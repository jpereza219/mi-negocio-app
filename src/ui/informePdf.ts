/**
 * Informe del periodo en PDF: resultado, ventas, gastos, inventario, crédito y cierres.
 * Se dibuja con jsPDF, que se carga solo cuando se pide el informe.
 */
import type { jsPDF as JsPDF } from 'jspdf';
import { formatearMonto } from '../dominio/dinero';
import type { Informe } from '../dominio/informe';
import { formatearDia } from '../dominio/periodos';
import type { Cliente, Producto, Punto, Usuario } from '../dominio/tipos';
import { t } from '../textos/es';
import { cant } from './formato';

const I = t.informe;
const AZUL: [number, number, number] = [29, 78, 216];
const GRIS: [number, number, number] = [71, 85, 105];
const VERDE: [number, number, number] = [21, 128, 61];
const ROJO: [number, number, number] = [185, 28, 28];
const ANCHO = 210;
const MARGEN = 15;
const UTIL = ANCHO - MARGEN * 2;
const FONDO_PAGINA = 282;

interface Catalogos { productos: Producto[]; puntos: Punto[]; usuarios: Usuario[]; clientes: Cliente[] }
type Alineacion = 'left' | 'right';

class Hoja {
  y = MARGEN;
  constructor(public pdf: JsPDF, private pie: string) {}

  espacio(alto: number) {
    if (this.y + alto <= FONDO_PAGINA) return;
    this.pdf.addPage();
    this.y = MARGEN;
  }

  seccion(titulo: string) {
    this.espacio(20);
    this.y += 4;
    this.pdf.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...AZUL).text(titulo, MARGEN, this.y);
    this.y += 2;
    this.pdf.setDrawColor(...AZUL).setLineWidth(0.4).line(MARGEN, this.y, ANCHO - MARGEN, this.y);
    this.y += 6;
    this.pdf.setTextColor(0, 0, 0);
  }

  nota(texto: string) {
    const lineas = this.pdf.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRIS).splitTextToSize(texto, UTIL) as string[];
    this.espacio(lineas.length * 4 + 2);
    this.pdf.text(lineas, MARGEN, this.y);
    this.y += lineas.length * 4 + 2;
    this.pdf.setTextColor(0, 0, 0);
  }

  fila(etiqueta: string, valor: string, opciones: { fuerte?: boolean; color?: [number, number, number]; sangria?: boolean } = {}) {
    this.espacio(7);
    this.pdf.setFont('helvetica', opciones.fuerte ? 'bold' : 'normal').setFontSize(opciones.fuerte ? 11.5 : 10.5).setTextColor(0, 0, 0);
    this.pdf.text(etiqueta, MARGEN + (opciones.sangria ? 5 : 0), this.y);
    if (opciones.color) this.pdf.setTextColor(...opciones.color);
    this.pdf.text(valor, ANCHO - MARGEN, this.y, { align: 'right' });
    this.pdf.setTextColor(0, 0, 0);
    this.y += opciones.fuerte ? 7 : 6;
  }

  raya() {
    this.pdf.setDrawColor(203, 213, 225).setLineWidth(0.2).line(MARGEN, this.y - 4, ANCHO - MARGEN, this.y - 4);
  }

  /** Tabla con anchos relativos; la primera columna se parte en varias líneas si es larga. */
  tabla(encabezados: string[], filas: string[][], anchos: number[], alineaciones: Alineacion[]) {
    const total = anchos.reduce((s, a) => s + a, 0);
    const cols = anchos.map((a) => (a / total) * UTIL);
    const xDe = (i: number) => MARGEN + cols.slice(0, i).reduce((s, a) => s + a, 0);
    const dibujar = (celdas: string[], fuerte: boolean) => {
      this.pdf.setFont('helvetica', fuerte ? 'bold' : 'normal').setFontSize(9.5);
      // Cada celda se parte en líneas para que no se monte sobre la siguiente.
      const lineas = celdas.map((c, i) => this.pdf.splitTextToSize(c, cols[i] - 2) as string[]);
      const alto = Math.max(1, ...lineas.map((l) => l.length)) * 4.4 + 1.6;
      this.espacio(alto + 1);
      lineas.forEach((l, i) => {
        const x = alineaciones[i] === 'right' ? xDe(i) + cols[i] : xDe(i);
        this.pdf.text(l, x, this.y, { align: alineaciones[i] });
      });
      this.y += alto;
      this.pdf.setDrawColor(226, 232, 240).setLineWidth(0.2).line(MARGEN, this.y - 3.6, ANCHO - MARGEN, this.y - 3.6);
    };
    this.espacio(22); // El encabezado no queda solo al pie de una página.
    this.pdf.setTextColor(...GRIS);
    dibujar(encabezados, true);
    this.pdf.setTextColor(0, 0, 0);
    for (const f of filas) dibujar(f, false);
    this.y += 2;
  }

  /** Barras verticales: una por día. */
  barrasPorDia(datos: { dia: string; total: number }[]) {
    const alto = 45;
    this.espacio(alto + 14);
    const max = Math.max(1, ...datos.map((d) => d.total));
    const base = this.y + alto;
    const ancho = UTIL / Math.max(1, datos.length);
    this.pdf.setDrawColor(148, 163, 184).setLineWidth(0.3).line(MARGEN, base, ANCHO - MARGEN, base);
    this.pdf.setFillColor(...AZUL);
    datos.forEach((d, i) => {
      const h = (d.total / max) * alto;
      if (h > 0) this.pdf.rect(MARGEN + i * ancho + ancho * 0.15, base - h, ancho * 0.7, h, 'F');
    });
    this.pdf.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...GRIS);
    const cada = Math.max(1, Math.ceil(datos.length / 8));
    datos.forEach((d, i) => {
      if (i % cada === 0 || i === datos.length - 1) this.pdf.text(d.dia.slice(8, 10) + '/' + d.dia.slice(5, 7), MARGEN + i * ancho + ancho / 2, base + 4, { align: 'center' });
    });
    this.pdf.text(`${I.maximo}: ${formatearMonto(max)}`, MARGEN, this.y - 1);
    this.pdf.setTextColor(0, 0, 0);
    this.y = base + 10;
  }

  /** Barras horizontales: parte de cada elemento en el total. */
  barrasHorizontales(datos: { nombre: string; valor: number; texto: string }[]) {
    const max = Math.max(1, ...datos.map((d) => d.valor));
    for (const d of datos) {
      this.espacio(9);
      this.pdf.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(0, 0, 0);
      this.pdf.text(this.pdf.splitTextToSize(d.nombre, 55)[0] as string, MARGEN, this.y);
      const largo = Math.max(0.5, (d.valor / max) * (UTIL - 95));
      this.pdf.setFillColor(...AZUL).rect(MARGEN + 58, this.y - 3.4, largo, 4.2, 'F');
      this.pdf.text(d.texto, ANCHO - MARGEN, this.y, { align: 'right' });
      this.y += 7;
    }
    this.y += 1;
  }

  numerarPaginas() {
    const total = this.pdf.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      this.pdf.setPage(i);
      this.pdf.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...GRIS);
      this.pdf.text(this.pie, MARGEN, 290);
      this.pdf.text(I.pagina(i, total), ANCHO - MARGEN, 290, { align: 'right' });
    }
  }
}

export async function crearInformePdf(negocio: string, punto: string, filtro: string | undefined, inf: Informe, c: Catalogos, ahora = new Date()): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const fecha = `${formatearDia(ahora.toISOString().slice(0, 10))} ${ahora.toTimeString().slice(0, 5)}`;
  const h = new Hoja(pdf, I.pie(negocio, fecha));
  const nombre = <T extends { id: string; nombre: string }>(xs: T[], id: string) => xs.find((x) => x.id === id)?.nombre ?? '—';
  const producto = (id: string) => c.productos.find((p) => p.id === id);
  const r = inf.resumen;

  // Portada breve
  pdf.setFillColor(...AZUL).rect(0, 0, ANCHO, 34, 'F');
  pdf.setTextColor(255, 255, 255).setFont('helvetica', 'bold').setFontSize(20).text(I.titulo, MARGEN, 15);
  pdf.setFont('helvetica', 'normal').setFontSize(12).text(negocio, MARGEN, 23);
  pdf.setFontSize(10).text(`${I.periodo(formatearDia(inf.rango.desde), formatearDia(inf.rango.hasta))} · ${punto}`, MARGEN, 29.5);
  pdf.setTextColor(0, 0, 0);
  h.y = 42;
  if (filtro) h.nota(I.soloProductos(filtro));

  // Cifras principales en recuadros
  const cajas: [string, number, [number, number, number]][] = [
    [I.vendido, r.totalVendido, AZUL],
    [I.ganancia, r.ganancia, r.ganancia < 0 ? ROJO : VERDE],
    [filtro ? I.costoVendido : I.gananciaFinal, filtro ? r.costoVendido : r.gananciaDespuesDeGastos, !filtro && r.gananciaDespuesDeGastos < 0 ? ROJO : VERDE],
  ];
  const anchoCaja = (UTIL - 8) / 3;
  cajas.forEach(([titulo, valor, color], i) => {
    const x = MARGEN + i * (anchoCaja + 4);
    pdf.setDrawColor(203, 213, 225).setFillColor(248, 250, 252).roundedRect(x, h.y, anchoCaja, 20, 2, 2, 'FD');
    pdf.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRIS).text(titulo, x + 3, h.y + 6);
    pdf.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...color).text(formatearMonto(valor), x + 3, h.y + 14.5);
  });
  pdf.setTextColor(0, 0, 0);
  h.y += 27;
  if (r.totalVendido > 0) h.nota(I.porCien(formatearMonto(Math.round(inf.gananciaPorCien * 100))));

  // 1. Resultado del periodo
  h.seccion(I.resultado);
  h.fila(I.vendido, formatearMonto(r.totalVendido));
  h.fila(I.costoVendido, `- ${formatearMonto(r.costoVendido)}`, { sangria: true });
  h.raya();
  h.fila(I.ganancia, formatearMonto(r.ganancia), { fuerte: true, color: r.ganancia < 0 ? ROJO : VERDE });
  if (!filtro) {
    h.fila(I.gastos, `- ${formatearMonto(r.gastos)}`, { sangria: true });
    h.raya();
    h.fila(I.gananciaFinal, formatearMonto(r.gananciaDespuesDeGastos), { fuerte: true, color: r.gananciaDespuesDeGastos < 0 ? ROJO : VERDE });
  }
  h.nota(I.resultadoAyuda);

  // 2. Ventas por día
  if (inf.porDia.length > 1) {
    h.seccion(I.ventasPorDia);
    h.barrasPorDia(inf.porDia);
  }

  // 3. Por producto
  if (inf.porProducto.length) {
    h.seccion(I.porProducto);
    h.barrasHorizontales(inf.porProducto.slice(0, 8).map((f) => ({ nombre: nombre(c.productos, f.productoId), valor: f.totalVendido, texto: formatearMonto(f.totalVendido) })));
    h.tabla([I.producto, I.cantidad, I.vendido, I.ganancia],
      inf.porProducto.map((f) => {
        const p = producto(f.productoId);
        return [p?.nombre ?? '—', p ? cant(f.cantidad, p.unidad) : '', formatearMonto(f.totalVendido), formatearMonto(f.ganancia)];
      }), [4, 2.4, 2.2, 2.2], ['left', 'right', 'right', 'right']);
  }

  // 4. Cómo le pagaron
  if (inf.porFormaPago.length) {
    h.seccion(I.formasDePago);
    for (const f of inf.porFormaPago) h.fila(t.formasPago[f.forma], formatearMonto(f.monto));
    h.nota(I.formasAyuda);
  }

  // 5. Puntos y vendedores
  if (inf.porPunto.length > 1 || inf.porVendedor.length > 1) {
    h.seccion(I.puntosYVendedores);
    if (inf.porPunto.length > 1) {
      h.tabla([t.comun.puntoDeVenta, I.ventas, I.vendido, I.ganancia],
        inf.porPunto.map((g) => [nombre(c.puntos, g.clave), String(g.numeroDeVentas), formatearMonto(g.totalVendido), formatearMonto(g.ganancia)]), [4, 1.4, 2.4, 2.4], ['left', 'right', 'right', 'right']);
    }
    if (inf.porVendedor.length > 1) {
      h.tabla([I.vendedor, I.ventas, I.vendido, I.ganancia],
        inf.porVendedor.map((g) => [nombre(c.usuarios, g.clave), String(g.numeroDeVentas), formatearMonto(g.totalVendido), formatearMonto(g.ganancia)]), [4, 1.4, 2.4, 2.4], ['left', 'right', 'right', 'right']);
    }
  }

  // 6. Gastos y compras
  if (!filtro) {
    h.seccion(I.gastosYCompras);
    if (!inf.gastosPorConcepto.length) h.nota(I.sinGastos);
    for (const g of inf.gastosPorConcepto) h.fila(g.concepto, formatearMonto(g.monto));
    if (inf.gastosPorConcepto.length) { h.raya(); h.fila(I.gastos, formatearMonto(r.gastos), { fuerte: true }); }
    h.fila(I.compras(inf.compras.cantidad), formatearMonto(inf.compras.total));
    h.nota(I.comprasAyuda);
  }

  // 7. Lo que tiene y lo que le deben
  h.seccion(I.loQueTiene);
  h.fila(I.valorInventario, formatearMonto(inf.valorInventario));
  h.fila(I.porCobrar, formatearMonto(inf.totalPorCobrar));
  h.raya();
  h.fila(I.sumaTiene, formatearMonto(inf.valorInventario + inf.totalPorCobrar), { fuerte: true });
  h.nota(I.loQueTieneAyuda);
  if (inf.inventario.length) {
    h.tabla([I.producto, I.enInventario, I.valor],
      inf.inventario.map((f) => {
        const p = producto(f.productoId);
        return [p?.nombre ?? '—', p ? cant(f.cantidad, p.unidad) : '', formatearMonto(f.valor)];
      }), [4, 2.6, 2.4], ['left', 'right', 'right']);
  }
  if (inf.porCobrar.length) {
    h.tabla([I.cliente, I.saldo], inf.porCobrar.map((x) => [nombre(c.clientes, x.clienteId), formatearMonto(x.saldo)]), [6, 3], ['left', 'right']);
  }

  // 8. Cierres de caja
  h.seccion(I.cierres);
  h.fila(I.cierresHechos, String(inf.cierres.total));
  h.fila(I.faltante, formatearMonto(inf.cierres.faltante), { color: inf.cierres.faltante ? ROJO : undefined });
  h.fila(I.sobrante, formatearMonto(inf.cierres.sobrante));
  if (inf.cierres.conDiferencia.length) {
    h.tabla([I.dia, t.comun.puntoDeVenta, I.esperado, I.contado, I.diferencia],
      inf.cierres.conDiferencia.map((x) => [formatearDia(x.dia), nombre(c.puntos, x.puntoId), formatearMonto(x.esperado), formatearMonto(x.contado), formatearMonto(x.diferencia)]),
      [2.2, 2.6, 2.2, 2.2, 2.2], ['left', 'left', 'right', 'right', 'right']);
  } else if (inf.cierres.total) {
    h.nota(I.cierresCuadran);
  }

  h.numerarPaginas();
  return pdf.output('blob');
}
