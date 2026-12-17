import { ErrorDeNegocio } from '../errores';
import type { Repositorio } from '../repositorio';
import { diferenciaDeCaja, resumenCaja, type ResumenCaja } from '../../dominio/caja';
import { diferenciaDeInventario } from '../../dominio/inventario';
import type { Ajuste, Centavos, Cierre, Dia, Id, MedicionInventario, Milesimas, Usuario } from '../../dominio/tipos';
import { cierreDe, exigirDueno, exigirPunto, existenciaDe, sello } from './comunes';

/** Lo que el cierre muestra antes de contar el dinero. */
export async function prepararCierre(repo: Repositorio, negocioId: Id, puntoId: Id, dia: Dia, fondoInicial: Centavos): Promise<ResumenCaja> {
  const filtro = { negocioId, puntoId, desde: dia, hasta: dia };
  const [ventas, abonos, gastos, ajustes, movimientos, pagos] = await Promise.all([
    repo.listar('ventas', filtro), repo.listar('abonos', filtro), repo.listar('gastos', filtro), repo.listar('ajustes', filtro),
    repo.listar('movimientosCaja', filtro), repo.listar('pagosProveedores', filtro),
  ]);
  const caja = resumenCaja(fondoInicial, ventas, abonos, gastos, ajustes, movimientos, pagos);
  const cuota = (await repo.obtener('puntos', puntoId))?.cuotaDiaria;
  // Con cuota diaria, el encargado entrega la cuota además de lo que ya había que tener en caja.
  return cuota ? { ...caja, cuota, esperado: caja.esperado + cuota } : caja;
}

export interface DatosDeCierre {
  puntoId: Id;
  fondoInicial: Centavos;
  contado: Centavos;
  /** Medición física opcional, por producto. */
  mediciones?: { productoId: Id; medido: Milesimas }[];
  dia?: Dia;
  ahora?: Date;
}

export async function cerrarDia(repo: Repositorio, usuario: Usuario, d: DatosDeCierre): Promise<Cierre> {
  exigirPunto(usuario, d.puntoId);
  if (!(d.contado >= 0) || !(d.fondoInicial >= 0)) throw new ErrorDeNegocio('montoInvalido');
  const base = sello(usuario, d.puntoId, d.ahora);
  const dia = d.dia ?? base.dia;
  if (await cierreDe(repo, base.negocioId, d.puntoId, dia)) throw new ErrorDeNegocio('cierreYaHecho');
  const negocio = await repo.obtener('negocios', base.negocioId);
  if (!negocio) throw new ErrorDeNegocio('noEncontrado');

  const caja = await prepararCierre(repo, base.negocioId, d.puntoId, dia, d.fondoInicial);
  const inventario: MedicionInventario[] = [];
  for (const m of d.mediciones ?? []) {
    const esperado = (await existenciaDe(repo, base.negocioId, d.puntoId, m.productoId)).cantidad;
    const r = diferenciaDeInventario(m.medido, esperado, negocio.toleranciaInventarioPct);
    inventario.push({ productoId: m.productoId, esperado, medido: m.medido, diferencia: r.diferencia, alerta: r.alerta });
  }
  const cierre: Cierre = {
    ...base, dia, fondoInicial: d.fondoInicial, ...caja,
    contado: d.contado, diferencia: diferenciaDeCaja(d.contado, caja.esperado), inventario,
  };
  await repo.guardar({ cierres: [cierre] });
  return cierre;
}

export async function marcarRevisado(repo: Repositorio, usuario: Usuario, cierreId: Id, ahora = new Date()): Promise<Cierre> {
  exigirDueno(usuario);
  const cierre = await repo.obtener('cierres', cierreId);
  if (!cierre) throw new ErrorDeNegocio('noEncontrado');
  const revisado: Cierre = { ...cierre, revisado: { por: usuario.id, cuando: ahora.toISOString() } };
  await repo.guardar({ cierres: [revisado] });
  return revisado;
}

/** El dueño acepta una diferencia de inventario: se genera un ajuste con motivo y el inventario queda en lo medido. */
export async function aceptarDiferenciaDeInventario(
  repo: Repositorio, usuario: Usuario, cierreId: Id, productoId: Id, motivo: string, ahora = new Date(),
): Promise<Ajuste> {
  exigirDueno(usuario);
  const cierre = await repo.obtener('cierres', cierreId);
  const medicion = cierre?.inventario.find((m) => m.productoId === productoId);
  if (!cierre || !medicion) throw new ErrorDeNegocio('noEncontrado');
  if (medicion.ajusteId) throw new ErrorDeNegocio('diferenciaYaAceptada');
  if (!motivo.trim()) throw new ErrorDeNegocio('motivoObligatorio');
  const existencia = await existenciaDe(repo, cierre.negocioId, cierre.puntoId, productoId);
  const ajuste: Ajuste = {
    ...sello(usuario, cierre.puntoId, ahora), tipo: 'inventario', productoId,
    cantidad: medicion.diferencia, cierreId, motivo: motivo.trim(),
  };
  await repo.guardar({
    ajustes: [ajuste],
    existencias: [{ ...existencia, cantidad: existencia.cantidad + medicion.diferencia }],
    cierres: [{ ...cierre, inventario: cierre.inventario.map((m) => (m.productoId === productoId ? { ...m, ajusteId: ajuste.id } : m)) }],
  });
  return ajuste;
}
