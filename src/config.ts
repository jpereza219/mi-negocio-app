/** Nombre provisional de la app. Cambiarlo aquí lo cambia en toda la interfaz. */
export const NOMBRE_APP = 'Caja Clara';

/** Identificador de la app en Google Play y App Store. Provisional: no se puede cambiar después de publicar. Está también en capacitor.config.json, junto con el nombre. */
export const ID_APP = 'hn.cajaclara.app';

/** Versión de la app: la pone GitHub al construirla. Va en los comentarios para saber qué versión usa la persona. */
export const VERSION_APP = ((import.meta.env?.VITE_VERSION as string | undefined) || 'desarrollo').trim();

/** Correo de contacto público (está también en la política de privacidad). Recibe los comentarios de la app. */
export const CORREO_CONTACTO = 'honorconsultancyservices@gmail.com';

/** Dirección pública de la versión web. La usan los enlaces de invitación. */
export const URL_WEB = 'https://jpereza219.github.io/mi-negocio-app/';
/** APK de pruebas para Android (GitHub Releases). */
export const URL_APK = 'https://github.com/jpereza219/mi-negocio-app/releases/download/android-pruebas/mi-negocio.apk';
/** Esquema para abrir la app instalada desde un enlace: cajaclara://unir/... */
export const ESQUEMA_APP = 'cajaclara';

/**
 * Límites por plan, para cobrar más adelante. Sin número = sin límite (hoy la app es gratis).
 * negocios: negocios propios (sin contar los de ejemplo) en un celular.
 * vendedoresPorNegocio: vendedores activos en cada negocio.
 */
export const LIMITES: { negocios?: number; vendedoresPorNegocio?: number } = {};
