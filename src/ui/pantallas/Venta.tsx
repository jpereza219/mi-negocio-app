import { useState } from 'react';
import { cierreDe, registrarVentas, repo, useConsulta } from '../../datos';
import { aUnidadBase, cantidadATexto, formatearNumero, leerCantidad, precioDePresentacion } from '../../dominio/cantidades';
import { formatearMonto, leerMonto } from '../../dominio/dinero';
import { masRepetidos, normal } from '../../dominio/sugerencias';
import { haySuficiente } from '../../dominio/inventario';
import { hoy, sumarDias } from '../../dominio/periodos';
import { cantidadPorMonto, totalPorCantidad } from '../../dominio/precio';
import { FORMAS_PAGO, idExistencia, type Centavos, type Cliente, type FormaPago, type Milesimas, type Negocio, type Producto, type Unidad } from '../../dominio/tipos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import {
  Aviso, AvisoFlotante, Boton, Campo, CampoFoto, Confirmacion, Dialogo, Fila, Icono, ImagenAdjunta, Opciones, Pantalla, Tarjeta, Teclado, ValoresRapidos, type NombreIcono,
} from '../componentes';
import { SelectorDePunto } from '../componentes/SelectorDePunto';
import { AyudaDeVenta } from '../componentes/AyudaDeVenta';
import { cant, mensajeDeError, unidadPlural, unidadSingular } from '../formato';
import { textoDeRecibo } from '../recibo';
import { enviarPorWhatsApp } from '../whatsapp';
import { iconoDe } from '../iconoProducto';

const ICONOS_PAGO: Record<FormaPago, NombreIcono> = {
  efectivo: 'efectivo', transferencia: 'transferencia', tarjeta: 'tarjeta', sinContacto: 'contacto', credito: 'credito', otro: 'otro',
};
/** Formas de pago que se cobran fuera de la app y llevan número de referencia opcional. */
const CON_REFERENCIA: FormaPago[] = ['transferencia', 'tarjeta', 'sinContacto'];
type ClienteElegido = { id?: string; nombre: string; telefono?: string } | undefined;

/** Unidades que se venden enteras: no tiene sentido vender "L 50 de viaje". */
const SIN_MONTO: Unidad[] = ['unidad', 'frasco', 'servicio', 'cilindro', 'viaje'];

/** Un producto ya agregado a la lista de la venta. */
interface Linea { clave: string; producto: Producto; unidad: Unidad; escrito: Milesimas; cantidad: Milesimas; total: Centavos; precioBase?: Centavos }


/** Pantalla principal del vendedor. Caso común: escribir, "Registrar venta" y "Confirmar". */
export function Venta() {
  const { negocio, usuario, punto, esDueno } = useSesion();
  const dia = hoy();
  const datos = useConsulta(async () => {
    if (!punto) return null;
    const filtro = { negocioId: negocio.id };
    const [productos, existencias, clientes, cierre, recientes] = await Promise.all([
      repo.listar('productos', filtro), repo.listar('existencias', filtro), repo.listar('clientes', filtro),
      cierreDe(repo, negocio.id, punto.id, dia),
      repo.listar('ventas', { ...filtro, puntoId: punto.id, desde: sumarDias(dia, -30), hasta: dia }),
    ]);
    const vigentes = recientes.filter((v) => !v.anulada);
    // Primero lo que más se vende en este punto: queda elegido al abrir la pantalla.
    const veces = new Map<string, number>();
    for (const v of vigentes) veces.set(v.productoId, (veces.get(v.productoId) ?? 0) + 1);
    return {
      recientes: vigentes,
      productos: productos.filter((p) => p.activo)
        .sort((a, b) => (veces.get(b.id) ?? 0) - (veces.get(a.id) ?? 0) || a.nombre.localeCompare(b.nombre)),
      existencias, clientes: clientes.sort((a, b) => a.nombre.localeCompare(b.nombre)), cerrado: !!cierre,
    };
  }, [negocio.id, punto?.id, dia]);

  const [productoId, setProductoId] = useState<string>();
  const [unidad, setUnidad] = useState<Unidad>();
  const [modo, setModo] = useState<'cantidad' | 'monto'>('cantidad');
  const [texto, setTexto] = useState('');
  const [precioEspecial, setPrecioEspecial] = useState<Centavos>();
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [buscar, setBuscar] = useState('');
  const [formaPago, setFormaPago] = useState<FormaPago>('efectivo');
  const [referencia, setReferencia] = useState('');
  const [captura, setCaptura] = useState<Blob>();
  const [cliente, setCliente] = useState<ClienteElegido>();
  const [dialogo, setDialogo] = useState<'pago' | 'cliente' | 'datos' | 'confirmar' | 'precio'>();
  const [aConfirmar, setAConfirmar] = useState<Linea[]>([]);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [recibo, setRecibo] = useState<{ telefono?: string; texto: string }>();
  const [ocupado, setOcupado] = useState(false);

  if (datos === undefined) return <Pantalla titulo={t.venta.titulo}>{null}</Pantalla>;
  if (!datos || !punto) return <Pantalla titulo={t.venta.titulo}><Aviso tipo="alerta">{t.venta.sinPunto}</Aviso></Pantalla>;
  const producto = datos.productos.find((p) => p.id === productoId) ?? datos.productos[0];
  if (!producto) return <Pantalla titulo={t.venta.titulo}><Aviso tipo="info">{t.venta.sinProductos}</Aviso></Pantalla>;

  const variosProductos = !!negocio.variosProductos;
  const presentacion = producto.presentaciones.find((p) => p.unidad === unidad);
  const unidadVenta = presentacion?.unidad ?? producto.unidad;
  const conMonto = !SIN_MONTO.includes(unidadVenta);
  const modoReal = conMonto ? modo : 'cantidad';
  const precioLista = precioDePresentacion(producto, presentacion);
  const precioUnidad = precioEspecial ?? precioLista;
  const existencia = datos.existencias.find((e) => e.id === idExistencia(punto.id, producto.id))?.cantidad ?? 0;
  const enLista = lineas.filter((l) => l.producto.id === producto.id).reduce((s, l) => s + l.cantidad, 0);
  const disponible = existencia - enLista;
  const enUnidad = (base: Milesimas) => (presentacion ? Math.round((base * 1000) / presentacion.equivale) : base);

  // Lo escrito es la cantidad o el monto; la app calcula lo otro con el precio.
  const escrito = modoReal === 'cantidad' ? leerCantidad(texto) : leerMonto(texto);
  const cantidadEnUnidad = escrito === null ? 0 : modoReal === 'cantidad' ? escrito : cantidadPorMonto(precioUnidad, escrito);
  const cantidad = aUnidadBase(cantidadEnUnidad, presentacion);
  const total = escrito === null ? 0 : modoReal === 'cantidad' ? totalPorCantidad(precioUnidad, escrito) : escrito;
  const alcanza = producto.servicio || haySuficiente(disponible, cantidad);
  const totalLista = lineas.reduce((s, l) => s + l.total, 0);

  // Botones rápidos: los valores que más se repiten en las ventas recientes de este producto.
  const delProducto = datos.recientes.filter((v) => v.productoId === producto.id);
  const medios = (n: number) => n % 500 === 0;
  const montosBase = precioUnidad >= 10000 ? [1, 2, 3, 5].map((x) => x * precioUnidad) : [5000, 10000, 20000, 50000];
  const cantidadesBase = presentacion || producto.unidad !== 'litro' ? [1000, 2000, 3000, 5000] : [1000, 5000, 10000, 20000];
  const rapidos = modoReal === 'monto'
    ? masRepetidos(delProducto.map((v) => v.total), montosBase, 4, medios)
        .map((n) => ({ clave: String(n / 100), texto: `L ${formatearNumero(n * 10)}` }))
    : masRepetidos(delProducto.map((v) => enUnidad(v.cantidad)), cantidadesBase, 4, medios)
        .map((n) => ({ clave: cantidadATexto(n), texto: cant(n, unidadVenta) }));

  // Con muchos productos (repuestos, perfumes) se busca por nombre o código.
  const muchos = datos.productos.length > 6;
  const b = normal(buscar.trim());
  const encontrados = muchos
    ? datos.productos
        .filter((p) => !b || normal(p.nombre).includes(b) || (p.codigo && normal(p.codigo).includes(b)))
        .slice(0, b ? 6 : 2)
    : [];

  const opcionesDeUnidad: { valor: string; texto: string }[] = [
    ...[producto.unidad, ...producto.presentaciones.map((x) => x.unidad)].map((u) => ({ valor: u, texto: unidadSingular(u) })),
    ...(conMonto ? [{ valor: 'monto', texto: t.venta.porMonto }] : []),
  ];

  const limpiar = () => { setError(''); setExito(''); };
  const elegirProducto = (id: string) => { setProductoId(id); setUnidad(undefined); setTexto(''); setPrecioEspecial(undefined); setBuscar(''); limpiar(); };
  const hay = cant(Math.max(0, disponible), producto.unidad);

  /** La línea de lo que está escrito ahora, o un error. */
  const lineaActual = (): Linea | string => {
    if (cantidad <= 0 || total <= 0) return modoReal === 'cantidad' ? t.errores.cantidadInvalida : t.errores.montoInvalido;
    if (!alcanza) return t.venta.noAlcanza(hay);
    return {
      clave: crypto.randomUUID(), producto, unidad: unidadVenta, escrito: cantidadEnUnidad, cantidad, total,
      precioBase: precioEspecial === undefined ? undefined : presentacion ? Math.round((precioEspecial * 1000) / presentacion.equivale) : precioEspecial,
    };
  };
  const reiniciarEntrada = () => { setTexto(''); setPrecioEspecial(undefined); };
  const agregar = () => {
    limpiar();
    const l = lineaActual();
    if (typeof l === 'string') return setError(l);
    setLineas((xs) => [...xs, l]);
    reiniciarEntrada();
  };
  const pedirConfirmacion = () => {
    limpiar();
    let todas = lineas;
    if (texto !== '' || !lineas.length) {
      const l = lineaActual();
      if (typeof l === 'string') return setError(l);
      todas = [...lineas, l];
    }
    if (formaPago === 'credito' && !cliente) return setError(t.errores.clienteObligatorio);
    setAConfirmar(todas);
    setDialogo('confirmar');
  };
  const totalAConfirmar = aConfirmar.reduce((s, l) => s + l.total, 0);
  const confirmar = async () => {
    setOcupado(true);
    try {
      await registrarVentas(repo, usuario, {
        puntoId: punto.id,
        lineas: aConfirmar.map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad, total: l.total, precio: l.precioBase })),
        formaPago,
        referencia: CON_REFERENCIA.includes(formaPago) ? referencia : undefined,
        captura: CON_REFERENCIA.includes(formaPago) ? captura : undefined,
        clienteId: cliente?.id, clienteNuevo: cliente && !cliente.id ? { nombre: cliente.nombre, telefono: cliente.telefono } : undefined,
      });
      setRecibo({
        telefono: cliente?.telefono,
        texto: textoDeRecibo({
          negocio: negocio.nombre, ahora: new Date(), formaPago, cliente: cliente?.nombre,
          lineas: aConfirmar.map((l) => ({ producto: l.producto.nombre, cantidad: cant(l.escrito, l.unidad), total: l.total })),
        }),
      });
      setExito(t.venta.registrada(formatearMonto(totalAConfirmar)));
      reiniciarEntrada(); setLineas([]); setFormaPago('efectivo'); setReferencia(''); setCaptura(undefined); setCliente(undefined);
      setDialogo(undefined); setError('');
    } catch (e) { setError(mensajeDeError(e)); } finally { setOcupado(false); }
  };

  const conReferencia = CON_REFERENCIA.includes(formaPago);
  const conCliente = formaPago === 'credito' || !!cliente || datos.clientes.length > 0;
  const totalBoton = totalLista + (texto !== '' ? total : 0);
  return (
    <Pantalla titulo={t.venta.titulo} apretada>
      <SelectorDePunto oculta />
      {datos.cerrado && <Aviso tipo="info">{t.venta.diaCerrado}</Aviso>}

      <AyudaDeVenta usuarioId={usuario.id} />
      {muchos ? (
        <div className="flex flex-col gap-2" data-ayuda="producto">
          <Campo etiquetaOculta etiqueta={t.venta.buscarProducto} valor={buscar} onCambio={setBuscar} maximo={40} />
          {encontrados.length === 0 && <p className="text-slate-700">{t.venta.sinResultados}</p>}
          <div className="grid grid-cols-2 gap-2" role="group" aria-label={t.comun.producto}>
            {encontrados.map((p) => (
              <button key={p.id} type="button" aria-pressed={p.id === producto.id} onClick={() => elegirProducto(p.id)}
                className={`min-h-12 px-2 py-1 rounded-xl border-2 font-semibold leading-tight text-left text-[0.85rem] break-words flex items-center gap-1.5
                  ${p.id === producto.id ? 'bg-blue-700 border-blue-700 text-white' : 'relieve bg-superficie border-slate-400'}`}>
                <Icono nombre={iconoDe(p, negocio.giro)} className="size-5 shrink-0" />
                <span className="min-w-0">{p.nombre}{p.codigo && <span className="block text-xs font-normal opacity-80">{p.codigo}</span>}</span>
              </button>
            ))}
          </div>
        </div>
      ) : datos.productos.length > 1 && (
        <div data-ayuda="producto">
          <Opciones oculta etiqueta={t.comun.producto} valor={producto.id} onCambio={elegirProducto}
            columnas={datos.productos.length === 2 || datos.productos.length === 4 ? 2 : 3}
            opciones={datos.productos.map((p) => ({ valor: p.id, texto: p.nombre, icono: iconoDe(p, negocio.giro) }))} />
        </div>
      )}
      {/* Unidad y "por monto" en una sola fila: litro · barril · galón · Por monto. */}
      {(producto.presentaciones.length > 0 || conMonto) && (
        <Opciones oculta etiqueta={t.venta.unidadDeVenta} valor={modoReal === 'monto' ? 'monto' : unidadVenta}
          columnas={opcionesDeUnidad.length >= 4 ? 4 : opcionesDeUnidad.length === 3 ? 3 : 2}
          onCambio={(u) => {
            if (u === 'monto') setModo('monto');
            else { setModo('cantidad'); setUnidad(u as Unidad); setPrecioEspecial(undefined); }
            setTexto(''); limpiar();
          }}
          opciones={opcionesDeUnidad} />
      )}

      {/* Lo escrito, a la derecha y grande; a la izquierda, precio y lo que hay. */}
      <div aria-live="polite" className="bg-superficie rounded-2xl border-2 border-blue-700 px-3 py-1.5">
        <div className="flex items-center gap-2">
          <div className="min-w-0 text-sm text-slate-700 leading-snug">
            <p>{t.venta.precioPor(formatearMonto(precioUnidad), unidadSingular(unidadVenta))}</p>
            {precioEspecial !== undefined && <p className="font-semibold">{t.venta.precioDeLista(formatearMonto(precioLista))}</p>}
            {presentacion && <p>{t.venta.equivale(unidadSingular(presentacion.unidad), cant(presentacion.equivale, producto.unidad))}</p>}
            {!producto.servicio && (
              <p className={alcanza && disponible > 0 ? '' : 'text-red-800 font-semibold'}>
                {t.venta.hay(presentacion ? `${hay} (${cant(Math.max(0, enUnidad(disponible)), unidadVenta)})` : hay)}
              </p>
            )}
          </div>
          <p className="flex-1 text-3xl font-bold tabular-nums break-words text-right leading-tight">
            {texto === ''
              ? <span className="text-slate-500 text-base font-semibold whitespace-nowrap">{modoReal === 'cantidad' ? t.venta.escribaCantidad : t.venta.escribaMonto}</span>
              : modoReal === 'cantidad' ? cant(escrito ?? 0, unidadVenta) : formatearMonto(escrito ?? 0)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {esDueno ? (
            <button type="button" onClick={() => setDialogo('precio')}
              className="min-h-10 -ml-1 px-1 text-sm font-semibold text-enlace underline shrink-0">{t.venta.cambiarPrecioCorto}</button>
          ) : <span />}
          <p className="flex-1 text-lg font-semibold text-green-800 tabular-nums text-right">
            {modoReal === 'cantidad'
              ? `${t.comun.total}: ${formatearMonto(total)}`
              : `${t.comun.cantidad}: ${cant(cantidadEnUnidad, unidadVenta)}${presentacion ? ` (${cant(cantidad, producto.unidad)})` : ''}`}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2" data-ayuda="teclado">
        <ValoresRapidos etiqueta={modoReal === 'cantidad' ? t.venta.cantidadesRapidas(unidadPlural(unidadVenta)) : t.venta.montosRapidos}
          valores={rapidos} onElegir={(v) => { setTexto(v); limpiar(); }} />
        <Teclado valor={texto} onCambio={(v) => { setTexto(v); limpiar(); }} decimales={modoReal === 'cantidad' ? 3 : 2} compacto />
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}

      {variosProductos && (
        <Boton variante="secundario" icono="agregar" disabled={datos.cerrado || texto === ''} onClick={agregar}>{t.venta.agregarALista}</Boton>
      )}
      {lineas.length > 0 && (
        <Tarjeta className="flex flex-col gap-1 sube">
          <h2 className="font-bold">{t.venta.lista(lineas.length)}</h2>
          {lineas.map((l) => (
            <div key={l.clave} className="flex items-center gap-2 border-t border-slate-200 pt-1">
              <Icono nombre={iconoDe(l.producto, negocio.giro)} className="size-6 text-enlace" />
              <p className="flex-1 min-w-0 break-words">
                <span className="font-semibold">{l.producto.nombre}</span>
                <span className="block text-sm text-slate-700">{cant(l.escrito, l.unidad)}{l.precioBase !== undefined ? ` · ${t.venta.precioEspecial}` : ''}</span>
              </p>
              <span className="font-semibold tabular-nums whitespace-nowrap">{formatearMonto(l.total)}</span>
              <button type="button" aria-label={t.venta.quitar(l.producto.nombre)} onClick={() => setLineas((xs) => xs.filter((x) => x.clave !== l.clave))}
                className="relieve size-12 shrink-0 rounded-xl border-2 border-slate-400 bg-superficie flex items-center justify-center">
                <Icono nombre="quitar" />
              </button>
            </div>
          ))}
          <Fila fuerte etiqueta={t.comun.total} valor={formatearMonto(totalLista)} tono="verde" />
        </Tarjeta>
      )}

      {conReferencia && (
        <>
          <Campo etiqueta={t.venta.referencia} opcional valor={referencia} onCambio={setReferencia} maximo={40} />
          <CampoFoto etiqueta={t.venta.captura} archivo={captura} onCambio={setCaptura} />
          {formaPago === 'transferencia' && (
            <Boton variante="secundario" icono="qr" onClick={() => setDialogo('datos')}>{t.venta.mostrarDatos}</Boton>
          )}
        </>
      )}

      <AvisoFlotante texto={exito} onCerrar={() => setExito('')}
        accion={recibo ? { texto: t.recibo.enviar, icono: 'compartir', onClick: () => void enviarPorWhatsApp(recibo.telefono, recibo.texto) } : undefined} />
      {/* El botón principal queda fijo sobre la barra inferior: siempre a la vista. */}
      {/* Barra fija sobre el menú de abajo: forma de pago, cliente y registrar, siempre a la vista. */}
      <div className="sticky z-10 -mx-3 px-3 pt-1.5 pb-2 flex gap-2 fijo-sobre-barra">
        <BotonChico icono={ICONOS_PAGO[formaPago]} texto={t.formasPago[formaPago]}
          etiqueta={`${t.venta.formaDePago}: ${t.formasPago[formaPago]}`} onClick={() => setDialogo('pago')} ayuda="pago" />
        {conCliente && (
          <BotonChico icono="usuario" texto={cliente?.nombre ?? t.venta.cliente}
            etiqueta={`${t.venta.cliente}: ${cliente?.nombre ?? t.venta.sinCliente}`} onClick={() => setDialogo('cliente')} />
        )}
        <Boton icono="ok" disabled={datos.cerrado} onClick={pedirConfirmacion} className="flex-1 px-2 leading-tight" data-ayuda="registrar">
          {totalBoton > 0 ? <>{t.venta.registrarCorto}<span className="block tabular-nums">{formatearMonto(totalBoton)}</span></> : t.venta.registrar}
        </Boton>
      </div>

      {dialogo === 'pago' && (
        <Dialogo titulo={t.venta.elegirFormaDePago} onCerrar={() => setDialogo(undefined)}>
          {FORMAS_PAGO.map((f) => (
            <Boton key={f} icono={ICONOS_PAGO[f]} variante={f === formaPago ? 'primario' : 'secundario'} aria-pressed={f === formaPago}
              onClick={() => { setFormaPago(f); limpiar(); setDialogo(f === 'credito' && !cliente ? 'cliente' : undefined); }}>
              {t.formasPago[f]}
            </Boton>
          ))}
          <Boton variante="plano" onClick={() => setDialogo(undefined)}>{t.comun.cancelar}</Boton>
        </Dialogo>
      )}
      {dialogo === 'cliente' && (
        <ElegirCliente clientes={datos.clientes} obligatorio={formaPago === 'credito'}
          onElegir={(c) => { setCliente(c); limpiar(); setDialogo(undefined); }} onCerrar={() => setDialogo(undefined)} />
      )}
      {dialogo === 'datos' && <DatosDePago negocio={negocio} total={totalBoton} onCerrar={() => setDialogo(undefined)} />}
      {dialogo === 'precio' && (
        <CambiarPrecio unidad={unidadVenta} lista={precioLista} actual={precioEspecial}
          onListo={(p) => { setPrecioEspecial(p === precioLista ? undefined : p); setDialogo(undefined); limpiar(); }} onCerrar={() => setDialogo(undefined)} />
      )}
      {dialogo === 'confirmar' && (
        <Confirmacion titulo={t.venta.resumen} onConfirmar={confirmar} onCancelar={() => setDialogo(undefined)} error={error} ocupado={ocupado}>
          {aConfirmar.map((l) => (
            <Fila key={l.clave} etiqueta={<>{l.producto.nombre}<span className="block text-sm font-normal text-slate-700">{cant(l.escrito, l.unidad)}{l.precioBase !== undefined ? ` · ${t.venta.precioEspecial}` : ''}</span></>}
              valor={formatearMonto(l.total)} />
          ))}
          <Fila etiqueta={t.venta.formaDePago} valor={t.formasPago[formaPago]} />
          {conReferencia && referencia.trim() && <Fila etiqueta={t.venta.referencia} valor={referencia.trim()} />}
          {cliente && <Fila etiqueta={t.venta.cliente} valor={cliente.nombre} />}
          <Fila fuerte etiqueta={t.comun.total} valor={formatearMonto(totalAConfirmar)} tono="verde" />
        </Confirmacion>
      )}
    </Pantalla>
  );
}

/** Solo el dueño: vender a otro precio (por ejemplo, un descuento en repuestos). */
function CambiarPrecio({ unidad, lista, actual, onListo, onCerrar }: { unidad: Unidad; lista: Centavos; actual?: Centavos; onListo: (p: Centavos) => void; onCerrar: () => void }) {
  const [texto, setTexto] = useState(actual === undefined ? '' : String(actual / 100));
  const [error, setError] = useState('');
  const precio = leerMonto(texto);
  return (
    <Dialogo titulo={t.venta.cambiarPrecioTitulo} onCerrar={onCerrar}>
      <p>{t.venta.cambiarPrecioAyuda}</p>
      <Tarjeta>
        <Fila etiqueta={t.venta.precioDeListaCorto} valor={formatearMonto(lista)} />
        <Fila fuerte etiqueta={t.venta.precioNuevo(unidadSingular(unidad))} valor={precio ? formatearMonto(precio) : '—'} tono="verde" />
      </Tarjeta>
      <Teclado valor={texto} onCambio={(v) => { setTexto(v); setError(''); }} decimales={2} />
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Boton icono="ok" onClick={() => (precio && precio > 0 ? onListo(precio) : setError(t.errores.precioObligatorio))}>{t.venta.usarPrecio}</Boton>
      {actual !== undefined && <Boton variante="secundario" onClick={() => onListo(lista)}>{t.venta.volverALista}</Boton>}
      <Boton variante="plano" onClick={onCerrar}>{t.comun.cancelar}</Boton>
    </Dialogo>
  );
}

/** Botón angosto con ícono arriba y texto corto abajo, para la barra fija de la venta. */
function BotonChico({ icono, texto, etiqueta, onClick, ayuda }: { icono: NombreIcono; texto: string; etiqueta: string; onClick: () => void; ayuda?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={etiqueta} data-ayuda={ayuda}
      className="relieve w-[4.75rem] shrink-0 min-h-12 px-1 py-1 rounded-xl border-2 border-slate-400 bg-superficie text-xs font-semibold leading-tight
        flex flex-col items-center justify-center gap-0.5 text-center break-words active:bg-slate-200">
      <Icono nombre={icono} className="size-5" /><span className="max-w-full line-clamp-2">{texto}</span>
    </button>
  );
}

function ElegirCliente({ clientes, obligatorio, onElegir, onCerrar }: {
  clientes: Cliente[]; obligatorio: boolean; onElegir: (c: ClienteElegido) => void; onCerrar: () => void;
}) {
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [error, setError] = useState('');
  return (
    <Dialogo titulo={t.venta.elegirCliente} onCerrar={onCerrar}>
      {!obligatorio && <Boton variante="secundario" onClick={() => onElegir(undefined)}>{t.venta.sinCliente}</Boton>}
      {clientes.map((c) => (
        <Boton key={c.id} variante="secundario" icono="usuario" onClick={() => onElegir({ id: c.id, nombre: c.nombre })}>
          {c.nombre}{c.telefono ? ` · ${c.telefono}` : ''}
        </Boton>
      ))}
      <div className="bg-superficie rounded-2xl border border-slate-300 p-3 flex flex-col gap-2">
        <h3 className="font-bold">{t.venta.clienteNuevo}</h3>
        <Campo etiqueta={t.comun.nombre} valor={nombre} onCambio={setNombre} maximo={60} />
        <Campo etiqueta={t.comun.telefono} opcional tipo="tel" valor={telefono} onCambio={setTelefono} maximo={20} />
        {error && <Aviso tipo="error">{error}</Aviso>}
        <Boton icono="agregar" onClick={() => (nombre.trim() ? onElegir({ nombre: nombre.trim(), telefono: telefono.trim() || undefined }) : setError(t.errores.nombreObligatorio))}>
          {t.comun.agregar}
        </Boton>
      </div>
      <Boton variante="plano" onClick={onCerrar}>{t.comun.cancelar}</Boton>
    </Dialogo>
  );
}

/** Datos de la cuenta del propio negocio, a pantalla completa, para mostrarlos al cliente. */
function DatosDePago({ negocio, total, onCerrar }: { negocio: Negocio; total: number; onCerrar: () => void }) {
  const d = negocio.transferencia;
  return (
    <Dialogo completa titulo={t.venta.datosDePago} onCerrar={onCerrar}>
      {!d ? <Aviso tipo="info">{t.venta.sinDatosDePago}</Aviso> : (
        <div className="bg-superficie rounded-2xl border border-slate-300 p-4 flex flex-col gap-3 text-center">
          {total > 0 && <Dato etiqueta={t.venta.montoAPagar} valor={formatearMonto(total)} grande />}
          <Dato etiqueta={t.venta.banco} valor={d.banco} />
          <Dato etiqueta={t.venta.tipoCuenta} valor={d.tipoCuenta} />
          <Dato etiqueta={t.venta.numeroCuenta} valor={d.numeroCuenta} grande />
          <Dato etiqueta={t.venta.titular} valor={d.titular} />
          <ImagenAdjunta id={d.qrAdjuntoId} alt={t.config.qr} className="mx-auto w-64 max-w-full" />
        </div>
      )}
      <Boton onClick={onCerrar}>{t.comun.cerrar}</Boton>
    </Dialogo>
  );
}

function Dato({ etiqueta, valor, grande }: { etiqueta: string; valor: string; grande?: boolean }) {
  if (!valor) return null;
  return (
    <p>
      <span className="block text-slate-700">{etiqueta}</span>
      <span className={`block font-bold break-words ${grande ? 'text-3xl' : 'text-xl'}`}>{valor}</span>
    </p>
  );
}
