import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { registrarAbono, repo, useConsulta } from '../../datos';
import { clientesConSaldo, historialDeCliente, saldosPorCliente } from '../../dominio/credito';
import { formatearMonto, leerMonto } from '../../dominio/dinero';
import { formatearDia } from '../../dominio/periodos';
import type { Abono } from '../../dominio/tipos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, Boton, CampoNumerico, Confirmacion, Dialogo, ElementoLista, Fila, Opciones, Pantalla, Selector, Tarjeta, Titulo } from '../componentes';
import { cant, mensajeDeError } from '../formato';

function useCredito() {
  const { negocio } = useSesion();
  return useConsulta(async () => {
    const f = { negocioId: negocio.id };
    const [ventas, abonos, clientes, productos] = await Promise.all([
      repo.listar('ventas', f), repo.listar('abonos', f), repo.listar('clientes', f), repo.listar('productos', f),
    ]);
    return { ventas, abonos, clientes, productos };
  }, [negocio.id]);
}

/** Clientes con saldo pendiente, ordenados por monto. */
export function Credito() {
  const navegar = useNavigate();
  const datos = useCredito();
  if (!datos) return <Pantalla titulo={t.credito.titulo}>{null}</Pantalla>;
  const lista = clientesConSaldo(datos.ventas, datos.abonos);
  const conSaldo = new Set(lista.map((l) => l.clienteId));
  const sinSaldo = datos.clientes.filter((c) => !conSaldo.has(c.id)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const cliente = (id: string) => datos.clientes.find((c) => c.id === id);
  return (
    <Pantalla titulo={t.credito.titulo}>
      <Tarjeta><Fila fuerte etiqueta={t.credito.totalPendiente} valor={formatearMonto(lista.reduce((s, l) => s + l.saldo, 0))} /></Tarjeta>
      {lista.length === 0 && <p className="text-slate-700 text-center py-4">{t.credito.sinSaldos}</p>}
      {lista.map((l) => (
        <ElementoLista key={l.clienteId} icono="usuario" titulo={cliente(l.clienteId)?.nombre} detalle={cliente(l.clienteId)?.telefono}
          derecha={formatearMonto(l.saldo)} onClick={() => navegar(`/credito/${l.clienteId}`)} />
      ))}
      {sinSaldo.length > 0 && (
        <details>
          <summary className="min-h-12 flex items-center font-semibold text-enlace underline">{t.credito.todosLosClientes} ({sinSaldo.length})</summary>
          <div className="flex flex-col gap-2 mt-2">
            {sinSaldo.map((c) => <ElementoLista key={c.id} titulo={c.nombre} detalle={c.telefono} onClick={() => navegar(`/credito/${c.id}`)} />)}
          </div>
        </details>
      )}
    </Pantalla>
  );
}

const FORMAS_ABONO: Abono['formaPago'][] = ['efectivo', 'transferencia', 'tarjeta', 'sinContacto', 'otro'];

/** Saldo, historial y registro de abonos de un cliente. */
export function ClienteCredito() {
  const { id = '' } = useParams();
  const { usuario, puntos, punto } = useSesion();
  const datos = useCredito();
  const [abierto, setAbierto] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [monto, setMonto] = useState('');
  const [forma, setForma] = useState<Abono['formaPago']>('efectivo');
  const [puntoId, setPuntoId] = useState(punto?.id ?? '');
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  if (!datos) return <Pantalla titulo={t.credito.titulo} volver>{null}</Pantalla>;
  const cliente = datos.clientes.find((c) => c.id === id);
  if (!cliente) return <Pantalla titulo={t.credito.titulo} volver><Aviso tipo="error">{t.errores.noEncontrado}</Aviso></Pantalla>;
  const saldo = saldosPorCliente(datos.ventas, datos.abonos).get(id) ?? 0;
  const historial = historialDeCliente(id, datos.ventas, datos.abonos);
  const centavos = leerMonto(monto) ?? 0;

  const revisar = () => {
    setError('');
    if (centavos <= 0) return setError(t.errores.montoInvalido);
    if (centavos > saldo) return setError(t.errores.abonoMayorQueSaldo);
    setConfirmar(true);
  };
  const guardar = async () => {
    try {
      await registrarAbono(repo, usuario, { clienteId: id, puntoId, monto: centavos, formaPago: forma });
      setConfirmar(false); setAbierto(false); setMonto(''); setExito(t.credito.registrado);
    } catch (e) { setError(mensajeDeError(e)); }
  };

  return (
    <Pantalla titulo={cliente.nombre} volver>
      {cliente.telefono && <p className="text-slate-700">{t.comun.telefono}: {cliente.telefono}</p>}
      <Tarjeta><Fila fuerte etiqueta={t.credito.saldoPendiente} valor={formatearMonto(saldo)} tono={saldo > 0 ? 'rojo' : undefined} /></Tarjeta>
      {exito && <Aviso tipo="exito">{exito}</Aviso>}
      {saldo > 0
        ? <Boton icono="efectivo" variante="exito" onClick={() => { setExito(''); setError(''); setAbierto(true); }}>{t.credito.registrarAbono}</Boton>
        : <Aviso tipo="info">{t.credito.alDia}</Aviso>}

      <Tarjeta>
        <Titulo>{t.credito.historial}</Titulo>
        {historial.length === 0 && <p className="text-slate-700">{t.credito.sinHistorial}</p>}
        {historial.map((m) => {
          const p = m.tipo === 'venta' ? datos.productos.find((x) => x.id === m.venta.productoId) : undefined;
          return (
            <div key={m.tipo + (m.tipo === 'venta' ? m.venta.id : m.abono.id)} className="border-t border-slate-200 first:border-0 py-1.5">
              <Fila etiqueta={m.tipo === 'venta' ? t.credito.ventaACredito : `${t.credito.abono} (${t.formasPago[m.abono.formaPago]})`}
                valor={formatearMonto(m.tipo === 'venta' ? m.monto : -m.monto)} tono={m.tipo === 'abono' ? 'verde' : undefined} />
              <p className="text-sm text-slate-700">
                {formatearDia(m.tipo === 'venta' ? m.venta.dia : m.abono.dia)}{p && m.tipo === 'venta' ? ` · ${p.nombre} · ${cant(m.venta.cantidad, p.unidad)}` : ''}
              </p>
            </div>
          );
        })}
      </Tarjeta>

      {abierto && !confirmar && (
        <Dialogo titulo={t.credito.registrarAbono} onCerrar={() => setAbierto(false)}>
          <Tarjeta><Fila etiqueta={t.credito.saldoPendiente} valor={formatearMonto(saldo)} /></Tarjeta>
          <CampoNumerico etiqueta={t.comun.monto} decimales={2} valor={monto} onCambio={setMonto} mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
          <Opciones etiqueta={t.venta.formaDePago} valor={forma} onCambio={setForma} opciones={FORMAS_ABONO.map((f) => ({ valor: f, texto: t.formasPago[f] }))} />
          {puntos.length > 1 && <Selector etiqueta={t.credito.puntoRecibe} valor={puntoId} onCambio={setPuntoId} opciones={puntos.map((p) => ({ valor: p.id, texto: p.nombre }))} />}
          {error && <Aviso tipo="error">{error}</Aviso>}
          <Boton icono="ok" onClick={revisar}>{t.credito.registrarAbono}</Boton>
          <Boton variante="secundario" onClick={() => setAbierto(false)}>{t.comun.cancelar}</Boton>
        </Dialogo>
      )}
      {confirmar && (
        <Confirmacion titulo={t.credito.resumen} onConfirmar={guardar} onCancelar={() => setConfirmar(false)} error={error}>
          <Fila etiqueta={t.venta.cliente} valor={cliente.nombre} />
          <Fila etiqueta={t.venta.formaDePago} valor={t.formasPago[forma]} />
          <Fila etiqueta={t.credito.puntoRecibe} valor={puntos.find((p) => p.id === puntoId)?.nombre} />
          <Fila fuerte etiqueta={t.credito.abono} valor={formatearMonto(centavos)} tono="verde" />
          <Fila etiqueta={t.credito.saldoDespues} valor={formatearMonto(saldo - centavos)} />
        </Confirmacion>
      )}
    </Pantalla>
  );
}
