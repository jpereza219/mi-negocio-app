import { useNavigate } from 'react-router-dom';
import { almacen, cierreDe, diaSinCerrar, prepararCierre, repo, useConsulta } from '../../datos';
import { clientesConSaldo } from '../../dominio/credito';
import { formatearMonto } from '../../dominio/dinero';
import { corregirVentas } from '../../dominio/ganancia';
import { formatearDia, hoy } from '../../dominio/periodos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, AvisosDeCambios, Icono, Pantalla, type NombreIcono } from '../componentes';
import { SelectorDePunto } from '../componentes/SelectorDePunto';
import { rutaDeVenta } from '../modoVenta';
import { RecordatorioDeCopia } from '../pantallas/Copia';

const F = t.facil;

/** Pantalla de todos los días: qué lleva hoy y pocos botones grandes, dichos como habla la persona. */
export function Inicio() {
  const { negocio, usuario, punto, esDueno } = useSesion();
  const navegar = useNavigate();
  const dia = hoy();
  const datos = useConsulta(async () => {
    if (!punto) return null;
    const cierre = await cierreDe(repo, negocio.id, punto.id, dia);
    const caja = await prepararCierre(repo, negocio.id, punto.id, dia, punto.fondoInicial ?? 0);
    const todo = { negocioId: negocio.id };
    const meDeben = esDueno
      ? clientesConSaldo(corregirVentas(await repo.listar('ventas', todo), await repo.listar('ajustes', todo)), await repo.listar('abonos', todo)).reduce((s, c) => s + c.saldo, 0) : 0;
    // Una compra volvió desde el celular de un vendedor sin su costo (ver ponerCostoDeCompra).
    const faltaCosto = esDueno && !!(await almacen.leerSinc(negocio.id))?.llaveDueno && (await repo.listar('compras', todo)).some((c) => c.sinCosto);
    return { faltaCosto, caja, cierre, meDeben, sinCerrar: await diaSinCerrar(repo, negocio.id, punto.id, dia) };
  }, [negocio.id, punto?.id, punto?.fondoInicial, dia, esDueno]);

  const nombre = usuario.nombre.trim().split(/\s+/)[0];
  if (datos === undefined) return <Pantalla titulo={F.hola(nombre)}>{null}</Pantalla>;
  if (!datos || !punto) return <Pantalla titulo={F.hola(nombre)}><Aviso tipo="alerta">{t.venta.sinPunto}</Aviso></Pantalla>;
  const { caja, cierre } = datos;

  return (
    <Pantalla titulo={F.hola(nombre)}>
      {esDueno && <AvisosDeCambios />}
      {esDueno && <RecordatorioDeCopia />}
      <SelectorDePunto oculta />
      <section className="bg-superficie rounded-2xl border border-slate-300 px-4 py-3 grid grid-cols-2 divide-x divide-slate-300">
        <div className="pr-3">
          <h2 className="text-slate-700 font-semibold leading-tight">{F.hoyVendio}</h2>
          <p className="text-2xl font-bold tabular-nums text-green-800 break-words">{formatearMonto(caja.totalVendido)}</p>
        </div>
        <div className="pl-3">
          <h2 className="text-slate-700 font-semibold leading-tight">{cierre ? F.contoHoy : F.debeHaber}</h2>
          <p className="text-2xl font-bold tabular-nums break-words">{formatearMonto(cierre ? cierre.contado : caja.esperado)}</p>
        </div>
      </section>
      {cierre && <Aviso tipo="exito">{F.diaCerrado}</Aviso>}

      {datos.faltaCosto && (
        <button type="button" onClick={() => navegar('/compras')}
          className="relieve min-h-14 px-4 py-2 rounded-2xl border-2 border-red-700 bg-red-50 text-red-900 flex items-center gap-3 text-left font-bold">
          <Icono nombre="alerta" className="size-7" />{F.faltaCosto}
        </button>
      )}
      {datos.sinCerrar && (
        <button type="button" onClick={() => navegar(`/cerrar?dia=${datos.sinCerrar}`)}
          className="relieve min-h-14 px-4 py-2 rounded-2xl border-2 border-red-700 bg-red-50 text-red-900 flex items-center gap-3 text-left font-bold">
          <Icono nombre="alerta" className="size-7" />{F.faltaCerrar(formatearDia(datos.sinCerrar))}
        </button>
      )}

      {!cierre && (
        <button type="button" onClick={() => navegar(rutaDeVenta())}
          className="relieve [--relieve:var(--acento-hondo)] bg-blue-700 text-white rounded-2xl min-h-28 px-4 flex items-center justify-center gap-4 active:brightness-90">
          <Icono nombre="venta" className="size-12" /><span className="text-3xl font-bold">{F.vendi}</span>
        </button>
      )}
      <div className="grid grid-cols-2 gap-3">
        {!cierre && <Grande icono="gasto" texto={F.gaste} detalle={F.gasteAyuda} onClick={() => navegar('/gaste')} />}
        {esDueno && <Grande icono="compra" texto={F.compre} detalle={F.compreAyuda} onClick={() => navegar('/compre')} />}
        {esDueno && !cierre && <Grande icono="efectivo" texto={F.mePagaron} detalle={datos.meDeben > 0 ? F.meDeben(formatearMonto(datos.meDeben).replace(' ', '\u00a0')) : F.mePagaronAyuda} onClick={() => navegar('/me-pagaron')} />}
        {!cierre && !esDueno && <Grande icono="salir" texto={F.saque} detalle={F.saqueAyuda} onClick={() => navegar('/caja')} />}
        <Grande icono="cierre" texto={cierre ? F.verCierre : F.cerrar} detalle={cierre ? undefined : F.cerrarAyuda} onClick={() => navegar(cierre ? '/cierre' : '/cerrar')} />
      </div>
    </Pantalla>
  );
}

function Grande({ icono, texto, detalle, onClick }: { icono: NombreIcono; texto: string; detalle?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="relieve bg-superficie border-2 border-slate-400 rounded-2xl min-h-28 px-2 py-2 flex flex-col items-center justify-center gap-1 text-center active:bg-slate-100">
      <Icono nombre={icono} className="size-9 text-enlace" />
      <span className="text-lg font-bold leading-tight">{texto}</span>
      {detalle && <span className="text-sm text-slate-700 leading-tight">{detalle}</span>}
    </button>
  );
}
