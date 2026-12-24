import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProveedorDeSesion, useSesion } from './sesion/Sesion';
import { Compre, Gaste, MePagaron } from './ui/facil/Anotar';
import { Cerrar } from './ui/facil/Cerrar';
import { Inicio } from './ui/facil/Inicio';
import { Vender } from './ui/facil/Vender';
import { Cierre } from './ui/pantallas/Cierre';
import { Cierres, PantallaDeCierre } from './ui/pantallas/Cierres';
import { Compras, NuevaCompra } from './ui/pantallas/Compras';
import { ConfigNegocio, ConfigProductos, ConfigPuntos, ConfigTransferencia, ConfigUsuarios, Configuracion } from './ui/pantallas/Configuracion';
import { ClienteCredito, Credito } from './ui/pantallas/Credito';
import { Caja } from './ui/pantallas/Caja';
import { Celulares } from './ui/pantallas/Celulares';
import { Copia } from './ui/pantallas/Copia';
import { SuPlan } from './ui/pantallas/SuPlan';
import { Entrada } from './ui/pantallas/Entrada';
import { Gastos } from './ui/pantallas/Gastos';
import { Mas } from './ui/pantallas/Mas';
import { Panel } from './ui/pantallas/Panel';
import { Venta } from './ui/pantallas/Venta';
import { VentasDelDia } from './ui/pantallas/VentasDelDia';

function Rutas() {
  const { esDueno } = useSesion();
  return (
    <Routes>
      <Route path="/inicio" element={<Inicio />} />
      <Route path="/vender" element={<Vender />} />
      <Route path="/gaste" element={<Gaste />} />
      <Route path="/cerrar" element={<Cerrar />} />
      <Route path="/venta" element={<Venta />} />
      <Route path="/cierre" element={<Cierre />} />
      <Route path="/caja" element={<Caja />} />
      {esDueno ? (
        <>
          <Route path="/compre" element={<Compre />} />
          <Route path="/me-pagaron" element={<MePagaron />} />
          <Route path="/ventas-del-dia" element={<VentasDelDia />} />
          <Route path="/configuracion" element={<Configuracion />} />
          <Route path="/configuracion/negocio" element={<ConfigNegocio />} />
          <Route path="/configuracion/puntos" element={<ConfigPuntos />} />
          <Route path="/configuracion/productos" element={<ConfigProductos />} />
          <Route path="/configuracion/usuarios" element={<ConfigUsuarios />} />
          <Route path="/configuracion/transferencia" element={<ConfigTransferencia />} />
          <Route path="/panel" element={<Panel />} />
          <Route path="/mas" element={<Mas />} />
          <Route path="/celulares" element={<Celulares />} />
          <Route path="/copia" element={<Copia />} />
          <Route path="/plan" element={<SuPlan />} />
          <Route path="/compras" element={<Compras />} />
          <Route path="/compras/nueva" element={<NuevaCompra />} />
          <Route path="/gastos" element={<Gastos />} />
          <Route path="/credito" element={<Credito />} />
          <Route path="/credito/:id" element={<ClienteCredito />} />
          <Route path="/cierres" element={<Cierres />} />
          <Route path="/cierres/:id" element={<PantallaDeCierre />} />
        </>
      ) : (
        <>
          <Route path="/mi-dia" element={<VentasDelDia />} />
        </>
      )}
      <Route path="*" element={<Navigate to="/inicio" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <HashRouter>
      <ProveedorDeSesion entrada={(entrar) => <Entrada onEntrar={entrar} />}>
        <Rutas />
      </ProveedorDeSesion>
    </HashRouter>
  );
}
