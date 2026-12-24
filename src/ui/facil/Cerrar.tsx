import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cerrarDia, cierreDe, prepararCierre, repo, useConsulta } from '../../datos';
import { diferenciaDeCaja } from '../../dominio/caja';
import { formatearMonto, leerMonto, montoATexto } from '../../dominio/dinero';
import { BILLETES } from '../../dominio/lineaDeVenta';
import { formatearDia, hoy } from '../../dominio/periodos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, Boton, CampoNumerico, Fila, Icono, Opciones, Pantalla, Tarjeta } from '../componentes';
import { SelectorDePunto } from '../componentes/SelectorDePunto';
import { mensajeDeError } from '../formato';
import { Cuanto, Listo, Pregunta, usePasos } from './Pregunta';

const F = t.facil;

/** Cerrar el día en dos pasos: contar el dinero y ver si está completo. */
export function Cerrar() {
  const { negocio, usuario, punto, esDueno } = useSesion();
  const navegar = useNavigate();
  // Normalmente se cierra hoy; desde el aviso del inicio se cierra un día que quedó pendiente.
  const [dia] = useState(() => { const d = new URLSearchParams(location.hash.split('?')[1]).get('dia'); return d && /^\d{4}-\d\d-\d\d$/.test(d) && d < hoy() ? d : hoy(); });
  const deHoy = dia === hoy();
  const [como, setComo] = useState<'billetes' | 'total'>('billetes');
  const [billetes, setBilletes] = useState<Record<number, number>>({});
  const [monto, setMonto] = useState('');
  const [contadoYa, setContadoYa] = useState(false);
  const [fondo, setFondo] = useState<string>();
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [hecho, setHecho] = useState<number>();
  const fondoCentavos = fondo === undefined ? punto?.fondoInicial ?? 0 : leerMonto(fondo) ?? 0;
  const datos = useConsulta(async () => (punto ? {
    caja: await prepararCierre(repo, negocio.id, punto.id, dia, fondoCentavos), cierre: await cierreDe(repo, negocio.id, punto.id, dia),
  } : null), [negocio.id, punto?.id, dia, fondoCentavos]);
  const contado = como === 'billetes' ? BILLETES.reduce((s, b) => s + b * 100 * (billetes[b] ?? 0), 0) : leerMonto(monto) ?? 0;
  const { paso, ir } = usePasos(contadoYa ? 2 : 1);
  const falta = hecho !== undefined && hecho < 0;

  const frase = (d: number) => (d === 0 ? F.estaCompleto : d < 0 ? F.faltan(formatearMonto(-d)) : F.sobran(formatearMonto(d)));
  if (hecho !== undefined) {
    return (
      <Listo alerta={falta} titulo={F.diaCerradoListo} detalle={frase(hecho)} leer={`${F.diaCerradoListo}. ${frase(hecho)}. ${falta ? F.quedaAnotado : F.hastaManana}`}>
        <p className="text-center text-lg font-semibold">{falta ? F.quedaAnotado : F.hastaManana}</p>
        {deHoy && <Boton variante="secundario" icono="cierre" onClick={() => navegar('/cierre', { replace: true })}>{F.verCierre}</Boton>}
      </Listo>
    );
  }
  if (datos === undefined) return null;
  if (!datos || !punto) return <Pantalla titulo={F.cerrar} volver><Aviso tipo="alerta">{t.venta.sinPunto}</Aviso></Pantalla>;
  if (datos.cierre) {
    return (
      <Pantalla titulo={F.cerrar} volver>
        {esDueno && <SelectorDePunto />}
        <Aviso tipo="exito">{F.diaCerrado}</Aviso>
        <Boton variante="secundario" icono="cierre" onClick={() => navegar('/cierre')}>{F.verCierre}</Boton>
      </Pantalla>
    );
  }
  const { caja } = datos;
  if (paso === 1) {
    const sumar = (b: number, n: number) => setBilletes((x) => ({ ...x, [b]: Math.max(0, Math.min(9999, (x[b] ?? 0) + n)) }));
    return (
      <Pregunta paso={1} pasos={2} pregunta={caja.cuota ? F.cuentaEntrega : F.cuentaCaja} leer={formatearMonto(contado)}
        pie={<Boton icono="siguiente" className="text-lg" onClick={() => { setContadoYa(true); ir(2); }}>{F.hay(formatearMonto(contado))}</Boton>}>
        {!deHoy && <Aviso tipo="info">{F.cierraDia(formatearDia(dia))}</Aviso>}
        {esDueno && <SelectorDePunto oculta />}
        <Opciones oculta etiqueta={F.comoContar} valor={como} onCambio={setComo} opciones={[{ valor: 'billetes', texto: F.porBilletes }, { valor: 'total', texto: F.yaSeElTotal }]} />
        {como === 'total' ? <Cuanto valor={monto} onCambio={setMonto} decimales={2} vacio={monto === ''} mostrado={formatearMonto(contado)} /> : (
          <ul className="flex flex-col gap-1.5">
            {BILLETES.map((b) => {
              const n = billetes[b] ?? 0;
              return (
                <li key={b} className="flex items-center gap-2 bg-superficie rounded-xl border border-slate-300 pl-3 pr-1 py-1">
                  <span className="flex-1 tabular-nums whitespace-nowrap leading-tight">
                    <b className="block text-lg">L {b}</b>
                    {n > 1 && <span className="block text-sm text-slate-700">{formatearMonto(b * n * 100)}</span>}
                  </span>
                  <button type="button" aria-label={F.quitarBillete(b)} disabled={n === 0} onClick={() => sumar(b, -1)}
                    className="relieve size-12 rounded-xl border-2 border-slate-400 bg-superficie text-2xl font-bold disabled:opacity-30">−</button>
                  <input inputMode="numeric" aria-label={F.cuantosBilletes(b)} value={n || ''} placeholder="0"
                    onChange={(e) => setBilletes({ ...billetes, [b]: Number(e.target.value.replace(/\D/g, '').slice(0, 4)) })}
                    className="w-12 min-h-12 bg-transparent text-center text-xl font-bold tabular-nums" />
                  <button type="button" aria-label={F.ponerBillete(b)} onClick={() => sumar(b, 1)}
                    className="relieve size-12 rounded-xl border-2 border-blue-700 bg-blue-50 text-enlace text-2xl font-bold">+</button>
                </li>
              );
            })}
          </ul>
        )}
      </Pregunta>
    );
  }
  const diferencia = diferenciaDeCaja(contado, caja.esperado);
  const guardar = async () => {
    setOcupado(true); setError('');
    try {
      await cerrarDia(repo, usuario, { puntoId: punto.id, fondoInicial: fondoCentavos, contado, dia, mediciones: [] });
      setHecho(diferencia);
    } catch (e) { setError(mensajeDeError(e)); setOcupado(false); }
  };
  const lineas: [string, number][] = [
    [F.empezoCon, fondoCentavos], [F.vendioEnEfectivo, caja.porFormaPago.efectivo], [F.lePagaron, caja.abonosEfectivo], [F.metioDinero, caja.ingresos],
    [F.cuotaDelDia, caja.cuota ?? 0], [F.gastoDeLaCaja, -caja.gastosCaja], [F.sacoDinero, -caja.retiros], [F.pagoProveedores, -caja.pagosProveedores],
  ];
  return (
    <Pregunta paso={2} pasos={2} pregunta={frase(diferencia)} leer={F.leerCierre(formatearMonto(caja.esperado), formatearMonto(contado))}
      pie={<>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <Boton icono="cierre" className="text-lg min-h-14" disabled={ocupado} onClick={() => void guardar()}>{F.cerrarYa}</Boton>
        <Boton variante="secundario" icono="repetir" onClick={() => navegar(-1)}>{F.contarOtraVez}</Boton>
      </>}>
      <div className={`rounded-2xl border-2 p-4 flex items-center gap-3 ${diferencia < 0 ? 'bg-red-50 border-red-700 text-red-900' : 'bg-green-50 border-green-700 text-green-900'}`}>
        <Icono nombre={diferencia < 0 ? 'alerta' : 'ok'} className="size-10" />
        <div className="flex-1">
          <p className="flex justify-between gap-2"><span>{F.debeHaber}</span><b className="tabular-nums whitespace-nowrap">{formatearMonto(caja.esperado)}</b></p>
          <p className="flex justify-between gap-2"><span>{F.ustedConto}</span><b className="tabular-nums whitespace-nowrap">{formatearMonto(contado)}</b></p>
        </div>
      </div>
      <Tarjeta className="!py-2">
        <h2 className="font-bold">{F.deDondeSale}</h2>
        {lineas.filter(([, m], i) => i < 2 || m !== 0).map(([n, m]) => <Fila key={n} etiqueta={n} valor={formatearMonto(m)} tono={m < 0 ? 'rojo' : undefined} />)}
      </Tarjeta>
      <CampoNumerico etiqueta={F.cambiarFondo} decimales={2} valor={fondo ?? montoATexto(punto.fondoInicial)} onCambio={setFondo} mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
      <p className="text-slate-700">{deHoy ? F.advertenciaCierre : F.cierraDia(formatearDia(dia))}</p>
      {deHoy && <Boton variante="plano" onClick={() => navegar('/cierre')}>{F.cierreConInventario}</Boton>}
    </Pregunta>
  );
}
