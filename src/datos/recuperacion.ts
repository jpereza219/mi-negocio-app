import { aBase64 } from '../sinc/cifrado';

/**
 * Código de recuperación del dueño: 12 letras y números sin los que se confunden (0/O, 1/I/L).
 * Se muestra una sola vez. En el celular solo se guarda una huella (PBKDF2), de la que no se puede sacar el código.
 */
const LETRAS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function nuevoCodigoDeRecuperacion(): string {
  const azar = crypto.getRandomValues(new Uint8Array(12));
  const c = [...azar].map((b) => LETRAS[b % LETRAS.length]).join('');
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
}

/** Quita espacios y guiones y pasa a mayúsculas; confunde O con 0 e I/L con 1 a favor de la persona. */
export const normalizarCodigo = (codigo: string) =>
  codigo.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');

export async function huellaDeCodigo(codigo: string, negocioId: string): Promise<string> {
  const llave = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalizarCodigo(codigo)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(`caja-clara:${negocioId}`), iterations: 150_000 }, llave, 256,
  );
  return aBase64(new Uint8Array(bits));
}
