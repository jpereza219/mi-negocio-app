import { useState } from 'react';
import { almacen } from '../../datos';
import { diaDe, formatearDia, hoy } from '../../dominio/periodos';
import { useSesion } from '../../sesion/Sesion';
import { anotarCopia, contrasenaValida, copiaVencida, crearCopia, ErrorDeCopia, restaurarCopia, ultimaCopia } from '../../sinc/copia';
import { t } from '../../textos/es';
import { Aviso, Boton, BotonArchivo, Campo, Pantalla, Titulo } from '../componentes';
import { descargarBinario } from '../exportar';
import { mensajeDeError } from '../formato';
import { useNavigate } from 'react-router-dom';

const C = t.copia;
const mensaje = (e: unknown) => (e instanceof ErrorDeCopia ? C.errores[e.clave] : mensajeDeError(e));

/** Crear la copia de seguridad del negocio (dueño) y recuperar desde una copia. */
export function Copia() {
  const { negocio } = useSesion();
  const [contrasena, setContrasena] = useState('');
  const [repetida, setRepetida] = useState('');
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [ultima, setUltima] = useState(() => ultimaCopia(negocio.id));

  const crear = async () => {
    setError(''); setExito('');
    if (!contrasenaValida(contrasena)) return setError(C.errores.contrasenaCorta);
    if (contrasena !== repetida) return setError(C.noCoinciden);
    setOcupado(true);
    try {
      const archivo = await crearCopia(almacen, negocio.id, negocio.nombre, contrasena);
      const nombre = C.nombreArchivo(negocio.nombre.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''), hoy());
      if (!(await descargarBinario(nombre, new Blob([archivo], { type: 'application/octet-stream' })))) return setError(C.noGuardada);
      anotarCopia(negocio.id); setUltima(ultimaCopia(negocio.id));
      setContrasena(''); setRepetida(''); setExito(C.creada);
    } catch (e) { setError(mensaje(e)); } finally { setOcupado(false); }
  };

  return (
    <Pantalla titulo={C.titulo} volver>
      <p>{C.explicacion}</p>
      <p className="font-semibold">{ultima ? C.ultima(formatearDia(diaDe(new Date(ultima)))) : C.nunca}</p>
      <Campo etiqueta={C.contrasena} ayuda={C.contrasenaAyuda} tipo="password" valor={contrasena} onCambio={setContrasena} maximo={64} />
      <Campo etiqueta={C.repetir} tipo="password" valor={repetida} onCambio={setRepetida} maximo={64} />
      {error && <Aviso tipo="error">{error}</Aviso>}
      {exito && <Aviso tipo="exito">{exito}</Aviso>}
      <Boton icono="descargar" disabled={ocupado} onClick={() => void crear()}>{C.crear}</Boton>
      <Titulo>{C.restaurarTitulo}</Titulo>
      <Restaurar />
    </Pantalla>
  );
}

/** Recuperar un negocio desde el archivo de una copia. Sirve también en un celular nuevo, antes de entrar. */
export function Restaurar({ onListo }: { onListo?: (negocioId: string) => void }) {
  const [archivo, setArchivo] = useState<File>();
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const restaurar = async () => {
    if (!archivo) return;
    setOcupado(true); setError(''); setExito('');
    try {
      const r = await restaurarCopia(almacen, await archivo.text(), contrasena);
      setExito(C.restaurada(r.nombre, formatearDia(diaDe(new Date(r.creadoEn)))));
      setContrasena('');
      onListo?.(r.negocioId);
    } catch (e) { setError(mensaje(e)); } finally { setOcupado(false); }
  };
  return (
    <>
      <p className="text-slate-700">{C.restaurarAyuda}</p>
      <BotonArchivo variante="secundario" texto={C.elegirArchivo} onArchivo={(f) => { setArchivo(f); setError(''); setExito(''); }} />
      {archivo && <p className="font-semibold break-all">{C.archivoElegido(archivo.name)}</p>}
      {archivo && <Campo etiqueta={C.contrasena} tipo="password" valor={contrasena} onCambio={setContrasena} maximo={64} />}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {exito && <Aviso tipo="exito">{exito}</Aviso>}
      {archivo && <Boton icono="ok" disabled={ocupado || !contrasena} onClick={() => void restaurar()}>{C.restaurar}</Boton>}
    </>
  );
}

/** Recordatorio semanal para el dueño, en el Panel. */
export function RecordatorioDeCopia() {
  const { negocio, esDueno } = useSesion();
  const navegar = useNavigate();
  if (!esDueno || negocio.esEjemplo || !copiaVencida(negocio.creadoEn, ultimaCopia(negocio.id))) return null;
  return (
    <div className="flex flex-col gap-2">
      <Aviso tipo="alerta">{C.recordatorio}</Aviso>
      <Boton variante="secundario" icono="descargar" onClick={() => navegar('/copia')}>{C.hacerAhora}</Boton>
    </div>
  );
}
