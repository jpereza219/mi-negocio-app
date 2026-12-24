import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { registrarAbono, registrarCompra, registrarGasto, repo, useConsulta } from '../../datos';
import { aUnidadBase, cantidadATexto, formatearNumero, leerCantidad } from '../../dominio/cantidades';
import { clientesConSaldo } from '../../dominio/credito';
import { corregirVentas } from '../../dominio/ganancia';
import { formatearMonto, leerMonto } from '../../dominio/dinero';
import { hoy, sumarDias } from '../../dominio/periodos';
import { masRepetidos, masUsados, normal } from '../../dominio/sugerencias';
import type { Abono, Unidad } from '../../dominio/tipos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, Boton, Campo, CampoFoto, Fila, Opciones, Pantalla, Tarjeta, ValoresRapidos } from '../componentes';
import { SelectorDePunto } from '../componentes/SelectorDePunto';
import { cant, mensajeDeError, unidadPlural } from '../formato';
import { iconoDe, iconoDeGasto } from '../iconoProducto';
import { ICONOS_PAGO } from '../pantallas/Venta';
import { Cuanto, Elegir, Listo, Pregunta, usePasos } from './Pregunta';

const F = t.facil;
const enBoton = (centavos: number) => ({ clave: String(centavos / 100), texto: `L ${formatearNumero(centavos * 10)}` });

/** "Gasté": en qué, cuánto y de dónde salió el dinero. El vendedor solo gasta de su caja. */
export function Gaste() {
  const { negocio, usuario, punto, esDueno } = useSesion();
  const gastos = useConsulta(async () => (await repo.listar('gastos', { negocioId: negocio.id, puntoId: esDueno ? undefined : punto?.id }))
    .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn)), [negocio.id, esDueno, punto?.id]);
  const [concepto, setConcepto] = useState('');
  const [otro, setOtro] = useState(false);
  const [monto, setMonto] = useState('');
  const [deCaja, setDeCaja] = useState(true);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [hecho, setHecho] = useState<{ concepto: string; monto: number }>();
  const centavos = leerMonto(monto) ?? 0;
  const { paso, ir, reiniciar } = usePasos(!concepto.trim() ? 1 : centavos <= 0 ? 2 : 3);

  if (hecho) {
    return (
      <Listo titulo={F.gastoGuardado} detalle={formatearMonto(hecho.monto)} leer={`${F.gastoGuardado}. ${hecho.concepto}. ${formatearMonto(hecho.monto)}`}>
        <Boton icono="gasto" onClick={() => { setHecho(undefined); reiniciar(); }}>{F.otroGasto}</Boton>
      </Listo>
    );
  }
  if (!gastos) return null;
  if (!punto) return <Pantalla titulo={t.gastos.titulo} volver><Aviso tipo="alerta">{t.venta.sinPunto}</Aviso></Pantalla>;

  if (paso === 1) {
    const conceptos = masUsados(gastos.map((g) => g.concepto), t.gastos.conceptosComunes).slice(0, 8);
    return (
      <Pregunta paso={1} pasos={3} pregunta={F.enQueGasto}
        pie={otro && <Boton icono="siguiente" className="text-lg" disabled={!concepto.trim()} onClick={() => ir(2)}>{F.seguir}</Boton>}>
        {!otro && <div className="grid grid-cols-2 gap-3">
          {conceptos.map((c) => <Elegir key={c} icono={iconoDeGasto(c)} texto={c} onClick={() => { setConcepto(c); setMonto(''); ir(2); }} />)}
        </div>}
        {otro ? <Campo etiqueta={F.escribaGasto} valor={concepto} onCambio={setConcepto} maximo={80} />
          : <Boton variante="secundario" icono="editar" onClick={() => { setConcepto(''); setMonto(''); setOtro(true); }}>{F.otroConcepto}</Boton>}
      </Pregunta>
    );
  }
  if (paso === 2) {
    const usados = masRepetidos(gastos.filter((g) => normal(g.concepto) === normal(concepto)).map((g) => g.monto), [5000, 10000, 20000, 50000]);
    const ultimo = gastos.find((g) => normal(g.concepto) === normal(concepto))?.monto;
    const valores = [...new Set([...(ultimo ? [ultimo] : []), ...usados])].slice(0, 4).sort((a, b) => a - b);
    return (
      <Pregunta paso={2} pasos={3} pregunta={F.cuantoGasto(concepto.trim())}
        pie={<Boton icono="siguiente" className="text-lg" disabled={centavos <= 0} onClick={() => ir(3)}>{F.seguir}</Boton>}>
        <ValoresRapidos etiqueta={t.venta.montosRapidos} valores={valores.map(enBoton)} onElegir={setMonto} />
        <Cuanto valor={monto} onCambio={setMonto} decimales={2} vacio={monto === ''} mostrado={formatearMonto(centavos)} />
      </Pregunta>
    );
  }
  const guardar = async () => {
    setOcupado(true); setError('');
    try {
      await registrarGasto(repo, usuario, { puntoId: punto.id, concepto, monto: centavos, deCaja: esDueno ? deCaja : true });
      setHecho({ concepto: concepto.trim(), monto: centavos }); setConcepto(''); setMonto(''); setOtro(false); setDeCaja(true);
    } catch (e) { setError(mensajeDeError(e)); } finally { setOcupado(false); }
  };
  return (
    <Pregunta paso={3} pasos={3} pregunta={esDueno ? F.deDondeSalio : F.estaBien} leer={`${concepto}. ${formatearMonto(centavos)}`}
      pie={<>{error && <Aviso tipo="error">{error}</Aviso>}<Boton icono="ok" variante="exito" className="text-lg min-h-14" disabled={ocupado} onClick={() => void guardar()}>{F.guardarGasto(formatearMonto(centavos))}</Boton></>}>
      <Tarjeta><Fila fuerte etiqueta={concepto.trim()} valor={formatearMonto(centavos)} /></Tarjeta>
      {esDueno ? (
        <div className="grid grid-cols-2 gap-3">
          <Elegir icono="efectivo" texto={F.deLaCaja} elegido={deCaja} onClick={() => setDeCaja(true)} />
          <Elegir icono="usuario" texto={F.deMiBolsa} elegido={!deCaja} onClick={() => setDeCaja(false)} />
        </div>
      ) : <Aviso tipo="info">{F.gastoDeCaja}</Aviso>}
      <SelectorDePunto />
    </Pregunta>
  );
}

/** "Compré": qué, cuánto, cuánto costó y cómo se pagó. */
export function Compre() {
  const { negocio, usuario, punto } = useSesion();
  const datos = useConsulta(async () => {
    const todo = { negocioId: negocio.id };
    const [productos, compras] = await Promise.all([repo.listar('productos', todo), repo.listar('compras', { ...todo, desde: sumarDias(hoy(), -180) })]);
    compras.sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
    const orden = [...new Set(compras.map((c) => c.productoId))];
    const puesto = (id: string) => { const i = orden.indexOf(id); return i < 0 ? orden.length : i; };
    return { compras, productos: productos.filter((p) => p.activo && !p.servicio).sort((a, b) => puesto(a.id) - puesto(b.id) || a.nombre.localeCompare(b.nombre)) };
  }, [negocio.id]);
  const [productoId, setProductoId] = useState<string>();
  const [unidad, setUnidad] = useState<Unidad>();
  const [cantidad, setCantidad] = useState('');
  const [costo, setCosto] = useState('');
  const [pago, setPago] = useState<'caja' | 'otra' | 'debo'>('caja');
  const [proveedor, setProveedor] = useState('');
  const [recibo, setRecibo] = useState<Blob>();
  const [buscar, setBuscar] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [hecha, setHecha] = useState<{ texto: string; costo: number }>();

  const producto = datos?.productos.find((p) => p.id === productoId);
  const presentacion = producto?.presentaciones.find((p) => p.unidad === unidad);
  const escrita = leerCantidad(cantidad) ?? 0;
  const base = aUnidadBase(escrita, presentacion);
  const centavos = leerMonto(costo) ?? 0;
  const { paso, ir, reiniciar } = usePasos(!producto ? 1 : base <= 0 ? 2 : centavos <= 0 ? 3 : 4);

  if (hecha) {
    return (
      <Listo titulo={F.compraGuardada} detalle={formatearMonto(hecha.costo)} leer={`${F.compraGuardada}. ${hecha.texto}`}>
        <p className="text-center text-lg font-semibold">{hecha.texto}</p>
        <Boton icono="compra" onClick={() => { setHecha(undefined); reiniciar(); }}>{F.otraCompra}</Boton>
      </Listo>
    );
  }
  if (!datos) return null;
  if (!punto || !datos.productos.length) return <Pantalla titulo={t.compras.titulo} volver><Aviso tipo="info">{punto ? t.venta.sinProductos : t.venta.sinPunto}</Aviso></Pantalla>;

  if (paso === 1 || !producto) {
    const b = normal(buscar);
    const mostrados = datos.productos.filter((p) => !b || normal(p.nombre).includes(b) || (p.codigo && normal(p.codigo).includes(b)));
    return (
      <Pregunta paso={1} pasos={4} pregunta={F.queCompro}>
        {datos.productos.length > 8 && <Campo etiquetaOculta etiqueta={t.venta.buscarProducto} valor={buscar} onCambio={setBuscar} maximo={40} />}
        {mostrados.length === 0 && <p className="text-slate-700">{t.venta.sinResultados}</p>}
        <div className="grid grid-cols-2 gap-3">
          {mostrados.map((p) => (
            <Elegir key={p.id} icono={iconoDe(p, negocio.giro)} texto={p.nombre} onClick={() => {
              // Se propone la unidad en que se compró la última vez (por ejemplo, barriles).
              const u = datos.compras.find((c) => c.productoId === p.id)?.unidadEscrita;
              setProductoId(p.id); setUnidad(u === p.unidad ? undefined : u); setCantidad(''); setCosto(''); setBuscar(''); ir(2);
            }} />
          ))}
        </div>
        <p className="text-sm text-slate-700">{F.productoNuevo}</p>
      </Pregunta>
    );
  }
  const unidadCompra = presentacion?.unidad ?? producto.unidad;
  const anteriores = datos.compras.filter((c) => c.productoId === producto.id && c.unidadEscrita === unidadCompra);
  if (paso === 2) {
    const unidades = [producto.unidad, ...producto.presentaciones.map((p) => p.unidad)].map((u) => ({ valor: u, texto: unidadPlural(u) }));
    const valores = [...new Set(anteriores.map((c) => c.cantidadEscrita))].slice(0, 4).sort((a, b) => a - b);
    return (
      <Pregunta paso={2} pasos={4} pregunta={F.cuantoCompro(producto.nombre)}
        pie={<Boton icono="siguiente" className="text-lg" disabled={base <= 0} onClick={() => ir(3)}>{F.seguir}</Boton>}>
        {unidades.length > 1 && <Opciones oculta etiqueta={t.compras.unidadDeCompra} valor={unidadCompra} columnas={unidades.length > 2 ? 3 : 2} onCambio={(u) => { setUnidad(u); setCantidad(''); }} opciones={unidades} />}
        <ValoresRapidos etiqueta={t.venta.cantidadesRapidas(unidadPlural(unidadCompra))} valores={valores.map((n) => ({ clave: cantidadATexto(n), texto: cant(n, unidadCompra) }))} onElegir={setCantidad} />
        <Cuanto valor={cantidad} onCambio={setCantidad} decimales={3} vacio={cantidad === ''} mostrado={cant(escrita, unidadCompra)}
          detalle={presentacion && base > 0 ? t.compras.equivale(cant(base, producto.unidad)) : undefined} />
      </Pregunta>
    );
  }
  if (paso === 3) {
    const valores = [...new Set(anteriores.filter((c) => c.cantidadEscrita === escrita).map((c) => c.costoTotal))].slice(0, 4).sort((a, b) => a - b);
    return (
      <Pregunta paso={3} pasos={4} pregunta={F.cuantoCosto(cant(escrita, unidadCompra))} ayuda={F.cuantoCostoAyuda}
        pie={<Boton icono="siguiente" className="text-lg" disabled={centavos <= 0} onClick={() => ir(4)}>{F.seguir}</Boton>}>
        <ValoresRapidos etiqueta={t.venta.montosRapidos} valores={valores.map(enBoton)} onElegir={setCosto} />
        <Cuanto valor={costo} onCambio={setCosto} decimales={2} vacio={costo === ''} mostrado={formatearMonto(centavos)} />
      </Pregunta>
    );
  }
  const guardar = async () => {
    setError('');
    if (pago === 'debo' && !proveedor.trim()) return setError(F.aQuienDebe);
    setOcupado(true);
    try {
      await registrarCompra(repo, usuario, {
        puntoId: punto.id, productoId: producto.id, cantidad: base, cantidadEscrita: escrita, unidadEscrita: unidadCompra, costoTotal: centavos,
        proveedor, recibo, aCredito: pago === 'debo', deCaja: pago === 'caja',
      });
      setHecha({ texto: `${producto.nombre}: ${cant(escrita, unidadCompra)}`, costo: centavos });
      setProductoId(undefined); setUnidad(undefined); setCantidad(''); setCosto(''); setPago('caja'); setProveedor(''); setRecibo(undefined);
    } catch (e) { setError(mensajeDeError(e)); } finally { setOcupado(false); }
  };
  return (
    <Pregunta paso={4} pasos={4} pregunta={F.deDondeSalio} leer={`${producto.nombre}, ${cant(escrita, unidadCompra)}. ${formatearMonto(centavos)}`}
      pie={<>{error && <Aviso tipo="error">{error}</Aviso>}<Boton icono="ok" variante="exito" className="text-lg min-h-14" disabled={ocupado} onClick={() => void guardar()}>{F.guardarCompra(formatearMonto(centavos))}</Boton></>}>
      <Tarjeta className="!py-2"><Fila fuerte etiqueta={<>{producto.nombre}<span className="block text-sm font-normal">{cant(escrita, unidadCompra)}</span></>} valor={formatearMonto(centavos)} /></Tarjeta>
      <div className="grid grid-cols-3 gap-2">
        <Elegir icono="efectivo" texto={F.deLaCaja} elegido={pago === 'caja'} onClick={() => { setPago('caja'); setError(''); }} />
        <Elegir icono="usuario" texto={F.deMiBolsa} elegido={pago === 'otra'} onClick={() => { setPago('otra'); setError(''); }} />
        <Elegir icono="credito" texto={F.loDebo} elegido={pago === 'debo'} onClick={() => { setPago('debo'); setError(''); }} />
      </div>
      <Campo etiqueta={F.aQuienCompro} opcional={pago !== 'debo'} valor={proveedor} onCambio={(v) => { setProveedor(v); setError(''); }} maximo={60} sugerencias={masUsados(datos.compras.map((c) => c.proveedor))} />
      <SelectorDePunto etiqueta={t.compras.puntoRecibe} />
      <CampoFoto etiqueta={t.compras.recibo} archivo={recibo} onCambio={setRecibo} />
    </Pregunta>
  );
}

const FORMAS: Abono['formaPago'][] = ['efectivo', 'transferencia', 'tarjeta', 'otro'];

/** "Me pagaron": un cliente que debía paga todo o una parte. */
export function MePagaron() {
  const { negocio, usuario, punto } = useSesion();
  const navegar = useNavigate();
  const datos = useConsulta(async () => {
    const todo = { negocioId: negocio.id };
    const [clientes, ventas, ajustes, abonos] = await Promise.all([repo.listar('clientes', todo), repo.listar('ventas', todo), repo.listar('ajustes', todo), repo.listar('abonos', todo)]);
    return clientesConSaldo(corregirVentas(ventas, ajustes), abonos).map((s) => ({ ...s, nombre: clientes.find((c) => c.id === s.clienteId)?.nombre ?? '' }));
  }, [negocio.id]);
  const [clienteId, setClienteId] = useState<string>();
  const [monto, setMonto] = useState('');
  const [forma, setForma] = useState<Abono['formaPago']>('efectivo');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [hecho, setHecho] = useState<{ nombre: string; monto: number; queda: number }>();
  const c = datos?.find((x) => x.clienteId === clienteId);
  const centavos = leerMonto(monto) ?? 0;
  const { paso, ir, reiniciar } = usePasos(!c ? 1 : centavos <= 0 || centavos > c.saldo ? 2 : 3);

  if (hecho) {
    const queda = hecho.queda > 0 ? F.todaviaDebe(hecho.nombre, formatearMonto(hecho.queda)) : F.yaNoDebe(hecho.nombre);
    return (
      <Listo titulo={F.pagoGuardado} detalle={formatearMonto(hecho.monto)} leer={`${F.pagoGuardado}. ${queda}`}>
        <p className="text-center text-lg font-semibold">{queda}</p>
        <Boton icono="efectivo" onClick={() => { setHecho(undefined); reiniciar(); }}>{F.otroPago}</Boton>
      </Listo>
    );
  }
  if (!datos) return null;
  if (!punto) return <Pantalla titulo={F.mePagaron} volver><Aviso tipo="alerta">{t.venta.sinPunto}</Aviso></Pantalla>;
  if (paso === 1 || !c) {
    return (
      <Pregunta paso={1} pasos={3} pregunta={F.quienPago}>
        {datos.length === 0 && <Aviso tipo="info">{F.nadieDebe}</Aviso>}
        {datos.map((x) => (
          <button key={x.clienteId} type="button" onClick={() => { setClienteId(x.clienteId); setMonto(''); setError(''); ir(2); }}
            className="relieve min-h-16 px-4 py-2 rounded-2xl border-2 border-slate-400 bg-superficie flex items-center justify-between gap-3 text-left">
            <span className="min-w-0 break-words text-lg font-bold leading-tight">{x.nombre}</span>
            <span className="shrink-0 text-right leading-tight"><span className="block text-sm text-slate-700">{F.debe}</span><span className="font-bold tabular-nums">{formatearMonto(x.saldo)}</span></span>
          </button>
        ))}
        {datos.length > 0 && <Boton variante="plano" onClick={() => navegar('/credito')}>{F.verCuentas}</Boton>}
      </Pregunta>
    );
  }
  if (paso === 2) {
    return (
      <Pregunta paso={2} pasos={3} pregunta={F.cuantoPago(c.nombre)} ayuda={F.debeEnTotal(formatearMonto(c.saldo))}
        pie={<Boton icono="siguiente" className="text-lg" disabled={centavos <= 0} onClick={() => (centavos > c.saldo ? setError(t.errores.abonoMayorQueSaldo) : ir(3))}>{F.seguir}</Boton>}>
        <Boton variante="secundario" icono="ok" onClick={() => { setMonto(String(c.saldo / 100)); setError(''); }}>{F.todo(formatearMonto(c.saldo))}</Boton>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <Cuanto valor={monto} onCambio={(v) => { setMonto(v); setError(''); }} decimales={2} vacio={monto === ''} mostrado={formatearMonto(centavos)} />
      </Pregunta>
    );
  }
  const guardar = async () => {
    setOcupado(true); setError('');
    try {
      await registrarAbono(repo, usuario, { clienteId: c.clienteId, puntoId: punto.id, monto: centavos, formaPago: forma });
      setHecho({ nombre: c.nombre, monto: centavos, queda: c.saldo - centavos }); setClienteId(undefined); setMonto(''); setForma('efectivo');
    } catch (e) { setError(mensajeDeError(e)); } finally { setOcupado(false); }
  };
  return (
    <Pregunta paso={3} pasos={3} pregunta={F.comoPagaron} leer={`${c.nombre}. ${formatearMonto(centavos)}`}
      pie={<>{error && <Aviso tipo="error">{error}</Aviso>}<Boton icono="ok" variante="exito" className="text-lg min-h-14" disabled={ocupado} onClick={() => void guardar()}>{F.guardarPago(formatearMonto(centavos))}</Boton></>}>
      <Tarjeta className="!py-2"><Fila fuerte etiqueta={c.nombre} valor={formatearMonto(centavos)} /><Fila etiqueta={F.quedaDebiendo} valor={formatearMonto(c.saldo - centavos)} /></Tarjeta>
      <div className="grid grid-cols-2 gap-3">
        {FORMAS.map((f) => <Elegir key={f} icono={ICONOS_PAGO[f]} texto={F.pagos[f]} elegido={f === forma} onClick={() => setForma(f)} />)}
      </div>
      <SelectorDePunto etiqueta={t.credito.puntoRecibe} />
    </Pregunta>
  );
}
