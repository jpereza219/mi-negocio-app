import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/** Botón "atrás" de Android: cierra la ventana abierta, si no regresa a la pantalla anterior y desde el inicio sale de la app. */
export function iniciarAtras() {
  if (!Capacitor.isNativePlatform()) return;
  void App.addListener('backButton', () => {
    if (document.querySelector('[role="dialog"]')) return void document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    if (['', '#/', '#/inicio'].includes(location.hash)) return void App.minimizeApp();
    history.back();
  });
}
