/** Vibración corta del celular, donde el navegador la permite. Da sensación de botón real. */
export function vibrar(patron: number | number[] = 12): void {
  try { navigator.vibrate?.(patron); } catch { /* sin vibración: no pasa nada */ }
}

/** Cada toque en un botón, enlace u opción vibra un instante. */
export function iniciarVibracion(): void {
  document.addEventListener('pointerdown', (e) => {
    const destino = e.target instanceof Element ? e.target.closest('button, a, label[for], summary, select') : null;
    if (destino && !(destino as HTMLButtonElement).disabled) vibrar(12);
  }, { passive: true });
}
