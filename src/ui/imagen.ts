/** Tamaño máximo de una foto guardada: más grande no se podría enviar a los otros celulares. */
const MAX_FOTO = 350_000;

/**
 * Reduce una foto antes de guardarla: lado mayor de 1280 px y calidad media.
 * Una foto de cámara de varios megabytes queda en unos 200 KB y se sigue leyendo bien.
 * Si aun así pesa mucho, se reduce más. Falla si la imagen no se puede leer y pesa demasiado.
 */
export async function reducirImagen(archivo: Blob): Promise<Blob> {
  try {
    const imagen = await createImageBitmap(archivo);
    let mejor = archivo;
    for (const lado of [1280, 960, 720, 480]) {
      const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
      const lienzo = document.createElement('canvas');
      lienzo.width = Math.round(imagen.width * escala);
      lienzo.height = Math.round(imagen.height * escala);
      lienzo.getContext('2d')!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
      const reducida = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, 'image/jpeg', 0.72));
      if (reducida && reducida.size < mejor.size) mejor = reducida;
      if (mejor.size <= MAX_FOTO) return mejor;
    }
  } catch { /* no se pudo leer: solo sirve si ya es pequeña */ }
  if (archivo.size <= MAX_FOTO) return archivo;
  throw new Error('foto demasiado grande');
}
