import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { ESQUEMA_APP } from '../config';

/**
 * En la app instalada, un enlace cajaclara://unir/... (invitación) abre la pantalla para unirse.
 * Se cierra la sesión abierta, porque el celular va a conectarse a un negocio.
 */
const ATENDIDO = 'caja-clara.enlace-atendido';

export function iniciarEnlaces() {
  if (!Capacitor.isNativePlatform()) return;
  const abrir = (url?: string) => {
    const ruta = url?.match(new RegExp(`^${ESQUEMA_APP}://(unir/.+)$`))?.[1];
    // Cada enlace se atiende una sola vez, aunque la app se vuelva a cargar.
    if (!ruta || localStorage.getItem(ATENDIDO) === url) return;
    localStorage.setItem(ATENDIDO, url!);
    sessionStorage.clear();
    location.hash = `#/${ruta}`;
    location.reload();
  };
  void App.addListener('appUrlOpen', ({ url }) => abrir(url));
  void App.getLaunchUrl().then((r) => abrir(r?.url)).catch(() => undefined);
}
