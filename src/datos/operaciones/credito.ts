import { ErrorDeNegocio } from '../errores';
import type { Repositorio } from '../repositorio';
import { corregirVentas } from '../../dominio/ganancia';
import { saldosPorCliente } from '../../dominio/credito';
import type { Abono, Centavos, Id, Usuario } from '../../dominio/tipos';
import { exigirDiaAbierto, exigirDueno, sello } from './comunes';

export interface DatosDeAbono { clienteId: Id; puntoId: Id; monto: Centavos; formaPago: Abono['formaPago']; ahora?: Date }

/** Registra un abono. Si es en efectivo, entra a la caja del día del punto indicado. */
export async function registrarAbono(repo: Repositorio, usuario: Usuario, d: DatosDeAbono): Promise<Abono> {
  exigirDueno(usuario);
  if (!d.puntoId) throw new ErrorDeNegocio('puntoObligatorio');
  if (!(d.monto > 0)) throw new ErrorDeNegocio('montoInvalido');
  const filtro = { negocioId: usuario.negocioId };
  const saldo = saldosPorCliente(corregirVentas(await repo.listar('ventas', filtro), await repo.listar('ajustes', filtro)), await repo.listar('abonos', filtro)).get(d.clienteId) ?? 0;
  if (d.monto > saldo) throw new ErrorDeNegocio('abonoMayorQueSaldo');
  const base = sello(usuario, d.puntoId, d.ahora);
  if (d.formaPago === 'efectivo') await exigirDiaAbierto(repo, base.negocioId, d.puntoId, base.dia);
  const abono: Abono = { ...base, clienteId: d.clienteId, monto: d.monto, formaPago: d.formaPago };
  await repo.guardar({ abonos: [abono] });
  return abono;
}
