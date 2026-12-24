import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { guardarAdjunto, guardarNegocio, guardarProducto, guardarPunto, guardarUsuario, nuevoId, repo, useConsulta } from '../../datos';
import { cantidadATexto, leerCantidad } from '../../dominio/cantidades';
import { formatearMonto, leerMonto, montoATexto } from '../../dominio/dinero';
import { equivalenciaConocida } from '../../dominio/inicio';
import { diaDe, formatearDia } from '../../dominio/periodos';
import { GIROS, UNIDADES, type Giro, type Presentacion, type Producto, type Punto, type Unidad, type Usuario } from '../../dominio/tipos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import {
  Aviso, Boton, BotonArchivo, Campo, CampoFoto, CampoNumerico, Confirmacion, CrearCodigo, Cuadro, Dialogo, Fila, ElementoLista, Etiqueta, ImagenAdjunta, Mosaico, Opciones, Pantalla, Selector, Tarjeta, Titulo,
} from '../componentes';
import { cant, mensajeDeError, unidadPlural, unidadSingular } from '../formato';
import { SelectorDeVenta } from '../componentes/SelectorDeVenta';
import { ultimaCopia } from '../../sinc/copia';
import { CargarEjemplo } from './Entrada';
import { ICONO_GIRO } from '../giro';
import { iconoDe } from '../iconoProducto';
import { ICONOS_PRODUCTO, Icono } from '../componentes/Icono';
import { aplicarCatalogo, generarCatalogo, leerCatalogo, planDeCatalogo, type PlanDeCatalogo } from '../../datos/catalogo';
import { descargarArchivo } from '../exportar';

/** Medidas conocidas ya llenas: 1 galón = 3.785 litros. Las demás quedan vacías. */
const equivalenciaDe = (base: Unidad, u: Unidad): string => { const e = equivalenciaConocida(base, u); return e ? cantidadATexto(e) : ''; };

/** Todo lo que se prepara una sola vez, junto, para que lo haga el dueño o alguien que le ayude. */
export function Configuracion() {
  const navegar = useNavigate();
  const { negocio } = useSesion();
  const hecho = useConsulta(async () => {
    const f = { negocioId: negocio.id };
    const [productos, usuarios] = await Promise.all([repo.listar('productos', f), repo.listar('usuarios', f)]);
    return { productos: productos.some((p) => p.activo && p.precio > 0), vendedores: usuarios.some((u) => u.activo && u.rol === 'vendedor') };
  }, [negocio.id]);
  const pasos: [string, boolean, string][] = [
    [t.config.pasoProductos, !!hecho?.productos, '/configuracion/productos'], [t.config.pasoVendedores, !!hecho?.vendedores, '/configuracion/usuarios'],
    [t.config.pasoCodigo, !!negocio.recuperacion, '/mas'], [t.config.pasoCopia, !!ultimaCopia(negocio.id), '/copia'],
  ];
  const falta = !negocio.esEjemplo && !!hecho && pasos.some(([, listo]) => !listo);
  return (
    <Pantalla titulo={t.mas.irAConfigurar} volver>
      <p>{t.config.ayudante}</p>
      {falta && (
        <Tarjeta className="!py-2">
          <Titulo>{t.config.lista}</Titulo>
          {pasos.map(([nombre, listo, ruta]) => (
            <button key={ruta} type="button" disabled={listo} onClick={() => navegar(ruta)} className="w-full min-h-12 flex items-center gap-2 text-left border-t border-slate-200">
              <Icono nombre={listo ? 'ok' : 'siguiente'} className={listo ? 'text-green-800' : 'text-enlace'} />
              <span className="flex-1 font-semibold">{nombre}</span>
              <span className={`text-sm ${listo ? 'text-green-800' : 'text-slate-700'}`}>{listo ? t.config.listaHecho : t.config.listaFalta}</span>
            </button>
          ))}
        </Tarjeta>
      )}
      <Mosaico titulo={t.config.titulo}>
        <Cuadro icono="etiqueta" texto={t.config.productos} onClick={() => navegar('/configuracion/productos')} />
        <Cuadro icono="usuario" texto={t.config.usuarios} onClick={() => navegar('/configuracion/usuarios')} />
        <Cuadro icono="celular" texto={t.celulares.titulo} onClick={() => navegar('/celulares')} />
        <Cuadro icono="venta" texto={t.config.puntos} onClick={() => navegar('/configuracion/puntos')} />
        <Cuadro icono="qr" texto={t.config.transferencia} onClick={() => navegar('/configuracion/transferencia')} />
        <Cuadro icono="descargar" texto={t.copia.titulo} onClick={() => navegar('/copia')} />
        <Cuadro icono="tienda" texto={t.config.negocio} onClick={() => navegar('/configuracion/negocio')} />
        <Cuadro icono="info" texto={t.plan.entrada} onClick={() => navegar('/plan')} />
      </Mosaico>
      <SelectorDeVenta />
      <Tarjeta>
        <Titulo>{t.config.ejemplo}</Titulo>
        <CargarEjemplo />
      </Tarjeta>
    </Pantalla>
  );
}

/** Estado y acción comunes de los formularios: guarda, muestra el error o avisa que se guardó. */
function useGuardar() {
  const [error, setError] = useState('');
  const [listo, setListo] = useState(false);
  const guardar = async (accion: () => Promise<unknown>, alTerminar?: () => void) => {
    setError(''); setListo(false);
    try { await accion(); setListo(true); alTerminar?.(); } catch (e) { setError(mensajeDeError(e)); }
  };
  const avisos: ReactNode = (
    <>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {listo && <Aviso tipo="exito">{t.comun.guardado}</Aviso>}
    </>
  );
  return { guardar, avisos, error };
}

// Solo se marca lo inactivo: lo normal no necesita etiqueta.
const estado = (activo: boolean) => (activo ? undefined : <Etiqueta tono="gris">{t.comun.inactivo}</Etiqueta>);
const opcionesActivo = [{ valor: 'si' as const, texto: t.comun.activo }, { valor: 'no' as const, texto: t.comun.inactivo }];

export function ConfigNegocio() {
  const { negocio, usuario } = useSesion();
  const [nombre, setNombre] = useState(negocio.nombre);
  const [tolerancia, setTolerancia] = useState(String(negocio.toleranciaInventarioPct));
  const [varios, setVarios] = useState(negocio.variosProductos ? 'si' : 'no');
  const [giro, setGiro] = useState<Giro | ''>(negocio.giro ?? '');
  const { guardar, avisos } = useGuardar();
  return (
    <Pantalla titulo={t.config.negocio} volver>
      <Campo etiqueta={t.config.nombreNegocio} valor={nombre} onCambio={setNombre} maximo={60} />
      <p><span className="font-semibold">{t.config.moneda}:</span> {t.config.lempiras}</p>
      <Opciones etiqueta={t.config.tipoNegocio} valor={giro} onCambio={setGiro}
        opciones={GIROS.map((g) => ({ valor: g, texto: t.asistente.giros[g].nombre, icono: ICONO_GIRO[g] }))} />
      <p className="text-sm text-slate-700 -mt-1">{t.config.tipoNegocioAyuda}</p>
      <h2 className="text-lg font-bold mt-2">{t.config.reglas}</h2>
      <CampoNumerico etiqueta={t.config.tolerancia} ayuda={t.config.toleranciaAyuda} decimales={1} valor={tolerancia} onCambio={setTolerancia} mostrar={(v) => `${Number(v) || 0} %`} />
      <Opciones etiqueta={t.config.variosProductos} valor={varios} onCambio={setVarios}
        opciones={[{ valor: 'si', texto: t.comun.si }, { valor: 'no', texto: t.comun.no }]} />
      <p className="text-sm text-slate-700 -mt-1">{t.config.variosProductosAyuda}</p>
      <Aviso tipo="info">{t.config.sinInventarioNoSeVende}</Aviso>
      {avisos}
      <Boton icono="ok" onClick={() => guardar(() => guardarNegocio(repo, usuario, {
        ...negocio, nombre: nombre.trim(), toleranciaInventarioPct: Number(tolerancia) || 0, inventarioInsuficiente: 'bloquear', variosProductos: varios === 'si', giro: giro || undefined,
      }))}>{t.comun.guardar}</Boton>
      <Titulo>{t.recuperacion.titulo}</Titulo>
      <CrearCodigo usuario={usuario} negocio={negocio.nombre} tiene={!!negocio.recuperacion} />
    </Pantalla>
  );
}

export function ConfigTransferencia() {
  const { negocio, usuario } = useSesion();
  const d = negocio.transferencia;
  const [f, setF] = useState({ banco: d?.banco ?? '', tipoCuenta: d?.tipoCuenta ?? '', numeroCuenta: d?.numeroCuenta ?? '', titular: d?.titular ?? '' });
  const [qr, setQr] = useState<Blob>();
  const [qrId, setQrId] = useState(d?.qrAdjuntoId);
  const { guardar, avisos } = useGuardar();
  const alGuardar = () => guardar(async () => {
    const qrAdjuntoId = qr ? await guardarAdjunto(repo, negocio.id, qr) : qrId;
    await guardarNegocio(repo, usuario, { ...negocio, transferencia: { ...f, qrAdjuntoId } });
    setQrId(qrAdjuntoId); setQr(undefined);
  });
  return (
    <Pantalla titulo={t.config.transferencia} volver>
      <p className="text-slate-700">{t.config.transferenciaAyuda}</p>
      <Campo etiqueta={t.venta.banco} valor={f.banco} onCambio={(banco) => setF({ ...f, banco })} maximo={40} />
      <Campo etiqueta={t.venta.tipoCuenta} valor={f.tipoCuenta} onCambio={(tipoCuenta) => setF({ ...f, tipoCuenta })} maximo={30} />
      <Campo etiqueta={t.venta.numeroCuenta} tipo="tel" valor={f.numeroCuenta} onCambio={(numeroCuenta) => setF({ ...f, numeroCuenta })} maximo={30} />
      <Campo etiqueta={t.venta.titular} valor={f.titular} onCambio={(titular) => setF({ ...f, titular })} maximo={60} />
      {!qr && qrId && (
        <div>
          <ImagenAdjunta id={qrId} alt={t.config.qr} className="max-h-40 rounded-xl border border-slate-300 mb-2" />
          <Boton variante="secundario" onClick={() => setQrId(undefined)}>{t.comun.quitarFoto}</Boton>
        </div>
      )}
      <CampoFoto etiqueta={t.config.qr} archivo={qr} onCambio={setQr} />
      {avisos}
      <Boton icono="ok" onClick={alGuardar}>{t.comun.guardar}</Boton>
    </Pantalla>
  );
}

export function ConfigPuntos() {
  const { negocio, usuario } = useSesion();
  const puntos = useConsulta(async () => (await repo.listar('puntos', { negocioId: negocio.id })).sort((a, b) => a.nombre.localeCompare(b.nombre)), [negocio.id]);
  const [editar, setEditar] = useState<Punto>();
  const nuevo = (): Punto => ({ id: nuevoId(), negocioId: negocio.id, nombre: '', tipo: 'fijo', fondoInicial: 0, activo: true, creadoEn: new Date().toISOString() });
  return (
    <Pantalla titulo={t.config.puntos} volver>
      <Boton icono="agregar" onClick={() => setEditar(nuevo())}>{t.config.nuevoPunto}</Boton>
      {puntos?.map((p) => (
        <ElementoLista key={p.id} titulo={p.nombre} detalle={`${t.tiposPunto[p.tipo]} · ${t.config.fondoSugerido}: ${formatearMonto(p.fondoInicial)}${p.cuotaDiaria ? ` · ${t.config.cuotaDiaria}: ${formatearMonto(p.cuotaDiaria)}` : ''}`}
          derecha={estado(p.activo)} onClick={() => setEditar(p)} />
      ))}
      {editar && <EditarPunto punto={editar} onCerrar={() => setEditar(undefined)} onGuardar={(p) => guardarPunto(repo, usuario, p)} />}
    </Pantalla>
  );
}

function EditarPunto({ punto, onGuardar, onCerrar }: { punto: Punto; onGuardar: (p: Punto) => Promise<void>; onCerrar: () => void }) {
  const [p, setP] = useState(punto);
  const [fondo, setFondo] = useState(montoATexto(punto.fondoInicial));
  const [cuota, setCuota] = useState(punto.cuotaDiaria ? montoATexto(punto.cuotaDiaria) : '');
  const { guardar, error } = useGuardar();
  return (
    <Dialogo titulo={t.config.editarPunto} onCerrar={onCerrar}>
      <Campo etiqueta={t.comun.nombre} ayuda={t.entrada.nombrePuntoAyuda} valor={p.nombre} onCambio={(nombre) => setP({ ...p, nombre })} maximo={40} />
      <Opciones etiqueta={t.config.tipoPunto} valor={p.tipo} onCambio={(tipo) => setP({ ...p, tipo })}
        opciones={[{ valor: 'fijo', texto: t.tiposPunto.fijo }, { valor: 'movil', texto: t.tiposPunto.movil }]} />
      <CampoNumerico etiqueta={t.config.fondoSugerido} ayuda={t.cierre.fondoAyuda} decimales={2} valor={fondo} onCambio={setFondo} mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
      <CampoNumerico etiqueta={t.config.cuotaDiaria} ayuda={t.config.cuotaAyuda} decimales={2} valor={cuota} onCambio={setCuota} mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
      {p.tipo === 'fijo' && <Ubicacion valor={p.ubicacion} onCambio={(ubicacion) => setP({ ...p, ubicacion })} />}
      <Opciones oculta etiqueta={t.comun.activo} valor={p.activo ? 'si' : 'no'} onCambio={(v) => setP({ ...p, activo: v === 'si' })} opciones={opcionesActivo} />
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Boton icono="ok" onClick={() => guardar(() => onGuardar({ ...p, nombre: p.nombre.trim(), fondoInicial: leerMonto(fondo) ?? 0, cuotaDiaria: leerMonto(cuota) || undefined }), onCerrar)}>{t.comun.guardar}</Boton>
      <Boton variante="secundario" onClick={onCerrar}>{t.comun.cancelar}</Boton>
    </Dialogo>
  );
}

/** Ubicación opcional de un punto fijo. Se toma solo cuando el dueño toca el botón y se guarda en el celular. */
function Ubicacion({ valor, onCambio }: { valor?: { lat: number; lng: number }; onCambio: (u?: { lat: number; lng: number }) => void }) {
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState('');
  const tomar = () => {
    if (!navigator.geolocation) return setError(t.config.ubicacionNoDisponible);
    setBuscando(true); setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => { setBuscando(false); onCambio({ lat: Math.round(pos.coords.latitude * 1e6) / 1e6, lng: Math.round(pos.coords.longitude * 1e6) / 1e6 }); },
      () => { setBuscando(false); setError(t.config.ubicacionError); },
      { enableHighAccuracy: true, timeout: 20000 },
    );
  };
  return (
    <Tarjeta className="flex flex-col gap-2">
      <h3 className="font-bold">{t.config.ubicacion} <span className="font-normal text-slate-600">({t.comun.opcional})</span></h3>
      <p className="text-sm text-slate-700">{t.config.ubicacionAyuda}</p>
      {valor && (
        <>
          <p className="tabular-nums">{valor.lat}, {valor.lng}</p>
          <a className="text-enlace underline font-semibold min-h-12 flex items-center" target="_blank" rel="noreferrer"
            href={`https://www.google.com/maps/search/?api=1&query=${valor.lat},${valor.lng}`}>{t.config.verEnMapa}</a>
        </>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Boton variante="secundario" icono="ubicacion" disabled={buscando} onClick={tomar}>{buscando ? t.config.buscandoUbicacion : valor ? t.config.actualizarUbicacion : t.config.tomarUbicacion}</Boton>
      {valor && <Boton variante="plano" onClick={() => onCambio(undefined)}>{t.config.quitarUbicacion}</Boton>}
    </Tarjeta>
  );
}

/** Ícono del producto: sugerido por el nombre, o el que elija el dueño. */
function ElegirIcono({ producto, onCambio }: { producto: Producto; onCambio: (icono?: string) => void }) {
  const { negocio } = useSesion();
  const [abierto, setAbierto] = useState(false);
  const actual = iconoDe(producto, negocio.giro);
  const boton = (elegido: boolean) => `min-h-12 rounded-xl border-2 flex items-center justify-center
    ${elegido ? 'bg-blue-700 border-blue-700 text-white' : 'relieve bg-superficie border-slate-400 text-slate-900'}`;
  return (
    <div>
      <p className="font-semibold mb-1">{t.config.icono}</p>
      <div className="flex items-center gap-3">
        <span className="size-14 rounded-xl border-2 border-slate-400 flex items-center justify-center text-enlace">
          <Icono nombre={actual} className="size-9" />
        </span>
        <span className="flex-1 text-slate-800">{t.iconos[actual]}{!producto.icono && ` · ${t.config.iconoAutomatico}`}</span>
        <Boton variante="secundario" ancho={false} onClick={() => setAbierto(!abierto)}>{abierto ? t.config.listoIcono : t.config.cambiarIcono}</Boton>
      </div>
      <p className="text-sm text-slate-700 mt-1">{t.config.iconoAyuda}</p>
      {abierto && (
        <div className="grid grid-cols-5 gap-2 mt-2" role="group" aria-label={t.config.icono}>
          <button type="button" aria-pressed={!producto.icono} onClick={() => onCambio(undefined)}
            className={`${boton(!producto.icono)} col-span-5 font-semibold`}>{t.config.iconoAutomatico}</button>
          {ICONOS_PRODUCTO.map((i) => (
            <button key={i} type="button" aria-label={t.iconos[i]} aria-pressed={producto.icono === i} onClick={() => onCambio(i)}
              className={boton(producto.icono === i)}>
              <Icono nombre={i} className="size-7" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ConfigProductos() {
  const { negocio, usuario } = useSesion();
  const productos = useConsulta(async () => (await repo.listar('productos', { negocioId: negocio.id })).sort((a, b) => a.nombre.localeCompare(b.nombre)), [negocio.id]);
  const [editar, setEditar] = useState<Producto>();
  const nuevo = (): Producto => ({ id: nuevoId(), negocioId: negocio.id, nombre: '', unidad: 'litro', precio: 0, umbralBajo: 0, presentaciones: [], activo: true, creadoEn: new Date().toISOString() });
  return (
    <Pantalla titulo={t.config.productos} volver>
      <Boton icono="agregar" onClick={() => setEditar(nuevo())}>{t.config.nuevoProducto}</Boton>
      {productos && <ListaEnArchivo productos={productos} />}
      {productos?.map((p) => (
        <ElementoLista key={p.id} icono={iconoDe(p, negocio.giro)} titulo={p.nombre} detalle={t.venta.precioPor(formatearMonto(p.precio), unidadSingular(p.unidad))}
          derecha={estado(p.activo)} onClick={() => setEditar(p)} />
      ))}
      {editar && <EditarProducto producto={editar} esNuevo={!productos?.some((p) => p.id === editar.id)} onCerrar={() => setEditar(undefined)}
        onGuardar={(p) => guardarProducto(repo, usuario, p)} />}
    </Pantalla>
  );
}

/** Descargar la lista de productos, cambiarla en una hoja de cálculo y volver a cargarla. */
function ListaEnArchivo({ productos }: { productos: Producto[] }) {
  const { negocio, usuario, puntos, punto } = useSesion();
  const C = t.catalogo;
  const [plan, setPlan] = useState<PlanDeCatalogo>();
  const [errores, setErrores] = useState<string[]>([]);
  const [destino, setDestino] = useState(punto?.id ?? puntos[0]?.id ?? '');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [listo, setListo] = useState('');
  const cargar = async (archivo: File) => {
    setListo(''); setError('');
    const leido = leerCatalogo(await archivo.text());
    setErrores(leido.errores);
    if (leido.filas.length) setPlan(planDeCatalogo(leido.filas, productos));
  };
  const conInventario = plan?.nuevos.filter((f) => f.inventario > 0).length ?? 0;
  const aplicar = async () => {
    if (!plan) return;
    setOcupado(true); setError('');
    try {
      await aplicarCatalogo(repo, usuario, plan, destino);
      setListo(C.listo(plan.nuevos.length, plan.cambios.length)); setPlan(undefined);
    } catch (e) { setError(mensajeDeError(e)); } finally { setOcupado(false); }
  };
  return (
    <details className="rounded-xl border border-slate-300 bg-superficie px-4 py-2">
      <summary className="min-h-12 flex items-center font-semibold cursor-pointer">{C.titulo}</summary>
      <div className="flex flex-col gap-3 pb-2">
        <p className="text-slate-700">{C.ayuda}</p>
        <Boton variante="secundario" icono="descargar" onClick={() => descargarArchivo(`${C.archivo}_${negocio.nombre.replace(/[^\p{L}\p{N}]+/gu, '-')}.csv`, generarCatalogo(productos))}>{C.descargar}</Boton>
        <BotonArchivo variante="secundario" texto={C.cargar} accept=".csv,text/csv,text/plain,text/comma-separated-values" onArchivo={(f) => void cargar(f)} />
        {listo && <Aviso tipo="exito">{listo}</Aviso>}
        {errores.length > 0 && (
          <Aviso tipo="alerta">
            <p className="font-semibold">{C.conErrores(errores.length)}</p>
            <ul className="list-disc pl-5">{errores.slice(0, 8).map((e) => <li key={e}>{e}</li>)}</ul>
            {errores.length > 8 && <p>{C.masErrores(errores.length - 8)}</p>}
          </Aviso>
        )}
      </div>
      {plan && (
        <Confirmacion titulo={C.revisar} textoConfirmar={C.aplicar} ocupado={ocupado} error={error} onConfirmar={() => void aplicar()} onCancelar={() => setPlan(undefined)}>
          <Fila etiqueta={C.nuevos} valor={String(plan.nuevos.length)} />
          <Fila etiqueta={C.cambian} valor={String(plan.cambios.length)} />
          <Fila etiqueta={C.iguales} valor={String(plan.sinCambios)} />
          {plan.cambios.slice(0, 5).map(({ producto, fila }) => (
            <Fila key={producto.id} etiqueta={producto.nombre} valor={`${formatearMonto(producto.precio)} → ${formatearMonto(fila.precio)}`} />
          ))}
          {plan.cambios.length > 5 && <p className="py-1 text-slate-700">{C.yOtros(plan.cambios.length - 5)}</p>}
          {plan.inventarioIgnorado > 0 && <p className="py-1 text-slate-700">{C.inventarioIgnorado(plan.inventarioIgnorado)}</p>}
          {conInventario > 0 && puntos.length > 1 && (
            <Selector etiqueta={C.dondeInventario(conInventario)} valor={destino} onCambio={setDestino} opciones={puntos.map((p) => ({ valor: p.id, texto: p.nombre }))} />
          )}
          {plan.nuevos.length + plan.cambios.length === 0 && <p className="py-2 font-medium">{C.nadaQueCambiar}</p>}
          {errores.length > 0 && (
            <Aviso tipo="alerta">
              <p className="font-semibold">{C.conErrores(errores.length)}</p>
              <ul className="list-disc pl-5">{errores.slice(0, 3).map((e) => <li key={e}>{e}</li>)}</ul>
              {errores.length > 3 && <p>{C.masErrores(errores.length - 3)}</p>}
            </Aviso>
          )}
        </Confirmacion>
      )}
    </details>
  );
}

function EditarProducto({ producto, esNuevo, onGuardar, onCerrar }: { producto: Producto; esNuevo: boolean; onGuardar: (p: Producto) => Promise<void>; onCerrar: () => void }) {
  const { negocio } = useSesion();
  const [p, setP] = useState(producto);
  const [precio, setPrecio] = useState(producto.precio ? montoATexto(producto.precio) : '');
  const [umbral, setUmbral] = useState(cantidadATexto(producto.umbralBajo));
  const [pres, setPres] = useState(producto.presentaciones.map((x) => ({ unidad: x.unidad, equivale: cantidadATexto(x.equivale) })));
  const { guardar, error } = useGuardar();
  const historial = useConsulta(async () =>
    (await repo.listar('cambiosDePrecio', { negocioId: negocio.id })).filter((c) => c.productoId === producto.id).sort((a, b) => b.creadoEn.localeCompare(a.creadoEn)),
  [producto.id]);
  const libres = UNIDADES.filter((u) => u !== p.unidad && !pres.some((x) => x.unidad === u));
  const alGuardar = () => guardar(() => {
    const presentaciones: Presentacion[] = pres.map((x) => ({ unidad: x.unidad, equivale: leerCantidad(x.equivale) ?? 0 })).filter((x) => x.equivale > 0 && x.unidad !== p.unidad);
    return onGuardar({ ...p, nombre: p.nombre.trim(), codigo: p.codigo?.trim() || undefined, servicio: p.servicio || undefined, precio: leerMonto(precio) ?? 0, umbralBajo: leerCantidad(umbral) ?? 0, presentaciones });
  }, onCerrar);

  return (
    <Dialogo titulo={t.config.editarProducto} onCerrar={onCerrar}>
      <Campo etiqueta={t.comun.nombre} valor={p.nombre} onCambio={(nombre) => setP({ ...p, nombre })} maximo={40} />
      {esNuevo
        ? <Selector<Unidad> etiqueta={t.config.unidad} valor={p.unidad} onCambio={(unidad) => { setP({ ...p, unidad }); setPres(pres.filter((x) => x.unidad !== unidad)); }}
            opciones={UNIDADES.map((u) => ({ valor: u, texto: unidadSingular(u) }))} />
        : <p><span className="font-semibold">{t.config.unidad}:</span> {unidadSingular(p.unidad)}</p>}
      <ElegirIcono producto={p} onCambio={(icono) => setP({ ...p, icono })} />
      <Campo etiqueta={t.config.codigo} opcional ayuda={t.config.codigoAyuda} valor={p.codigo ?? ''} onCambio={(codigo) => setP({ ...p, codigo })} maximo={30} />
      <CampoNumerico etiqueta={t.config.precioVenta(unidadSingular(p.unidad))} decimales={2} valor={precio} onCambio={setPrecio} mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
      <Opciones etiqueta={t.config.llevaInventario} valor={p.servicio ? 'no' : 'si'} onCambio={(v) => setP({ ...p, servicio: v === 'no' })}
        opciones={[{ valor: 'si', texto: t.config.inventarioSi }, { valor: 'no', texto: t.config.inventarioNo }]} />
      {!p.servicio && <CampoNumerico etiqueta={t.config.umbral} decimales={3} valor={umbral} onCambio={setUmbral} mostrar={(v) => cant(leerCantidad(v) ?? 0, p.unidad)} />}

      <Tarjeta className="flex flex-col gap-2">
        <h3 className="font-bold">{t.config.otrasUnidades}</h3>
        {pres.map((x, i) => (
          <div key={x.unidad} className="border-t border-slate-200 pt-2">
            <CampoNumerico etiqueta={t.config.equivalencia(unidadSingular(x.unidad), unidadPlural(p.unidad))} decimales={3} valor={x.equivale}
              onCambio={(v) => setPres(pres.map((y, j) => (j === i ? { ...y, equivale: v } : y)))} mostrar={(v) => cant(leerCantidad(v) ?? 0, p.unidad)} />
            <Boton variante="plano" ancho={false} className="px-0" onClick={() => setPres(pres.filter((_, j) => j !== i))}>{t.config.quitarUnidad}: {unidadSingular(x.unidad)}</Boton>
          </div>
        ))}
        {libres.length > 0 && (
          <Selector etiqueta={t.config.agregarUnidad} valor="" onCambio={(u) => u && setPres([...pres, { unidad: u as Unidad, equivale: equivalenciaDe(p.unidad, u as Unidad) }])}
            opciones={[{ valor: '', texto: t.comun.elegir }, ...libres.map((u) => ({ valor: u, texto: unidadSingular(u) }))]} />
        )}
      </Tarjeta>

      <Opciones oculta etiqueta={t.comun.activo} valor={p.activo ? 'si' : 'no'} onCambio={(v) => setP({ ...p, activo: v === 'si' })} opciones={opcionesActivo} />
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Boton icono="ok" onClick={alGuardar}>{t.comun.guardar}</Boton>
      <Boton variante="secundario" onClick={onCerrar}>{t.comun.cancelar}</Boton>

      {historial && historial.length > 0 && (
        <Tarjeta>
          <h3 className="font-bold">{t.config.historialPrecios}</h3>
          {historial.map((c) => (
            <p key={c.id} className="py-1 border-t border-slate-200 first:border-0">
              <span className="text-slate-700">{formatearDia(diaDe(new Date(c.creadoEn)))}: </span>
              <span className="font-semibold tabular-nums">
                {c.anterior ? t.config.cambioPrecio(formatearMonto(c.anterior), formatearMonto(c.nuevo)) : t.config.precioInicial(formatearMonto(c.nuevo))}
              </span>
            </p>
          ))}
        </Tarjeta>
      )}
    </Dialogo>
  );
}

export function ConfigUsuarios() {
  const { negocio, usuario, puntos } = useSesion();
  const usuarios = useConsulta(async () => (await repo.listar('usuarios', { negocioId: negocio.id })).sort((a, b) => a.nombre.localeCompare(b.nombre)), [negocio.id]);
  const [editar, setEditar] = useState<Usuario>();
  const nuevo = (): Usuario => ({ id: nuevoId(), negocioId: negocio.id, nombre: '', rol: 'vendedor', pin: '', puntoId: puntos[0]?.id, activo: true, creadoEn: new Date().toISOString() });
  return (
    <Pantalla titulo={t.config.usuarios} volver>
      <Boton icono="agregar" onClick={() => setEditar(nuevo())}>{t.config.nuevoUsuario}</Boton>
      {usuarios?.map((u) => (
        <ElementoLista key={u.id} icono="usuario" titulo={u.nombre}
          detalle={[t.roles[u.rol], puntos.find((p) => p.id === u.puntoId)?.nombre].filter(Boolean).join(' · ')} derecha={estado(u.activo)} onClick={() => setEditar(u)} />
      ))}
      {editar && <EditarUsuario editado={editar} esPropio={editar.id === usuario.id} puntos={puntos} onCerrar={() => setEditar(undefined)}
        onGuardar={(u) => guardarUsuario(repo, usuario, u)} />}
    </Pantalla>
  );
}

function EditarUsuario({ editado, esPropio, puntos, onGuardar, onCerrar }: {
  editado: Usuario; esPropio: boolean; puntos: Punto[]; onGuardar: (u: Usuario) => Promise<void>; onCerrar: () => void;
}) {
  const [u, setU] = useState(editado);
  const { guardar, error } = useGuardar();
  return (
    <Dialogo titulo={t.config.editarUsuario} onCerrar={onCerrar}>
      <Campo etiqueta={t.comun.nombre} valor={u.nombre} onCambio={(nombre) => setU({ ...u, nombre })} maximo={40} />
      <Campo etiqueta={t.comun.telefono} opcional tipo="tel" valor={u.telefono ?? ''} onCambio={(telefono) => setU({ ...u, telefono })} maximo={20} />
      {/* El dueño no puede quitarse a sí mismo el acceso. */}
      {!esPropio && (
        <Opciones etiqueta={t.config.rol} valor={u.rol} onCambio={(rol) => setU({ ...u, rol })}
          opciones={[{ valor: 'vendedor', texto: t.roles.vendedor }, { valor: 'dueno', texto: t.roles.dueno }]} />
      )}
      {u.rol === 'vendedor' && (
        <Selector etiqueta={t.config.puntoAsignado} valor={u.puntoId ?? ''} onCambio={(puntoId) => setU({ ...u, puntoId })}
          opciones={puntos.map((p) => ({ valor: p.id, texto: p.nombre }))} />
      )}
      <Campo etiqueta={t.config.pin} tipo="tel" maximo={4} valor={u.pin} onCambio={(pin) => setU({ ...u, pin: pin.replace(/\D/g, '') })} />
      {!esPropio && <Opciones oculta etiqueta={t.comun.activo} valor={u.activo ? 'si' : 'no'} onCambio={(v) => setU({ ...u, activo: v === 'si' })} opciones={opcionesActivo} />}
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Boton icono="ok" onClick={() => guardar(() => onGuardar({
        ...u, nombre: u.nombre.trim(), telefono: u.telefono?.trim() || undefined, puntoId: u.rol === 'vendedor' ? u.puntoId : undefined,
      }), onCerrar)}>{t.comun.guardar}</Boton>
      <Boton variante="secundario" onClick={onCerrar}>{t.comun.cancelar}</Boton>
    </Dialogo>
  );
}
