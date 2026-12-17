import { Capacitor } from '@capacitor/core';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ESQUEMA_APP, ID_APP, URL_APK } from '../../config';
import { almacen, repo, useConsulta } from '../../datos';
import { formatearHora } from '../../dominio/periodos';
import { useSesion } from '../../sesion/Sesion';
import { hayPuente, invitar, ponerAlDia, quitarAccesoA, unirseConCodigo } from '../../sinc/automatico';
import { esDelDueno } from '../../sinc/motor';
import { formatearDia, diaDe } from '../../dominio/periodos';
import { codigoDe, ErrorDeSinc, llaveDuenoDe, usuarioDe } from '../../sinc/motor';
import type { Dispositivo, Negocio, Usuario } from '../../dominio/tipos';
import { t } from '../../textos/es';
import { Aviso, Boton, Campo, Confirmacion, ElementoLista, Encabezado, Icono, Pantalla, Tarjeta } from '../componentes';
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
  if (e.desconectado) return <Aviso tipo="alerta">{C.desconectado}</Aviso>;
  const sinRed = !enLinea || !!e.error;
  return (
    <Aviso tipo={sinRed ? 'alerta' : pendientes ? 'info' : 'exito'}>
      <p>{sinRed ? C.sinConexion : pendientes ? C.enviando : C.alDia}</p>
      {pendientes > 0 && <p className="font-normal">{C.pendientes(pendientes)}</p>}
      {e.ultimaVez && <p className="font-normal text-sm">{C.ultimaVez(formatearHora(e.ultimaVez))}</p>}
    </Aviso>
  );
}

type Invitacion = { codigo: string; enlace: string; ruta: string; vendedor?: Usuario };

/** El dueño conecta otros celulares: el de cada vendedor o uno suyo. */
export function Celulares() {
  const { negocio } = useSesion();
  const navegar = useNavigate();
  const estado = useConsulta(async () => (await almacen.leerSinc(negocio.id)) ?? null, [negocio.id]);
  const vendedores = useConsulta(async () => (await repo.listar('usuarios', { negocioId: negocio.id }))
    .filter((u) => u.activo && u.rol === 'vendedor').sort((a, b) => a.nombre.localeCompare(b.nombre)), [negocio.id]);
  const [invitacion, setInvitacion] = useState<Invitacion>();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  const crearInvitacion = async (vendedor?: Usuario) => {
    setOcupado(true); setError(''); setAviso(''); setInvitacion(undefined);
    try { setInvitacion({ ...(await invitar(negocio.id, vendedor?.id)), vendedor }); } catch (e) { setError(errorDeConexion(e)); } finally { setOcupado(false); }
  };
  const enviar = async () => {
    if (!invitacion) return;
    const texto = invitacion.vendedor
      ? C.mensajeVendedor(invitacion.vendedor.nombre, negocio.nombre, invitacion.enlace)
      : C.mensajeDueno(negocio.nombre, invitacion.enlace);
    const r = await compartir(texto);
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
          <Tarjeta className="flex flex-col gap-2">
            <h2 className="font-bold">{C.paraVendedor}</h2>
            <p className="text-slate-700">{C.paraVendedorAyuda}</p>
            {vendedores?.length === 0 && (
              <>
                <Aviso tipo="info">{C.sinVendedores}</Aviso>
                <Boton variante="secundario" icono="usuario" onClick={() => navegar('/configuracion/usuarios')}>{C.crearVendedor}</Boton>
              </>
            )}
            {vendedores?.map((v) => (
              <Boton key={v.id} icono="celular" disabled={ocupado} onClick={() => crearInvitacion(v)}>{C.invitarA(v.nombre)}</Boton>
            ))}
          </Tarjeta>
          <Tarjeta className="flex flex-col gap-2">
            <h2 className="font-bold">{C.paraDueno}</h2>
            <p className="text-slate-700">{C.paraDuenoAyuda}</p>
            <Boton variante="secundario" icono="celular" disabled={ocupado} onClick={() => crearInvitacion()}>{C.invitarDueno}</Boton>
          </Tarjeta>
          {ocupado && <Aviso tipo="info">{C.preparando}</Aviso>}
          {invitacion && (
            <Tarjeta className="flex flex-col gap-2 sube">
              <h2 className="font-bold">{invitacion.vendedor ? C.invitacionDe(invitacion.vendedor.nombre) : C.invitacionDueno}</h2>
              <p>{invitacion.vendedor ? C.pasosVendedor : C.pasosDueno}</p>
              <Boton variante="exito" icono="compartir" onClick={enviar}>{C.enviarEnlace}</Boton>
              {!invitacion.vendedor && (
                <>
                  <p className="text-sm text-slate-700">{C.codigo}</p>
                  <p className="font-mono text-sm break-all bg-slate-100 rounded-lg p-2 select-all">{invitacion.codigo}</p>
                </>
              )}
              <Aviso tipo="alerta">{invitacion.vendedor ? C.cuidadoVendedor : C.cuidado}</Aviso>
            </Tarjeta>
          )}
          {aviso && <Aviso tipo="exito">{aviso}</Aviso>}
          {error && <Aviso tipo="error">{error}</Aviso>}
          {estado && <Boton variante="secundario" icono="repetir" disabled={ocupado} onClick={actualizar}>{C.actualizar}</Boton>}
          {estado?.llaveDueno && <Conectados />}
          {estado && !estado.llaveDueno && !estado.usuarioId && !estado.desconectado && <Aviso tipo="info">{C.sinAccesoCompletoAqui}</Aviso>}
        </>
      )}
    </Pantalla>
  );
}

type Fila = { d: Dispositivo; nombre: string; esteCelular: boolean; completo: boolean };

/** Celulares conectados al negocio. El dueño le puede quitar el acceso a uno. */
function Conectados() {
  const { negocio, usuario } = useSesion();
  const datos = useConsulta(async () => {
    const e = await almacen.leerSinc(negocio.id);
    const [todo, usuarios] = await Promise.all([almacen.todo(negocio.id), repo.listar('usuarios', { negocioId: negocio.id })]);
    if (!e?.llaveDueno) return null;
    const filas: Fila[] = await Promise.all((todo.dispositivos ?? []).map(async ({ r: d }) => {
      const completo = await esDelDueno(d, e.llaveDueno!);
      const vendedor = d.usuarioId ? usuarios.find((u) => u.id === d.usuarioId)?.nombre : undefined;
      return { d, completo, esteCelular: d.id === e.dispositivo, nombre: vendedor ? C.celularDe(vendedor) : completo ? C.celularDueno : C.celularSinAcceso };
    }));
    return filas.sort((a, b) => Number(b.esteCelular) - Number(a.esteCelular) || a.d.creadoEn.localeCompare(b.d.creadoEn));
  }, [negocio.id]);
  const [quitar, setQuitar] = useState<Fila>();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [listo, setListo] = useState('');
  if (!datos?.length) return null;
  const activos = datos.filter((f) => !f.d.quitado);
  const quitados = datos.filter((f) => f.d.quitado);
  const confirmar = async () => {
    if (!quitar) return;
    setOcupado(true); setError('');
    try { await quitarAccesoA(negocio.id, quitar.d.id, usuario.id); setListo(C.accesoQuitado(quitar.nombre)); setQuitar(undefined); }
    catch (e) { setError(errorDeConexion(e)); } finally { setOcupado(false); }
  };
  return (
    <Tarjeta className="flex flex-col gap-2">
      <h2 className="font-bold">{C.conectados}</h2>
      <p className="text-slate-700">{C.conectadosAyuda}</p>
      {activos.map((f) => (
        <ElementoLista key={f.d.id} icono="celular" titulo={f.esteCelular ? `${f.nombre} · ${C.esteCelular}` : f.nombre}
          detalle={`${C.desde(formatearDia(diaDe(new Date(f.d.creadoEn))))}${f.completo || f.d.usuarioId ? '' : ` · ${C.conectarDeNuevo}`}`}
          onClick={f.esteCelular ? undefined : () => setQuitar(f)} derecha={f.esteCelular ? undefined : <span className="text-red-700 font-semibold text-sm">{C.quitar}</span>} />
      ))}
      {quitados.length > 0 && <p className="text-sm text-slate-700">{C.quitados(quitados.map((f) => f.nombre).join(', '))}</p>}
      {listo && <Aviso tipo="exito">{listo}</Aviso>}
      {quitar && (
        <Confirmacion titulo={C.quitarTitulo(quitar.nombre)} textoConfirmar={C.quitarConfirmar} variante="peligro" ocupado={ocupado} error={error}
          onConfirmar={() => void confirmar()} onCancelar={() => { setQuitar(undefined); setError(''); }}>
          <ul className="list-disc pl-5 flex flex-col gap-1">{C.quitarExplicacion.map((x) => <li key={x}>{x}</li>)}</ul>
        </Confirmacion>
      )}
    </Tarjeta>
  );
}

/** Enlace que abre la app instalada en Android (y si no está, la página para descargarla). */
function enlaceAApp(texto: string): string | null {
  const codigo = codigoDe(texto);
  if (!codigo) return null;
  const usuario = usuarioDe(texto);
  const dueno = usuario ? undefined : llaveDuenoDe(texto);
  const ruta = `unir/${codigo}${usuario ? `/v/${usuario}` : dueno ? `/d/${dueno}` : ''}`;
  return `intent://${ruta}#Intent;scheme=${ESQUEMA_APP};package=${ID_APP};S.browser_fallback_url=${encodeURIComponent(URL_APK)};end`;
}

/** Un celular nuevo se une a un negocio con el enlace o el código que le envió el dueño. */
export function Unirse({ codigoInicial, onListo, onVolver }: { codigoInicial?: string; onListo: (r: { negocio: Negocio; usuarioId?: string }) => void; onVolver: () => void }) {
  const [codigo, setCodigo] = useState(codigoInicial ?? '');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const conectar = async () => {
    setOcupado(true); setError('');
    try { onListo(await unirseConCodigo(codigo)); } catch (e) { setError(errorDeConexion(e)); setOcupado(false); }
  };
  // En el navegador de un Android, lo mejor es abrir la app instalada.
  const app = !Capacitor.isNativePlatform() && /android/i.test(navigator.userAgent) ? enlaceAApp(codigo) : null;
  return (
    <div className="min-h-dvh max-w-md mx-auto flex flex-col">
      <Encabezado titulo={C.unirseTitulo} volver={onVolver} />
      <main className="p-4 seguro-pie flex flex-col gap-3">
        {app && (
          <Tarjeta className="flex flex-col gap-2">
            <h2 className="font-bold">{C.abrirEnAppTitulo}</h2>
            <p>{C.abrirEnAppAyuda}</p>
            <a href={app} className="relieve [--relieve:#14532d] min-h-12 px-4 py-2 rounded-xl font-semibold bg-green-700 text-white flex items-center justify-center gap-2">
              <Icono nombre="celular" />{C.abrirEnApp}
            </a>
            <a href={URL_APK} className="text-enlace underline font-semibold min-h-12 flex items-center justify-center">{C.descargarApp}</a>
          </Tarjeta>
        )}
        <p className="text-lg">{app ? C.unirseAquiAyuda : C.unirseAyuda}</p>
        {!hayPuente ? <Aviso tipo="info">{C.noDisponible}</Aviso> : (
          <>
            <Campo etiqueta={C.codigoCampo} valor={codigo} onCambio={setCodigo} maximo={800} />
            {error && <Aviso tipo="error">{error}</Aviso>}
            <Boton icono="ok" variante={app ? 'secundario' : 'primario'} disabled={ocupado || !codigo.trim()} onClick={conectar}>{ocupado ? C.conectando : app ? C.conectarAqui : C.conectar}</Boton>
          </>
        )}
        <Tarjeta><h2 className="font-bold mb-1">{C.privacidadTitulo}</h2><p>{C.privacidad[1]}</p></Tarjeta>
      </main>
    </div>
  );
}
