import { ErrorDeNegocio } from '../errores';
import type { Repositorio } from '../repositorio';
import { claveDeProveedor, deudasConProveedores } from '../../dominio/credito';
import type { Centavos, Dia, Id, MovimientoCaja, PagoProveedor, TipoMovimientoCaja, Usuario } from '../../dominio/tipos';
import { exigirDiaAbierto, exigirDueno, exigirPunto, sello } from './comunes';

export interface DatosDeMovimientoCaja { puntoId: Id; tipo: TipoMovimientoCaja; monto: Centavos; nota?: string; ahora?: Date }

/**
 * Retiro del dueño, depósito al banco o entrada de dinero. Lo registra el dueño o el vendedor de ese punto
 * (por ejemplo, cuando entrega dinero al dueño a media jornada). Cambia el dinero esperado del cierre.
 */
export async function registrarMovimientoCaja(repo: Repositorio, usuario: Usuario, d: DatosDeMovimientoCaja): Promise<MovimientoCaja> {
  if (!d.puntoId) throw new ErrorDeNegocio('puntoObligatorio');
  exigirPunto(usuario, d.puntoId);
  if (!(d.monto > 0)) throw new ErrorDeNegocio('montoInvalido');
  const base = sello(usuario, d.puntoId, d.ahora);
  await exigirDiaAbierto(repo, base.negocioId, d.puntoId, base.dia);
  const movimiento: MovimientoCaja = { ...base, tipo: d.tipo, monto: d.monto, nota: d.nota?.trim() || undefined };
  await repo.guardar({ movimientosCaja: [movimiento] });
  return movimiento;
}

export interface DatosDePagoProveedor { puntoId: Id; proveedor: string; monto: Centavos; deCaja: boolean; dia?: Dia; ahora?: Date }

/** Pago a un proveedor por compras a crédito. No puede pasar de lo que se le debe. Solo dueño. */
export async function registrarPagoProveedor(repo: Repositorio, usuario: Usuario, d: DatosDePagoProveedor): Promise<PagoProveedor> {
  exigirDueno(usuario);
  if (!d.puntoId) throw new ErrorDeNegocio('puntoObligatorio');
  if (!d.proveedor.trim()) throw new ErrorDeNegocio('proveedorObligatorio');
  if (!(d.monto > 0)) throw new ErrorDeNegocio('montoInvalido');
  const filtro = { negocioId: usuario.negocioId };
  const deudas = deudasConProveedores(await repo.listar('compras', filtro), await repo.listar('pagosProveedores', filtro));
  const deuda = deudas.find((x) => x.clave === claveDeProveedor(d.proveedor));
  if (!deuda || d.monto > deuda.saldo) throw new ErrorDeNegocio('pagoMayorQueDeuda');
  const base = sello(usuario, d.puntoId, d.ahora);
  const pago: PagoProveedor = { ...base, dia: d.dia ?? base.dia, proveedor: deuda.proveedor, monto: d.monto, deCaja: d.deCaja };
  if (pago.deCaja) await exigirDiaAbierto(repo, base.negocioId, d.puntoId, pago.dia);
  await repo.guardar({ pagosProveedores: [pago] });
  return pago;
}
