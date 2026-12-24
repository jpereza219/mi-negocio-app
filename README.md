# Caja Clara

Prototipo de una app de gestión para micronegocios: reventa de combustible por litro, pipas de agua, cilindros de gas, pulperías y similares. Sirve para registrar ventas y compras, cerrar la caja cada día y saber cuánto se ganó. Se instala en el celular desde un enlace y funciona sin internet.

El nombre de la app es "Caja Clara" (antes "Mi Negocio"). Está en `src/config.ts`, `capacitor.config.json` y `android/app/src/main/res/values/strings.xml`. El identificador de la app es `hn.cajaclara.app`. El nombre del repositorio y las direcciones siguen siendo los de antes.

- Ficha de Google Play: [`docs/tienda.md`](docs/tienda.md)
- Publicar en Google Play: [`docs/google-play.md`](docs/google-play.md)
- Política de privacidad: [`public/privacidad.html`](public/privacidad.html)

- Concepto del producto: [`docs/concepto.md`](docs/concepto.md)
- Decisiones técnicas y pendientes: [`docs/decisiones.md`](docs/decisiones.md)

## Qué incluye

| Módulo | Quién lo usa | Qué hace |
| --- | --- | --- |
| Inicio | Vendedor y dueño | Lo vendido hoy, lo que debe haber en la caja y botones grandes: Vendí, Gasté, Compré, Me pagaron, Cerrar el día. Una pregunta por pantalla, que se puede escuchar |
| Registrar venta | Vendedor y dueño | Por cantidad o por monto; uno o varios productos; búsqueda por nombre o código; nunca más de lo que hay en inventario |
| Compras y gastos | Dueño (el vendedor, gastos de su caja) | Suma al inventario y recalcula el costo por unidad; gastos aparte |
| Cierre del día | Vendedor y dueño | Dinero esperado contra dinero contado; medición opcional del inventario |
| Ventas a crédito | Dueño | Clientes con saldo pendiente, abonos e historial |
| Panel | Dueño | Ventas, ganancia, gastos, inventario, cierres; filtro por producto; informe en PDF; compartir y exportar a CSV |
| Configuración | Dueño | Tipo de negocio, puntos de venta, productos con ícono, precios, usuarios y PIN |

La app **no procesa pagos, no recibe dinero y no guarda datos de tarjetas**. Los pagos con tarjeta o transferencia solo se registran.

## Probarla con datos de ejemplo

En la primera pantalla (o en Más → Configurar el negocio) toque **Cargar datos de ejemplo**. Se crean seis negocios con 30 días de movimientos:

- **Agua Los Pinos**: dos pipas, agua por barril y por viaje.
- **Combustible La Esperanza**: un punto fijo, gasolina súper, regular y diésel.
- **Mototaxis El Sitio**: dos mototaxis; los viajes son servicios, sin inventario.
- **Perfumería Aroma**: perfumes por frasco, ventas con varios productos.
- **Repuestos El Motor**: 20 repuestos de carro con código, más mano de obra.
- **MotoRepuestos Don Beto**: repuestos de moto, más servicios de taller.

El PIN de todos los usuarios de ejemplo es **1234**.

## Cómo correrla en la computadora

Requiere Node.js 22 o más reciente.

```bash
npm install
npm run dev        # abre la app en http://localhost:5173/mi-negocio-app/
npm test           # corre las pruebas
npm run build      # revisa los tipos y genera la carpeta dist/
npm run preview    # sirve dist/ para probar la versión instalable
```

## Cómo desplegarla

El despliegue es automático con GitHub Actions y GitHub Pages.

1. En GitHub, abra **Settings → Pages** y en **Source** elija **GitHub Actions**. Se hace una sola vez. (En un repositorio privado, Pages requiere un plan de pago de GitHub.)
2. Cada cambio que llega a la rama `main` corre las pruebas, construye la app y la publica (`.github/workflows/desplegar.yml`).
3. El enlace público queda en `https://<usuario>.github.io/mi-negocio-app/`.

Si cambia el nombre del repositorio, cambie también `BASE` en `vite.config.ts`.

## Cómo instalarla en el celular (Android)

1. Abra el enlace público en Chrome.
2. Toque el menú de tres puntos y luego **Agregar a pantalla principal** o **Instalar app**.
3. Abra la app desde el ícono. Después de la primera vez, funciona sin internet.

Los datos se guardan solo en ese celular. Si se borran los datos de Chrome o se desinstala la app, se pierden. El respaldo en la nube queda para la siguiente versión.

## Estructura del código

```
src/
  config.ts        nombre de la app
  textos/es.ts     todo el texto de la interfaz
  dominio/         cálculos (funciones puras) y sus pruebas
  datos/           repositorio (interfaz), Dexie, operaciones y datos de ejemplo
  pagos/           interfaz ProveedorDePago, sin implementar
  sesion/          usuario activo y permisos
  ui/              componentes y pantallas
```

## Varios celulares

Los vendedores pueden usar su propio celular. Los cambios viajan cifrados de extremo a extremo por un servidor puente que no puede leerlos y los borra a los 7 días. Los costos no llegan al celular del vendedor, y el dueño puede quitarle el acceso a un celular. El servidor está en la carpeta [`puente/`](puente/README.md), con los pasos para publicarlo. El detalle está en `docs/decisiones.md`.

## App para Android

La misma app se empaqueta con Capacitor (carpeta `android/`). Cada cambio en `main` construye un APK de pruebas y lo deja siempre en el mismo enlace:

https://github.com/jpereza219/mi-negocio-app/releases/download/android-pruebas/mi-negocio.apk

Para construirla en una computadora con Android Studio: `npm run build:app` y luego abrir la carpeta `android/`.
