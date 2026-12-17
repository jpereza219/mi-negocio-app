import { useState } from 'react';
import { crearNegocioCompleto, repo } from '../../datos';
import { generarPlantilla, leerPlantilla } from '../../datos/plantilla';
import { cantidadATexto, leerCantidad } from '../../dominio/cantidades';
import { formatearMonto, leerMonto, montoATexto } from '../../dominio/dinero';
import { BASE_DE_GIRO, GIROS, type DatosIniciales, type Giro } from '../../dominio/inicio';
import { UNIDADES, type Presentacion, type Unidad, type Usuario } from '../../dominio/tipos';
import { t } from '../../textos/es';
import { Aviso, Boton, Campo, CampoNumerico, ElementoLista, Encabezado, Fila, Icono, MostrarCodigo, Opciones, Selector, Tarjeta } from '../componentes';
import { descargarArchivo } from '../exportar';
import { aplicarGiro, ICONO_GIRO } from '../giro';
import { cant, mensajeDeError, unidadSingular } from '../formato';

const A = t.asistente;
type Paso = 'archivo' | 'giro' | 'negocio' | 'puntos' | 'productos' | 'vendedores' | 'resumen';
const PASOS: Paso[] = ['giro', 'negocio', 'puntos', 'productos', 'vendedores', 'resumen'];

/** Lo que se escribe en el asistente: los números van como texto hasta el final. */
interface ProductoForm { nombre: string; unidad: Unidad; precio: string; inventario: string; costo: string; presentaciones: Presentacion[]; servicio?: boolean }
interface Form {
  negocio: string; dueno: string; pin: string;
  puntos: { nombre: string; tipo: 'fijo' | 'movil' }[];
  productos: ProductoForm[];
  vendedores: { nombre: string; pin: string; punto: number }[];
  variosProductos?: boolean;
}
const VACIO: Form = { negocio: '', dueno: '', pin: '', puntos: [], productos: [], vendedores: [] };
const productoVacio = (unidad: Unidad = 'unidad'): ProductoForm => ({ nombre: '', unidad, precio: '', inventario: '', costo: '', presentaciones: [] });

const aDatos = (f: Form): DatosIniciales => ({
  ...f,
  productos: f.productos.map((p) => {
    const inventario = leerCantidad(p.inventario) ?? 0;
    const sinInventario = p.servicio ? 0 : inventario;
    return { nombre: p.nombre, unidad: p.unidad, precio: leerMonto(p.precio) ?? 0, presentaciones: p.presentaciones, inventario: sinInventario, costoInventario: sinInventario > 0 ? leerMonto(p.costo) ?? 0 : 0, servicio: p.servicio };
  }),
});
const deDatos = (d: DatosIniciales): Form => ({
  ...d,
  productos: d.productos.map((p) => ({
    nombre: p.nombre, unidad: p.unidad, precio: montoATexto(p.precio), presentaciones: p.presentaciones, servicio: p.servicio,
    inventario: p.inventario ? cantidadATexto(p.inventario) : '', costo: p.costoInventario ? montoATexto(p.costoInventario) : '',
  })),
});

/** Qué falta en un paso, o '' si se puede seguir. */
function faltaEn(paso: Paso, f: Form): string {
  const d = aDatos(f);
  const pin = (p: string) => /^\d{4}$/.test(p);
  if (paso === 'negocio') return !f.negocio.trim() || !f.dueno.trim() ? t.errores.nombreObligatorio : pin(f.pin) ? '' : t.errores.pinInvalido;
  if (paso === 'puntos') return f.puntos.some((p) => !p.nombre.trim()) ? t.errores.nombreObligatorio : '';
  if (paso === 'productos') {
    if (d.productos.length === 0) return t.errores.productoObligatorio;
    if (d.productos.some((p) => !p.nombre.trim())) return t.errores.nombreObligatorio;
    if (d.productos.some((p) => p.precio <= 0)) return t.errores.precioObligatorio;
    return d.productos.some((p) => p.inventario > 0 && p.costoInventario <= 0) ? t.errores.costoInventarioObligatorio : '';
  }
  if (paso === 'vendedores') return f.vendedores.some((v) => !v.nombre.trim()) ? t.errores.nombreObligatorio : f.vendedores.every((v) => pin(v.pin)) ? '' : t.errores.pinInvalido;
  return '';
}

/**
 * Asistente de inicio: unas pocas preguntas y el negocio queda listo para vender.
 * También acepta los mismos datos desde un formulario en archivo.
 */
export function Asistente({ onListo, onSalir, desdeArchivo }: { onListo: (u: Usuario) => void; onSalir: () => void; desdeArchivo?: boolean }) {
  const [paso, setPaso] = useState<Paso>(desdeArchivo ? 'archivo' : 'giro');
  const [f, setF] = useState<Form>(VACIO);
  const [giro, setGiro] = useState<Giro>();
  aplicarGiro(giro); // "chofer" y "pipa" desde que se elige el tipo de negocio
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [erroresArchivo, setErroresArchivo] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  const ir = (p: Paso) => { setError(''); setAviso(''); setPaso(p); window.scrollTo(0, 0); };
  const i = PASOS.indexOf(paso);
  const atras = () => (paso === 'archivo' ? (desdeArchivo ? onSalir() : ir('giro')) : i <= 0 ? onSalir() : ir(PASOS[i - 1]));
  const siguiente = () => {
    const falta = faltaEn(paso, f);
    if (falta) return setError(falta);
    ir(PASOS[i + 1]);
  };

  const elegirGiro = (g: Giro) => {
    if (g !== giro) {
      const base = BASE_DE_GIRO[g];
      setF({
        ...f,
        puntos: [{ nombre: A.giros[g].punto, tipo: base.tipoPunto }],
        variosProductos: base.variosProductos,
        productos: base.productos.map((p, k) => ({ ...productoVacio(p.unidad), nombre: A.giros[g].productos[k] ?? '', presentaciones: p.presentaciones, servicio: p.servicio })),
      });
      setGiro(g);
    }
    ir('negocio');
  };

  const cargarArchivo = async (archivo?: File) => {
    if (!archivo) return;
    setErroresArchivo([]);
    const { datos, errores } = leerPlantilla(await archivo.text());
    if (!datos) return setErroresArchivo(errores);
    setF(deDatos(datos));
    setGiro(undefined);
    ir('resumen');
    setAviso(A.archivoLeido);
  };

  // Al terminar se muestra una vez el código de recuperación del dueño.
  const [creado, setCreado] = useState<{ dueno: Usuario; codigo: string; negocio: { nombre: string } }>();
  const crear = async () => {
    setOcupado(true); setError('');
    for (const p of PASOS) {
      const falta = faltaEn(p, f);
      if (falta) { setOcupado(false); ir(p); return setError(falta); }
    }
    try { setCreado(await crearNegocioCompleto(repo, { ...aDatos(f), giro }, A.notaInventario)); } catch (e) { setError(mensajeDeError(e)); setOcupado(false); }
  };

  const punto = (k: number, cambio: Partial<Form['puntos'][number]>) => setF({ ...f, puntos: f.puntos.map((p, j) => (j === k ? { ...p, ...cambio } : p)) });
  const producto = (k: number, cambio: Partial<ProductoForm>) => setF({ ...f, productos: f.productos.map((p, j) => (j === k ? { ...p, ...cambio } : p)) });
  const vendedor = (k: number, cambio: Partial<Form['vendedores'][number]>) => setF({ ...f, vendedores: f.vendedores.map((v, j) => (j === k ? { ...v, ...cambio } : v)) });
  const quitarPunto = (k: number) => setF({
    ...f, puntos: f.puntos.filter((_, j) => j !== k),
    vendedores: f.vendedores.map((v) => ({ ...v, punto: v.punto === k ? 0 : v.punto > k ? v.punto - 1 : v.punto })),
  });
  const quitar = (texto: string, accion: () => void) => (
    <Boton variante="plano" ancho={false} className="px-0 self-start" onClick={accion}>{t.comun.quitar}: {texto}</Boton>
  );
  const datos = aDatos(f);

  if (creado) return <MostrarCodigo codigo={creado.codigo} negocio={creado.negocio.nombre} onListo={() => onListo(creado.dueno)} />;
  return (
    <div className="min-h-dvh max-w-md mx-auto flex flex-col">
      <Encabezado titulo={paso === 'archivo' ? A.archivoTitulo : t.entrada.nuevoTitulo} volver={atras} />
      {paso !== 'archivo' && (
        <div className="px-4 pt-3">
          <p className="text-sm font-semibold text-slate-700">{A.paso(i + 1, PASOS.length)}</p>
          <div role="progressbar" aria-valuemin={1} aria-valuemax={PASOS.length} aria-valuenow={i + 1} aria-label={A.paso(i + 1, PASOS.length)}
            className="h-2 rounded-full bg-slate-300 overflow-hidden mt-1">
            <div className="h-full bg-blue-700 transition-[width] duration-200" style={{ width: `${((i + 1) / PASOS.length) * 100}%` }} />
          </div>
        </div>
      )}
      <main key={paso} className="sube flex-1 p-4 flex flex-col gap-3 seguro-asistente">
        {paso === 'archivo' && (
          <>
            <p className="text-lg">{A.archivoAyuda}</p>
            <Boton variante="secundario" icono="descargar" onClick={() => descargarArchivo(`${A.nombreArchivo}.csv`, generarPlantilla())}>{A.descargarFormulario}</Boton>
            <label className="relieve [--relieve:#1e3a8a] min-h-12 px-4 py-2 rounded-xl bg-blue-700 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer
              has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-amber-500">
              <Icono nombre="archivo" />{A.cargarFormulario}
              <input type="file" accept=".csv,text/csv,text/plain,text/comma-separated-values" className="sr-only"
                onChange={(e) => { void cargarArchivo(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            {erroresArchivo.length > 0 && (
              <Aviso tipo="error">
                <p>{A.archivoErrores}</p>
                <ul className="list-disc pl-5 font-normal">{erroresArchivo.slice(0, 12).map((e) => <li key={e}>{e}</li>)}</ul>
              </Aviso>
            )}
          </>
        )}

        {paso === 'giro' && (
          <>
            <h2 className="text-2xl font-bold">{A.giroTitulo}</h2>
            <p className="text-slate-700">{A.giroAyuda}</p>
            {GIROS.map((g) => (
              <ElementoLista key={g} icono={ICONO_GIRO[g]} titulo={A.giros[g].nombre} detalle={A.giros[g].detalle} onClick={() => elegirGiro(g)} />
            ))}
            <Boton variante="plano" icono="archivo" onClick={() => ir('archivo')}>{t.entrada.desdeArchivo}</Boton>
          </>
        )}

        {paso === 'negocio' && (
          <>
            <h2 className="text-2xl font-bold">{A.negocioTitulo}</h2>
            <Campo etiqueta={t.entrada.nombreNegocio} valor={f.negocio} onCambio={(negocio) => setF({ ...f, negocio })} maximo={60} />
            <Campo etiqueta={t.entrada.nombreDueno} valor={f.dueno} onCambio={(dueno) => setF({ ...f, dueno })} maximo={40} />
            <Campo etiqueta={t.entrada.pin} ayuda={A.pinAyuda} tipo="tel" maximo={4} valor={f.pin} onCambio={(pin) => setF({ ...f, pin: pin.replace(/\D/g, '') })} />
          </>
        )}

        {paso === 'puntos' && (
          <>
            <h2 className="text-2xl font-bold">{A.puntosTitulo}</h2>
            <p className="text-slate-700">{A.puntosAyuda}</p>
            {f.puntos.map((p, k) => (
              <Tarjeta key={k} className="flex flex-col gap-2">
                <Campo etiqueta={A.punto(k + 1)} ayuda={k === 0 ? t.entrada.nombrePuntoAyuda : undefined} valor={p.nombre} onCambio={(nombre) => punto(k, { nombre })} maximo={40} />
                <Opciones etiqueta={A.tipoPunto} valor={p.tipo} onCambio={(tipo) => punto(k, { tipo })}
                  opciones={[{ valor: 'fijo', texto: t.tiposPunto.fijo }, { valor: 'movil', texto: t.tiposPunto.movil }]} />
                {f.puntos.length > 1 && quitar(p.nombre || A.punto(k + 1), () => quitarPunto(k))}
              </Tarjeta>
            ))}
            <Boton variante="secundario" icono="agregar" onClick={() => setF({ ...f, puntos: [...f.puntos, { nombre: '', tipo: f.puntos[0]?.tipo ?? 'fijo' }] })}>{A.agregarPunto}</Boton>
          </>
        )}

        {paso === 'productos' && (
          <>
            <h2 className="text-2xl font-bold">{A.productosTitulo}</h2>
            {f.puntos.length > 1 && <p className="text-slate-700">{A.inventarioEn(f.puntos[0].nombre)}</p>}
            {f.productos.map((p, k) => (
              <Tarjeta key={k} className="flex flex-col gap-2">
                <Campo etiqueta={A.producto(k + 1)} valor={p.nombre} onCambio={(nombre) => producto(k, { nombre })} maximo={40} />
                <Selector<Unidad> etiqueta={A.unidad} valor={p.unidad} opciones={UNIDADES.map((u) => ({ valor: u, texto: unidadSingular(u) }))}
                  onCambio={(unidad) => producto(k, { unidad, presentaciones: p.presentaciones.filter((x) => x.unidad !== unidad) })} />
                <CampoNumerico etiqueta={A.precio(unidadSingular(p.unidad))} decimales={2} valor={p.precio} onCambio={(precio) => producto(k, { precio })}
                  mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
                <Opciones etiqueta={t.config.llevaInventario} valor={p.servicio ? 'no' : 'si'} onCambio={(v) => producto(k, { servicio: v === 'no' })}
                  opciones={[{ valor: 'si', texto: t.config.inventarioSi }, { valor: 'no', texto: t.config.inventarioNo }]} />
                {!p.servicio && <CampoNumerico etiqueta={`${A.inventario} (${t.comun.opcional})`} ayuda={A.inventarioAyuda} decimales={3} valor={p.inventario}
                  onCambio={(inventario) => producto(k, { inventario })} mostrar={(v) => cant(leerCantidad(v) ?? 0, p.unidad)} />}
                {!p.servicio && (leerCantidad(p.inventario) ?? 0) > 0 && (
                  <CampoNumerico etiqueta={A.costoInventario} decimales={2} valor={p.costo} onCambio={(costo) => producto(k, { costo })}
                    mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
                )}
                {f.productos.length > 1 && quitar(p.nombre || A.producto(k + 1), () => setF({ ...f, productos: f.productos.filter((_, j) => j !== k) }))}
              </Tarjeta>
            ))}
            <Boton variante="secundario" icono="agregar"
              onClick={() => setF({ ...f, productos: [...f.productos, productoVacio(f.productos[f.productos.length - 1]?.unidad)] })}>{A.agregarProducto}</Boton>
          </>
        )}

        {paso === 'vendedores' && (
          <>
            <h2 className="text-2xl font-bold">{A.vendedoresTitulo}</h2>
            <p className="text-slate-700">{A.vendedoresAyuda}</p>
            {f.vendedores.map((v, k) => (
              <Tarjeta key={k} className="flex flex-col gap-2">
                <Campo etiqueta={A.vendedor(k + 1)} valor={v.nombre} onCambio={(nombre) => vendedor(k, { nombre })} maximo={40} />
                <Campo etiqueta={t.entrada.pin} tipo="tel" maximo={4} valor={v.pin} onCambio={(pin) => vendedor(k, { pin: pin.replace(/\D/g, '') })} />
                {f.puntos.length > 1 && (
                  <Selector etiqueta={t.comun.puntoDeVenta} valor={String(v.punto)} onCambio={(p) => vendedor(k, { punto: Number(p) })}
                    opciones={f.puntos.map((p, j) => ({ valor: String(j), texto: p.nombre }))} />
                )}
                {quitar(v.nombre || A.vendedor(k + 1), () => setF({ ...f, vendedores: f.vendedores.filter((_, j) => j !== k) }))}
              </Tarjeta>
            ))}
            <Boton variante="secundario" icono="agregar" onClick={() => setF({ ...f, vendedores: [...f.vendedores, { nombre: '', pin: '', punto: 0 }] })}>{A.agregarVendedor}</Boton>
          </>
        )}

        {paso === 'resumen' && (
          <>
            <h2 className="text-2xl font-bold">{A.resumenTitulo}</h2>
            {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
            <Tarjeta>
              <Fila fuerte etiqueta={t.entrada.nombreNegocio} valor={f.negocio} />
              <Fila etiqueta={A.duenoFila} valor={f.dueno} />
              <Fila etiqueta={t.entrada.pin} valor={f.pin} />
            </Tarjeta>
            <Tarjeta>
              <h3 className="font-bold">{t.config.puntos}</h3>
              {f.puntos.map((p, k) => <Fila key={k} etiqueta={p.nombre} valor={t.tiposPunto[p.tipo]} />)}
            </Tarjeta>
            <Tarjeta>
              <h3 className="font-bold">{A.productosTitulo}</h3>
              {datos.productos.map((p, k) => (
                <div key={k} className="border-t border-slate-200 first:border-0 py-1">
                  <Fila etiqueta={p.nombre} valor={t.venta.precioPor(formatearMonto(p.precio), unidadSingular(p.unidad))} />
                  {p.inventario > 0 && <Fila etiqueta={A.inventario} valor={`${cant(p.inventario, p.unidad)} · ${formatearMonto(p.costoInventario)}`} />}
                </div>
              ))}
            </Tarjeta>
            <Tarjeta>
              <h3 className="font-bold">{A.vendedoresTitulo}</h3>
              {f.vendedores.length === 0 && <p className="text-slate-700">{A.sinVendedores}</p>}
              {f.vendedores.map((v, k) => <Fila key={k} etiqueta={v.nombre} valor={`${f.puntos[v.punto]?.nombre ?? ''} · PIN ${v.pin}`} />)}
            </Tarjeta>
          </>
        )}
        {error && <Aviso tipo="error">{error}</Aviso>}
      </main>

      {paso !== 'giro' && paso !== 'archivo' && (
        <div className="fixed bottom-0 inset-x-0 z-20 bg-superficie border-t border-slate-400 seguro-abajo">
          <div className="max-w-md mx-auto flex gap-2 p-3">
            <Boton variante="secundario" icono="volver" ancho={false} onClick={atras}>{t.comun.atras}</Boton>
            {paso === 'resumen'
              ? <Boton icono="ok" variante="exito" disabled={ocupado} onClick={crear}>{ocupado ? A.creando : A.crear}</Boton>
              : <Boton icono="siguiente" onClick={siguiente}>{t.comun.siguiente}</Boton>}
          </div>
        </div>
      )}
    </div>
  );
}
