import { useNavigate } from 'react-router-dom';
import { SelectorDeTema } from '../componentes/SelectorDeTema';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { AvisosDeCambios, Boton, ElementoLista, Pantalla } from '../componentes';
import { EstadoDeConexion } from './Celulares';

export function Mas() {
  const { usuario, negocio, salir } = useSesion();
  const navegar = useNavigate();
  return (
    <Pantalla titulo={t.mas.titulo}>
      <AvisosDeCambios />
      <p className="font-semibold">{negocio.nombre}<br /><span className="font-normal text-slate-700">{t.mas.sesion(usuario.nombre, t.roles[usuario.rol])}</span></p>
      <ElementoLista icono="compra" titulo={t.mas.compras} onClick={() => navegar('/compras')} />
      <ElementoLista icono="gasto" titulo={t.mas.gastos} onClick={() => navegar('/gastos')} />
      <ElementoLista icono="cierre" titulo={t.mas.cierres} onClick={() => navegar('/cierres')} />
      <ElementoLista icono="dia" titulo={t.mas.ventasDelDia} onClick={() => navegar('/ventas-del-dia')} />
      <ElementoLista icono="config" titulo={t.mas.configuracion} onClick={() => navegar('/configuracion')} />
      <ElementoLista icono="celular" titulo={t.celulares.titulo} onClick={() => navegar('/celulares')} />
      <ElementoLista icono="archivo" titulo={t.mas.privacidad} onClick={() => { location.href = `${import.meta.env.BASE_URL}privacidad.html`; }} />
      <EstadoDeConexion />
      <SelectorDeTema />
      <Boton variante="secundario" icono="salir" onClick={salir}>{t.mas.salir}</Boton>
    </Pantalla>
  );
}
