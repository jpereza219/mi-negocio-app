import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ajustarVentaCerrada, anularVenta, cierreDe, repo, useConsulta } from '../../datos';
import { leerCantidad } from '../../dominio/cantidades';
import { formatearMonto, leerMonto } from '../../dominio/dinero';
import { vigentes } from '../../dominio/ganancia';
import { formatearDia, formatearHora, hoy } from '../../dominio/periodos';
import type { Producto, Venta } from '../../dominio/tipos';
import { useSesion } from '../../sesion/Sesion';
import { EstadoDeConexion } from './Celulares';
import { t } from '../../textos/es';
import { Aviso, Boton, Campo, CampoNumerico, Confirmacion, Dialogo, Etiqueta, Fila, Icono, ImagenAdjunta, Pantalla, Tarjeta, Titulo } from '../componentes';
import { SelectorDeVenta } from '../componentes/SelectorDeVenta';
import { SelectorDeTema } from '../componentes/SelectorDeTema';
import { SelectorDePunto } from '../componentes/SelectorDePunto';
import { cant, mensajeDeError } from '../formato';

/**
 * Ventas de un día en un punto. El vendedor ve las de hoy en su punto ("Mi día").
 * El dueño puede elegir punto y fecha, y corregir ventas ya cerradas con un ajuste.
 */
export function VentasDelDia() {
  const { negocio, usuario, punto, esDueno } = useSesion();
  const navegar = useNavigate();
  const [dia, setDia] = useState(hoy());
  const [anular, setAnular] = useState<Venta>();
  const [corregir, setCorregir] = useState<Venta>();
  const [exito, setExito] = useState('');

  const datos = useConsulta(async () => {
    if (!punto) return null;
    const filtro = { negocioId: negocio.id, puntoId: punto.id, desde: dia, hasta: dia };
    const [ventas, ajustes, productos, clientes, usuarios, cierre] = await Promise.all([
      repo.listar('ventas', filtro), repo.listar('ajustes', filtro), repo.listar('productos', { negocioId: negocio.id }),
      repo.listar('clientes', { negocioId: negocio.id }), repo.listar('usuarios', { negocioId: negocio.id }),
      cierreDe(repo, negocio.id, punto.id, dia),
    ]);
    return { ventas: ventas.sort((a, b) => b.creadoEn.localeCompare(a.creadoEn)), ajustes: ajustes.filter((a) => a.tipo === 'venta'), productos, clientes, usuarios, cerrado: !!cierre };
  }, [negocio.id, punto?.id, dia]);

  const titulo = esDueno ? t.miDia.tituloDueno : t.miDia.titulo;
  if (datos === undefined) return <Pantalla titulo={titulo} volver={esDueno}>{null}</Pantalla>;
  if (!datos || !punto) return <Pantalla titulo={titulo}><Aviso tipo="alerta">{t.venta.sinPunto}</Aviso></Pantalla>;

  const producto = (id: string) => datos.productos.find((p) => p.id === id);
  const nombre = (id: string) => datos.usuarios.find((u) => u.id === id)?.nombre ?? '';
  const validas = vigentes(datos.ventas);
  const total = validas.reduce((s, v) => s + v.total, 0) + datos.ajustes.reduce((s, a) => s + (a.monto ?? 0), 0);

  return (
    <Pantalla titulo={titulo} volver={esDueno}>
      {!esDueno && <Boton variante="secundario" icono="efectivo" onClick={() => navegar('/caja')}>{t.caja.titulo}</Boton>}
      {esDueno && (
        <>
          <SelectorDePunto />
          <Campo etiqueta={t.comun.fecha} tipo="date" valor={dia} onCambio={(d) => { if (d) setDia(d); setExito(''); }} />
        </>
      )}
      <Tarjeta>
        <Fila etiqueta={t.miDia.numeroDeVentas} valor={validas.length} />
        <Fila fuerte etiqueta={t.miDia.totalVendido} valor={formatearMonto(total)} tono="verde" />
      </Tarjeta>
      {datos.cerrado && <Aviso tipo="info">{t.miDia.cerrado}</Aviso>}
      {!esDueno && <EstadoDeConexion />}
      {exito && <Aviso tipo="exito">{exito}</Aviso>}
      {datos.ventas.length === 0 && <p className="text-slate-700 text-center py-4">{t.miDia.sinVentas}</p>}

      <ul className="flex flex-col gap-2">
        {datos.ventas.map((v) => {
          const p = producto(v.productoId);
          const cliente = datos.clientes.find((c) => c.id === v.clienteId)?.nombre;
          return (
            <li key={v.id} className={`bg-superficie rounded-xl border border-slate-300 p-3 ${v.anulada ? 'opacity-80' : ''}`}>
              <div className="flex justify-between gap-2">
                <span className="font-semibold min-w-0 break-words">{p?.nombre} · {p && cant(v.cantidad, p.unidad)}</span>
                <span className={`font-bold tabular-nums shrink-0 ${v.anulada ? 'line-through text-slate-600' : ''}`}>{formatearMonto(v.total)}</span>
              </div>
              <div className="flex items-end justify-between gap-2">
              <p className="text-sm text-slate-700 min-w-0">
                {formatearHora(v.creadoEn)} · {t.formasPago[v.formaPago]}
                {v.referencia ? ` · ${v.referencia}` : ''}{cliente ? ` · ${cliente}` : ''}{esDueno ? ` · ${nombre(v.usuarioId)}` : ''}
              </p>
              {!v.anulada && (!datos.cerrado || esDueno) && (
                <button type="button" aria-label={`${datos.cerrado ? t.miDia.corregir : t.miDia.anular}: ${p?.nombre ?? ''} ${formatearMonto(v.total)}`}
                  onClick={() => { setExito(''); (datos.cerrado ? setCorregir : setAnular)(v); }}
                  className="min-h-12 -mb-2 -mr-1 px-2 shrink-0 flex items-center gap-1 text-sm font-semibold text-enlace rounded-lg active:bg-slate-200">
                  <Icono nombre={datos.cerrado ? 'editar' : 'quitar'} className="size-5" />{datos.cerrado ? t.miDia.corregirCorto : t.miDia.anularCorto}
                </button>
              )}
              </div>
              {v.capturaAdjuntoId && <details className="mt-1"><summary className="text-enlace underline min-h-12 flex items-center">{t.comun.verFoto}</summary><ImagenAdjunta id={v.capturaAdjuntoId} alt={t.venta.captura} /></details>}
              {v.anulada && (
                <p className="mt-1"><Etiqueta tono="rojo" icono="error">{t.miDia.anulada}</Etiqueta> <span className="text-sm">{t.miDia.motivo(v.anulada.motivo)}</span></p>
              )}
            </li>
          );
        })}
      </ul>

      {datos.ajustes.length > 0 && (
        <Tarjeta>
          <Titulo>{t.miDia.ajustes}</Titulo>
          {datos.ajustes.map((a) => {
            const p = a.productoId ? producto(a.productoId) : undefined;
            return (
              <div key={a.id} className="py-1.5 border-t border-slate-200 first:border-0">
                <Fila etiqueta={p?.nombre ?? ''} valor={formatearMonto(a.monto ?? 0)} tono={(a.monto ?? 0) < 0 ? 'rojo' : undefined} />
                <p className="text-sm text-slate-700">
                  {a.cantidad && p ? `${t.miDia.correccionCantidad}: ${cant(a.cantidad, p.unidad)}. ` : ''}{t.miDia.motivo(a.motivo)} ({nombre(a.usuarioId)})
                </p>
              </div>
            );
          })}
        </Tarjeta>
      )}

      {!esDueno && <SelectorDeVenta />}
      {!esDueno && <SelectorDeTema />}

      {anular && <Anular venta={anular} producto={producto(anular.productoId)} onCerrar={() => setAnular(undefined)}
        onListo={async (motivo) => { await anularVenta(repo, usuario, anular.id, motivo); setAnular(undefined); setExito(t.miDia.ventaAnulada); }} />}
      {corregir && <Corregir venta={corregir} producto={producto(corregir.productoId)} onCerrar={() => setCorregir(undefined)}
        onListo={async (d) => { await ajustarVentaCerrada(repo, usuario, corregir.id, d); setCorregir(undefined); setExito(t.miDia.ajusteGuardado); }} />}
    </Pantalla>
  );
}

function Anular({ venta, producto, onListo, onCerrar }: { venta: Venta; producto?: Producto; onListo: (motivo: string) => Promise<void>; onCerrar: () => void }) {
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  return (
    <Confirmacion titulo={t.miDia.anularTitulo} variante="peligro" textoConfirmar={t.miDia.anular} error={error} onCancelar={onCerrar}
      onConfirmar={() => onListo(motivo).catch((e) => setError(mensajeDeError(e)))}>
      <Fila etiqueta={producto?.nombre} valor={producto && cant(venta.cantidad, producto.unidad)} />
      <Fila fuerte etiqueta={t.comun.total} valor={formatearMonto(venta.total)} />
      <p className="py-2">{t.miDia.anularExplicacion}</p>
      <div className="py-2"><Campo etiqueta={t.miDia.motivoAnulacion} valor={motivo} onCambio={setMotivo} maximo={120} /></div>
    </Confirmacion>
  );
}

function Corregir({ venta, producto, onListo, onCerrar }: {
  venta: Venta; producto?: Producto; onCerrar: () => void;
  onListo: (d: { monto: number; cantidad: number; motivo: string }) => Promise<void>;
}) {
  const [monto, setMonto] = useState('');
  const [cantidad, setCantidad] = useState('');
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  if (!producto) return null;
  return (
    <Dialogo titulo={t.miDia.corregirTitulo} onCerrar={onCerrar}>
      <Tarjeta>
        <Fila etiqueta={`${producto.nombre} · ${formatearDia(venta.dia)}`} valor={cant(venta.cantidad, producto.unidad)} />
        <Fila fuerte etiqueta={t.comun.total} valor={formatearMonto(venta.total)} />
        <p className="text-sm text-slate-700">{t.miDia.corregirExplicacion}</p>
      </Tarjeta>
      <CampoNumerico etiqueta={t.miDia.correccionMonto} ayuda={t.miDia.correccionMontoAyuda} decimales={2} valor={monto} onCambio={setMonto}
        mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
      <CampoNumerico etiqueta={t.miDia.correccionCantidad} decimales={3} valor={cantidad} onCambio={setCantidad}
        mostrar={(v) => cant(leerCantidad(v) ?? 0, producto.unidad)} />
      <Campo etiqueta={t.comun.motivo} valor={motivo} onCambio={setMotivo} maximo={120} />
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Boton icono="ok" onClick={() => onListo({ monto: -(leerMonto(monto) ?? 0), cantidad: leerCantidad(cantidad) ?? 0, motivo }).catch((e) => setError(mensajeDeError(e)))}>
        {t.comun.guardar}
      </Boton>
      <Boton variante="secundario" onClick={onCerrar}>{t.comun.cancelar}</Boton>
    </Dialogo>
  );
}
