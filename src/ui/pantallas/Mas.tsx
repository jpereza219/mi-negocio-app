import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { CORREO_CONTACTO, VERSION_APP } from '../../config';
import { SelectorDeTema } from '../componentes/SelectorDeTema';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { AvisosDeCambios, Boton, CrearCodigo, Cuadro, Icono, Mosaico, Pantalla, verAyudaDeNuevo } from '../componentes';
import { leerModoVenta } from '../modoVenta';
import { EstadoDeConexion } from './Celulares';

export function Mas() {
  const { usuario, negocio, salir } = useSesion();
  const navegar = useNavigate();
  return (
    <Pantalla titulo={t.mas.titulo}>
      <AvisosDeCambios />
      {!negocio.recuperacion && !negocio.esEjemplo && <CrearCodigo usuario={usuario} negocio={negocio.nombre} tiene={false} />}
      <p className="font-semibold">{negocio.nombre}<br /><span className="font-normal text-slate-700">{t.mas.sesion(usuario.nombre, t.roles[usuario.rol])}</span></p>
      <Mosaico titulo={t.mas.grupoDinero}>
        <Cuadro icono="compra" texto={t.mas.compras} onClick={() => navegar('/compras')} />
        <Cuadro icono="gasto" texto={t.mas.gastos} onClick={() => navegar('/gastos')} />
        <Cuadro icono="efectivo" texto={t.caja.titulo} onClick={() => navegar('/caja')} />
        <Cuadro icono="dia" texto={t.mas.ventasDelDia} onClick={() => navegar('/ventas-del-dia')} />
        <Cuadro icono="cierre" texto={t.mas.cierres} onClick={() => navegar('/cierres')} />
      </Mosaico>
      <Mosaico titulo={t.mas.grupoAyuda}>
        {leerModoVenta() === 'una' && <Cuadro icono="info" texto={t.ayudaVenta.verDeNuevo} onClick={() => { verAyudaDeNuevo(usuario.id); navegar('/venta'); }} />}
        <Cuadro icono="editar" texto={t.mas.comentarios} onClick={() => {
          const aparato = `${Capacitor.getPlatform()} · ${navigator.userAgent.match(/Android [\d.]+|iPhone OS [\d_]+/)?.[0] ?? ''}`.trim();
          const tipo = negocio.giro ? t.asistente.giros[negocio.giro].nombre : '';
          location.href = `mailto:${CORREO_CONTACTO}?subject=${encodeURIComponent(t.mas.comentariosAsunto(VERSION_APP))}&body=${encodeURIComponent(t.mas.comentariosCuerpo(VERSION_APP, tipo, aparato))}`;
        }} />
        <Cuadro icono="archivo" texto={t.mas.privacidad} onClick={() => { location.href = `${import.meta.env.BASE_URL}privacidad.html`; }} />
      </Mosaico>
      <button type="button" onClick={() => navegar('/configuracion')}
        className="relieve min-h-16 px-4 py-2 rounded-2xl border-2 border-slate-400 bg-superficie flex items-center gap-3 text-left active:bg-slate-100">
        <Icono nombre="config" className="size-8 text-enlace" />
        <span className="flex-1 min-w-0"><b className="block">{t.mas.irAConfigurar}</b><span className="block text-sm text-slate-700">{t.mas.irAConfigurarAyuda}</span></span>
        <Icono nombre="siguiente" />
      </button>
      <EstadoDeConexion />
      <SelectorDeTema />
      <Boton variante="secundario" icono="salir" onClick={salir}>{t.mas.salir}</Boton>
      <p className="text-center text-sm text-slate-600">{t.app} · {t.mas.version(VERSION_APP)}</p>
    </Pantalla>
  );
}
