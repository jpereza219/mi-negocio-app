import { useState } from 'react';
import { nuevoCodigoDelNegocio, repo } from '../../datos';
import type { Usuario } from '../../dominio/tipos';
import { t } from '../../textos/es';
import { compartir } from '../exportar';
import { mensajeDeError } from '../formato';
import { Aviso, Boton } from './base';
import { Dialogo } from './Dialogo';

/** Muestra el código de recuperación una sola vez, con la opción de enviarlo a WhatsApp. */
export function MostrarCodigo({ codigo, negocio, onListo }: { codigo: string; negocio: string; onListo: () => void }) {
  const [enviado, setEnviado] = useState('');
  return (
    <Dialogo titulo={t.recuperacion.titulo} onCerrar={onListo}>
      <p>{t.recuperacion.explicacion}</p>
      <p className="text-center text-2xl font-mono font-bold tracking-widest bg-superficie border-2 border-blue-700 rounded-xl py-4 select-all">{codigo}</p>
      <Boton variante="secundario" icono="compartir" onClick={async () => {
        const r = await compartir(t.recuperacion.mensaje(negocio, codigo));
        if (r === 'copiado') setEnviado(t.recuperacion.copiado);
      }}>{t.recuperacion.enviarme}</Boton>
      {enviado && <Aviso tipo="exito">{enviado}</Aviso>}
      <Boton icono="ok" onClick={onListo}>{t.recuperacion.yaLoGuarde}</Boton>
    </Dialogo>
  );
}

/** Crea un código nuevo (dueño). Si el negocio no tiene ninguno, lo muestra como aviso. */
export function CrearCodigo({ usuario, negocio, tiene }: { usuario: Usuario; negocio: string; tiene: boolean }) {
  const [codigo, setCodigo] = useState<string>();
  const [error, setError] = useState('');
  const crear = async () => {
    try { setCodigo(await nuevoCodigoDelNegocio(repo, usuario)); } catch (e) { setError(mensajeDeError(e)); }
  };
  return (
    <>
      {!tiene && <Aviso tipo="alerta">{t.recuperacion.sinCodigo}</Aviso>}
      <Boton variante={tiene ? 'secundario' : 'primario'} icono="llave" onClick={() => void crear()}>
        {tiene ? t.recuperacion.crearNuevo : t.recuperacion.crear}
      </Boton>
      {tiene && <p className="text-sm text-slate-700 -mt-2">{t.recuperacion.nuevoAyuda}</p>}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {codigo && <MostrarCodigo codigo={codigo} negocio={negocio} onListo={() => setCodigo(undefined)} />}
    </>
  );
}
