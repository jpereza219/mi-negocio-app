import { Capacitor } from '@capacitor/core';

/** Lee un texto en voz alta con la voz del celular. Funciona sin internet y no envía nada. */
let lector: typeof import('@capacitor-community/text-to-speech') | undefined;

export const hayVoz = () => Capacitor.isNativePlatform() || (typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined');

/** "L 1,250.50" se dice "1250 lempiras con 50". */
export function paraDecir(texto: string): string {
  return texto.replace(/(-?)L\s?([\d,]+)(?:\.(\d{2}))?/g, (_, menos: string, enteros: string, cent?: string) => {
    const n = enteros.replace(/,/g, '');
    return `${menos ? 'menos ' : ''}${n} ${n === '1' ? 'lempira' : 'lempiras'}${cent && cent !== '00' ? ` con ${Number(cent)}` : ''}`;
  });
}

export async function callar() {
  try {
    if (Capacitor.isNativePlatform()) await lector?.TextToSpeech.stop();
    else speechSynthesis.cancel();
  } catch { /* sin voz: no pasa nada */ }
}

export async function decir(texto: string) {
  await callar();
  try {
    if (Capacitor.isNativePlatform()) {
      lector ??= await import('@capacitor-community/text-to-speech');
      // No todos los celulares traen la misma voz en español: se prueba la siguiente si falta.
      for (const lang of ['es-US', 'es-MX', 'es-ES']) {
        try { await lector.TextToSpeech.speak({ text: paraDecir(texto), lang, rate: 0.95 }); return; } catch { /* probar otra */ }
      }
    } else {
      const u = new SpeechSynthesisUtterance(paraDecir(texto));
      u.lang = 'es-US'; u.rate = 0.95;
      speechSynthesis.speak(u);
    }
  } catch { /* el celular no tiene voz en español: la pantalla sigue igual */ }
}
