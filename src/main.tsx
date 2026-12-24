import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { iniciarConexion } from './sinc/automatico';
import { iniciarAtras } from './ui/atras';
import { iniciarEnlaces } from './ui/enlaces';
import { iniciarEspacio } from './ui/espacio';
import { iniciarTema } from './ui/tema';
import { iniciarVibracion } from './ui/vibrar';

iniciarTema();
iniciarVibracion();
iniciarConexion();
iniciarEnlaces();
iniciarAtras();

iniciarEspacio();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
