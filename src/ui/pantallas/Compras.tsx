import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { almacen, ponerCostoDeCompra, registrarCompra, repo, useConsulta } from '../../datos';
import { aUnidadBase, cantidadATexto, leerCantidad } from '../../dominio/cantidades';
import { costoEnCentavos, costoTrasCompra } from '../../dominio/costo';
import { formatearMonto, leerMonto, montoATexto } from '../../dominio/dinero';
import { masUsados } from '../../dominio/sugerencias';
import { gananciaEstimadaDeCompra } from '../../dominio/ganancia';
import { formatearDia, hoy } from '../../dominio/periodos';
import { idExistencia, type Compra, type Unidad } from '../../dominio/tipos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, Boton, Campo, CampoFoto, CampoNumerico, Confirmacion, Fila, ImagenAdjunta, Opciones, Pantalla, Selector } from '../componentes';
import { cant, mensajeDeError, unidadSingular } from '../formato';
import { iconoDe } from '../iconoProducto';
import { normal } from '../../dominio/sugerencias';

export function Compras() {
  const { negocio, usuario } = useSesion();
  const [sinCosto, setSinCosto] = useState<Compra>();
  const [costo, setCosto] = useState('');
  const [error, setError] = useState('');
  const navegar = useNavigate();
  const datos = useConsulta(async () => {
    const f = { negocioId: negocio.id };
    const [compras, productos, puntos] = await Promise.all([repo.listar('compras', f), repo.listar('productos', f), repo.listar('puntos', f)]);
    // Solo en un celular del dueño: a los de vendedores nunca les llegan los costos.
    const pedirCosto = !!(await almacen.leerSinc(negocio.id))?.llaveDueno;
    return { pedirCosto, compras: compras.sort((a, b) => Number(!!b.sinCosto) - Number(!!a.sinCosto) || b.dia.localeCompare(a.dia) || b.creadoEn.localeCompare(a.creadoEn)), productos, puntos };
  }, [negocio.id]);
  return (
    <Pantalla titulo={t.compras.titulo} volver>
      <Boton icono="agregar" onClick={() => navegar('/compras/nueva')}>{t.compras.nueva}</Boton>
      {datos?.compras.length === 0 && <p className="text-slate-700 text-center py-4">{t.compras.sinCompras}</p>}
      <ul className="flex flex-col gap-2">
        {datos?.compras.slice(0, 60).map((c) => {
          const p = datos.productos.find((x) => x.id === c.productoId);
          if (!p) return null;
          const ganancia = gananciaEstimadaDeCompra(c);
          return (
            <li key={c.id} className="bg-superficie rounded-xl border border-slate-300 p-3">
              <div className="flex justify-between gap-2 font-semibold">
                <span className="min-w-0 break-words">{p.nombre} · {cant(c.cantidadEscrita, c.unidadEscrita)}</span>
                <span className="tabular-nums shrink-0">{c.sinCosto ? '' : formatearMonto(c.costoTotal)}</span>
              </div>
              <p className="text-sm text-slate-700">
                {formatearDia(c.dia)} · {datos.puntos.find((x) => x.id === c.puntoId)?.nombre}{c.proveedor ? ` · ${c.proveedor}` : ''}{c.aCredito ? ` · ${t.compras.aCreditoCorto}` : ''}
              </p>
              {c.unidadEscrita !== p.unidad && <p className="text-sm text-slate-700">{t.compras.equivale(cant(c.cantidad, p.unidad))}</p>}
              {c.sinCosto ? datos.pedirCosto && (
                <Boton variante="secundario" icono="editar" className="mt-2" onClick={() => { setCosto(''); setError(''); setSinCosto(c); }}>{t.compras.escribirCosto}</Boton>
              ) : <>
                <Fila etiqueta={t.compras.costoNuevo(unidadSingular(p.unidad))} valor={formatearMonto(costoEnCentavos(c.costoDespues))} />
                <Fila etiqueta={t.compras.gananciaEstimada} valor={formatearMonto(ganancia)} tono={ganancia < 0 ? 'rojo' : 'verde'} />
              </>}
              {c.nota && <p className="text-sm text-slate-700">{t.compras.nota}: {c.nota}</p>}
              {c.reciboAdjuntoId && <details><summary className="text-enlace underline min-h-12 flex items-center">{t.comun.verFoto}</summary><ImagenAdjunta id={c.reciboAdjuntoId} alt={t.compras.recibo} /></details>}
            </li>
          );
        })}
      </ul>
      {sinCosto && (
        <Confirmacion titulo={t.compras.escribirCosto} textoConfirmar={t.comun.guardar} error={error} onCancelar={() => setSinCosto(undefined)}
          onConfirmar={() => void ponerCostoDeCompra(almacen, usuario, sinCosto.id, leerMonto(costo) ?? 0).then(() => setSinCosto(undefined), (e) => setError(mensajeDeError(e)))}>
          <p>{t.compras.sinCostoAyuda}</p>
          <Fila etiqueta={datos?.productos.find((x) => x.id === sinCosto.productoId)?.nombre ?? ''} valor={cant(sinCosto.cantidadEscrita, sinCosto.unidadEscrita)} />
          <CampoNumerico etiqueta={t.compras.costoTotal} valor={costo} onCambio={setCosto} decimales={2} mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
        </Confirmacion>
      )}
    </Pantalla>
  );
}

export function NuevaCompra() {
  const { negocio, usuario, puntos, punto } = useSesion();
  const navegar = useNavigate();
  const datos = useConsulta(async () => {
    const f = { negocioId: negocio.id };
    const [productos, existencias, compras] = await Promise.all([repo.listar('productos', f), repo.listar('existencias', f), repo.listar('compras', f)]);
    return {
      productos: productos.filter((p) => p.activo && !p.servicio).sort((a, b) => a.nombre.localeCompare(b.nombre)), existencias,
      compras: compras.sort((a, b) => b.creadoEn.localeCompare(a.creadoEn)),
    };
  }, [negocio.id]);

  const [dia, setDia] = useState(hoy());
  const [puntoId, setPuntoId] = useState(punto?.id ?? '');
  const [productoId, setProductoId] = useState('');
  const [buscar, setBuscar] = useState('');
  const [unidad, setUnidad] = useState<Unidad>();
  const [cantidad, setCantidad] = useState('');
  const [costo, setCosto] = useState('');
  const [proveedor, setProveedor] = useState('');
  const [pago, setPago] = useState<'pagada' | 'credito'>('pagada');
  const [nota, setNota] = useState('');
  const [recibo, setRecibo] = useState<Blob>();
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  if (!datos) return <Pantalla titulo={t.compras.nueva} volver>{null}</Pantalla>;
  // Sin elegir, se propone lo último que se compró.
  const producto = datos.productos.find((p) => p.id === productoId)
    ?? datos.productos.find((p) => p.id === datos.compras[0]?.productoId) ?? datos.productos[0];
  if (!producto) return <Pantalla titulo={t.compras.nueva} volver><Aviso tipo="info">{t.venta.sinProductos}</Aviso></Pantalla>;

  const presentacion = producto.presentaciones.find((p) => p.unidad === unidad);
  const unidadCompra = presentacion?.unidad ?? producto.unidad;
  const escrita = leerCantidad(cantidad) ?? 0;
  const base = aUnidadBase(escrita, presentacion);
  const costoTotal = leerMonto(costo) ?? 0;
  const existencia = datos.existencias.find((e) => e.id === idExistencia(puntoId, producto.id));
  const costoNuevo = costoTrasCompra(existencia?.cantidad ?? 0, existencia?.costo ?? 0, base, costoTotal);

  const proveedores = masUsados(datos.compras.map((c) => c.proveedor));
  const ultima = datos.compras.find((c) => c.productoId === producto.id);
  const repetir = () => {
    if (!ultima) return;
    setUnidad(ultima.unidadEscrita === producto.unidad ? undefined : ultima.unidadEscrita);
    setCantidad(cantidadATexto(ultima.cantidadEscrita));
    setCosto(montoATexto(ultima.costoTotal));
    setProveedor(ultima.proveedor ?? '');
  };

  const revisar = () => {
    setError('');
    if (!puntoId) return setError(t.errores.puntoObligatorio);
    if (base <= 0) return setError(t.errores.cantidadInvalida);
    if (costoTotal <= 0) return setError(t.errores.montoInvalido);
    if (pago === 'credito' && !proveedor.trim()) return setError(t.errores.proveedorObligatorio);
    setConfirmar(true);
  };
  const guardar = async () => {
    setOcupado(true);
    try {
      await registrarCompra(repo, usuario, {
        puntoId, productoId: producto.id, cantidad: base, cantidadEscrita: escrita, unidadEscrita: unidadCompra,
        costoTotal, dia, proveedor, nota, recibo, aCredito: pago === 'credito',
      });
      navegar('/compras', { replace: true });
    } catch (e) { setError(mensajeDeError(e)); setOcupado(false); }
  };

  // Con muchos productos (repuestos, perfumes) se busca por nombre o código; sin buscar, primero los comprados hace poco.
  const muchos = datos.productos.length > 6;
  const b = normal(buscar.trim());
  const recientes = [...new Set(datos.compras.map((c) => c.productoId))];
  const puesto = (id: string) => { const i = recientes.indexOf(id); return i < 0 ? recientes.length : i; };
  const mostrados = !muchos ? datos.productos : [
    ...(b ? [] : [producto]),
    ...datos.productos
      .filter((p) => !b || normal(p.nombre).includes(b) || (p.codigo && normal(p.codigo).includes(b)))
      .sort((x, y) => (b ? 0 : puesto(x.id) - puesto(y.id))),
  ].filter((p, i, xs) => xs.findIndex((x) => x.id === p.id) === i).slice(0, 6);

  return (
    <Pantalla titulo={t.compras.nueva} volver>
      {muchos && <Campo etiqueta={t.venta.buscarProducto} valor={buscar} onCambio={setBuscar} maximo={40} />}
      {muchos && mostrados.length === 0 && <p className="text-slate-700">{t.venta.sinResultados}</p>}
      {datos.productos.length > 1 && mostrados.length > 0 && (
        <Opciones etiqueta={t.comun.producto} valor={producto.id} columnas={2}
          onCambio={(id) => { setProductoId(id); setUnidad(undefined); }} opciones={mostrados.map((p) => ({ valor: p.id, texto: p.nombre, icono: iconoDe(p, negocio.giro) }))} />
      )}
      {ultima && (
        <Boton variante="secundario" icono="repetir" onClick={repetir}>
          {t.compras.repetir}: {cant(ultima.cantidadEscrita, ultima.unidadEscrita)} · {formatearMonto(ultima.costoTotal)}{ultima.proveedor ? ` · ${ultima.proveedor}` : ''}
        </Boton>
      )}
      {producto.presentaciones.length > 0 && (
        <Opciones etiqueta={t.compras.unidadDeCompra} valor={unidadCompra} onCambio={setUnidad}
          opciones={[producto.unidad, ...producto.presentaciones.map((p) => p.unidad)].map((u) => ({ valor: u, texto: unidadSingular(u) }))} />
      )}
      <CampoNumerico etiqueta={t.comun.cantidad} decimales={3} valor={cantidad} onCambio={setCantidad} mostrar={(v) => cant(leerCantidad(v) ?? 0, unidadCompra)}
        ayuda={presentacion && base > 0 ? t.compras.equivale(cant(base, producto.unidad)) : undefined} />
      <CampoNumerico etiqueta={t.compras.costoTotal} decimales={2} valor={costo} onCambio={setCosto} mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
      <Opciones etiqueta={t.compras.comoSePago} valor={pago} onCambio={setPago}
        opciones={[{ valor: 'pagada', texto: t.compras.pagada, icono: 'efectivo' }, { valor: 'credito', texto: t.compras.aCredito, icono: 'credito' }]} />
      <Campo etiqueta={t.compras.proveedor} opcional={pago === 'pagada'} valor={proveedor} onCambio={setProveedor} maximo={60} sugerencias={proveedores}
        ayuda={pago === 'credito' ? t.compras.aCreditoAyuda : undefined} />
      {puntos.length > 1 && <Selector etiqueta={t.compras.puntoRecibe} valor={puntoId} onCambio={setPuntoId} opciones={puntos.map((p) => ({ valor: p.id, texto: p.nombre }))} />}
      <Campo etiqueta={t.comun.fecha} tipo="date" valor={dia} onCambio={(d) => d && setDia(d)} />
      <Campo etiqueta={t.compras.nota} opcional valor={nota} onCambio={setNota} maximo={120} />
      <CampoFoto etiqueta={t.compras.recibo} archivo={recibo} onCambio={setRecibo} />
      {error && !confirmar && <Aviso tipo="error">{error}</Aviso>}
      <Boton icono="ok" onClick={revisar}>{t.compras.nueva}</Boton>

      {confirmar && (
        <Confirmacion titulo={t.compras.resumen} onConfirmar={guardar} onCancelar={() => setConfirmar(false)} error={error} ocupado={ocupado}>
          <Fila etiqueta={t.comun.fecha} valor={formatearDia(dia)} />
          <Fila etiqueta={t.compras.puntoRecibe} valor={puntos.find((p) => p.id === puntoId)?.nombre} />
          <Fila etiqueta={t.comun.producto} valor={producto.nombre} />
          <Fila etiqueta={t.comun.cantidad} valor={cant(escrita, unidadCompra)} />
          {presentacion && <Fila etiqueta="" valor={t.compras.equivale(cant(base, producto.unidad))} />}
          <Fila fuerte etiqueta={t.compras.costoTotal} valor={formatearMonto(costoTotal)} />
          <Fila etiqueta={t.compras.comoSePago} valor={pago === 'credito' ? t.compras.aCreditoCorto : t.compras.pagada} />
          {proveedor.trim() && <Fila etiqueta={t.compras.proveedor} valor={proveedor.trim()} />}
          <Fila etiqueta={t.compras.costoNuevo(unidadSingular(producto.unidad))} valor={formatearMonto(costoEnCentavos(costoNuevo))} />
          <Fila etiqueta={t.compras.inventarioDespues} valor={cant((existencia?.cantidad ?? 0) + base, producto.unidad)} />
        </Confirmacion>
      )}
    </Pantalla>
  );
}
