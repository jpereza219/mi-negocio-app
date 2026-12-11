import { ErrorDeNegocio } from '../errores';
import type { Repositorio } from '../repositorio';
import { haySuficiente } from '../../dominio/inventario';
import type { Ajuste, Centavos, Cliente, FormaPago, Id, Milesimas, Usuario, Venta } from '../../dominio/tipos';
import { exigirDiaAbierto, exigirDueno, exigirPunto, existenciaDe, guardarAdjunto, nuevoId, sello } from './comunes';

export interface DatosDeVenta {
  puntoId: Id;
  productoId: Id;
  cantidad: Milesimas;
  total: Centavos;
  formaPago: FormaPago;
  referencia?: string;
  captura?: Blob;
  clienteId?: Id;
  /** Para crear el cliente en el mismo paso. */
  clienteNuevo?: { nombre: string; telefono?: string };
  ahora?: Date;
}

export async function registrarVenta(repo: Repositorio, usuario: Usuario, d: DatosDeVenta): Promise<Venta> {
  exigirPunto(usuario, d.puntoId);
  if (!(d.cantidad > 0)) throw new ErrorDeNegocio('cantidadInvalida');
  if (!(d.total > 0)) throw new ErrorDeNegocio('montoInvalido');
  const nombreNuevo = d.clienteNuevo?.nombre.trim();
  if (d.formaPago === 'credito' && !d.clienteId && !nombreNuevo) throw new ErrorDeNegocio('clienteObligatorio');

  const negocio = await repo.obtener('negocios', usuario.negocioId);
  const producto = await repo.obtener('productos', d.productoId);
  if (!negocio || !producto) throw new ErrorDeNegocio('noEncontrado');

  const base = sello(usuario, d.puntoId, d.ahora);
  await exigirDiaAbierto(repo, base.negocioId, d.puntoId, base.dia);

  const existencia = await existenciaDe(repo, base.negocioId, d.puntoId, d.productoId);
  if (negocio.inventarioInsuficiente === 'bloquear' && !haySuficiente(existencia.cantidad, d.cantidad)) {
    throw new ErrorDeNegocio('inventarioInsuficiente');
  }

  let clienteId = d.clienteId;
  const clientes: Cliente[] = [];
  if (!clienteId && nombreNuevo) {
    clienteId = nuevoId();
    clientes.push({
      id: clienteId, negocioId: base.negocioId, usuarioId: usuario.id, nombre: nombreNuevo,
      telefono: d.clienteNuevo?.telefono?.trim() || undefined, creadoEn: base.creadoEn,
    });
  }

  const venta: Venta = {
    ...base,
    productoId: d.productoId,
    cantidad: d.cantidad,
    precio: producto.precio,
    costo: existencia.costo,
    total: d.total,
    formaPago: d.formaPago,
    referencia: d.referencia?.trim() || undefined,
    capturaAdjuntoId: await guardarAdjunto(repo, base.negocioId, d.captura),
    clienteId,
  };
  await repo.guardar({
    ventas: [venta],
    clientes,
    existencias: [{ ...existencia, cantidad: existencia.cantidad - d.cantidad }],
  });
  return venta;
}

/** Anular: solo antes del cierre del día y con motivo. La venta se conserva marcada. */
export async function anularVenta(repo: Repositorio, usuario: Usuario, ventaId: Id, motivo: string, ahora = new Date()): Promise<Venta> {
  const venta = await repo.obtener('ventas', ventaId);
  if (!venta) throw new ErrorDeNegocio('noEncontrado');
  exigirPunto(usuario, venta.puntoId);
  if (venta.anulada) throw new ErrorDeNegocio('ventaYaAnulada');
  if (!motivo.trim()) throw new ErrorDeNegocio('motivoObligatorio');
  await exigirDiaAbierto(repo, venta.negocioId, venta.puntoId, venta.dia);

  const existencia = await existenciaDe(repo, venta.negocioId, venta.puntoId, venta.productoId);
  const anulada: Venta = { ...venta, anulada: { por: usuario.id, cuando: ahora.toISOString(), motivo: motivo.trim() } };
  await repo.guardar({
    ventas: [anulada],
    existencias: [{ ...existencia, cantidad: existencia.cantidad + venta.cantidad }],
  });
  return anulada;
}

/**
 * Corrección de una venta de un día ya cerrado (solo dueño). No cambia la venta:
 * crea un ajuste con motivo. `monto` corrige el total vendido y `cantidad` el inventario
 * (positivo: el producto regresa al inventario).
 */
export async function ajustarVentaCerrada(
  repo: Repositorio, usuario: Usuario, ventaId: Id,
  d: { monto: Centavos; cantidad: Milesimas; motivo: string }, ahora = new Date(),
): Promise<Ajuste> {
  exigirDueno(usuario);
  const venta = await repo.obtener('ventas', ventaId);
  if (!venta) throw new ErrorDeNegocio('noEncontrado');
  if (!d.motivo.trim()) throw new ErrorDeNegocio('motivoObligatorio');
  if (d.monto === 0 && d.cantidad === 0) throw new ErrorDeNegocio('montoInvalido');
  const existencia = await existenciaDe(repo, venta.negocioId, venta.puntoId, venta.productoId);
  const ajuste: Ajuste = {
    ...sello(usuario, venta.puntoId, ahora), dia: venta.dia, tipo: 'venta', productoId: venta.productoId,
    monto: d.monto, cantidad: d.cantidad, ventaId, motivo: d.motivo.trim(),
  };
  await repo.guardar({
    ajustes: [ajuste],
    existencias: d.cantidad ? [{ ...existencia, cantidad: existencia.cantidad + d.cantidad }] : [],
  });
  return ajuste;
}
