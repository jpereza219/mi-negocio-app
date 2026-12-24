import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { anularVenta, cierreDe, registrarVentas, repo, useConsulta } from '../../datos';
import { cantidadATexto, formatearNumero } from '../../dominio/cantidades';
import { formatearMonto } from '../../dominio/dinero';
import { haySuficiente } from '../../dominio/inventario';
import { calcularLinea, pagosPosibles, valoresRapidos } from '../../dominio/lineaDeVenta';
import { hoy, sumarDias } from '../../dominio/periodos';
import { normal } from '../../dominio/sugerencias';
import { idExistencia, type Centavos, type FormaPago, type Milesimas, type Producto, type Unidad } from '../../dominio/tipos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, Boton, Campo, Confirmacion, Fila, Icono, Opciones, Pantalla, Tarjeta, ValoresRapidos } from '../componentes';
import { cant, mensajeDeError, unidadPlural, unidadSingular } from '../formato';
import { iconoDe } from '../iconoProducto';
import { DatosDePago, ElegirCliente, ICONOS_PAGO, type ClienteElegido } from '../pantallas/Venta';
import { textoDeRecibo } from '../recibo';
import { enviarPorWhatsApp } from '../whatsapp';
import { Cuanto, Elegir, Listo, Pregunta, usePasos } from './Pregunta';

const F = t.facil;
interface Linea { clave: string; producto: Producto; unidad: Unidad; escrito: Milesimas; cantidad: Milesimas; total: Centavos }
interface Hecha { ids: string[]; total: Centavos; formaPago: FormaPago; telefono?: string; recibo: string }
/** Las formas de pago de todos los días. Las demás están en "Otra forma". */
const COMUNES: FormaPago[] = ['efectivo', 'credito', 'transferencia', 'tarjeta'];
const OTRAS: FormaPago[] = ['sinContacto', 'otro'];

/** Vender en tres preguntas: qué, cuánto y cómo le pagaron. */
export function Vender() {
  const { negocio, usuario, punto } = useSesion();
  const navegar = useNavigate();
  const dia = hoy();
  const datos = useConsulta(async () => {
    if (!punto) return null;
    const filtro = { negocioId: negocio.id };
    const [productos, existencias, clientes, cierre, ventas] = await Promise.all([
      repo.listar('productos', filtro), repo.listar('existencias', filtro), repo.listar('clientes', filtro), cierreDe(repo, negocio.id, punto.id, dia),
      repo.listar('ventas', { ...filtro, puntoId: punto.id, desde: sumarDias(dia, -30), hasta: dia }),
    ]);
    const recientes = ventas.filter((v) => !v.anulada);
    const veces = new Map<string, number>();
    for (const v of recientes) veces.set(v.productoId, (veces.get(v.productoId) ?? 0) + 1);
    return {
      recientes, existencias, cerrado: !!cierre, clientes: clientes.sort((a, b) => a.nombre.localeCompare(b.nombre)),
      productos: productos.filter((p) => p.activo).sort((a, b) => (veces.get(b.id) ?? 0) - (veces.get(a.id) ?? 0) || a.nombre.localeCompare(b.nombre)),
    };
  }, [negocio.id, punto?.id, dia]);

  const [productoId, setProductoId] = useState<string>();
  const [unidad, setUnidad] = useState<Unidad>();
  const [modo, setModo] = useState<'cantidad' | 'monto'>('cantidad');
  const [texto, setTexto] = useState('');
  // La línea que se acaba de contestar: al volver atrás para corregirla, se cambia en vez de anotarse otra vez.
  const editando = useRef<string>(undefined);
  // Al volver, el número anterior sigue a la vista y la primera tecla lo reemplaza.
  const [fresco, setFresco] = useState(false);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [buscar, setBuscar] = useState('');
  const [todos, setTodos] = useState(false);
  const [formaPago, setFormaPago] = useState<FormaPago>('efectivo');
  const [masFormas, setMasFormas] = useState(false);
  const [cliente, setCliente] = useState<ClienteElegido>();
  const [dialogo, setDialogo] = useState<'cliente' | 'datos'>();
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [hecha, setHecha] = useState<Hecha>();
  // Con un solo producto no se pregunta qué vendió.
  const unico = datos?.productos.length === 1 ? datos.productos[0] : undefined;
  const producto = datos?.productos.find((p) => p.id === productoId) ?? unico;
  const { paso, ir, reiniciar } = usePasos(lineas.length ? 3 : producto ? 2 : 1);

  if (hecha) {
    return <Vendido hecha={hecha} onOtra={() => { setHecha(undefined); reiniciar(); }}
      onError={async () => { for (const id of hecha.ids) await anularVenta(repo, usuario, id, F.motivoError); setHecha(undefined); reiniciar(); navegar('/inicio'); }} />;
  }
  if (datos === undefined) return null;
  if (!datos || !punto) return <Pantalla titulo={t.venta.titulo} volver><Aviso tipo="alerta">{t.venta.sinPunto}</Aviso></Pantalla>;
  if (!datos.productos.length) return <Pantalla titulo={t.venta.titulo} volver><Aviso tipo="info">{t.venta.sinProductos}</Aviso></Pantalla>;
  if (datos.cerrado) return <Pantalla titulo={t.venta.titulo} volver><Aviso tipo="info">{t.venta.diaCerrado}</Aviso></Pantalla>;

  const otras = lineas.filter((l) => l.clave !== editando.current);
  const enLista = (id: string) => otras.filter((l) => l.producto.id === id).reduce((s, l) => s + l.cantidad, 0);
  const queda = (p: Producto) => (datos.existencias.find((e) => e.id === idExistencia(punto.id, p.id))?.cantidad ?? 0) - enLista(p.id);
  const totalLista = lineas.reduce((s, l) => s + l.total, 0);
  const vaciar = () => { setProductoId(undefined); setUnidad(undefined); setModo('cantidad'); setTexto(''); setFresco(false); setBuscar(''); setTodos(false); setError(''); };

  // ——— 1. ¿Qué vendió? ———
  if (paso === 1 && !unico) {
    const muchos = datos.productos.length > 8;
    const b = normal(buscar);
    const mostrados = datos.productos.filter((p) => !b || normal(p.nombre).includes(b) || (p.codigo && normal(p.codigo).includes(b))).slice(0, b || todos ? 60 : 8);
    return (
      <Pregunta paso={1} pasos={3} pregunta={otras.length ? F.queMas : F.queVendio}
        pie={otras.length > 0 && <Boton variante="secundario" onClick={() => ir(3)}>{F.yaNoMas}</Boton>}>
        {muchos && <Campo etiquetaOculta etiqueta={t.venta.buscarProducto} valor={buscar} onCambio={setBuscar} maximo={40} />}
        {mostrados.length === 0 && <p className="text-slate-700">{t.venta.sinResultados}</p>}
        <div className="grid grid-cols-2 gap-3" role="group" aria-label={t.comun.producto}>
          {mostrados.map((p) => {
            const agotado = !p.servicio && queda(p) <= 0;
            return <Elegir key={p.id} icono={iconoDe(p, negocio.giro)} texto={p.nombre} apagado={agotado}
              detalle={agotado ? F.agotado : formatearMonto(p.precio)}
              onClick={() => { vaciar(); setProductoId(p.id); ir(2); }} />;
          })}
        </div>
        {muchos && !b && !todos && <Boton variante="secundario" icono="buscar" onClick={() => setTodos(true)}>{F.verTodos(datos.productos.length)}</Boton>}
      </Pregunta>
    );
  }

  // ——— 2. ¿Cuánto? ———
  if (paso <= 2 && producto) {
    const l = calcularLinea(producto, unidad, modo, texto);
    const disponible = queda(producto);
    const hay = cant(Math.max(0, disponible), producto.unidad);
    const agregar = (valor: string) => {
      const x = calcularLinea(producto, unidad, modo, valor);
      if (x.cantidad <= 0 || x.total <= 0) return setError(modo === 'monto' ? t.errores.montoInvalido : t.errores.cantidadInvalida);
      if (!producto.servicio && !haySuficiente(disponible, x.cantidad)) { setTexto(valor); return setError(t.venta.noAlcanza(hay)); }
      setError('');
      const clave = editando.current ??= crypto.randomUUID();
      const linea: Linea = { clave, producto, unidad: x.unidadVenta, escrito: x.cantidadEnUnidad, cantidad: x.cantidad, total: x.total };
      setLineas((xs) => (xs.some((y) => y.clave === clave) ? xs.map((y) => (y.clave === clave ? linea : y)) : [...xs, linea]));
      setTexto(valor); setFresco(true);
      ir(3);
    };
    const unidades = [
      ...[producto.unidad, ...producto.presentaciones.map((p) => p.unidad)].map((u) => ({ valor: u as string, texto: unidadPlural(u) })),
      ...(l.conMonto ? [{ valor: 'monto', texto: F.enLempiras }] : []),
    ];
    const rapidos = valoresRapidos(producto, l, datos.recientes).map((n) => (l.modoReal === 'monto'
      ? { clave: String(n / 100), texto: `L ${formatearNumero(n * 10)}` } : { clave: cantidadATexto(n), texto: cant(n, l.unidadVenta) }));
    return (
      <Pregunta paso={2} pasos={3} pregunta={l.modoReal === 'monto' ? F.cuantoDinero(producto.nombre) : F.cuantos(producto.nombre)}
        ayuda={producto.servicio ? F.precio(formatearMonto(l.precioUnidad), unidadSingular(l.unidadVenta)) : `${F.precio(formatearMonto(l.precioUnidad), unidadSingular(l.unidadVenta))} ${F.quedan(hay)}`}
        pie={<Boton icono="siguiente" className="text-lg" onClick={() => agregar(texto)}>{F.seguir}{l.total > 0 ? ` · ${formatearMonto(l.total)}` : ''}</Boton>}>
        {unidades.length > 1 && (
          <Opciones oculta etiqueta={t.venta.unidadDeVenta} valor={l.modoReal === 'monto' ? 'monto' : l.unidadVenta} columnas={unidades.length >= 4 ? 4 : unidades.length === 3 ? 3 : 2}
            onCambio={(u) => { if (u === 'monto') setModo('monto'); else { setModo('cantidad'); setUnidad(u as Unidad); } setTexto(''); setError(''); }} opciones={unidades} />
        )}
        {error && <Aviso tipo="error">{error}</Aviso>}
        <ValoresRapidos etiqueta={l.modoReal === 'monto' ? t.venta.montosRapidos : t.venta.cantidadesRapidas(unidadPlural(l.unidadVenta))} valores={rapidos} onElegir={agregar} />
        <Cuanto valor={texto} onCambio={(v) => { setTexto(!fresco ? v : v.length > texto.length ? v.slice(texto.length) : ''); setFresco(false); setError(''); }} decimales={l.modoReal === 'monto' ? 2 : l.conMonto ? 3 : 0} vacio={texto === ''}
          mostrado={l.modoReal === 'monto' ? formatearMonto(l.escrito ?? 0) : cant(l.escrito ?? 0, l.unidadVenta)}
          detalle={l.modoReal === 'monto' && l.cantidad > 0 ? cant(l.cantidadEnUnidad, l.unidadVenta) : undefined} />
      </Pregunta>
    );
  }

  // ——— 3. ¿Cómo le pagaron? ———
  const guardar = async () => {
    setError('');
    if (formaPago === 'credito' && !cliente) return setDialogo('cliente');
    setOcupado(true);
    try {
      const ventas = await registrarVentas(repo, usuario, {
        puntoId: punto.id, formaPago, lineas: lineas.map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad, total: l.total })),
        clienteId: cliente?.id, clienteNuevo: cliente && !cliente.id ? { nombre: cliente.nombre, telefono: cliente.telefono } : undefined,
      });
      setHecha({
        ids: ventas.map((v) => v.id), total: totalLista, formaPago, telefono: cliente?.telefono,
        recibo: textoDeRecibo({ negocio: negocio.nombre, ahora: new Date(), formaPago, cliente: cliente?.nombre,
          lineas: lineas.map((l) => ({ producto: l.producto.nombre, cantidad: cant(l.escrito, l.unidad), total: l.total })) }),
      });
      editando.current = undefined; setLineas([]); setFormaPago('efectivo'); setMasFormas(false); setCliente(undefined); vaciar();
    } catch (e) { setError(mensajeDeError(e)); } finally { setOcupado(false); }
  };
  const elegirForma = (f: FormaPago) => { setFormaPago(f); setError(''); if (f === 'credito') { if (!cliente) setDialogo('cliente'); } else setCliente(undefined); };
  return (
    <Pregunta paso={3} pasos={3} pregunta={F.comoPagaron} leer={F.leerVenta(lineas.map((l) => `${cant(l.escrito, l.unidad)} de ${l.producto.nombre}`).join(', '), formatearMonto(totalLista))}
      pie={<>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <Boton icono="ok" variante="exito" disabled={ocupado} className="text-lg min-h-14" onClick={() => void guardar()}>{F.guardarVenta(formatearMonto(totalLista))}</Boton>
      </>}>
      <Tarjeta className="!py-2">
        {lineas.map((l) => (
          <div key={l.clave} className="flex items-center gap-2 border-b border-slate-200 last:border-0 py-1">
            <Icono nombre={iconoDe(l.producto, negocio.giro)} className="size-7 text-enlace" />
            <p className="flex-1 min-w-0 break-words font-semibold leading-tight">{l.producto.nombre}<span className="block text-sm font-normal text-slate-700">{cant(l.escrito, l.unidad)}</span></p>
            <span className="font-bold tabular-nums whitespace-nowrap">{formatearMonto(l.total)}</span>
            {lineas.length > 1 && (
              <button type="button" aria-label={t.venta.quitar(l.producto.nombre)} onClick={() => setLineas((xs) => xs.filter((x) => x.clave !== l.clave))}
                className="size-12 -mr-2 shrink-0 flex items-center justify-center rounded-xl active:bg-slate-200"><Icono nombre="quitar" /></button>
            )}
          </div>
        ))}
        {lineas.length > 1 && <Fila fuerte etiqueta={t.comun.total} valor={formatearMonto(totalLista)} tono="verde" />}
      </Tarjeta>
      <div className="grid grid-cols-2 gap-3">
        {[...COMUNES, ...(masFormas ? OTRAS : [])].map((f) => (
          <Elegir key={f} icono={ICONOS_PAGO[f]} texto={F.pagos[f]} elegido={f === formaPago} onClick={() => elegirForma(f)}
            detalle={f === 'credito' && cliente ? cliente.nombre : undefined} />
        ))}
      </div>
      {!masFormas && <Boton variante="plano" onClick={() => setMasFormas(true)}>{F.otraForma}</Boton>}
      {formaPago === 'transferencia' && <Boton variante="secundario" icono="qr" onClick={() => setDialogo('datos')}>{t.venta.mostrarDatos}</Boton>}
      {datos.productos.length > 1 && <Boton variante="secundario" icono="agregar" onClick={() => { editando.current = undefined; vaciar(); ir(1); }}>{F.agregarOtro}</Boton>}
      {dialogo === 'cliente' && (
        <ElegirCliente clientes={datos.clientes} obligatorio onElegir={(c) => { setCliente(c); setDialogo(undefined); }}
          onCerrar={() => { setDialogo(undefined); if (!cliente) setFormaPago('efectivo'); }} />
      )}
      {dialogo === 'datos' && <DatosDePago negocio={negocio} total={totalLista} onCerrar={() => setDialogo(undefined)} />}
    </Pregunta>
  );
}

/** Venta guardada: ayuda a dar el vuelto, vender otra o corregir un error. */
function Vendido({ hecha, onOtra, onError }: { hecha: Hecha; onOtra: () => void; onError: () => Promise<void> }) {
  const [pago, setPago] = useState<Centavos>();
  const [anular, setAnular] = useState(false);
  const [error, setError] = useState('');
  const pagos = hecha.formaPago === 'efectivo' ? pagosPosibles(hecha.total) : [];
  const vuelto = pago === undefined ? undefined : pago - hecha.total;
  return (
    <Listo titulo={F.ventaGuardada} detalle={formatearMonto(hecha.total)}
      leer={`${F.ventaGuardada}. ${formatearMonto(hecha.total)}. ${vuelto === undefined ? '' : F.deVuelto(formatearMonto(vuelto))}`}>
      {pagos.length > 0 && (
        <Tarjeta className="flex flex-col gap-2">
          <h2 className="font-bold text-lg">{F.conCuantoPago}</h2>
          <div className="grid grid-cols-4 gap-2">
            {pagos.map((p) => (
              <button key={p} type="button" aria-pressed={p === pago} onClick={() => setPago(p)}
                className={`min-h-14 rounded-xl border-2 font-bold tabular-nums ${p === pago ? 'bg-green-700 border-green-700 text-white' : 'relieve bg-superficie border-slate-400'}`}>
                L {formatearNumero(p * 10)}
              </button>
            ))}
          </div>
          {vuelto !== undefined && <p role="status" className="text-2xl font-bold text-center text-green-800 tabular-nums">{F.deVuelto(formatearMonto(vuelto))}</p>}
        </Tarjeta>
      )}
      <Boton icono="venta" className="min-h-14 text-lg" onClick={onOtra}>{F.otraVenta}</Boton>
      <Boton variante="secundario" icono="compartir" onClick={() => void enviarPorWhatsApp(hecha.telefono, hecha.recibo)}>{t.recibo.enviar}</Boton>
      <Boton variante="secundario" icono="error" onClick={() => setAnular(true)}>{F.meEquivoque}</Boton>
      {anular && (
        <Confirmacion titulo={F.quitarVenta} variante="peligro" textoConfirmar={F.siQuitar} error={error} onCancelar={() => setAnular(false)}
          onConfirmar={() => void onError().catch((e) => setError(mensajeDeError(e)))}>
          <Fila fuerte etiqueta={t.comun.total} valor={formatearMonto(hecha.total)} />
          <p className="py-2">{F.quitarVentaAyuda}</p>
        </Confirmacion>
      )}
    </Listo>
  );
}
