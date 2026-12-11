import { useState } from 'react';
import { crearNegocio, repo, useConsulta } from '../../datos';
import { cargarEjemplo } from '../../datos/ejemplo';
import type { Negocio, Usuario } from '../../dominio/tipos';
import { t } from '../../textos/es';
import { Aviso, Boton, Campo, ElementoLista, Encabezado, Teclado } from '../componentes';
import { SelectorDeTema } from '../componentes/SelectorDeTema';
import { mensajeDeError } from '../formato';

type Paso = { tipo: 'inicio' } | { tipo: 'nuevo' } | { tipo: 'usuarios'; negocio: Negocio } | { tipo: 'pin'; negocio: Negocio; usuario: Usuario };

/** Pantalla de entrada: elegir negocio y usuario, y escribir el PIN. */
export function Entrada({ onEntrar }: { onEntrar: (u: Usuario) => void }) {
  const negocios = useConsulta(() => repo.negocios(), []);
  const [paso, setPaso] = useState<Paso>({ tipo: 'inicio' });
  if (!negocios) return null;

  if (paso.tipo === 'nuevo') return <NuevoNegocio onListo={onEntrar} onVolver={() => setPaso({ tipo: 'inicio' })} />;
  if (paso.tipo === 'pin') return <Pin usuario={paso.usuario} onEntrar={onEntrar} onVolver={() => setPaso({ tipo: 'usuarios', negocio: paso.negocio })} />;

  const unico = negocios.length === 1 ? negocios[0] : undefined;
  const negocio = paso.tipo === 'usuarios' ? paso.negocio : unico;
  if (negocio) {
    return <Usuarios negocio={negocio} onElegir={(usuario) => setPaso({ tipo: 'pin', negocio, usuario })}
      onVolver={unico ? undefined : () => setPaso({ tipo: 'inicio' })} onNuevo={() => setPaso({ tipo: 'nuevo' })} />;
  }

  return (
    <div className="min-h-dvh max-w-md mx-auto flex flex-col">
      <Encabezado titulo={t.app} />
      <main className="p-4 flex flex-col gap-3">
        {negocios.length === 0 ? (
          <>
            <h2 className="text-2xl font-bold">{t.entrada.bienvenida}</h2>
            <p className="text-lg">{t.entrada.descripcion}</p>
            <Boton icono="tienda" onClick={() => setPaso({ tipo: 'nuevo' })}>{t.entrada.crearNegocio}</Boton>
            <CargarEjemplo />
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold">{t.entrada.elegirNegocio}</h2>
            {negocios.map((n) => (
              <ElementoLista key={n.id} icono="tienda" titulo={n.nombre} onClick={() => setPaso({ tipo: 'usuarios', negocio: n })} />
            ))}
            <Boton variante="secundario" icono="agregar" onClick={() => setPaso({ tipo: 'nuevo' })}>{t.entrada.otroNegocio}</Boton>
          </>
        )}
        <SelectorDeTema />
      </main>
    </div>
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
  const puntos = useConsulta(() => repo.listar('puntos', { negocioId: negocio.id }), [negocio.id]);
  if (!usuarios || !puntos) return null;
  const activos = usuarios.filter((u) => u.activo).sort((a, b) => (a.rol === b.rol ? a.nombre.localeCompare(b.nombre) : a.rol === 'dueno' ? -1 : 1));
  return (
    <div className="min-h-dvh max-w-md mx-auto flex flex-col">
      <Encabezado titulo={negocio.nombre} volver={onVolver} />
      <main className="p-4 flex flex-col gap-3">
        <h2 className="text-xl font-bold">{t.entrada.elegirUsuario}</h2>
        {activos.map((u) => {
          const punto = puntos.find((p) => p.id === u.puntoId)?.nombre;
          return <ElementoLista key={u.id} icono="usuario" titulo={u.nombre}
            detalle={[t.roles[u.rol], punto].filter(Boolean).join(' · ')} onClick={() => onElegir(u)} />;
        })}
        {!onVolver && <Boton variante="plano" onClick={onNuevo}>{t.entrada.otroNegocio}</Boton>}
        <SelectorDeTema />
      </main>
    </div>
  );
}

function Pin({ usuario, onEntrar, onVolver }: { usuario: Usuario; onEntrar: (u: Usuario) => void; onVolver: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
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
      <main className="p-4 flex flex-col gap-4">
        <h2 className="text-xl font-bold text-center">{t.entrada.escribaPin}</h2>
        <div role="status" aria-label={t.entrada.digitosEscritos(pin.length)} className="flex justify-center gap-4 py-2">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`size-6 rounded-full border-2 border-slate-700 ${i < pin.length ? 'bg-slate-800' : 'bg-superficie'}`} />
          ))}
        </div>
        {error && <Aviso tipo="error">{t.entrada.pinIncorrecto}</Aviso>}
        <Teclado valor={pin} onCambio={escribir} decimales={0} maxEnteros={4} />
      </main>
    </div>
  );
}

function NuevoNegocio({ onListo, onVolver }: { onListo: (u: Usuario) => void; onVolver: () => void }) {
  const [f, setF] = useState({ negocio: '', punto: '', dueno: '', pin: '' });
  const [error, setError] = useState('');
  const crear = async () => {
    try {
      onListo((await crearNegocio(repo, f)).dueno);
    } catch (e) { setError(mensajeDeError(e)); }
  };
  return (
    <div className="min-h-dvh max-w-md mx-auto flex flex-col">
      <Encabezado titulo={t.entrada.nuevoTitulo} volver={onVolver} />
      <main className="p-4 flex flex-col gap-3">
        <Campo etiqueta={t.entrada.nombreNegocio} valor={f.negocio} onCambio={(negocio) => setF({ ...f, negocio })} />
        <Campo etiqueta={t.entrada.nombrePunto} ayuda={t.entrada.nombrePuntoAyuda} valor={f.punto} onCambio={(punto) => setF({ ...f, punto })} />
        <Campo etiqueta={t.entrada.nombreDueno} valor={f.dueno} onCambio={(dueno) => setF({ ...f, dueno })} />
        <Campo etiqueta={t.entrada.pin} tipo="tel" maximo={4} valor={f.pin} onCambio={(pin) => setF({ ...f, pin: pin.replace(/\D/g, '') })} />
        {error && <Aviso tipo="error">{error}</Aviso>}
        <Boton icono="ok" onClick={crear}>{t.entrada.crear}</Boton>
      </main>
    </div>
  );
}
