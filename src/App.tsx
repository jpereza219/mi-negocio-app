import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProveedorDeSesion, useSesion } from './sesion/Sesion';
import { Entrada } from './ui/pantallas/Entrada';
import { Venta } from './ui/pantallas/Venta';
import { VentasDelDia } from './ui/pantallas/VentasDelDia';

function Rutas() {
  const { esDueno } = useSesion();
  return (
    <Routes>
      <Route path="/venta" element={<Venta />} />
      {esDueno ? (
        <Route path="/ventas-del-dia" element={<VentasDelDia />} />
      ) : (
        <Route path="/mi-dia" element={<VentasDelDia />} />
      )}
      <Route path="*" element={<Navigate to="/venta" replace />} />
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
