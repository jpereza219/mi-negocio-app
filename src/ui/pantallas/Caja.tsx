import { useState } from 'react';
import { registrarMovimientoCaja, repo, useConsulta } from '../../datos';
import { formatearMonto, leerMonto } from '../../dominio/dinero';
import { formatearDia, hoy } from '../../dominio/periodos';
import { TIPOS_MOVIMIENTO_CAJA, type TipoMovimientoCaja } from '../../dominio/tipos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, AvisoFlotante, Boton, Campo, CampoNumerico, Confirmacion, Dialogo, Fila, Opciones, Pantalla, Selector, type NombreIcono } from '../componentes';
import { mensajeDeError } from '../formato';

const ICONOS: Record<TipoMovimientoCaja, NombreIcono> = { retiro: 'salir', deposito: 'transferencia', ingreso: 'efectivo' };

/**
 * Retiros del dueño, depósitos al banco y entradas de dinero a la caja.
 * El vendedor solo ve y registra los de su punto; el dueño, los de todos.
 */
export function Caja() {
  const { negocio, usuario, puntos, punto, esDueno } = useSesion();
  const movimientos = useConsulta(async () =>
    (await repo.listar('movimientosCaja', { negocioId: negocio.id, puntoId: esDueno ? undefined : punto?.id }))
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn)),
  [negocio.id, esDueno, punto?.id]);

  const [abierto, setAbierto] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [tipo, setTipo] = useState<TipoMovimientoCaja>('retiro');
  const [puntoId, setPuntoId] = useState(punto?.id ?? '');
  const [monto, setMonto] = useState('');
  const [nota, setNota] = useState('');
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const centavos = leerMonto(monto) ?? 0;
  const nombrePunto = (id: string) => puntos.find((p) => p.id === id)?.nombre;

  const revisar = () => {
    setError('');
    if (centavos <= 0) return setError(t.errores.montoInvalido);
    setConfirmar(true);
  };
  const guardar = async () => {
    try {
      await registrarMovimientoCaja(repo, usuario, { puntoId, tipo, monto: centavos, nota });
      setConfirmar(false); setAbierto(false); setMonto(''); setNota(''); setExito(t.caja.registrado);
    } catch (e) { setError(mensajeDeError(e)); }
  };

  return (
    <Pantalla titulo={t.caja.titulo} volver>
      <p className="text-slate-700">{t.caja.ayuda}</p>
      <Boton icono="agregar" onClick={() => { setExito(''); setError(''); setPuntoId(punto?.id ?? puntos[0]?.id ?? ''); setAbierto(true); }}>{t.caja.nuevo}</Boton>
      <AvisoFlotante texto={exito} onCerrar={() => setExito('')} />
      {movimientos?.length === 0 && <p className="text-slate-700 text-center py-4">{t.caja.sinMovimientos}</p>}
      <ul className="flex flex-col gap-2">
        {movimientos?.slice(0, 80).map((m) => (
          <li key={m.id} className="bg-superficie rounded-xl border border-slate-300 p-3">
            <div className="flex justify-between gap-2 font-semibold">
              <span>{t.caja.cortos[m.tipo]}</span>
              <span className={`tabular-nums ${m.tipo === 'ingreso' ? 'text-green-800' : ''}`}>{m.tipo === 'ingreso' ? '+' : '−'} {formatearMonto(m.monto)}</span>
            </div>
            <p className="text-sm text-slate-700">
              {m.dia === hoy() ? t.caja.hoy : formatearDia(m.dia)}{puntos.length > 1 ? ` · ${nombrePunto(m.puntoId)}` : ''}{m.nota ? ` · ${m.nota}` : ''}
            </p>
          </li>
        ))}
      </ul>

      {abierto && !confirmar && (
        <Dialogo titulo={t.caja.nuevo} onCerrar={() => setAbierto(false)}>
          <Opciones etiqueta={t.caja.tipo} valor={tipo} columnas={1} onCambio={setTipo}
            opciones={TIPOS_MOVIMIENTO_CAJA.map((x) => ({ valor: x, texto: t.caja.tipos[x], icono: ICONOS[x] }))} />
          <CampoNumerico etiqueta={t.comun.monto} decimales={2} valor={monto} onCambio={setMonto} mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
          {esDueno && puntos.length > 1 && (
            <Selector etiqueta={t.comun.puntoDeVenta} valor={puntoId} onCambio={setPuntoId} opciones={puntos.map((p) => ({ valor: p.id, texto: p.nombre }))} />
          )}
          <Campo etiqueta={t.caja.nota} opcional valor={nota} onCambio={setNota} maximo={80} />
          {error && <Aviso tipo="error">{error}</Aviso>}
          <Boton icono="ok" onClick={revisar}>{t.caja.nuevo}</Boton>
          <Boton variante="secundario" onClick={() => setAbierto(false)}>{t.comun.cancelar}</Boton>
        </Dialogo>
      )}
      {confirmar && (
        <Confirmacion titulo={t.caja.resumen} onConfirmar={guardar} onCancelar={() => setConfirmar(false)} error={error}>
          <Fila etiqueta={t.comun.fecha} valor={formatearDia(hoy())} />
          {puntos.length > 1 && <Fila etiqueta={t.comun.puntoDeVenta} valor={nombrePunto(puntoId)} />}
          <Fila etiqueta={t.caja.tipo} valor={t.caja.tipos[tipo]} />
          {nota.trim() && <Fila etiqueta={t.caja.nota} valor={nota.trim()} />}
          <Fila fuerte etiqueta={t.comun.monto} valor={formatearMonto(centavos)} tono={tipo === 'ingreso' ? 'verde' : 'rojo'} />
        </Confirmacion>
      )}
    </Pantalla>
  );
}
