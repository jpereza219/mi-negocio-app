import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { aceptarDiferenciaDeInventario, marcarRevisado, repo, useConsulta, llegoDespuesDelCierre } from '../../datos';
import { formatearMonto } from '../../dominio/dinero';
import { formatearDia, formatearHora } from '../../dominio/periodos';
import { FORMAS_PAGO, type Cierre, type MedicionInventario, type Unidad } from '../../dominio/tipos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, Boton, Campo, Confirmacion, Etiqueta, Fila, Pantalla, Tarjeta, Titulo } from '../componentes';
import { cant, mensajeDeError } from '../formato';

/** "La caja cuadra.", "Sobran L 5.00.", "Faltan L 35.00." */
export function textoDiferenciaCaja(diferencia: number): string {
  if (diferencia === 0) return t.cierre.cuadra;
  return diferencia > 0 ? t.cierre.sobra(formatearMonto(diferencia)) : t.cierre.falta(formatearMonto(-diferencia));
}

export function textoDiferenciaInventario(diferencia: number, unidad: Unidad, alerta: boolean): string {
  if (diferencia === 0) return t.cierre.invCuadra;
  const base = diferencia > 0 ? t.cierre.invSobra(cant(diferencia, unidad)) : t.cierre.invFalta(cant(-diferencia, unidad));
  return `${base} ${alerta ? t.cierre.fueraTolerancia : t.cierre.dentroTolerancia}`;
}

/** Etiqueta corta de la diferencia de caja, con ícono además del color. */
export function EtiquetaDiferencia({ diferencia }: { diferencia: number }) {
  return (
    <Etiqueta tono={diferencia < 0 ? 'rojo' : 'verde'} icono={diferencia < 0 ? 'alerta' : 'ok'}>{textoDiferenciaCaja(diferencia)}</Etiqueta>
  );
}

/** Historial de cierres (dueño). */
export function Cierres() {
  const { negocio, puntos } = useSesion();
  const navegar = useNavigate();
  const cierres = useConsulta(async () =>
    (await repo.listar('cierres', { negocioId: negocio.id })).sort((a, b) => b.dia.localeCompare(a.dia) || a.puntoId.localeCompare(b.puntoId)),
  [negocio.id]);
  return (
    <Pantalla titulo={t.cierre.historial} volver>
      <Boton icono="cierre" onClick={() => navegar('/cierre')}>{t.cierre.hacer}</Boton>
      {cierres?.length === 0 && <p className="text-slate-700 text-center py-4">{t.cierre.sinCierres}</p>}
      <ul className="flex flex-col gap-2">
        {cierres?.slice(0, 120).map((c) => <li key={c.id}><ResumenDeCierre cierre={c} punto={puntos.find((p) => p.id === c.puntoId)?.nombre} onClick={() => navegar(`/cierres/${c.id}`)} /></li>)}
      </ul>
    </Pantalla>
  );
}

export function ResumenDeCierre({ cierre, punto, onClick }: { cierre: Cierre; punto?: string; onClick: () => void }) {
  const alerta = cierre.inventario.some((m) => m.alerta && !m.ajusteId);
  return (
    <button type="button" onClick={onClick} className="w-full text-left bg-superficie rounded-xl border border-slate-300 p-3 active:bg-slate-100">
      <span className="flex justify-between gap-2 font-semibold">
        <span>{formatearDia(cierre.dia)} · {punto}</span>
        <span className="tabular-nums">{formatearMonto(cierre.totalVendido)}</span>
      </span>
      <span className="flex flex-wrap gap-1.5 mt-1.5">
        <EtiquetaDiferencia diferencia={cierre.diferencia} />
        {alerta && <Etiqueta tono="rojo" icono="alerta">{t.cierre.alertaInventario}</Etiqueta>}
        <Etiqueta tono="gris" icono={cierre.revisado ? 'ok' : undefined}>{cierre.revisado ? t.cierre.revisado : t.cierre.sinRevisar}</Etiqueta>
      </span>
    </button>
  );
}

export function PantallaDeCierre() {
  const { id } = useParams();
  const cierre = useConsulta(async () => (id ? (await repo.obtener('cierres', id)) ?? null : null), [id]);
  return (
    <Pantalla titulo={t.cierre.detalle} volver>
      {cierre === null ? <Aviso tipo="error">{t.errores.noEncontrado}</Aviso> : cierre && <DetalleDeCierre cierre={cierre} />}
    </Pantalla>
  );
}

/** Detalle de un cierre. El dueño puede marcarlo como revisado y aceptar diferencias de inventario. */
export function DetalleDeCierre({ cierre }: { cierre: Cierre }) {
  const { negocio, usuario, esDueno } = useSesion();
  const [aceptar, setAceptar] = useState<MedicionInventario>();
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const datos = useConsulta(async () => {
    const f = { negocioId: negocio.id };
    const [productos, usuarios, puntos] = await Promise.all([repo.listar('productos', f), repo.listar('usuarios', f), repo.listar('puntos', f)]);
    return { productos, usuarios, puntos, despues: await llegoDespuesDelCierre(repo, cierre) };
  }, [negocio.id, cierre.id]);
  if (!datos) return null;
  const nombre = (uid: string) => datos.usuarios.find((u) => u.id === uid)?.nombre ?? '';
  const producto = (pid: string) => datos.productos.find((p) => p.id === pid);

  return (
    <>
      <p className="font-semibold">
        {datos.puntos.find((p) => p.id === cierre.puntoId)?.nombre} · {formatearDia(cierre.dia)}<br />
        <span className="font-normal text-slate-700">{t.cierre.hechoPor(nombre(cierre.usuarioId), formatearHora(cierre.creadoEn))}</span>
      </p>
      <Tarjeta>
        <Fila fuerte etiqueta={t.cierre.totalVendido} valor={formatearMonto(cierre.totalVendido)} />
        {FORMAS_PAGO.map((f) => <Fila key={f} etiqueta={t.formasPago[f]} valor={formatearMonto(cierre.porFormaPago[f] ?? 0)} />)}
      </Tarjeta>
      <Tarjeta>
        <Fila etiqueta={t.cierre.fondoInicial} valor={formatearMonto(cierre.fondoInicial)} />
        <Fila etiqueta={t.formasPago.efectivo} valor={formatearMonto(cierre.porFormaPago.efectivo)} />
        <Fila etiqueta={t.cierre.abonosEfectivo} valor={formatearMonto(cierre.abonosEfectivo)} />
        <Fila etiqueta={t.cierre.gastosCaja} valor={formatearMonto(-cierre.gastosCaja)} />
        {!!cierre.retiros && <Fila etiqueta={t.cierre.retiros} valor={formatearMonto(-cierre.retiros)} />}
        {!!cierre.ingresos && <Fila etiqueta={t.cierre.ingresos} valor={formatearMonto(cierre.ingresos)} />}
        {!!cierre.pagosProveedores && <Fila etiqueta={t.cierre.pagosProveedores} valor={formatearMonto(-cierre.pagosProveedores)} />}
        {!!cierre.cuota && <Fila etiqueta={t.cierre.cuota} valor={formatearMonto(cierre.cuota)} />}
        <Fila fuerte etiqueta={t.cierre.esperado} valor={formatearMonto(cierre.esperado)} />
        <Fila fuerte etiqueta={cierre.cuota ? t.cierre.entregado : t.cierre.contado} valor={formatearMonto(cierre.contado)} />
      </Tarjeta>
      <Aviso tipo={cierre.diferencia < 0 ? 'alerta' : 'exito'}>{t.cierre.diferencia}: {textoDiferenciaCaja(cierre.diferencia)}</Aviso>

      {(datos.despues.vendido !== 0 || datos.despues.esperado !== 0) && (
        <Aviso tipo="alerta">{t.cierre.llegoDespues(formatearMonto(datos.despues.vendido), formatearMonto(cierre.esperado + datos.despues.esperado))}</Aviso>
      )}

      {cierre.inventario.length > 0 && (
        <Tarjeta className="flex flex-col gap-3">
          <Titulo>{t.cierre.inventario}</Titulo>
          {cierre.inventario.map((m) => {
            const p = producto(m.productoId);
            if (!p) return null;
            return (
              <div key={m.productoId} className="border-t border-slate-200 pt-2 first:border-0">
                <p className="font-semibold">{p.nombre}</p>
                <Fila etiqueta={t.cierre.esperadoInv} valor={cant(m.esperado, p.unidad)} />
                <Fila etiqueta={t.cierre.medido} valor={cant(m.medido, p.unidad)} />
                <Aviso tipo={m.alerta ? 'alerta' : 'exito'}>{textoDiferenciaInventario(m.diferencia, p.unidad, m.alerta)}</Aviso>
                {m.ajusteId
                  ? <p className="mt-2"><Etiqueta tono="gris" icono="ok">{t.cierre.diferenciaAceptada}</Etiqueta></p>
                  : esDueno && m.diferencia !== 0 && (
                    <Boton className="mt-2" variante="secundario" onClick={() => { setMotivo(''); setError(''); setAceptar(m); }}>{t.cierre.aceptarDiferencia}</Boton>
                  )}
              </div>
            );
          })}
        </Tarjeta>
      )}

      {cierre.revisado
        ? <Aviso tipo="info">{t.cierre.revisadoPor(nombre(cierre.revisado.por))}</Aviso>
        : esDueno && <Boton icono="ok" variante="exito" onClick={() => void marcarRevisado(repo, usuario, cierre.id)}>{t.cierre.marcarRevisado}</Boton>}

      {aceptar && (
        <Confirmacion titulo={t.cierre.aceptarDiferencia} error={error} onCancelar={() => setAceptar(undefined)}
          onConfirmar={() => aceptarDiferenciaDeInventario(repo, usuario, cierre.id, aceptar.productoId, motivo).then(() => setAceptar(undefined), (e) => setError(mensajeDeError(e)))}>
          <Fila etiqueta={producto(aceptar.productoId)?.nombre} valor={cant(aceptar.diferencia, producto(aceptar.productoId)?.unidad ?? 'unidad')} />
          <p className="py-2">{t.cierre.aceptarExplicacion}</p>
          <div className="py-2"><Campo etiqueta={t.comun.motivo} valor={motivo} onCambio={setMotivo} maximo={120} /></div>
        </Confirmacion>
      )}
    </>
  );
}
