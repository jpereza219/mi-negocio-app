# Decisiones técnicas y pendientes

## Decisiones tomadas en el prototipo

### Alcance
- El prototipo es una PWA (React, TypeScript, Vite, Tailwind) con datos en el navegador, como propone el concepto para validar antes de hacer la app nativa.
- Tono de la interfaz: trato de "usted", neutral, "Ventas a crédito" y "Diferencia". Se siguió la sección de tono del concepto y no las frases con voseo o "fiado" que aparecen en otras partes del mismo documento.
- Del concepto se incluyeron cuatro cosas que el prompt no pedía: foto del recibo en compras, foto del comprobante en transferencia o tarjeta, ganancia estimada por compra y cliente opcional en cualquier venta.
- El vendedor solo registra ventas, anula antes del cierre y hace el cierre de su punto. Los abonos los registra el dueño, indicando el punto cuya caja recibe el dinero. **Revisar con usuarios:** si los choferes cobran abonos en la calle, conviene permitirlo al vendedor.

### Números
- Montos en centavos enteros. Cantidades en milésimas enteras (3 decimales).
- El costo por unidad se guarda con 4 decimales de lempira (entero en diezmilésimas) para que el promedio no acumule error. En pantalla se muestra redondeado al centavo.
- Venta por cantidad: el total se redondea al centavo. Venta por monto: la cantidad se redondea a la milésima y el total guardado es exactamente el monto escrito.
- Cada venta guarda el precio y el costo por unidad vigentes en ese momento. Una compra posterior no cambia las ganancias pasadas.
- La "ganancia estimada de una compra" es una estimación: lo comprado, vendido al precio del día de la compra, menos su costo. Con costo promedio no existe una ganancia exacta por lote.
- La semana va de lunes a domingo.

### Reglas
- Nada se borra. Una venta se anula (antes del cierre, con motivo) o se corrige con un ajuste (después del cierre, solo el dueño). El repositorio no tiene operación de borrado.
- Después del cierre de un punto en un día, ese punto ya no acepta ventas, anulaciones, abonos en efectivo ni gastos de caja con esa fecha.
- El inventario esperado en el cierre es el inventario que lleva la app en ese momento. Al aceptar una diferencia, el dueño genera un ajuste y el inventario queda en lo medido.
- La alerta de inventario compara la diferencia contra el porcentaje permitido sobre el inventario esperado.
- Inventario insuficiente: "avisar" muestra una alerta en el resumen y deja vender (el inventario puede quedar negativo); "bloquear" no deja vender.
- Unidades: cada producto tiene una unidad base y, si se desea, otras unidades con su equivalencia (1 barril = 208.198 litros, 1 viaje = 50 barriles). Se puede comprar y vender en cualquiera; todo se guarda en la unidad base. En los datos de ejemplo el barril de combustible es de 55 galones.

### Datos
- La capa de datos está detrás de la interfaz `Repositorio` (`src/datos/repositorio.ts`): `negocios`, `obtener`, `listar` y `guardar` (un lote, todo o nada). Las pantallas no conocen Dexie.
- Las reglas viven en `src/datos/operaciones/` (registrar venta, compra, cierre…) y usan las funciones puras de `src/dominio/`.
- Las pantallas se actualizan solas con `useConsulta` (envuelve `useLiveQuery` de Dexie). Es el único punto, junto con `src/datos/index.ts`, que hay que cambiar al conectar otra fuente de datos.
- Cada registro lleva id (UUID generado en el celular), negocio, punto, usuario y fecha de creación.
- Las fotos se guardan como archivos dentro de IndexedDB.
- Un mismo celular puede tener varios negocios (así funcionan los dos de ejemplo).

### Acceso
- Selector de usuario y PIN de 4 dígitos. El PIN se guarda sin cifrar en el celular: sirve para separar turnos, no es seguridad real. La sesión termina al cerrar la app.
- Los permisos del vendedor se aplican en dos lugares: las rutas (no existen para él) y las operaciones (rechazan la acción).

### Interfaz
- Modo claro y modo oscuro. Por defecto la app sigue al celular; también se puede elegir a mano en "Apariencia" (pantalla de entrada, "Más" y "Mi día"). El modo oscuro cambia los valores de la paleta en `src/index.css`, no las clases de cada pantalla.
- Rutas con `#` para que funcionen en GitHub Pages y sin conexión.
- Sin librería de íconos ni de gráficos: SVG propios. El gráfico de ventas por día tiene una tabla con los mismos datos.
- Dependencias: react, react-dom, react-router-dom, dexie, dexie-react-hooks; para desarrollo: vite, typescript, tailwindcss, vite-plugin-pwa, vitest, fake-indexeddb.

### Pagos
- "Sin contacto" es una forma de pago propia para registrar cobros hechos acercando la tarjeta o el celular con la app del banco (TapiYa, HIT). Lleva referencia y foto opcionales, y sale separada en el cierre, el panel y el CSV. La app no cobra: el cobro sin contacto dentro de la app es el nivel 3 del concepto y depende de que un banco ofrezca esa tecnología a terceros.
- La app solo registra. `src/pagos/ProveedorDePago.ts` define `crearCobro(monto, descripcion)` con una implementación vacía y las reglas para integrar una pasarela con la cuenta de cada comerciante.

## Pendiente para la versión con nube

1. **Supabase**: implementar `Repositorio` contra Postgres, con reglas de acceso por fila para separar negocios y roles. Las operaciones que leen y luego escriben (venta, compra, cierre) deben pasar a funciones del servidor o a una cola local que el servidor aplica en orden.
2. **Sincronización**: cola local de movimientos con el id generado en el celular, para no duplicar al reconectar; aviso de "ventas sin respaldar". El inventario y el costo deben recalcularse en el servidor cuando dos celulares venden del mismo punto.
3. **Cuentas reales**: alta del vendedor con su número de celular, PIN verificado en el servidor, bloqueo tras varios intentos.
4. **Respaldo**: hoy los datos viven solo en el celular. Hasta que haya nube, considerar exportar e importar un archivo de respaldo.
5. **Fotos**: reducir su tamaño antes de guardarlas y subirlas a un almacenamiento de archivos.
6. **Pagos nivel 2**: implementar `ProveedorDePago` (PixelPay como primer candidato) con una función en la nube, después de la consulta legal que pide el concepto.
7. **Recordatorios**: aviso de cierre pendiente y resumen diario automático por WhatsApp.
8. **App nativa**: el concepto propone React Native con SQLite. `src/dominio/` y los textos se pueden reutilizar tal cual.
9. **Planes de cobro** (gratis, negocio, flota): no hay límites en el prototipo.
10. **Preguntas abiertas del concepto** que afectan el diseño: cómo se mide el inventario en la práctica y si el vendedor usa su propio celular.

## Experiencia de uso (segunda ronda, tras probar en un celular)

- **Asistente de inicio.** La primera vez se crea el negocio con seis pasos cortos: qué vende, datos del negocio y PIN, puntos de venta, productos con precio e inventario de hoy, vendedores y un resumen. Elegir el tipo de negocio deja llenos los productos y el punto más comunes.
- **Formulario en archivo.** Los mismos datos se pueden cargar desde un CSV que se descarga en la app y se llena en una hoja de cálculo. Acepta coma o punto y coma, coma decimal y columnas en otro orden. Si hay errores, indica la fila y no crea nada. Antes de crear el negocio siempre se muestra el resumen.
- **Inventario de hoy.** Entra como una primera compra en el primer punto de venta, para que el costo por unidad quede calculado desde el inicio.
- **Escribir menos.** Proveedores y conceptos de gasto usados antes aparecen como botones debajo del campo, primero los más usados. Al elegir un concepto se propone su último monto. En compras hay un botón para repetir la última compra del producto.
- **Valores rápidos en la venta.** Cuatro botones con los montos o cantidades que más se repiten en los últimos 30 días del producto (deben repetirse al menos dos veces y ser medios o enteros); si no hay historial, se usan valores fijos.
- **Sensación al tocar.** Los botones tienen relieve y se hunden al tocarlos, el celular vibra un instante donde el navegador lo permite (Android; el iPhone no lo permite) y las ventanas entran con una animación corta, que se apaga si el celular pide menos movimiento.
- **Foto.** Dos botones: "Tomar foto" abre la cámara y "Elegir imagen" abre la galería.
- **Fallo corregido.** En las ventanas emergentes el foco volvía a la ventana en cada letra y el teclado del celular se cerraba. Las pruebas en navegador ahora escriben letra por letra en cada campo.

## Varios celulares: conexión cifrada (tercera ronda)

Requisito del dueño del proyecto: los datos viven en los celulares del negocio y nadie más los puede consultar. Por eso se descartó el servidor central que lee los datos (Supabase) como siguiente paso.

- **Cómo funciona.** El dueño activa "Conectar otros celulares". Su celular crea una llave al azar (AES-GCM de 256 bits) y sube una copia cifrada del negocio. El enlace de invitación lleva la llave. El celular del vendedor baja la copia y desde ahí los dos envían y reciben cambios solos: al guardar, al volver la red, al abrir la app y cada medio minuto.
- **Servidor puente.** Solo guarda texto cifrado por 7 días y lo entrega en orden (carpeta `puente/`, Cloudflare Workers + D1). No tiene la llave. El nombre del buzón sale de la llave, pero no la revela.
- **Sin internet.** Los cambios quedan en una cola en el celular y salen cuando vuelve la red. Repetir un envío o recibir dos veces no duplica nada.
- **Más de 7 días sin conexión.** El celular atrasado pide una copia completa y sube la suya; los demás responden con la suya. Así no se pierde lo que el servidor ya borró.
- **Mismo registro cambiado en dos celulares.** Queda el cambio más reciente, según la hora de cada celular. Si un celular tiene la hora mal puesta, puede ganar el cambio equivocado.
- **Inventario.** No se copia: cada celular lo calcula repasando compras, ventas y ajustes en orden. Así una venta en un celular y una compra en otro no se pisan.
- **Fotos.** Se reducen al guardarlas (lado mayor de 1280 px), para que pesen unos 200 KB y viajen rápido.

**Límites que conviene conocer**

- El celular del vendedor recibe todos los datos del negocio, también costos y ganancias. La app no se los muestra, pero están en su teléfono. Separarlos de verdad requiere una llave distinta por rol.
- Quien tenga el enlace de invitación puede leer y escribir los datos del negocio. Todavía no hay forma de retirar el acceso a un celular: habría que cambiar la llave.
- El costo guardado en cada venta es el que tenía ese celular al vender. Si el dueño registró una compra que aún no había llegado al vendedor, esa venta queda con el costo anterior.
- Si dos personas hacen el cierre del mismo punto y día en celulares distintos antes de ponerse al día, quedan dos cierres.
- No hay copia de seguridad fuera de los celulares: si el negocio usa un solo celular y lo pierde, pierde los datos.
- El servidor puente está publicado en Cloudflare (plan gratuito). La conexión completa se probó con el servidor corriendo en la computadora; con el publicado falta probarla en celulares reales.

## App para Google Play y App Store (cuarta ronda)

El objetivo pasó a ser una app de tienda, no solo un enlace. Se eligió **Capacitor**: empaqueta la misma app web dentro de una app de Android y, más adelante, de iPhone, sin reescribir nada. La versión web sigue publicada y sirve para probar rápido.

- **APK de pruebas.** GitHub lo construye en cada cambio y lo publica en Releases. Va firmado con una llave de pruebas que está en el repositorio a propósito, para poder instalar cada versión encima de la anterior sin perder datos. No sirve para Google Play.
- **Datos separados.** La app instalada y la versión web guardan sus datos por separado en el mismo teléfono. Para pasar de una a otra se usa "Conectar otros celulares".
- **Invitaciones.** El enlace de invitación abre la versión web. En la app instalada el vendedor pega el mensaje en "Unirme a un negocio". Para que el enlace abra la app directamente hace falta un dominio propio.
- **Compartir y exportar.** En la app instalada se usan las funciones del teléfono (hoja de compartir y archivos).
- **Identificador.** `hn.minegocio.app` es provisional. No se puede cambiar después de publicar en Google Play: hay que decidirlo antes, junto con el nombre definitivo.

**Pendiente para publicar en Google Play:** cuenta de desarrollador de Google (pago único de 25 dólares), llave de firma definitiva guardada fuera del repositorio, paquete AAB de versión final, ficha de la tienda (descripción, capturas, política de privacidad) y, en cuentas personales nuevas, una prueba cerrada con 12 personas durante 14 días antes de salir a producción.

**Pendiente para iPhone:** cuenta de desarrollador de Apple (99 dólares al año) y una Mac, o un servicio en la nube, para construir y firmar.

## Nombre, ficha, privacidad y cobro (quinta ronda, 11 de diciembre de 2026)

Decisiones del dueño del producto:

- **Nombre:** "Caja Clara". Falta comprobar que esté libre en Google Play. El identificador `hn.minegocio.app`, el repositorio y las direcciones no cambiaron.
- **Ficha de Google Play:** el mensaje principal es la sencillez; la privacidad va en segundo lugar. Textos en `docs/tienda.md`.
- **Privacidad:** la app no recoge nada: sin estadísticas ni informes de errores. La política está en `public/privacidad.html` y se publica con la versión web. A cambio, no se sabe cuánta gente usa la app ni qué falla; eso se averigua hablando con los usuarios.
- **Cobro:** gratis mientras se valida. La ayuda con la primera configuración se puede cobrar aparte, fuera de la app. No hay pagos dentro de la app.
- **Identificador:** `hn.cajaclara.app` (antes `hn.minegocio.app`, provisional). El teléfono trata la app con el identificador nuevo como una app distinta: la de pruebas anterior queda instalada al lado, con sus datos, y se puede desinstalar.
- **Contacto público:** honorconsultancyservices@gmail.com, en la política de privacidad y en la ficha.

## Inventario, ventas de varios productos y otros negocios (sexta ronda, 12 de diciembre de 2026)

Tras probar el APK en un celular:

- **Nunca se vende más de lo que hay**, ni el dueño. Antes se podía elegir "avisar"; dejaba inventarios negativos y cierres que no cuadraban. Si falta producto, se registra la compra o se ajusta el inventario. La opción vieja queda en los datos sin uso.
- **Servicios:** un producto puede no llevar inventario (viajes de mototaxi, mano de obra, mandados). No se cuenta en inventario, compras ni cierres; sí en ventas y ganancia.
- **Varios productos en una venta:** opción por negocio, encendida para tiendas, repuestos y perfumes. Cada línea se guarda como una venta, unidas por un número de venta común; se anulan línea por línea.
- **Precio especial:** solo el dueño puede cambiar el precio en una venta. Se guarda el precio de lista para que el cambio quede a la vista.
- **Búsqueda:** con más de 6 productos, la venta muestra un buscador por nombre o código y los 6 más vendidos. Los productos se ordenan por lo que más se vende en ese punto.
- **Invitaciones por rol:** la invitación de un vendedor abre directo su PIN y ese celular solo deja entrar a ese vendedor. La del dueño es aparte. (Desde la novena ronda, los costos ya no llegan al celular del vendedor: ver abajo.)
- **Informe en PDF:** del periodo, punto y productos elegidos en el panel. Se arma en el celular; no sale a ningún servidor.
- **Espacio con el tiempo:** las ventas pesan muy poco (un año de un negocio con 50 ventas al día ocupa unos 10 MB). Las fotos son lo que pesa y ya se reducen al guardarlas. Por eso no se borra nada; si llegara a hacer falta, se agregaría archivar años viejos en un archivo.
- **Ubicación de los puntos fijos:** opcional, tomada con el GPS del celular. Queda en los celulares del negocio.
- **Asistente con IA (idea, no construida):** consultar el negocio con Claude sería útil como auditor, pero obliga a enviar los datos a un servicio externo, en tensión con la promesa de privacidad. Si se hace, debe ser opcional, avisando qué datos salen, y tiene un costo por consulta.

## Tipo de negocio, dos celulares del dueño, espacio e íconos (séptima ronda, 13 de diciembre de 2026)

- **El tipo de negocio se guarda** y adapta la app: palabras (en agua y mototaxis, "chofer" en vez de vendedor, "pipa" o "mototaxi" en vez de punto de venta), el color de la barra de arriba y el ícono del negocio. Se cambia en Configuración → Datos del negocio. Los negocios creados antes no tienen tipo y se ven como siempre.
- **Varios negocios y límites:** un dueño puede tener varios negocios y cada uno varios vendedores. Los límites por plan están en `src/dominio/planes.ts` y se encienden con `INICIO_DE_PLANES` en `src/config.ts` (ver la décima ronda).
- **Dos celulares del dueño:** cada cambio lleva la versión que conocía el celular que lo hizo. Si dos celulares cambian el mismo dato sin enterarse, queda el más reciente (como antes) y el celular cuyo cambio se reemplazó le muestra al dueño un aviso en el Panel y en Más, con el precio que había puesto y el que quedó. Las ventas, compras y cierres nunca chocan: siempre son registros nuevos.
- **Poco espacio:** la app revisa el espacio al abrir, cada 10 minutos y al volver a ella. Con menos de 150 MB libres para la app muestra un aviso y deja de guardar fotos nuevas; todo lo demás se sigue guardando. Si algo no se pudo guardar por falta de espacio, lo dice claro. En la versión web pide al navegador que no borre los datos.
- **Íconos de productos:** 30 íconos dibujados para la app. Se sugieren por el nombre (bujía, filtro, gasolina, viaje…), la unidad o el tipo de negocio, y el dueño puede elegir otro. No hay fotos de productos: pesan mucho más y viajarían a todos los celulares.
- **Compras con muchos productos:** buscador por nombre o código y, sin buscar, primero lo comprado hace poco.

## Salir, venta sin desplazarse y color del negocio (octava ronda, 13 de diciembre de 2026)

- **Salir desde cualquier pantalla:** la barra de arriba de las pantallas principales tiene "Salir". Lleva a la primera pantalla (lista de negocios, o de usuarios si hay uno solo), donde también está "Cargar datos de ejemplo".
- **La venta cabe en una pantalla** de 360 × 740 px (un Android común) sin desplazarse: productos, unidad, lo escrito, valores rápidos, teclado completo, forma de pago, cliente y "Registrar". Para lograrlo:
  - Unidad y "Por monto" van en una sola fila (litro · barril · galón · Por monto).
  - Las etiquetas "Producto", "Unidad" y el nombre del punto solo las leen los lectores de pantalla; lo que se elige ya dice qué es.
  - Forma de pago, cliente y "Registrar" están en una barra fija sobre el menú de abajo: siempre a la vista, aunque haya más cosas en la pantalla (lista de varios productos, referencia de transferencia).
  - En repuestos y perfumes, sin escribir en el buscador se proponen los 2 productos más vendidos; al buscar, hasta 6.
  - Las teclas siguen midiendo 48 px de alto.
- **Valores rápidos distintos de los números:** son píldoras redondas del color del negocio y llevan la unidad o la moneda ("2 litros", "L 100"). Las teclas del teclado son cuadradas, blancas y solo tienen el número.
- **El color del negocio pinta toda la app:** barra de arriba, botones principales, opciones elegidas, enlaces, menú de abajo y gráficas toman el color del tipo de negocio, en claro y en oscuro. Mototaxis pasó de verde a café, para no confundirse con el verde de "a favor".

## Antes de Google Play (novena ronda, 17 de diciembre de 2026)

- **Recuperar el PIN del dueño:** al crear el negocio se muestra una vez un código de recuperación (12 letras y números) para guardarlo, por ejemplo enviándoselo por WhatsApp a sí mismo. Con él, "Olvidé mi PIN" pone un PIN nuevo. En el celular solo se guarda una huella del código (PBKDF2), no el código. Los negocios creados antes pueden crear su código en Configuración → Datos del negocio.
- **Copia de seguridad:** archivo `.cajaclara` cifrado con una contraseña que elige el dueño (PBKDF2 + AES-GCM). Se guarda donde él quiera (Drive, OneDrive, WhatsApp). Restaurar la junta con lo que ya hay en el celular: nunca borra nada. Si pasan más de 7 días sin copia, el panel lo recuerda. Sin la contraseña, la copia no se puede abrir: ni nosotros podemos.
- **Enviar comentarios:** abre el correo con la versión, el tipo de negocio y el tipo de celular ya escritos. No envía datos del negocio.
- **Retiros, depósitos y entradas de caja:** el dinero que el dueño saca, lo que se deposita en el banco y el cambio que se mete a la caja entran en el cierre. Antes el cierre salía con faltante cuando el dueño sacaba dinero.
- **Compras a crédito de proveedores:** una compra puede quedar "a crédito"; en Ventas a crédito, la pestaña "Debo" muestra lo que se le debe a cada proveedor y permite registrar pagos, de la caja o de otra parte. Los pagos de la caja entran en el cierre.
- **Recibo y recordatorio por WhatsApp:** después de una venta, el aviso ofrece "Enviar recibo"; en Ventas a crédito, "Recordar el saldo". Abren WhatsApp con el mensaje escrito; la app no envía nada sola. Un número de 8 cifras se toma como de Honduras (504).
- **Cuota diaria (mototaxis):** un punto puede tener cuota diaria. Entonces el chofer no registra cada viaje: el cierre suma la cuota al dinero esperado y pide el dinero entregado. El panel y el informe cuentan las cuotas como ingreso. En el ejemplo, el Mototaxi 2 trabaja así.
- **Lista de productos en archivo:** en Configuración → Productos se descarga la lista en CSV, se cambia en una hoja de cálculo y se vuelve a cargar. Los productos se reconocen por código o por nombre. Antes de guardar se muestra qué cambia. El inventario del archivo solo se usa para productos nuevos (se guarda como una compra); para sumar inventario a uno que ya existe, se registra una compra.
- **Ayuda en la primera venta:** cuatro pasos que marcan con un borde amarillo el producto, el teclado, la forma de pago y "Registrar". Sale una vez por usuario en cada celular; se puede ver de nuevo desde Más o Mi día.
- **El vendedor no recibe costos:** los costos viajan por un buzón aparte, cerrado con la llave del dueño, que solo va en la invitación de un celular del dueño. Al celular del vendedor le llegan las compras y ventas con las cantidades pero sin costos, y sin las fotos de los recibos de compra: puede vender y ver su inventario, pero no lo que costó. Sus ventas salen sin costo y el primer celular del dueño que las recibe les pone el costo que había en ese momento.
- **Quitar el acceso a un celular:** cada celular tiene sus propias llaves (ECDH P-256); la privada nunca sale de él. Para quitar uno, el dueño crea llaves nuevas del negocio y se las envía a cada celular que se queda, cerradas con la llave entre ese celular y el suyo. El quitado no puede leerlas: deja de recibir datos y, si se conecta, la app borra el negocio de ese celular. Si nunca se conecta, conserva lo que ya tenía: eso no se puede evitar. Las invitaciones anteriores dejan de servir.
- **Límite conocido:** la app confía en los celulares conectados. Alguien que modificara la app en un celular conectado podría enviar datos falsos o un aviso falso de cambio de llaves. Para un negocio pequeño el riesgo es bajo; firmar cada mensaje con la llave del dueño lo cerraría y queda anotado para más adelante.
- **Celulares conectados antes de esta versión:** al actualizarse crean sus llaves solos. El primer celular del dueño que se actualiza crea la llave del dueño; otro celular del dueño conectado antes debe conectarse de nuevo con una invitación de dueño para ver los costos (la lista de celulares lo indica).
- **Firma para Google Play:** la versión de la tienda se firma con una llave de subida que no está en el repositorio: vive en los secretos de GitHub. Con Google Play App Signing, Google guarda la llave final de la app; si la de subida se pierde, Google permite cambiarla. Ver `docs/google-play.md`.

## Modelo de cobro (décima ronda, 17 de diciembre de 2026)

- **Cuándo:** se publica gratis y sin límites. Los planes se activan después de validar con negocios reales y de confirmar en la consola de Google Play que se puede recibir pagos desde Honduras.
- **Planes:**
  - Gratis: 1 negocio y hasta 2 vendedores con su propio celular, con todas las funciones.
  - De pago: hasta 5 negocios y vendedores sin límite.
  - El precio se decide con lo que digan los negocios de la prueba cerrada.
- **Los primeros usuarios conservan lo que tengan:** lo creado antes de `INICIO_DE_PLANES` (negocios y vendedores activos) se conserva gratis para siempre; solo pagarían por agregar más. Se calcula con la fecha de creación que ya tiene cada registro: no hace falta guardar nada nuevo.
- **Qué bloquea un límite:** solo agregar otro negocio o activar otro vendedor. Nunca vender, cerrar el día, ver las cuentas, exportar ni hacer la copia de seguridad. Volver a guardar un vendedor que ya estaba activo nunca se bloquea.
- **Cómo se cobrará:** con suscripciones de Google Play (Google exige su sistema para vender funciones dentro de la app y se queda con el 15 %). Google le dice a la app del dueño que la suscripción está activa, y el plan viaja cifrado a los demás celulares, como las ventas. Sin cuentas ni correo, y el servidor puente no ve nada del negocio. La ayuda con la primera configuración es un servicio de persona a persona y se cobra fuera de la app.
- **Hecho ahora:** las reglas en `src/dominio/planes.ts` (con pruebas) y la pantalla Más → Su plan, que explica que hoy es gratis, qué incluirá cada plan y qué se promete. `planActual()` devuelve siempre "gratis" hasta que exista el cobro.
- **Falta para cobrar:**
  - El cobro con Google Play Billing (un complemento de Capacitor).
  - Guardar el plan del negocio y enviarlo a los demás celulares.
  - El botón "Ampliar plan".
  - Poner la fecha en `INICIO_DE_PLANES`.
  - Las compras solo se pueden probar con la app subida al menos a una prueba cerrada.

## Uso diario más fácil (undécima ronda, 24 de diciembre de 2026)

Al explicarle la app a una persona se vio que todavía costaba. Se separó lo de todos los días de lo que se hace una vez.

- **Inicio:** la app abre en una pantalla con lo vendido hoy, lo que debe haber en la caja y pocos botones grandes dichos como habla la persona: Vendí, Gasté, Compré, Me pagaron, Cerrar el día (y Saqué dinero, para el vendedor).
- **Una pregunta por pantalla:** "¿Qué vendió?", "¿Cuánto?", "¿Cómo le pagaron?". Cada pregunta trae dibujos, letra grande y el botón de seguir siempre abajo. La última pantalla muestra el resumen, y "Guardar" es la confirmación. El botón "atrás" regresa a la pregunta anterior.
- **Escuchar:** lee la pregunta y los montos con la voz del celular. No envía nada a nuestros servidores. Si el celular no tiene voz en español, no suena.
- **Después de vender:** ayuda a dar el vuelto, a enviar el recibo y a corregir un error ("Me equivoqué" anula la venta, que sigue quedando registrada).
- **Cerrar el día:** se cuentan los billetes, la app suma y dice si está completo, falta o sobra. La medición del inventario quedó en el cierre detallado.
- **Configurar el negocio:** precios, usuarios, celulares, copia y demás están juntos en Más, con una lista de lo que falta, para que lo haga el dueño o alguien que le ayude.
- **Venta en una sola pantalla:** la de antes sigue disponible en Configurar el negocio → Cómo anotar las ventas. Ahí están también el precio negociado, la referencia y la captura de una transferencia. Se guarda por celular.
- **El vendedor anota gastos** de hoy pagados con su caja (por ejemplo, el combustible del mototaxi). Los demás gastos siguen siendo del dueño.
- **Compra pagada de la caja:** queda además como salida de caja, para que el cierre cuadre.

### Errores corregidos en la revisión de esta ronda

- Abrir una invitación vieja borraba el negocio del celular. Ahora se rechaza sin tocar nada.
- El dueño que abría la invitación de su vendedor en su propio celular ya no podía entrar como dueño.
- Una venta anulada sin internet podía volver a contar. Anulada en un celular, queda anulada en todos.
- Al restaurar una copia en un celular nuevo, las ventas más recientes de los vendedores no llegaban. Ahora se comparten al conectarse de nuevo.
- Un celular más de 7 días sin internet quedaba desconectado si mientras tanto se le quitó el acceso a otro. El aviso del cambio se repite cada 5 días.
- Quitar un acceso mientras la app se ponía al día podía dejar al dueño con las llaves viejas.
- Un día que no se cerró ya se puede cerrar después: el inicio avisa "Falta cerrar el día…".
- Corregir una venta ya cerrada ajusta también el costo, la deuda del cliente y las tablas.
- El cierre avisa si después llegaron ventas de otro celular.
- La copia automática de Android quedó apagada: habría enviado los datos del negocio a la cuenta de Google.
- Otros: doble toque al guardar, copia marcada como hecha sin guardarla, fechas de un día después por la noche, "1,250" leído como 1.25 al importar, productos con el mismo nombre y distinto código, fotos muy pesadas y textos que Excel tomaría como fórmula.
- El servidor puente limita cada conexión a 300 peticiones por minuto.

- Compras que vuelven sin costo: si el dueño recupera una copia vieja, las compras posteriores regresan desde los celulares de los vendedores sin lo que costaron. La app lo avisa en el inicio y deja escribirlo; mientras tanto usa el costo que ya tenía el producto como estimación.
- Un código corregido en el archivo de productos entra como producto nuevo, porque no se puede distinguir de otro producto con el mismo nombre. Se ve en el resumen antes de guardar. Los ceros que Excel quita del principio sí se reconocen.
