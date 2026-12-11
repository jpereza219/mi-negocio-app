import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { iniciarConexion } from './sinc/automatico';
import { iniciarTema } from './ui/tema';
import { iniciarVibracion } from './ui/vibrar';

iniciarTema();
iniciarVibracion();
iniciarConexion();

// Pide al navegador que no borre los datos guardados en el celular.
void navigator.storage?.persist?.();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
