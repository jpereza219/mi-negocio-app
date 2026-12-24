/**
 * Datos del informe del periodo (PDF). Funciones puras: reciben los registros y devuelven cifras.
 */
import { costoDe } from './costo';
import { clientesConSaldo } from './credito';
import { corregirVentas, gananciaDeVenta, resumenPeriodo, vigentes, type ResumenPeriodo } from './ganancia';
import { ventasPorDia, ventasPorPunto, ventasPorVendedor, type Grupo } from './reportes';
import type { Rango } from './periodos';
import {
  FORMAS_PAGO, type Abono, type Ajuste, type Centavos, type Cierre, type Compra, type Dia, type Existencia, type FormaPago,
  type Gasto, type Id, type Milesimas, type Producto, type Venta,
} from './tipos';

export interface FilaProducto { productoId: Id; cantidad: Milesimas; totalVendido: Centavos; ganancia: Centavos }
export interface FilaInventario { productoId: Id; cantidad: Milesimas; valor: Centavos }

export interface Informe {
  rango: Rango;
  resumen: ResumenPeriodo;
  /** De cada L 100 vendidos, cuánto quedó de ganancia antes de gastos (en lempiras, con decimales). */
  gananciaPorCien: number;
  gastosPorConcepto: { concepto: string; monto: Centavos }[];
  porFormaPago: { forma: FormaPago; monto: Centavos }[];
  porProducto: FilaProducto[];
  porPunto: Grupo[];
  porVendedor: Grupo[];
  porDia: { dia: Dia; total: Centavos }[];
  compras: { cantidad: number; total: Centavos };
  inventario: FilaInventario[];
  valorInventario: Centavos;
  porCobrar: { clienteId: Id; saldo: Centavos }[];
  totalPorCobrar: Centavos;
  cierres: { total: number; conDiferencia: Cierre[]; faltante: Centavos; sobrante: Centavos };
}

export interface DatosDeInforme {
  rango: Rango;
  /** Del periodo. */
  ventas: Venta[];
  gastos: Gasto[];
  ajustes: Ajuste[];
  compras: Compra[];
  cierres: Cierre[];
  productos: Producto[];
  existencias: Existencia[];
  /** De todo el tiempo y ya corregidas: el saldo de crédito no depende del periodo. */
  ventasACredito: Venta[];
  abonos: Abono[];
}

export function armarInforme(d: DatosDeInforme): Informe {
  const resumen = resumenPeriodo(d.ventas, d.gastos, d.ajustes, d.cierres);
  const corregidas = corregirVentas(d.ventas, d.ajustes);
  const activas = vigentes(corregidas);

  const gastos = new Map<string, Centavos>();
  for (const g of d.gastos) {
    const k = g.concepto.trim() || '—';
    gastos.set(k, (gastos.get(k) ?? 0) + g.monto);
  }

  const formas = new Map<FormaPago, Centavos>();
  for (const v of activas) formas.set(v.formaPago, (formas.get(v.formaPago) ?? 0) + v.total);

  const productos = new Map<Id, FilaProducto>();
  for (const v of activas) {
    const f = productos.get(v.productoId) ?? { productoId: v.productoId, cantidad: 0, totalVendido: 0, ganancia: 0 };
    f.cantidad += v.cantidad;
    f.totalVendido += v.total;
    f.ganancia += gananciaDeVenta(v);
    productos.set(v.productoId, f);
  }

  const servicios = new Set(d.productos.filter((p) => p.servicio).map((p) => p.id));
  const porProductoInv = new Map<Id, FilaInventario>();
  for (const e of d.existencias) {
    if (servicios.has(e.productoId) || e.cantidad <= 0) continue;
    const f = porProductoInv.get(e.productoId) ?? { productoId: e.productoId, cantidad: 0, valor: 0 };
    f.cantidad += e.cantidad;
    f.valor += costoDe(e.costo, e.cantidad);
    porProductoInv.set(e.productoId, f);
  }
  const inventario = [...porProductoInv.values()].sort((a, b) => b.valor - a.valor);

  const porCobrar = clientesConSaldo(d.ventasACredito, d.abonos);
  const conDiferencia = d.cierres.filter((c) => c.diferencia !== 0).sort((a, b) => a.dia.localeCompare(b.dia));

  return {
    rango: d.rango,
    resumen,
    gananciaPorCien: resumen.totalVendido > 0 ? Math.round((resumen.ganancia * 10000) / resumen.totalVendido) / 100 : 0,
    gastosPorConcepto: [...gastos].map(([concepto, monto]) => ({ concepto, monto })).sort((a, b) => b.monto - a.monto),
    porFormaPago: FORMAS_PAGO.filter((f) => formas.get(f)).map((forma) => ({ forma, monto: formas.get(forma)! })),
    porProducto: [...productos.values()].sort((a, b) => b.totalVendido - a.totalVendido),
    porPunto: ventasPorPunto(corregidas),
    porVendedor: ventasPorVendedor(corregidas),
    porDia: ventasPorDia(corregidas, d.rango),
    compras: { cantidad: d.compras.length, total: d.compras.reduce((s, c) => s + c.costoTotal, 0) },
    inventario,
    valorInventario: inventario.reduce((s, f) => s + f.valor, 0),
    porCobrar,
    totalPorCobrar: porCobrar.reduce((s, c) => s + c.saldo, 0),
    cierres: {
      total: d.cierres.length,
      conDiferencia,
      faltante: conDiferencia.filter((c) => c.diferencia < 0).reduce((s, c) => s - c.diferencia, 0),
      sobrante: conDiferencia.filter((c) => c.diferencia > 0).reduce((s, c) => s + c.diferencia, 0),
    },
  };
}
