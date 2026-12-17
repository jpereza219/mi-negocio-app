import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { CORREO_CONTACTO, VERSION_APP } from '../../config';
import { SelectorDeTema } from '../componentes/SelectorDeTema';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { AvisosDeCambios, Boton, CrearCodigo, ElementoLista, Pantalla, verAyudaDeNuevo } from '../componentes';
import { EstadoDeConexion } from './Celulares';

export function Mas() {
  const { usuario, negocio, salir } = useSesion();
  const navegar = useNavigate();
  return (
    <Pantalla titulo={t.mas.titulo}>
      <AvisosDeCambios />
      {!negocio.recuperacion && !negocio.esEjemplo && <CrearCodigo usuario={usuario} negocio={negocio.nombre} tiene={false} />}
      <p className="font-semibold">{negocio.nombre}<br /><span className="font-normal text-slate-700">{t.mas.sesion(usuario.nombre, t.roles[usuario.rol])}</span></p>
      <ElementoLista icono="compra" titulo={t.mas.compras} onClick={() => navegar('/compras')} />
      <ElementoLista icono="gasto" titulo={t.mas.gastos} onClick={() => navegar('/gastos')} />
      <ElementoLista icono="efectivo" titulo={t.caja.titulo} onClick={() => navegar('/caja')} />
      <ElementoLista icono="cierre" titulo={t.mas.cierres} onClick={() => navegar('/cierres')} />
      <ElementoLista icono="info" titulo={t.ayudaVenta.verDeNuevo} onClick={() => { verAyudaDeNuevo(usuario.id); navegar('/venta'); }} />
      <ElementoLista icono="dia" titulo={t.mas.ventasDelDia} onClick={() => navegar('/ventas-del-dia')} />
      <ElementoLista icono="config" titulo={t.mas.configuracion} onClick={() => navegar('/configuracion')} />
      <ElementoLista icono="celular" titulo={t.celulares.titulo} onClick={() => navegar('/celulares')} />
      <ElementoLista icono="descargar" titulo={t.copia.titulo} onClick={() => navegar('/copia')} />
      <ElementoLista icono="etiqueta" titulo={t.plan.entrada} detalle={t.plan.entradaAyuda} onClick={() => navegar('/plan')} />
      <ElementoLista icono="archivo" titulo={t.mas.privacidad} onClick={() => { location.href = `${import.meta.env.BASE_URL}privacidad.html`; }} />
      <ElementoLista icono="info" titulo={t.mas.comentarios} detalle={t.mas.comentariosAyuda} onClick={() => {
        const aparato = `${Capacitor.getPlatform()} · ${navigator.userAgent.match(/Android [\d.]+|iPhone OS [\d_]+/)?.[0] ?? ''}`.trim();
        const tipo = negocio.giro ? t.asistente.giros[negocio.giro].nombre : '';
        location.href = `mailto:${CORREO_CONTACTO}?subject=${encodeURIComponent(t.mas.comentariosAsunto(VERSION_APP))}&body=${encodeURIComponent(t.mas.comentariosCuerpo(VERSION_APP, tipo, aparato))}`;
      }} />
      <EstadoDeConexion />
      <SelectorDeTema />
      <Boton variante="secundario" icono="salir" onClick={salir}>{t.mas.salir}</Boton>
      <p className="text-center text-sm text-slate-600">{t.app} · {t.mas.version(VERSION_APP)}</p>
    </Pantalla>
  );
}
