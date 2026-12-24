import { RecordatorioDeCopia } from './Copia';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ajustarInventario, repo, useConsulta } from '../../datos';
import { leerCantidad } from '../../dominio/cantidades';
import { costoEnCentavos } from '../../dominio/costo';
import { formatearMonto } from '../../dominio/dinero';
import { corregirVentas, resumenPeriodo } from '../../dominio/ganancia';
import { inventarioBajo } from '../../dominio/inventario';
import { hoy, rangoAnterior, rangoDe, type Periodo, type Rango } from '../../dominio/periodos';
import { ventasPorDia, ventasPorPunto, ventasPorVendedor, type Grupo } from '../../dominio/reportes';
import type { Existencia, Producto } from '../../dominio/tipos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, AvisosDeCambios, Boton, Campo, CampoNumerico, Dialogo, Etiqueta, Fila, Icono, Opciones, Pantalla, Selector, Tarjeta, Titulo } from '../componentes';
import { GraficoDeBarras } from '../componentes/GraficoDeBarras';
import { compartir, csvDeCierres, csvDeCompras, csvDeVentas, descargarBinario, descargarCsv, textoDeResumen } from '../exportar';
import { crearInformePdf } from '../informePdf';
import { armarInforme } from '../../dominio/informe';
import { cant, mensajeDeError, unidadSingular } from '../formato';
import { ResumenDeCierre } from './Cierres';

type Eleccion = Periodo | 'rango';

export function Panel() {
  const { negocio, usuario, puntos } = useSesion();
  const navegar = useNavigate();
  const [periodo, setPeriodo] = useState<Eleccion>('hoy');
  const [desde, setDesde] = useState(hoy());
  const [hasta, setHasta] = useState(hoy());
  const [puntoId, setPuntoId] = useState('');
  const [aviso, setAviso] = useState<{ tipo: 'exito' | 'error'; texto: string }>();
  const [ajustar, setAjustar] = useState<{ producto: Producto; existencia: Existencia }>();
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [preparando, setPreparando] = useState(false);

  const rango: Rango = periodo === 'rango' ? (desde <= hasta ? { desde, hasta } : { desde: hasta, hasta: desde }) : rangoDe(periodo, hoy());
  const anterior = periodo === 'rango' ? undefined : rangoAnterior(periodo, hoy());
  const datos = useConsulta(async () => {
    const todo = { negocioId: negocio.id };
    const f = { ...todo, puntoId: puntoId || undefined, ...rango };
    const [ventas, gastos, ajustes, compras, cierres, existencias, productos, usuarios, clientes, todosLosPuntos] = await Promise.all([
      repo.listar('ventas', f), repo.listar('gastos', f), repo.listar('ajustes', f), repo.listar('compras', f), repo.listar('cierres', f),
      repo.listar('existencias', { ...todo, puntoId: puntoId || undefined }), repo.listar('productos', todo), repo.listar('usuarios', todo),
      repo.listar('clientes', todo), repo.listar('puntos', todo),
    ]);
    // Lo vendido en el periodo anterior completo, para comparar.
    const antes = anterior ? resumenPeriodo(...await Promise.all([repo.listar('ventas', { ...f, ...anterior }), repo.listar('gastos', { ...f, ...anterior }),
      repo.listar('ajustes', { ...f, ...anterior }), repo.listar('cierres', { ...f, ...anterior })])).totalVendido : 0;
    productos.sort((a, b) => a.nombre.localeCompare(b.nombre));
    return { antes, ventas, gastos, ajustes, compras, cierres, existencias, productos, usuarios, clientes, puntos: todosLosPuntos };
  }, [negocio.id, puntoId, rango.desde, rango.hasta]);

  if (!datos) return <Pantalla titulo={t.panel.titulo}>{null}</Pantalla>;
  // Filtro por producto: si hay productos elegidos, las cifras se calculan solo con sus ventas.
  const filtrando = elegidos.length > 0;
  const deElegidos = <T extends { productoId?: string }>(xs: T[]) => (filtrando ? xs.filter((x) => x.productoId && elegidos.includes(x.productoId)) : xs);
  const ventas = deElegidos(datos.ventas);
  const r = resumenPeriodo(ventas, filtrando ? [] : datos.gastos, deElegidos(datos.ajustes), filtrando ? [] : datos.cierres);
  const corregidas = corregirVentas(ventas, datos.ajustes);
  const conVentas = datos.productos.filter((p) => datos.ventas.some((v) => v.productoId === p.id));
  const alternar = (id: string) => setElegidos((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  const nombrePunto = puntoId ? puntos.find((p) => p.id === puntoId)?.nombre ?? '' : t.panel.todosLosPuntos;
  const vendidos = datos.productos.filter((p) => r.unidadesPorProducto[p.id]);
  const cierres = [...datos.cierres].sort((a, b) => b.dia.localeCompare(a.dia));

  const alInforme = async () => {
    setPreparando(true); setAviso(undefined);
    try {
      const todo = { negocioId: negocio.id };
      const [vendidas, ajustesDeSiempre, abonos] = await Promise.all([repo.listar('ventas', todo), repo.listar('ajustes', todo), repo.listar('abonos', todo)]);
      const todas = corregirVentas(vendidas, ajustesDeSiempre);
      const informe = armarInforme({
        rango, ventas, gastos: filtrando ? [] : datos.gastos, ajustes: deElegidos(datos.ajustes), compras: deElegidos(datos.compras), cierres: datos.cierres,
        productos: datos.productos, existencias: deElegidos(datos.existencias),
        ventasACredito: todas.filter((v) => v.formaPago === 'credito' && (!puntoId || v.puntoId === puntoId)), abonos: abonos.filter((a) => !puntoId || a.puntoId === puntoId),
      });
      const filtro = filtrando ? datos.productos.filter((p) => elegidos.includes(p.id)).map((p) => p.nombre).join(', ') : undefined;
      const blob = await crearInformePdf(negocio.nombre, nombrePunto, filtro, informe, datos);
      await descargarBinario(`${t.informe.archivo}_${negocio.nombre.replace(/[^\p{L}\p{N}]+/gu, '-')}_${rango.desde}_${rango.hasta}.pdf`, blob);
    } catch (e) { setAviso({ tipo: 'error', texto: mensajeDeError(e) }); } finally { setPreparando(false); }
  };

  const alCompartir = async () => {
    const resultado = await compartir(textoDeResumen(negocio.nombre, rango, nombrePunto, r, datos.productos));
    setAviso(resultado === 'copiado' ? { tipo: 'exito', texto: t.panel.copiado } : resultado === 'error' ? { tipo: 'error', texto: t.panel.noSePudoCompartir } : undefined);
  };

  return (
    <Pantalla titulo={t.panel.titulo}>
      <AvisosDeCambios />
      <RecordatorioDeCopia />
      <Opciones etiqueta={t.panel.periodo} valor={periodo} onCambio={setPeriodo} oculta columnas={4} opciones={[
        { valor: 'hoy', texto: t.panel.hoy }, { valor: 'semana', texto: t.panel.semanaCorta },
        { valor: 'mes', texto: t.panel.mesCorto }, { valor: 'rango', texto: t.panel.rangoCorto },
      ]} />
      {periodo === 'rango' && (
        <div className="grid grid-cols-2 gap-2">
          <Campo etiqueta={t.panel.desde} tipo="date" valor={desde} onCambio={(d) => d && setDesde(d)} />
          <Campo etiqueta={t.panel.hasta} tipo="date" valor={hasta} onCambio={(d) => d && setHasta(d)} />
        </div>
      )}
      {puntos.length > 1 && (
        <Selector etiqueta={t.comun.puntoDeVenta} valor={puntoId} onCambio={setPuntoId}
          opciones={[{ valor: '', texto: t.panel.todosLosPuntos }, ...puntos.map((p) => ({ valor: p.id, texto: p.nombre }))]} />
      )}

      <section className="bg-acento text-white rounded-2xl p-4 border border-white/20">
        <h2 className="font-semibold leading-tight">{t.panel.totalVendido}</h2>
        <p className="text-4xl font-bold tabular-nums break-words leading-tight">{formatearMonto(r.totalVendido)}</p>
        {anterior && !filtrando && <p className="text-sm">{t.panel.antes[periodo as Periodo]}: <span className="font-semibold tabular-nums">{formatearMonto(datos.antes)}</span></p>}
        {r.cuotas > 0 && <p className="text-sm">{t.panel.cuotas}: <span className="font-semibold tabular-nums">{formatearMonto(r.cuotas)}</span></p>}
      </section>
      <div className="grid grid-cols-2 gap-2">
        <Cifra titulo={t.panel.ganancia} valor={formatearMonto(r.ganancia)} tono={r.ganancia < 0 ? 'rojo' : undefined} />
        {!filtrando && <Cifra titulo={t.panel.gastos} valor={formatearMonto(r.gastos)} />}
        {!filtrando && <Cifra titulo={t.panel.gananciaDespues} valor={formatearMonto(r.gananciaDespuesDeGastos)} tono={r.gananciaDespuesDeGastos < 0 ? 'rojo' : 'verde'} ancha />}
      </div>
      <p className="text-sm text-slate-700 -mt-1">{t.panel.ganancia}: {t.panel.gananciaAyuda}</p>

      {conVentas.length > 1 && (
        <details open={filtrando || undefined} className="bg-superficie rounded-2xl border border-slate-300 px-4">
          <summary className="min-h-12 flex items-center gap-2 font-semibold cursor-pointer">
            <Icono nombre="buscar" className="size-5 text-enlace" />
            <span className="flex-1">{filtrando ? t.panel.filtrados(elegidos.length) : t.panel.filtrarProductos}</span>
            <Icono nombre="siguiente" className="size-5 text-slate-500 rotate-90" />
          </summary>
          <div role="group" aria-label={t.panel.filtrarProductos} className="pb-3">
          <div className="flex flex-wrap gap-2">
            <Chip activo={!filtrando} onClick={() => setElegidos([])}>{t.panel.todos}</Chip>
            {conVentas.map((p) => <Chip key={p.id} activo={elegidos.includes(p.id)} onClick={() => alternar(p.id)}>{p.nombre}</Chip>)}
          </div>
          {filtrando && <p className="text-sm text-slate-700 mt-1">{t.panel.filtroAyuda}</p>}
          </div>
        </details>
      )}
        <Tarjeta>
          <h2 className="text-slate-700 font-semibold">{t.panel.unidadesVendidas}</h2>
          {vendidos.length === 0 && <p className="text-xl font-bold">{t.panel.sinVentas}</p>}
          {vendidos.map((p) => <Fila key={p.id} etiqueta={p.nombre} valor={cant(r.unidadesPorProducto[p.id], p.unidad)} />)}
        </Tarjeta>

      <Boton icono="compartir" variante="exito" onClick={alCompartir}>{t.panel.compartir}</Boton>
      <Boton icono="archivo" variante="secundario" disabled={preparando} onClick={alInforme}>{preparando ? t.informe.preparando : t.informe.boton}</Boton>
      <p className="text-sm text-slate-700 -mt-1">{t.informe.ayuda}</p>
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      <Tarjeta>
        <Titulo>{t.panel.ventasPorDia}</Titulo>
        <GraficoDeBarras datos={ventasPorDia(corregidas, rango)} />
      </Tarjeta>

      <TablaDeGrupos titulo={t.panel.porPunto} grupos={ventasPorPunto(corregidas)} nombre={(id) => datos.puntos.find((p) => p.id === id)?.nombre ?? ''} />
      <TablaDeGrupos titulo={t.panel.porVendedor} grupos={ventasPorVendedor(corregidas)} nombre={(id) => datos.usuarios.find((u) => u.id === id)?.nombre ?? ''} />

      <Tarjeta>
        <Titulo>{t.panel.inventario}</Titulo>
        {datos.existencias.length === 0 && <p className="text-slate-700">{t.comun.sinDatos}</p>}
        {datos.puntos.filter((p) => !puntoId || p.id === puntoId).map((punto) => {
          const filas = datos.existencias.filter((e) => e.puntoId === punto.id);
          if (!filas.length) return null;
          return (
            <div key={punto.id} className="mb-2">
              <h3 className="font-bold">{punto.nombre}</h3>
              {datos.productos.filter((p) => !p.servicio && (!filtrando || elegidos.includes(p.id))).map((p) => {
                const e = filas.find((x) => x.productoId === p.id);
                if (!e) return null;
                const bajo = inventarioBajo(e.cantidad, p.umbralBajo);
                return (
                  <div key={p.id} className="border-t border-slate-200 py-1.5">
                    <Fila etiqueta={p.nombre} valor={cant(e.cantidad, p.unidad)} tono={bajo ? 'rojo' : undefined} />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm text-slate-700">{t.panel.costoPor(unidadSingular(p.unidad))}: {formatearMonto(costoEnCentavos(e.costo))}</span>
                      {bajo && <Etiqueta tono="rojo" icono="alerta">{t.panel.inventarioBajo}</Etiqueta>}
                    </div>
                    <Boton variante="plano" ancho={false} className="px-0" onClick={() => { setAviso(undefined); setAjustar({ producto: p, existencia: e }); }}>{t.panel.ajustarInventario}</Boton>
                  </div>
                );
              })}
            </div>
          );
        })}
      </Tarjeta>

      <Tarjeta className="flex flex-col gap-2">
        <Titulo>{t.panel.cierres}</Titulo>
        {cierres.length === 0 && <p className="text-slate-700">{t.panel.sinDatos}</p>}
        {cierres.slice(0, 5).map((c) => (
          <ResumenDeCierre key={c.id} cierre={c} punto={datos.puntos.find((p) => p.id === c.puntoId)?.nombre} onClick={() => navegar(`/cierres/${c.id}`)} />
        ))}
        <Boton variante="secundario" icono="cierre" onClick={() => navegar('/cierres')}>{t.panel.verCierres}</Boton>
      </Tarjeta>

      <Tarjeta className="flex flex-col gap-2">
        <Titulo>{t.panel.exportar}</Titulo>
        <p className="text-sm text-slate-700">{t.panel.exportarAyuda}</p>
        <Boton variante="secundario" icono="descargar" onClick={() => descargarCsv(t.csv.archivoVentas, rango, csvDeVentas(ventas, datos))}>{t.panel.exportarVentas}</Boton>
        <Boton variante="secundario" icono="descargar" onClick={() => descargarCsv(t.csv.archivoCompras, rango, csvDeCompras(deElegidos(datos.compras), datos))}>{t.panel.exportarCompras}</Boton>
        <Boton variante="secundario" icono="descargar" onClick={() => descargarCsv(t.csv.archivoCierres, rango, csvDeCierres(datos.cierres, datos))}>{t.panel.exportarCierres}</Boton>
      </Tarjeta>

      {ajustar && (
        <AjusteDeInventario {...ajustar} punto={datos.puntos.find((p) => p.id === ajustar.existencia.puntoId)?.nombre ?? ''} onCerrar={() => setAjustar(undefined)}
          onGuardar={async (cantidad, motivo) => {
            await ajustarInventario(repo, usuario, { puntoId: ajustar.existencia.puntoId, productoId: ajustar.producto.id, cantidad, motivo });
            setAjustar(undefined); setAviso({ tipo: 'exito', texto: t.panel.ajusteGuardado });
          }} />
      )}
    </Pantalla>
  );
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={activo} onClick={onClick}
      className={`relieve min-h-12 px-3 rounded-full border-2 font-semibold ${activo ? 'bg-blue-700 border-blue-700 text-white [--relieve:#1e3a8a]' : 'bg-superficie border-slate-400'}`}>
      {children}
    </button>
  );
}

function Cifra({ titulo, valor, tono, ancha }: { titulo: string; valor: string; tono?: 'verde' | 'rojo'; ancha?: boolean }) {
  const color = tono === 'verde' ? 'text-green-800' : tono === 'rojo' ? 'text-red-800' : '';
  return (
    <Tarjeta className={ancha ? 'col-span-2' : ''}>
      <h2 className="text-slate-700 font-semibold leading-tight">{titulo}</h2>
      <p className={`font-bold tabular-nums break-words ${ancha ? 'text-3xl' : 'text-xl'} ${color}`}>{valor}</p>
    </Tarjeta>
  );
}

function TablaDeGrupos({ titulo, grupos, nombre }: { titulo: string; grupos: Grupo[]; nombre: (id: string) => string }) {
  return (
    <Tarjeta>
      <Titulo>{titulo}</Titulo>
      {grupos.length === 0 ? <p className="text-slate-700">{t.panel.sinDatos}</p> : (
        <table className="w-full">
          <thead>
            <tr className="text-sm text-slate-700">
              <th className="text-left font-semibold py-1">{t.comun.nombre}</th>
              <th className="text-right font-semibold">{t.panel.totalVendido}</th>
              <th className="text-right font-semibold">{t.panel.ganancia}</th>
            </tr>
          </thead>
          <tbody>
            {grupos.map((g) => (
              <tr key={g.clave} className="border-t border-slate-200">
                <th scope="row" className="text-left font-semibold py-2 pr-1 break-words">
                  {nombre(g.clave)}<span className="block text-sm font-normal text-slate-700">{t.panel.ventas}: {g.numeroDeVentas}</span>
                </th>
                <td className="text-right tabular-nums whitespace-nowrap align-top py-2">{formatearMonto(g.totalVendido)}</td>
                <td className="text-right tabular-nums whitespace-nowrap align-top py-2 pl-2">{formatearMonto(g.ganancia)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Tarjeta>
  );
}

function AjusteDeInventario({ producto, existencia, punto, onGuardar, onCerrar }: {
  producto: Producto; existencia: Existencia; punto: string; onCerrar: () => void; onGuardar: (cantidad: number, motivo: string) => Promise<void>;
}) {
  const [tipo, setTipo] = useState<'sumar' | 'restar'>('restar');
  const [cantidad, setCantidad] = useState('');
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const mil = leerCantidad(cantidad) ?? 0;
  const cambio = tipo === 'sumar' ? mil : -mil;
  return (
    <Dialogo titulo={t.panel.ajusteTitulo} onCerrar={onCerrar}>
      <Tarjeta>
        <Fila etiqueta={`${producto.nombre} · ${punto}`} valor={cant(existencia.cantidad, producto.unidad)} />
        {mil > 0 && <Fila fuerte etiqueta={t.panel.inventarioNuevo} valor={cant(existencia.cantidad + cambio, producto.unidad)} />}
      </Tarjeta>
      <Opciones etiqueta={t.panel.ajusteTipo} valor={tipo} onCambio={setTipo} opciones={[{ valor: 'restar', texto: t.panel.ajusteRestar }, { valor: 'sumar', texto: t.panel.ajusteSumar }]} />
      <CampoNumerico etiqueta={t.comun.cantidad} decimales={3} valor={cantidad} onCambio={setCantidad} mostrar={(v) => cant(leerCantidad(v) ?? 0, producto.unidad)} />
      <Campo etiqueta={t.comun.motivo} valor={motivo} onCambio={setMotivo} maximo={120} />
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Boton icono="ok" onClick={() => onGuardar(cambio, motivo).catch((e) => setError(mensajeDeError(e)))}>{t.comun.guardar}</Boton>
      <Boton variante="secundario" onClick={onCerrar}>{t.comun.cancelar}</Boton>
    </Dialogo>
  );
}
