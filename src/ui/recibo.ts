import { formatearMonto } from '../dominio/dinero';
import { diaDe, formatearDia, formatearHora } from '../dominio/periodos';
import type { Centavos, FormaPago } from '../dominio/tipos';
import { t } from '../textos/es';

export interface LineaDeRecibo { producto: string; cantidad: string; total: Centavos }

/** Recibo corto para el cliente, listo para WhatsApp. No es una factura. */
export function textoDeRecibo(d: {
  negocio: string; ahora: Date; lineas: LineaDeRecibo[]; formaPago: FormaPago; cliente?: string;
}): string {
  const total = d.lineas.reduce((s, l) => s + l.total, 0);
  return [
    `*${t.recibo.titulo(d.negocio)}*`,
    `${formatearDia(diaDe(d.ahora))} · ${formatearHora(d.ahora.toISOString())}`,
    ...(d.cliente ? [t.recibo.cliente(d.cliente)] : []),
    '',
    ...d.lineas.map((l) => `- ${l.producto}: ${l.cantidad} · ${formatearMonto(l.total)}`),
    '',
    `*${t.comun.total}: ${formatearMonto(total)}*`,
    `${t.venta.formaDePago}: ${t.formasPago[d.formaPago]}`,
    '',
    t.recibo.gracias,
    t.recibo.noEsFactura,
  ].join('\n');
}

/** Mensaje amable para recordar un saldo pendiente. */
export const textoDeRecordatorio = (negocio: string, cliente: string, saldo: Centavos) => t.recibo.recordatorio(cliente, negocio, formatearMonto(saldo));
