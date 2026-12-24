import { ErrorDeNegocio } from '../errores';
import type { Repositorio } from '../repositorio';
import { costoTrasCompra } from '../../dominio/costo';
import type { Ajuste, Centavos, Compra, Dia, Gasto, Id, Milesimas, MovimientoCaja, Unidad, Usuario } from '../../dominio/tipos';
import { exigirDiaAbierto, exigirDueno, exigirPunto, existenciaDe, guardarAdjunto, sello } from './comunes';

export interface DatosDeCompra {
  puntoId: Id;
  productoId: Id;
  /** Cantidad en unidad base. */
  cantidad: Milesimas;
  cantidadEscrita?: Milesimas;
  unidadEscrita?: Unidad;
  costoTotal: Centavos;
  dia?: Dia;
  proveedor?: string;
  /** Comprada a crédito: necesita el nombre del proveedor. */
  aCredito?: boolean;
  /** Se pagó con dinero de la caja: además queda como salida de caja, para que el cierre cuadre. */
  deCaja?: boolean;
  nota?: string;
  recibo?: Blob;
  ahora?: Date;
}

/** Suma al inventario del punto y recalcula el costo por unidad. Solo dueño. */
export async function registrarCompra(repo: Repositorio, usuario: Usuario, d: DatosDeCompra): Promise<Compra> {
  exigirDueno(usuario);
  if (!d.puntoId) throw new ErrorDeNegocio('puntoObligatorio');
  if (!(d.cantidad > 0)) throw new ErrorDeNegocio('cantidadInvalida');
  if (!(d.costoTotal > 0)) throw new ErrorDeNegocio('montoInvalido');
  if (d.aCredito && !d.proveedor?.trim()) throw new ErrorDeNegocio('proveedorObligatorio');
  const producto = await repo.obtener('productos', d.productoId);
  if (!producto) throw new ErrorDeNegocio('noEncontrado');

  const base = sello(usuario, d.puntoId, d.ahora);
  const deCaja = !!d.deCaja && !d.aCredito;
  if (deCaja) await exigirDiaAbierto(repo, base.negocioId, d.puntoId, d.dia ?? base.dia);
  const existencia = await existenciaDe(repo, base.negocioId, d.puntoId, d.productoId);
  const costoDespues = costoTrasCompra(existencia.cantidad, existencia.costo, d.cantidad, d.costoTotal);
  const compra: Compra = {
    ...base,
    dia: d.dia ?? base.dia,
    productoId: d.productoId,
    cantidad: d.cantidad,
    cantidadEscrita: d.cantidadEscrita ?? d.cantidad,
    unidadEscrita: d.unidadEscrita ?? producto.unidad,
    costoTotal: d.costoTotal,
    proveedor: d.proveedor?.trim() || undefined,
    aCredito: d.aCredito || undefined,
    nota: d.nota?.trim() || undefined,
    reciboAdjuntoId: await guardarAdjunto(repo, base.negocioId, d.recibo, true),
    inventarioAntes: existencia.cantidad,
    costoAntes: existencia.costo,
    costoDespues,
    precioVigente: producto.precio,
  };
  const salida: MovimientoCaja | undefined = deCaja
    ? { ...sello(usuario, d.puntoId, d.ahora), dia: compra.dia, tipo: 'retiro', monto: d.costoTotal, nota: `Compra: ${producto.nombre}` } : undefined;
  await repo.guardar({
    ...(salida ? { movimientosCaja: [salida] } : {}),
    compras: [compra],
    existencias: [{ ...existencia, cantidad: existencia.cantidad + d.cantidad, costo: costoDespues }],
  });
  return compra;
}

export interface DatosDeGasto { puntoId: Id; concepto: string; monto: Centavos; deCaja: boolean; dia?: Dia; ahora?: Date }

export async function registrarGasto(repo: Repositorio, usuario: Usuario, d: DatosDeGasto): Promise<Gasto> {
  // El vendedor solo anota gastos de hoy pagados con el dinero de su caja (por ejemplo, el combustible del mototaxi).
  if (usuario.rol === 'vendedor') {
    exigirPunto(usuario, d.puntoId);
    if (!d.deCaja || (d.dia && d.dia !== sello(usuario, d.puntoId, d.ahora).dia)) throw new ErrorDeNegocio('soloDueno');
  }
  if (!d.puntoId) throw new ErrorDeNegocio('puntoObligatorio');
  if (!d.concepto.trim()) throw new ErrorDeNegocio('conceptoObligatorio');
  if (!(d.monto > 0)) throw new ErrorDeNegocio('montoInvalido');
  const base = sello(usuario, d.puntoId, d.ahora);
  const gasto: Gasto = { ...base, dia: d.dia ?? base.dia, concepto: d.concepto.trim(), monto: d.monto, deCaja: d.deCaja };
  // Un gasto pagado de la caja cambia el dinero esperado: no puede entrar a un día ya cerrado.
  if (gasto.deCaja) await exigirDiaAbierto(repo, base.negocioId, d.puntoId, gasto.dia);
  await repo.guardar({ gastos: [gasto] });
  return gasto;
}

/** Ajuste manual de inventario (solo dueño), con motivo. Positivo suma, negativo resta. */
export async function ajustarInventario(
  repo: Repositorio, usuario: Usuario,
  d: { puntoId: Id; productoId: Id; cantidad: Milesimas; motivo: string; ahora?: Date },
): Promise<Ajuste> {
  exigirDueno(usuario);
  if (!d.cantidad) throw new ErrorDeNegocio('cantidadInvalida');
  if (!d.motivo.trim()) throw new ErrorDeNegocio('motivoObligatorio');
  const base = sello(usuario, d.puntoId, d.ahora);
  const existencia = await existenciaDe(repo, base.negocioId, d.puntoId, d.productoId);
  const ajuste: Ajuste = { ...base, tipo: 'inventario', productoId: d.productoId, cantidad: d.cantidad, motivo: d.motivo.trim() };
  await repo.guardar({ ajustes: [ajuste], existencias: [{ ...existencia, cantidad: existencia.cantidad + d.cantidad }] });
  return ajuste;
}

/**
 * Escribe lo que costó una compra que llegó sin ese dato (volvió desde el celular de un vendedor, que nunca lo recibe).
 * Con eso se completan las ganancias que estaban estimadas. Solo dueño.
 */
export async function ponerCostoDeCompra(
  repo: Repositorio & { completarCostos(negocioId: Id): Promise<number> }, usuario: Usuario, compraId: Id, costoTotal: Centavos,
): Promise<void> {
  exigirDueno(usuario);
  if (!(costoTotal > 0)) throw new ErrorDeNegocio('montoInvalido');
  const compra = await repo.obtener('compras', compraId);
  if (!compra?.sinCosto) throw new ErrorDeNegocio('noEncontrado');
  const { sinCosto: _, ...resto } = compra;
  const costoAntes = (await existenciaDe(repo, compra.negocioId, compra.puntoId, compra.productoId)).costo;
  await repo.guardar({ compras: [{ ...resto, costoTotal, costoAntes, costoDespues: costoTrasCompra(compra.inventarioAntes, costoAntes, compra.cantidad, costoTotal) }] });
  await repo.completarCostos(compra.negocioId);
}
