import { useEffect, useState } from 'react';
import { almacen, useConsulta } from '../../datos';
import { formatearHora } from '../../dominio/periodos';
import { useSesion } from '../../sesion/Sesion';
import { hayPuente, invitar, ponerAlDia, unirseConCodigo } from '../../sinc/automatico';
import { ErrorDeSinc } from '../../sinc/motor';
import type { Negocio } from '../../dominio/tipos';
import { t } from '../../textos/es';
import { Aviso, Boton, Campo, Encabezado, Pantalla, Tarjeta } from '../componentes';
import { compartir } from '../exportar';

const C = t.celulares;
const errorDeConexion = (e: unknown) => (e instanceof ErrorDeSinc ? C.errores[e.clave] : t.errores.desconocido);

function useEnLinea() {
  const [enLinea, setEnLinea] = useState(navigator.onLine);
  useEffect(() => {
    const cambio = () => setEnLinea(navigator.onLine);
    window.addEventListener('online', cambio); window.addEventListener('offline', cambio);
    return () => { window.removeEventListener('online', cambio); window.removeEventListener('offline', cambio); };
  }, []);
  return enLinea;
}

/** Estado de la conexión del negocio en este celular. No se muestra si el negocio no está conectado. */
export function EstadoDeConexion() {
  const { negocio } = useSesion();
  const datos = useConsulta(async () => ({ e: await almacen.leerSinc(negocio.id), pendientes: await almacen.contarPendientes(negocio.id) }), [negocio.id]);
  const enLinea = useEnLinea();
  if (!datos?.e) return null;
  const { e, pendientes } = datos;
  const sinRed = !enLinea || !!e.error;
  return (
    <Aviso tipo={sinRed ? 'alerta' : pendientes ? 'info' : 'exito'}>
      <p>{sinRed ? C.sinConexion : pendientes ? C.enviando : C.alDia}</p>
      {pendientes > 0 && <p className="font-normal">{C.pendientes(pendientes)}</p>}
      {e.ultimaVez && <p className="font-normal text-sm">{C.ultimaVez(formatearHora(e.ultimaVez))}</p>}
    </Aviso>
  );
}

/** El dueño conecta otros celulares a su negocio con un enlace de invitación. */
export function Celulares() {
  const { negocio } = useSesion();
  const estado = useConsulta(async () => (await almacen.leerSinc(negocio.id)) ?? null, [negocio.id]);
  const [invitacion, setInvitacion] = useState<{ codigo: string; enlace: string }>();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  const crearInvitacion = async () => {
    setOcupado(true); setError(''); setAviso('');
    try { setInvitacion(await invitar(negocio.id)); } catch (e) { setError(errorDeConexion(e)); } finally { setOcupado(false); }
  };
  const enviar = async () => {
    if (!invitacion) return;
    const r = await compartir(C.mensajeInvitacion(negocio.nombre, invitacion.enlace));
    setAviso(r === 'copiado' ? C.copiado : '');
  };
  const actualizar = async () => { setOcupado(true); await ponerAlDia(); setOcupado(false); };

  return (
    <Pantalla titulo={C.titulo} volver>
      <p className="text-lg">{C.explicacion}</p>
      <Tarjeta>
        <h2 className="font-bold mb-1">{C.privacidadTitulo}</h2>
        <ul className="list-disc pl-5 flex flex-col gap-1">{C.privacidad.map((p) => <li key={p}>{p}</li>)}</ul>
      </Tarjeta>
      {!hayPuente ? <Aviso tipo="info">{C.noDisponible}</Aviso> : (
        <>
          {estado && <EstadoDeConexion />}
          <Boton icono="celular" disabled={ocupado} onClick={crearInvitacion}>{ocupado ? C.preparando : estado ? C.invitar : C.activar}</Boton>
          {invitacion && (
            <Tarjeta className="flex flex-col gap-2 sube">
              <h2 className="font-bold">{C.invitacionLista}</h2>
              <p>{C.invitacionPasos}</p>
              <Boton variante="exito" icono="compartir" onClick={enviar}>{C.enviarEnlace}</Boton>
              <p className="text-sm text-slate-700">{C.codigo}</p>
              <p className="font-mono text-sm break-all bg-slate-100 rounded-lg p-2 select-all">{invitacion.codigo}</p>
              <Aviso tipo="alerta">{C.cuidado}</Aviso>
            </Tarjeta>
          )}
          {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
          {error && <Aviso tipo="error">{error}</Aviso>}
          {estado && <Boton variante="secundario" icono="repetir" disabled={ocupado} onClick={actualizar}>{C.actualizar}</Boton>}
        </>
      )}
    </Pantalla>
  );
}

/** Un celular nuevo se une a un negocio con el enlace o el código que le envió el dueño. */
export function Unirse({ codigoInicial, onListo, onVolver }: { codigoInicial?: string; onListo: (n: Negocio) => void; onVolver: () => void }) {
  const [codigo, setCodigo] = useState(codigoInicial ?? '');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const conectar = async () => {
    setOcupado(true); setError('');
    try { onListo(await unirseConCodigo(codigo)); } catch (e) { setError(errorDeConexion(e)); setOcupado(false); }
  };
  return (
    <div className="min-h-dvh max-w-md mx-auto flex flex-col">
      <Encabezado titulo={C.unirseTitulo} volver={onVolver} />
      <main className="p-4 flex flex-col gap-3">
        <p className="text-lg">{C.unirseAyuda}</p>
        {!hayPuente ? <Aviso tipo="info">{C.noDisponible}</Aviso> : (
          <>
            <Campo etiqueta={C.codigoCampo} valor={codigo} onCambio={setCodigo} maximo={600} />
            {error && <Aviso tipo="error">{error}</Aviso>}
            <Boton icono="ok" disabled={ocupado || !codigo.trim()} onClick={conectar}>{ocupado ? C.conectando : C.conectar}</Boton>
          </>
        )}
        <Tarjeta><h2 className="font-bold mb-1">{C.privacidadTitulo}</h2><p>{C.privacidad[1]}</p></Tarjeta>
      </main>
    </div>
  );
}
