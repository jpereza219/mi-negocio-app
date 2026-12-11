import { useEffect, useState } from 'react';

/** Apariencia: seguir al celular, o forzar el modo claro o el oscuro. */
export type Tema = 'auto' | 'claro' | 'oscuro';
const CLAVE = 'mi-negocio.tema';
const sistema = () => window.matchMedia('(prefers-color-scheme: dark)');

export function temaGuardado(): Tema {
  const v = localStorage.getItem(CLAVE);
  return v === 'claro' || v === 'oscuro' ? v : 'auto';
}

export function aplicarTema(tema: Tema = temaGuardado()) {
  const oscuro = tema === 'oscuro' || (tema === 'auto' && sistema().matches);
  document.documentElement.classList.toggle('oscuro', oscuro);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', oscuro ? '#0b1120' : '#1d4ed8');
}

/** Se llama una vez al abrir la app. En "auto", cambia cuando cambia el celular. */
export function iniciarTema() {
  aplicarTema();
  sistema().addEventListener('change', () => aplicarTema());
}

export function useTema(): [Tema, (t: Tema) => void] {
  const [tema, setTema] = useState<Tema>(temaGuardado);
  useEffect(() => { localStorage.setItem(CLAVE, tema); aplicarTema(tema); }, [tema]);
  return [tema, setTema];
}
