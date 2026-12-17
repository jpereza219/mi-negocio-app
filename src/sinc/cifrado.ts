/**
 * Cifrado de extremo a extremo. La llave nace en el celular del dueño y solo viaja dentro
 * del código de invitación. El servidor puente recibe texto cifrado y nunca ve la llave.
 * AES-GCM de 256 bits; el contenido se comprime (gzip) antes de cifrar.
 */
const texto = new TextEncoder();

export function aBase64(bytes: Uint8Array, url = false): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const b = btoa(s);
  return url ? b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b;
}
export function deBase64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes;
}

/** Llave nueva: 32 bytes al azar, en 43 letras y números. Es también el código de invitación. */
export const nuevaLlave = (): string => aBase64(crypto.getRandomValues(new Uint8Array(32)), true);
export const llaveValida = (llave: string): boolean => /^[A-Za-z0-9_-]{43}$/.test(llave);

/** Nombre del buzón en el servidor. Sale de la llave, pero con él no se puede obtener la llave. */
export async function canalDe(llave: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', texto.encode(`canal:${llave}`)));
  return [...h.subarray(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const importar = (llave: string) => crypto.subtle.importKey('raw', deBase64(llave), 'AES-GCM', false, ['encrypt', 'decrypt']);
const pasar = async (bytes: Uint8Array<ArrayBuffer>, filtro: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(filtro)).arrayBuffer());

export async function cifrar(llave: string, objeto: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plano = await pasar(texto.encode(JSON.stringify(objeto)), new CompressionStream('gzip'));
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await importar(llave), plano));
  const todo = new Uint8Array(12 + cifrado.length);
  todo.set(iv); todo.set(cifrado, 12);
  return aBase64(todo);
}

/** Lanza un error si la llave no es la correcta o el mensaje fue alterado. */
export async function descifrar(llave: string, mensaje: string): Promise<unknown> {
  const todo = deBase64(mensaje);
  const plano = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: todo.subarray(0, 12) }, await importar(llave), todo.subarray(12)));
  return JSON.parse(new TextDecoder().decode(await pasar(plano, new DecompressionStream('gzip'))));
}

/**
 * Cada celular tiene su propio par de llaves (ECDH P-256). La pública se comparte con los demás celulares del negocio;
 * la privada nunca sale del celular. Con ellas dos celulares obtienen una llave que solo ellos conocen:
 * así el dueño puede enviar una llave nueva a cada celular sin que la lea el celular al que le quitó el acceso.
 */
export async function nuevoParDeLlaves(): Promise<{ privada: JsonWebKey; publica: string }> {
  const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  return {
    privada: await crypto.subtle.exportKey('jwk', par.privateKey),
    publica: aBase64(new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)), true),
  };
}

/** Llave entre dos celulares: la misma con (mi privada, su pública) que con (su privada, mi pública). */
export async function llaveEntre(privada: JsonWebKey, publica: string): Promise<string> {
  const mia = await crypto.subtle.importKey('jwk', privada, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
  const suya = await crypto.subtle.importKey('raw', deBase64(publica), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: suya }, mia, 256));
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array([...texto.encode('caja-clara:entre:'), ...bits])));
  return aBase64(h, true);
}

/** Firma corta con una llave (HMAC-SHA256). Prueba que quien la hizo tenía la llave. */
export async function firmar(llave: string, contenido: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', deBase64(llave), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return aBase64(new Uint8Array(await crypto.subtle.sign('HMAC', k, texto.encode(contenido))), true);
}
