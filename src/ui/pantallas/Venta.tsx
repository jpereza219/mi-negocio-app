import { useState } from 'react';
import { cierreDe, registrarVenta, repo, useConsulta } from '../../datos';
import { aUnidadBase, cantidadATexto, formatearNumero, leerCantidad, precioDePresentacion } from '../../dominio/cantidades';
import { formatearMonto, leerMonto } from '../../dominio/dinero';
import { masRepetidos } from '../../dominio/sugerencias';
import { haySuficiente } from '../../dominio/inventario';
import { hoy, sumarDias } from '../../dominio/periodos';
import { cantidadPorMonto, totalPorCantidad } from '../../dominio/precio';
import { FORMAS_PAGO, idExistencia, type Cliente, type FormaPago, type Negocio, type Unidad } from '../../dominio/tipos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import {
  Aviso, AvisoFlotante, Boton, Campo, CampoFoto, Confirmacion, Dialogo, Fila, ImagenAdjunta, Opciones, Pantalla, Teclado, ValoresRapidos, type NombreIcono,
} from '../componentes';
import { SelectorDePunto } from '../componentes/SelectorDePunto';
import { cant, mensajeDeError, unidadPlural, unidadSingular } from '../formato';

const ICONOS_PAGO: Record<FormaPago, NombreIcono> = {
  efectivo: 'efectivo', transferencia: 'transferencia', tarjeta: 'tarjeta', sinContacto: 'contacto', credito: 'credito', otro: 'otro',
};
/** Formas de pago que se cobran fuera de la app y llevan número de referencia opcional. */
const CON_REFERENCIA: FormaPago[] = ['transferencia', 'tarjeta', 'sinContacto'];
type ClienteElegido = { id?: string; nombre: string; telefono?: string } | undefined;

/** Pantalla principal del vendedor. Caso común: escribir, "Registrar venta" y "Confirmar". */
export function Venta() {
  const { negocio, usuario, punto } = useSesion();
  const dia = hoy();
  const datos = useConsulta(async () => {
    if (!punto) return null;
    const filtro = { negocioId: negocio.id };
    const [productos, existencias, clientes, cierre, recientes] = await Promise.all([
      repo.listar('productos', filtro), repo.listar('existencias', filtro), repo.listar('clientes', filtro),
      cierreDe(repo, negocio.id, punto.id, dia),
      repo.listar('ventas', { ...filtro, puntoId: punto.id, desde: sumarDias(dia, -30), hasta: dia }),
    ]);
    return {
      recientes: recientes.filter((v) => !v.anulada),
      productos: productos.filter((p) => p.activo).sort((a, b) => a.nombre.localeCompare(b.nombre)),
      existencias, clientes: clientes.sort((a, b) => a.nombre.localeCompare(b.nombre)), cerrado: !!cierre,
    };
  }, [negocio.id, punto?.id, dia]);

  const [productoId, setProductoId] = useState<string>();
  const [unidad, setUnidad] = useState<Unidad>();
  const [modo, setModo] = useState<'cantidad' | 'monto'>('cantidad');
  const [texto, setTexto] = useState('');
  const [formaPago, setFormaPago] = useState<FormaPago>('efectivo');
  const [referencia, setReferencia] = useState('');
  const [captura, setCaptura] = useState<Blob>();
  const [cliente, setCliente] = useState<ClienteElegido>();
  const [dialogo, setDialogo] = useState<'pago' | 'cliente' | 'datos' | 'confirmar'>();
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [ocupado, setOcupado] = useState(false);

  if (datos === undefined) return <Pantalla titulo={t.venta.titulo}>{null}</Pantalla>;
  if (!datos || !punto) return <Pantalla titulo={t.venta.titulo}><Aviso tipo="alerta">{t.venta.sinPunto}</Aviso></Pantalla>;
  const producto = datos.productos.find((p) => p.id === productoId) ?? datos.productos[0];
  if (!producto) return <Pantalla titulo={t.venta.titulo}><Aviso tipo="info">{t.venta.sinProductos}</Aviso></Pantalla>;

  const presentacion = producto.presentaciones.find((p) => p.unidad === unidad);
  const unidadVenta = presentacion?.unidad ?? producto.unidad;
  const precioMostrado = precioDePresentacion(producto, presentacion);
  const inventario = datos.existencias.find((e) => e.id === idExistencia(punto.id, producto.id))?.cantidad ?? 0;

  // Lo escrito es la cantidad o el monto; la app calcula lo otro con el precio vigente.
  const escrito = modo === 'cantidad' ? leerCantidad(texto) : leerMonto(texto);
  const cantidad = escrito === null ? 0 : modo === 'cantidad' ? aUnidadBase(escrito, presentacion) : cantidadPorMonto(producto.precio, escrito);
  const total = escrito === null ? 0 : modo === 'cantidad' ? totalPorCantidad(producto.precio, cantidad) : escrito;
  const suficiente = haySuficiente(inventario, cantidad);

  // Botones rápidos: los valores que más se repiten en las ventas recientes de este producto.
  const delProducto = datos.recientes.filter((v) => v.productoId === producto.id);
  const medios = (n: number) => n % 500 === 0;
  const rapidos = modo === 'monto'
    ? masRepetidos(delProducto.map((v) => v.total), [5000, 10000, 20000, 50000], 4, medios)
        .map((n) => ({ clave: String(n / 100), texto: `L ${formatearNumero(n * 10)}` }))
    : masRepetidos(
        delProducto.map((v) => (presentacion ? Math.round((v.cantidad * 1000) / presentacion.equivale) : v.cantidad)),
        presentacion ? [1000, 2000, 3000, 5000] : [1000, 5000, 10000, 20000], 4, medios,
      ).map((n) => ({ clave: cantidadATexto(n), texto: formatearNumero(n) }));

  const limpiar = () => { setError(''); setExito(''); };
  const pedirConfirmacion = () => {
    limpiar();
    if (cantidad <= 0 || total <= 0) return setError(modo === 'cantidad' ? t.errores.cantidadInvalida : t.errores.montoInvalido);
    if (formaPago === 'credito' && !cliente) return setError(t.errores.clienteObligatorio);
    if (!suficiente && negocio.inventarioInsuficiente === 'bloquear') return setError(t.errores.inventarioInsuficiente);
    setDialogo('confirmar');
  };
  const confirmar = async () => {
    setOcupado(true);
    try {
      await registrarVenta(repo, usuario, {
        puntoId: punto.id, productoId: producto.id, cantidad, total, formaPago,
        referencia: CON_REFERENCIA.includes(formaPago) ? referencia : undefined,
        captura: CON_REFERENCIA.includes(formaPago) ? captura : undefined,
        clienteId: cliente?.id, clienteNuevo: cliente && !cliente.id ? { nombre: cliente.nombre, telefono: cliente.telefono } : undefined,
      });
      setExito(t.venta.registrada(formatearMonto(total)));
      setTexto(''); setFormaPago('efectivo'); setReferencia(''); setCaptura(undefined); setCliente(undefined);
      setDialogo(undefined); setError('');
    } catch (e) { setError(mensajeDeError(e)); } finally { setOcupado(false); }
  };

  const conReferencia = CON_REFERENCIA.includes(formaPago);
  return (
    <Pantalla titulo={t.venta.titulo}>
      <SelectorDePunto />
      {datos.cerrado && <Aviso tipo="info">{t.venta.diaCerrado}</Aviso>}
      {datos.productos.length > 1 && (
        <Opciones etiqueta={t.comun.producto} valor={producto.id} columnas={datos.productos.length > 2 ? 1 : 2}
          onCambio={(id) => { setProductoId(id); setUnidad(undefined); setTexto(''); limpiar(); }}
          opciones={datos.productos.map((p) => ({ valor: p.id, texto: p.nombre }))} />
      )}
      {producto.presentaciones.length > 0 && (
        <Opciones etiqueta={t.venta.unidadDeVenta} valor={unidadVenta} onCambio={(u) => { setUnidad(u); setTexto(''); }}
          opciones={[producto.unidad, ...producto.presentaciones.map((p) => p.unidad)].map((u) => ({ valor: u, texto: unidadSingular(u) }))} />
      )}
      <Opciones oculta etiqueta={t.venta.titulo} valor={modo} onCambio={(m) => { setModo(m); setTexto(''); limpiar(); }}
        opciones={[{ valor: 'cantidad', texto: t.venta.porCantidad }, { valor: 'monto', texto: t.venta.porMonto }]} />

      <div aria-live="polite" className="bg-superficie rounded-2xl border-2 border-blue-700 px-4 py-2 text-right">
        <p className="text-sm text-slate-700 text-left">
          {producto.nombre} · {t.venta.precioPor(formatearMonto(precioMostrado), unidadSingular(unidadVenta))}
        </p>
        <p className="text-3xl font-bold tabular-nums break-words">
          {texto === ''
            ? <span className="text-slate-500 text-xl font-semibold">{modo === 'cantidad' ? t.venta.escribaCantidad : t.venta.escribaMonto}</span>
            : modo === 'cantidad' ? cant(escrito ?? 0, unidadVenta) : formatearMonto(escrito ?? 0)}
        </p>
        <p className="text-lg font-semibold text-green-800 tabular-nums">
          {modo === 'cantidad' ? `${t.comun.total}: ${formatearMonto(total)}` : `${t.comun.cantidad}: ${cant(cantidad, producto.unidad)}`}
        </p>
        <p className={`text-sm text-left ${suficiente ? 'text-slate-700' : 'text-red-800 font-semibold'}`}>
          {t.venta.enInventario(cant(inventario, producto.unidad))}
        </p>
      </div>

      <ValoresRapidos etiqueta={modo === 'cantidad' ? t.venta.cantidadesRapidas(unidadPlural(unidadVenta)) : t.venta.montosRapidos}
        valores={rapidos} onElegir={(v) => { setTexto(v); limpiar(); }} />
      <Teclado valor={texto} onCambio={(v) => { setTexto(v); limpiar(); }} decimales={modo === 'cantidad' ? 3 : 2} />

      <Boton variante="secundario" icono={ICONOS_PAGO[formaPago]} onClick={() => setDialogo('pago')}>
        {t.venta.formaDePago}: {t.formasPago[formaPago]}
      </Boton>
      {conReferencia && (
        <>
          <Campo etiqueta={t.venta.referencia} opcional valor={referencia} onCambio={setReferencia} maximo={40} />
          <CampoFoto etiqueta={t.venta.captura} archivo={captura} onCambio={setCaptura} />
          {formaPago === 'transferencia' && (
            <Boton variante="secundario" icono="qr" onClick={() => setDialogo('datos')}>{t.venta.mostrarDatos}</Boton>
          )}
        </>
      )}
      {(formaPago === 'credito' || cliente || datos.clientes.length > 0) && (
        <Boton variante="secundario" icono="usuario" onClick={() => setDialogo('cliente')}>
          {t.venta.cliente}: {cliente?.nombre ?? t.venta.sinCliente}
        </Boton>
      )}

      {error && <Aviso tipo="error">{error}</Aviso>}
      <AvisoFlotante texto={exito} onCerrar={() => setExito('')} />
      <Boton icono="ok" disabled={datos.cerrado} onClick={pedirConfirmacion}>{t.venta.registrar}</Boton>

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
      {dialogo === 'datos' && <DatosDePago negocio={negocio} total={total} onCerrar={() => setDialogo(undefined)} />}
      {dialogo === 'confirmar' && (
        <Confirmacion titulo={t.venta.resumen} onConfirmar={confirmar} onCancelar={() => setDialogo(undefined)} error={error} ocupado={ocupado}>
          <Fila etiqueta={t.comun.producto} valor={producto.nombre} />
          <Fila etiqueta={t.comun.cantidad} valor={cant(cantidad, producto.unidad)} />
          <Fila etiqueta={t.venta.formaDePago} valor={t.formasPago[formaPago]} />
          {conReferencia && referencia.trim() && <Fila etiqueta={t.venta.referencia} valor={referencia.trim()} />}
          {cliente && <Fila etiqueta={t.venta.cliente} valor={cliente.nombre} />}
          <Fila fuerte etiqueta={t.comun.total} valor={formatearMonto(total)} tono="verde" />
          {!suficiente && <div className="py-2"><Aviso tipo="alerta">{t.venta.avisoInventario(cant(inventario, producto.unidad))}</Aviso></div>}
        </Confirmacion>
      )}
    </Pantalla>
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
