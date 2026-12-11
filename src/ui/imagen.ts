/**
 * Reduce una foto antes de guardarla: lado mayor de 1280 px y calidad media.
 * Una foto de cámara de varios megabytes queda en unos 200 KB y se sigue leyendo bien.
 * Si el navegador no puede, se guarda la foto original.
 */
export async function reducirImagen(archivo: Blob, lado = 1280): Promise<Blob> {
  try {
    const imagen = await createImageBitmap(archivo);
    const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    lienzo.getContext('2d')!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    const reducida = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, 'image/jpeg', 0.72));
    return reducida && reducida.size < archivo.size ? reducida : archivo;
  } catch {
    return archivo;
  }
}
