import { useSyncExternalStore } from 'react';

/**
 * Espacio en el celular. Con poco espacio la app sigue registrando todo,
 * pero no guarda fotos nuevas (son lo único que pesa) hasta que se libere espacio.
 */
const POCO = 150 * 1024 * 1024; // menos de 150 MB libres para la app
const CADA = 10 * 60 * 1000;

let bajo = false;
let sinEspacio = false;
const avisar = new Set<() => void>();
const cambiar = (b: boolean, s = sinEspacio) => {
  if (b === bajo && s === sinEspacio) return;
  bajo = b; sinEspacio = s;
  avisar.forEach((f) => f());
};

/** ¿Este error es porque el celular se quedó sin espacio? */
export function esFaltaDeEspacio(e: unknown): boolean {
  const nombres = [e, (e as { inner?: unknown })?.inner].map((x) => (x as { name?: string })?.name ?? '');
  const texto = String((e as { message?: string })?.message ?? '');
  const es = nombres.some((n) => /Quota/i.test(n)) || /quota|no space|disk is full/i.test(texto);
  if (es) cambiar(true, true);
  return es;
}

export async function revisarEspacio(): Promise<void> {
  try {
    const { quota, usage } = await navigator.storage.estimate();
    if (quota === undefined) return;
    const libre = quota - (usage ?? 0);
    cambiar(libre < POCO, libre < POCO ? sinEspacio : false);
  } catch { /* El navegador no lo permite: se sigue sin aviso. */ }
}

/** Al abrir la app: pide que no se borren los datos y revisa el espacio cada cierto tiempo. */
export function iniciarEspacio() {
  // En la versión web, el navegador puede borrar datos cuando le falta espacio; así lo evita.
  navigator.storage?.persist?.().catch(() => undefined);
  if (!navigator.storage?.estimate) return;
  void revisarEspacio();
  setInterval(() => void revisarEspacio(), CADA);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void revisarEspacio(); });
}

/** Para fingir poco espacio en las pruebas y en el recorrido de pantallas. */
export function fijarEspacioBajo(b: boolean) { cambiar(b, false); }

const suscribir = (f: () => void) => { avisar.add(f); return () => avisar.delete(f); };
/** true si queda poco espacio: no se guardan fotos nuevas. */
export const useEspacioBajo = () => useSyncExternalStore(suscribir, () => bajo);
let foto = { bajo, sinEspacio };
const estado = () => (foto.bajo === bajo && foto.sinEspacio === sinEspacio ? foto : (foto = { bajo, sinEspacio }));
/** Estado completo: sinEspacio = algo ya no se pudo guardar. */
export const useEspacio = () => useSyncExternalStore(suscribir, estado);
