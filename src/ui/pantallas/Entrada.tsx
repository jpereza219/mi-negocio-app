import { useEffect, useState } from 'react';
import { repo, restablecerPin, useConsulta } from '../../datos';
import { cargarEjemplo } from '../../datos/ejemplo';
import type { Negocio, Usuario } from '../../dominio/tipos';
import { t } from '../../textos/es';
import { Aviso, Boton, Campo, Cuadro, Dialogo, ElementoLista, Encabezado, Icono, Logo, Mosaico, Teclado } from '../componentes';
import { SelectorDeTema } from '../componentes/SelectorDeTema';
import { mensajeDeError } from '../formato';
import { Asistente } from './Asistente';
import { Unirse } from './Celulares';
import { Restaurar } from './Copia';
import { negocioQuitado, olvidarQuitado, usuarioFijo } from '../../sinc/automatico';
import { aplicarGiro, ICONO_GIRO } from '../giro';

type Paso = { tipo: 'inicio' } | { tipo: 'restaurar' } | { tipo: 'unirse'; codigo?: string } | { tipo: 'nuevo'; archivo?: boolean } | { tipo: 'usuarios'; negocio: Negocio } | { tipo: 'pin'; negocio: Negocio; usuario: Usuario };

/** Pantalla de entrada: elegir negocio y usuario, y escribir el PIN. */
export function Entrada({ onEntrar }: { onEntrar: (u: Usuario) => void }) {
  const negocios = useConsulta(() => repo.negocios(), []);
  const [quitado] = useState(negocioQuitado);
  useEffect(() => { if (quitado) olvidarQuitado(); }, [quitado]);
  // Si la app se abrió con un enlace de invitación, va directo a conectar.
  const [paso, setPaso] = useState<Paso>(() => {
    const codigo = location.hash.match(/^#\/unir\/(.+)$/)?.[1];
    return codigo ? { tipo: 'unirse', codigo } : { tipo: 'inicio' };
  });
  if (!negocios) return null;
  // Desde que se elige el negocio, la pantalla usa su color y sus palabras.
  const elegido = 'negocio' in paso ? paso.negocio : paso.tipo === 'inicio' && negocios.length === 1 ? negocios[0] : undefined;
  if (paso.tipo !== 'nuevo') aplicarGiro(elegido?.giro);

  if (paso.tipo === 'nuevo') return <Asistente onListo={onEntrar} desdeArchivo={paso.archivo} onSalir={() => setPaso({ tipo: 'inicio' })} />;
  if (paso.tipo === 'unirse') {
    return <Unirse codigoInicial={paso.codigo} onVolver={() => { location.hash = '#/inicio'; setPaso({ tipo: 'inicio' }); }}
      onListo={async ({ negocio, usuarioId }) => {
        location.hash = '#/inicio';
        const usuario = usuarioId ? await repo.obtener('usuarios', usuarioId) : undefined;
        setPaso(usuario ? { tipo: 'pin', negocio, usuario } : { tipo: 'usuarios', negocio });
      }} />;
  }
  if (paso.tipo === 'restaurar') {
    return (
      <div className="min-h-dvh max-w-md mx-auto flex flex-col">
        <Encabezado titulo={t.copia.restaurarTitulo} volver={() => setPaso({ tipo: 'inicio' })} />
        <main className="p-4 seguro-pie flex flex-col gap-3">
          <Restaurar onListo={async (id) => {
            const n = await repo.obtener('negocios', id);
            if (n) setTimeout(() => setPaso({ tipo: 'usuarios', negocio: n }), 1500);
          }} />
        </main>
      </div>
    );
  }
  if (paso.tipo === 'pin') return <Pin usuario={paso.usuario} negocio={paso.negocio} onEntrar={onEntrar} onVolver={() => setPaso({ tipo: 'usuarios', negocio: paso.negocio })} />;

  const unico = negocios.length === 1 ? negocios[0] : undefined;
  const negocio = paso.tipo === 'usuarios' ? paso.negocio : unico;
  if (negocio) {
    return <Usuarios negocio={negocio} onElegir={(usuario) => setPaso({ tipo: 'pin', negocio, usuario })}
      onVolver={unico ? undefined : () => setPaso({ tipo: 'inicio' })} onNuevo={() => setPaso({ tipo: 'nuevo' })} />;
  }

  return (
    <div className="min-h-dvh max-w-md mx-auto flex flex-col">
      {negocios.length === 0 ? <Portada /> : <Encabezado titulo={t.app} />}
      <main className="p-4 seguro-pie flex flex-col gap-3">
        {quitado && <Aviso tipo="alerta">{t.celulares.quitadoAqui}</Aviso>}
        {negocios.length === 0 ? (
          <>
            <Boton icono="tienda" onClick={() => setPaso({ tipo: 'nuevo' })}>{t.entrada.crearNegocio}</Boton>
            <p className="text-sm text-slate-700">{t.entrada.crearAyuda}</p>
            <Mosaico titulo={t.entrada.otrasFormas}>
              <Cuadro icono="celular" texto={t.celulares.unirse} onClick={() => setPaso({ tipo: 'unirse' })} />
              <Cuadro icono="archivo" texto={t.entrada.desdeArchivo} onClick={() => setPaso({ tipo: 'nuevo', archivo: true })} />
              <Cuadro icono="descargar" texto={t.copia.restaurarTitulo} onClick={() => setPaso({ tipo: 'restaurar' })} />
            </Mosaico>
            <h2 className="font-bold -mb-1.5">{t.entrada.probar}</h2>
            <CargarEjemplo />
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold">{t.entrada.elegirNegocio}</h2>
            {negocios.map((n) => (
              <ElementoLista key={n.id} icono={n.giro ? ICONO_GIRO[n.giro] : 'tienda'} titulo={n.nombre} onClick={() => setPaso({ tipo: 'usuarios', negocio: n })} />
            ))}
            <Boton variante="secundario" icono="agregar" onClick={() => setPaso({ tipo: 'nuevo' })}>{t.entrada.otroNegocio}</Boton>
            <Boton variante="secundario" icono="celular" onClick={() => setPaso({ tipo: 'unirse' })}>{t.celulares.unirse}</Boton>
            <Boton variante="secundario" icono="descargar" onClick={() => setPaso({ tipo: 'restaurar' })}>{t.copia.restaurarTitulo}</Boton>
            {!negocios.some((n) => n.esEjemplo) && <CargarEjemplo />}
          </>
        )}
        <SelectorDeTema />
      </main>
    </div>
  );
}

/** Primera pantalla de un celular nuevo: la marca y lo que ofrece la app. */
function Portada() {
  useEffect(() => { document.title = t.app; }, []);
  return (
    <header className="bg-acento text-white seguro-arriba rounded-b-3xl">
      <div className="px-5 pt-7 pb-6 flex flex-col items-center text-center gap-2">
        <Logo className="size-20 rounded-[1.1rem] border-2 border-white/40 shadow-lg" />
        <h1 className="text-3xl font-bold">{t.app}</h1>
        <p className="text-lg leading-snug">{t.entrada.lema}</p>
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm font-semibold">
          {t.entrada.ventajas.map((v) => <li key={v} className="flex items-center gap-1"><Icono nombre="ok" className="size-4" />{v}</li>)}
        </ul>
      </div>
    </header>
  );
}

/** Botón "Cargar datos de ejemplo": crea los dos negocios de demostración. */
export function CargarEjemplo() {
  const [estado, setEstado] = useState<'inicial' | 'cargando' | 'listo'>('inicial');
  const [error, setError] = useState('');
  const cargar = async () => {
    setEstado('cargando'); setError('');
    try { await cargarEjemplo(repo); setEstado('listo'); } catch (e) { setError(mensajeDeError(e)); setEstado('inicial'); }
  };
  return (
    <div className="flex flex-col gap-2">
      <Boton variante="secundario" icono="descargar" disabled={estado === 'cargando'} onClick={cargar}>
        {estado === 'cargando' ? t.entrada.cargando : t.entrada.cargarEjemplo}
      </Boton>
      {estado === 'listo' ? <Aviso tipo="exito">{t.entrada.ejemploCargado}</Aviso> : <p className="text-sm text-slate-700">{t.entrada.ejemploExplicacion}</p>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  );
}

function Usuarios({ negocio, onElegir, onVolver, onNuevo }: { negocio: Negocio; onElegir: (u: Usuario) => void; onVolver?: () => void; onNuevo: () => void }) {
  const usuarios = useConsulta(() => repo.listar('usuarios', { negocioId: negocio.id }), [negocio.id]);
  // En el celular de un vendedor solo aparece él.
  const fijo = useConsulta(async () => (await usuarioFijo(negocio.id)) ?? null, [negocio.id]);
  const puntos = useConsulta(() => repo.listar('puntos', { negocioId: negocio.id }), [negocio.id]);
  if (!usuarios || !puntos || fijo === undefined) return null;
  const vendedorFijo = fijo ? usuarios.find((u) => u.id === fijo) : undefined;
  const activos = usuarios.filter((u) => u.activo && (!vendedorFijo || u.id === vendedorFijo.id)).sort((a, b) => (a.rol === b.rol ? a.nombre.localeCompare(b.nombre) : a.rol === 'dueno' ? -1 : 1));
  return (
    <div className="min-h-dvh max-w-md mx-auto flex flex-col">
      <Encabezado titulo={negocio.nombre} volver={onVolver} />
      <main className="p-4 seguro-pie flex flex-col gap-3">
        <h2 className="text-xl font-bold">{t.entrada.elegirUsuario}</h2>
        {vendedorFijo && <Aviso tipo="info">{t.celulares.soloVendedor(vendedorFijo.nombre)}</Aviso>}
        {activos.map((u) => {
          const punto = puntos.find((p) => p.id === u.puntoId)?.nombre;
          return <ElementoLista key={u.id} icono="usuario" titulo={u.nombre}
            detalle={[t.roles[u.rol], punto].filter(Boolean).join(' · ')} onClick={() => onElegir(u)} />;
        })}
        {!onVolver && !vendedorFijo && <Boton variante="plano" onClick={onNuevo}>{t.entrada.otroNegocio}</Boton>}
        {!onVolver && !vendedorFijo && !negocio.esEjemplo && <CargarEjemplo />}
        <SelectorDeTema />
      </main>
    </div>
  );
}

function Pin({ usuario, negocio, onEntrar, onVolver }: { usuario: Usuario; negocio: Negocio; onEntrar: (u: Usuario) => void; onVolver: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [olvido, setOlvido] = useState(false);
  const escribir = (v: string) => {
    setError(false);
    if (v.length < 4) return setPin(v);
    if (v === usuario.pin) return onEntrar(usuario);
    setPin('');
    setError(true);
  };
  return (
    <div className="min-h-dvh max-w-md mx-auto flex flex-col">
      <Encabezado titulo={t.entrada.pinDe(usuario.nombre)} volver={onVolver} />
      <main className="p-4 seguro-pie flex flex-col gap-4">
        <h2 className="text-xl font-bold text-center">{t.entrada.escribaPin}</h2>
        <div role="status" aria-label={t.entrada.digitosEscritos(pin.length)} className="flex justify-center gap-4 py-2">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`size-6 rounded-full border-2 border-slate-700 ${i < pin.length ? 'bg-slate-800' : 'bg-superficie'}`} />
          ))}
        </div>
        {error && <Aviso tipo="error">{t.entrada.pinIncorrecto}</Aviso>}
        <Teclado valor={pin} onCambio={escribir} decimales={0} maxEnteros={4} />
        <Boton variante="plano" onClick={() => setOlvido(true)}>{t.recuperacion.olvide}</Boton>
      </main>
      {olvido && <OlvidoDePin usuario={usuario} negocio={negocio} onEntrar={onEntrar} onCerrar={() => setOlvido(false)} />}
    </div>
  );
}

/** El dueño pone un PIN nuevo con su código de recuperación. Al vendedor se le explica que lo cambia el dueño. */
function OlvidoDePin({ usuario, negocio, onEntrar, onCerrar }: { usuario: Usuario; negocio: Negocio; onEntrar: (u: Usuario) => void; onCerrar: () => void }) {
  const [codigo, setCodigo] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const R = t.recuperacion;
  if (usuario.rol !== 'dueno' || !negocio.recuperacion) {
    return (
      <Dialogo titulo={R.olvide} onCerrar={onCerrar}>
        <Aviso tipo="info">{usuario.rol === 'dueno' ? R.sinCodigoEntrada : R.vendedorOlvido}</Aviso>
        <Boton variante="secundario" onClick={onCerrar}>{t.comun.cerrar}</Boton>
      </Dialogo>
    );
  }
  const poner = async () => {
    setOcupado(true); setError('');
    try { onEntrar(await restablecerPin(repo, usuario.id, codigo, pin)); } catch (e) { setError(mensajeDeError(e)); setOcupado(false); }
  };
  return (
    <Dialogo titulo={R.olvide} onCerrar={onCerrar}>
      <Campo etiqueta={R.escribaCodigo} ayuda={R.codigoAyuda} valor={codigo} onCambio={setCodigo} maximo={20} />
      <Campo etiqueta={R.pinNuevo} tipo="tel" valor={pin} onCambio={(v) => setPin(v.replace(/\D/g, '').slice(0, 4))} maximo={4} />
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Boton icono="ok" disabled={ocupado || !codigo.trim() || pin.length !== 4} onClick={() => void poner()}>{R.poner}</Boton>
      <Boton variante="secundario" onClick={onCerrar}>{t.comun.cancelar}</Boton>
    </Dialogo>
  );
}
