# Publicar Caja Clara en Google Play

## Lo que ya está listo

- Identificador de la app: `hn.cajaclara.app` (no se puede cambiar después de publicar).
- Textos de la ficha, respuestas para los formularios y mensaje para las personas de prueba: `docs/tienda.md`.
- Ícono, portada y capturas: carpeta `docs/tienda/`.
- Política de privacidad: https://jpereza219.github.io/mi-negocio-app/privacidad.html
- Paquete para la tienda (AAB): lo arma GitHub en cada cambio a `main`, firmado con la llave de subida, si los secretos de abajo existen.

## 1. Guardar la llave de subida en GitHub (una sola vez)

La llave de subida y su contraseña están en el archivo `firma-google-play.txt`, que se entregó aparte y **no** está en el repositorio.

1. En GitHub, abra el repositorio → **Settings** → **Secrets and variables** → **Actions**.
2. Toque **New repository secret** y cree los tres secretos del archivo, con el nombre y el valor exactos:
   - `FIRMA_ALIAS`
   - `FIRMA_CLAVE`
   - `FIRMA_LLAVE` (el bloque largo, completo)
3. Guarde el archivo y `caja-clara-subida.jks` en un lugar seguro y privado. No los suba al repositorio, que es público.

## 2. Descargar el paquete

Después del siguiente cambio en `main` (o con **Actions** → **App de Android** → **Run workflow**):

1. **Actions** → la última ejecución de **App de Android**.
2. Abajo, en **Artifacts**, descargue `caja-clara-google-play`. Adentro está `caja-clara-<número>.aab`.

## 3. En la consola de Google Play

1. Cree la cuenta de desarrollador (pago único de 25 dólares) en https://play.google.com/console.
2. **Crear app**: nombre "Caja Clara", idioma español, app gratis.
3. Acepte **Play App Signing** (Google guarda la llave final; la nuestra es solo de subida).
4. **Prueba cerrada**: suba el `.aab`, agregue a las 12 personas de prueba por correo y déjela 14 días. Google lo exige a las cuentas personales nuevas antes de publicar.
5. Complete la ficha con `docs/tienda.md`, las capturas y la política de privacidad.
6. **Seguridad de los datos**: la app no recoge datos para nosotros. Los datos del negocio se guardan en el celular y viajan cifrados de extremo a extremo entre los celulares del negocio.

Cada versión nueva lleva un número mayor (el número de la construcción de GitHub), así que Google la acepta como actualización.
