import { useState } from 'react';
import { registrarGasto, repo, useConsulta } from '../../datos';
import { formatearMonto, leerMonto, montoATexto } from '../../dominio/dinero';
import { masUsados } from '../../dominio/sugerencias';
import { formatearDia, hoy } from '../../dominio/periodos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, AvisoFlotante, Boton, Campo, CampoNumerico, Confirmacion, Dialogo, Fila, Opciones, Pantalla, Selector } from '../componentes';
import { mensajeDeError } from '../formato';

export function Gastos() {
  const { negocio, usuario, puntos, punto } = useSesion();
  const gastos = useConsulta(async () =>
    (await repo.listar('gastos', { negocioId: negocio.id })).sort((a, b) => b.dia.localeCompare(a.dia) || b.creadoEn.localeCompare(a.creadoEn)),
  [negocio.id]);

  const [abierto, setAbierto] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [dia, setDia] = useState(hoy());
  const [puntoId, setPuntoId] = useState(punto?.id ?? '');
  const [concepto, setConcepto] = useState('');
  const [monto, setMonto] = useState('');
  const [deCaja, setDeCaja] = useState<'si' | 'no'>('si');
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const centavos = leerMonto(monto) ?? 0;

  const conceptos = masUsados((gastos ?? []).map((g) => g.concepto), t.gastos.conceptosComunes);
  // Al elegir un concepto usado antes, se propone el último monto de ese concepto.
  const elegirConcepto = (c: string) => {
    setConcepto(c);
    const ultimo = gastos?.find((g) => g.concepto.toLowerCase() === c.toLowerCase());
    if (ultimo && !monto) setMonto(montoATexto(ultimo.monto));
  };

  const revisar = () => {
    setError('');
    if (!concepto.trim()) return setError(t.errores.conceptoObligatorio);
    if (centavos <= 0) return setError(t.errores.montoInvalido);
    setConfirmar(true);
  };
  const guardar = async () => {
    try {
      await registrarGasto(repo, usuario, { puntoId, concepto, monto: centavos, deCaja: deCaja === 'si', dia });
      setConfirmar(false); setAbierto(false); setConcepto(''); setMonto(''); setExito(t.gastos.registrado);
    } catch (e) { setError(mensajeDeError(e)); }
  };

  return (
    <Pantalla titulo={t.gastos.titulo} volver>
      <Boton icono="agregar" onClick={() => { setExito(''); setError(''); setAbierto(true); }}>{t.gastos.nuevo}</Boton>
      <AvisoFlotante texto={exito} onCerrar={() => setExito('')} />
      {gastos?.length === 0 && <p className="text-slate-700 text-center py-4">{t.gastos.sinGastos}</p>}
      <ul className="flex flex-col gap-2">
        {gastos?.slice(0, 80).map((g) => (
          <li key={g.id} className="bg-superficie rounded-xl border border-slate-300 p-3">
            <div className="flex justify-between gap-2 font-semibold">
              <span className="min-w-0 break-words">{g.concepto}</span>
              <span className="tabular-nums shrink-0">{formatearMonto(g.monto)}</span>
            </div>
            <p className="text-sm text-slate-700">
              {formatearDia(g.dia)} · {puntos.find((p) => p.id === g.puntoId)?.nombre} · {g.deCaja ? t.gastos.pagadoDeCaja : t.gastos.noDeCaja}
            </p>
          </li>
        ))}
      </ul>

      {abierto && !confirmar && (
        <Dialogo titulo={t.gastos.nuevo} onCerrar={() => setAbierto(false)}>
          <Campo etiqueta={t.gastos.concepto} valor={concepto} onCambio={setConcepto} maximo={80} sugerencias={conceptos} onSugerencia={elegirConcepto} />
          <CampoNumerico etiqueta={t.comun.monto} decimales={2} valor={monto} onCambio={setMonto} mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
          <Opciones etiqueta={t.gastos.deCaja} valor={deCaja} onCambio={setDeCaja} opciones={[{ valor: 'si', texto: t.comun.si }, { valor: 'no', texto: t.comun.no }]} />
          {puntos.length > 1 && <Selector etiqueta={t.comun.puntoDeVenta} valor={puntoId} onCambio={setPuntoId} opciones={puntos.map((p) => ({ valor: p.id, texto: p.nombre }))} />}
          <Campo etiqueta={t.comun.fecha} tipo="date" valor={dia} onCambio={(d) => d && setDia(d)} />
          {error && <Aviso tipo="error">{error}</Aviso>}
          <Boton icono="ok" onClick={revisar}>{t.gastos.nuevo}</Boton>
          <Boton variante="secundario" onClick={() => setAbierto(false)}>{t.comun.cancelar}</Boton>
        </Dialogo>
      )}
      {confirmar && (
        <Confirmacion titulo={t.gastos.resumen} onConfirmar={guardar} onCancelar={() => setConfirmar(false)} error={error}>
          <Fila etiqueta={t.comun.fecha} valor={formatearDia(dia)} />
          <Fila etiqueta={t.comun.puntoDeVenta} valor={puntos.find((p) => p.id === puntoId)?.nombre} />
          <Fila etiqueta={t.gastos.concepto} valor={concepto.trim()} />
          <Fila etiqueta={t.gastos.deCaja} valor={deCaja === 'si' ? t.comun.si : t.comun.no} />
          <Fila fuerte etiqueta={t.comun.monto} valor={formatearMonto(centavos)} tono="rojo" />
        </Confirmacion>
      )}
    </Pantalla>
  );
}
