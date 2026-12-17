import { Capacitor } from '@capacitor/core';
import { compartir } from './exportar';

/** Código de país de Honduras: un número de 8 cifras se completa con él. */
const CODIGO_PAIS = '504';

/** Número listo para WhatsApp (solo cifras, con código de país) o undefined si no parece un teléfono. */
export function telefonoParaWhatsApp(telefono?: string): string | undefined {
  const cifras = (telefono ?? '').replace(/\D/g, '');
  if (cifras.length === 8) return CODIGO_PAIS + cifras;
  if (cifras.length >= 10 && cifras.length <= 15) return cifras;
  return undefined;
}

export const enlaceWhatsApp = (telefono: string, texto: string) => `https://wa.me/${telefono}?text=${encodeURIComponent(texto)}`;

/**
 * Abre WhatsApp con el mensaje ya escrito para ese número. Sin número, abre la hoja de compartir
 * para que la persona elija el chat. El mensaje sale del celular; la app no lo envía a ningún servidor.
 */
export async function enviarPorWhatsApp(telefono: string | undefined, texto: string) {
  const numero = telefonoParaWhatsApp(telefono);
  if (!numero) return compartir(texto);
  const url = enlaceWhatsApp(numero, texto);
  // En la app instalada, abrir un enlace externo lo pasa a WhatsApp; en el navegador se abre en otra pestaña.
  if (Capacitor.isNativePlatform()) location.href = url;
  else window.open(url, '_blank', 'noopener');
  return 'compartido' as const;
}
