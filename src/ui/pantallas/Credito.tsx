import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { registrarAbono, registrarPagoProveedor, repo, useConsulta } from '../../datos';
import { clientesConSaldo, deudasConProveedores, historialDeCliente, saldosPorCliente, type DeudaConProveedor } from '../../dominio/credito';
import { corregirVentas } from '../../dominio/ganancia';
import { formatearMonto, leerMonto } from '../../dominio/dinero';
import { formatearDia } from '../../dominio/periodos';
import type { Abono } from '../../dominio/tipos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, Boton, CampoNumerico, Confirmacion, Dialogo, ElementoLista, Fila, Opciones, Pantalla, Selector, Tarjeta, Titulo } from '../componentes';
import { cant, mensajeDeError } from '../formato';
import { textoDeRecordatorio } from '../recibo';
import { enviarPorWhatsApp, telefonoParaWhatsApp } from '../whatsapp';

function useCredito() {
  const { negocio } = useSesion();
  return useConsulta(async () => {
    const f = { negocioId: negocio.id };
    const [vendidas, ajustes, abonos, clientes, productos, compras, pagos] = await Promise.all([
      repo.listar('ventas', f), repo.listar('ajustes', f), repo.listar('abonos', f), repo.listar('clientes', f), repo.listar('productos', f),
      repo.listar('compras', f), repo.listar('pagosProveedores', f),
    ]);
    return { ventas: corregirVentas(vendidas, ajustes), abonos, clientes, productos, compras, pagos };
  }, [negocio.id]);
}

/** Clientes con saldo pendiente, ordenados por monto. */
export function Credito() {
  const navegar = useNavigate();
  const datos = useCredito();
  // "Me deben" (clientes) o "Debo" (proveedores). Se recuerda mientras la app está abierta.
  const [vista, setVista] = useState<'clientes' | 'proveedores'>(() => (sessionStorage.getItem('credito-vista') === 'proveedores' ? 'proveedores' : 'clientes'));
  const cambiarVista = (v: 'clientes' | 'proveedores') => { sessionStorage.setItem('credito-vista', v); setVista(v); };
  if (!datos) return <Pantalla titulo={t.credito.titulo}>{null}</Pantalla>;
  const pestanas = (
    <Opciones oculta etiqueta={t.credito.pestanas} valor={vista} onCambio={cambiarVista}
      opciones={[{ valor: 'clientes', texto: t.credito.meDeben, icono: 'usuario' }, { valor: 'proveedores', texto: t.credito.debo, icono: 'compra' }]} />
  );
  if (vista === 'proveedores') return <Pantalla titulo={t.credito.titulo}>{pestanas}<Proveedores compras={datos.compras} pagos={datos.pagos} /></Pantalla>;
  const lista = clientesConSaldo(datos.ventas, datos.abonos);
  const conSaldo = new Set(lista.map((l) => l.clienteId));
  const sinSaldo = datos.clientes.filter((c) => !conSaldo.has(c.id)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const cliente = (id: string) => datos.clientes.find((c) => c.id === id);
  return (
    <Pantalla titulo={t.credito.titulo}>
      {pestanas}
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
  const { usuario, puntos, punto, negocio } = useSesion();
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
      {saldo > 0 && (
        <>
          <Boton variante="secundario" icono="compartir" onClick={() => void enviarPorWhatsApp(cliente.telefono, textoDeRecordatorio(negocio.nombre, cliente.nombre, saldo))}>
            {t.recibo.recordar}
          </Boton>
          {!telefonoParaWhatsApp(cliente.telefono) && <p className="text-sm text-slate-700">{t.recibo.sinTelefono}</p>}
        </>
      )}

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

/** Lo que el negocio debe a sus proveedores por compras a crédito, y registro de pagos. */
function Proveedores({ compras, pagos }: { compras: Parameters<typeof deudasConProveedores>[0]; pagos: Parameters<typeof deudasConProveedores>[1] }) {
  const deudas = deudasConProveedores(compras, pagos);
  const conDeuda = deudas.filter((d) => d.saldo > 0);
  const alDia = deudas.filter((d) => d.saldo <= 0);
  const [elegida, setElegida] = useState<string>();
  const deuda = deudas.find((d) => d.clave === elegida);
  return (
    <>
      <Tarjeta><Fila fuerte etiqueta={t.credito.totalDebo} valor={formatearMonto(conDeuda.reduce((s, d) => s + d.saldo, 0))} /></Tarjeta>
      {conDeuda.length === 0 && <p className="text-slate-700 text-center py-2">{t.credito.sinDeudas}</p>}
      <p className="text-sm text-slate-700">{t.credito.deudasAyuda}</p>
      {conDeuda.map((d) => (
        <ElementoLista key={d.clave} icono="compra" titulo={d.proveedor} derecha={formatearMonto(d.saldo)} onClick={() => setElegida(d.clave)} />
      ))}
      {alDia.length > 0 && (
        <details>
          <summary className="min-h-12 flex items-center font-semibold text-enlace underline">{t.credito.proveedoresAlDia} ({alDia.length})</summary>
          <div className="flex flex-col gap-2 mt-2">
            {alDia.map((d) => <ElementoLista key={d.clave} titulo={d.proveedor} onClick={() => setElegida(d.clave)} />)}
          </div>
        </details>
      )}
      {deuda && <PagoAProveedor deuda={deuda} onCerrar={() => setElegida(undefined)} />}
    </>
  );
}

function PagoAProveedor({ deuda, onCerrar }: { deuda: DeudaConProveedor; onCerrar: () => void }) {
  const { usuario, puntos, punto } = useSesion();
  const [monto, setMonto] = useState('');
  const [deCaja, setDeCaja] = useState<'si' | 'no'>('no');
  const [puntoId, setPuntoId] = useState(punto?.id ?? puntos[0]?.id ?? '');
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const centavos = leerMonto(monto) ?? 0;
  const movimientos = [
    ...deuda.compras.map((c) => ({ id: c.id, fecha: c.creadoEn, dia: c.dia, texto: t.credito.compraACredito, monto: c.costoTotal })),
    ...deuda.pagos.map((p) => ({ id: p.id, fecha: p.creadoEn, dia: p.dia, texto: t.credito.pago, monto: -p.monto })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 20);

  const revisar = () => {
    setError(''); setExito('');
    if (centavos <= 0) return setError(t.errores.montoInvalido);
    if (centavos > deuda.saldo) return setError(t.errores.pagoMayorQueDeuda);
    setConfirmar(true);
  };
  const guardar = async () => {
    try {
      await registrarPagoProveedor(repo, usuario, { puntoId, proveedor: deuda.proveedor, monto: centavos, deCaja: deCaja === 'si' });
      setConfirmar(false); setMonto(''); setExito(t.credito.pagoRegistrado);
    } catch (e) { setError(mensajeDeError(e)); }
  };

  if (confirmar) {
    return (
      <Confirmacion titulo={t.credito.pagoResumen} onConfirmar={guardar} onCancelar={() => setConfirmar(false)} error={error}>
        <Fila etiqueta={t.compras.proveedor} valor={deuda.proveedor} />
        <Fila etiqueta={t.credito.pagoDeCaja} valor={deCaja === 'si' ? t.comun.si : t.comun.no} />
        {deCaja === 'si' && puntos.length > 1 && <Fila etiqueta={t.comun.puntoDeVenta} valor={puntos.find((p) => p.id === puntoId)?.nombre} />}
        <Fila etiqueta={t.credito.debeDespues} valor={formatearMonto(deuda.saldo - centavos)} />
        <Fila fuerte etiqueta={t.comun.monto} valor={formatearMonto(centavos)} tono="rojo" />
      </Confirmacion>
    );
  }
  return (
    <Dialogo titulo={deuda.proveedor} onCerrar={onCerrar}>
      <Tarjeta><Fila fuerte etiqueta={t.credito.saldoPendiente} valor={formatearMonto(deuda.saldo)} /></Tarjeta>
      {exito && <Aviso tipo="exito">{exito}</Aviso>}
      {deuda.saldo > 0 && (
        <>
          <CampoNumerico etiqueta={t.comun.monto} decimales={2} valor={monto} onCambio={(v) => { setMonto(v); setError(''); }} mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
          <Opciones etiqueta={t.credito.pagoDeCaja} valor={deCaja} onCambio={setDeCaja} opciones={[{ valor: 'si', texto: t.comun.si }, { valor: 'no', texto: t.comun.no }]} />
          {deCaja === 'si' && puntos.length > 1 && (
            <Selector etiqueta={t.comun.puntoDeVenta} valor={puntoId} onCambio={setPuntoId} opciones={puntos.map((p) => ({ valor: p.id, texto: p.nombre }))} />
          )}
          {error && <Aviso tipo="error">{error}</Aviso>}
          <Boton icono="ok" onClick={revisar}>{t.credito.pagarProveedor}</Boton>
        </>
      )}
      <Titulo>{t.credito.historial}</Titulo>
      <ul className="flex flex-col gap-1">
        {movimientos.map((m) => (
          <li key={m.id} className="flex justify-between gap-2 border-b border-slate-200 py-1">
            <span>{m.texto}<span className="block text-sm text-slate-700">{formatearDia(m.dia)}</span></span>
            <span className={`tabular-nums font-semibold ${m.monto < 0 ? 'text-green-800' : ''}`}>{formatearMonto(m.monto)}</span>
          </li>
        ))}
      </ul>
      <Boton variante="secundario" onClick={onCerrar}>{t.comun.cerrar}</Boton>
    </Dialogo>
  );
}
