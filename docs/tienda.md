# Ficha de Google Play

Textos listos para copiar en Google Play Console. El mensaje principal es la sencillez; la privacidad va en segundo lugar.

## Nombre de la app (máximo 30 caracteres)

```
Caja Clara: ventas y caja
```

Alternativa corta: `Caja Clara`.

## Descripción breve (máximo 80 caracteres)

```
Lleve las cuentas de su negocio sin complicarse. Funciona sin internet.
```

## Descripción completa (máximo 4000 caracteres)

```
Caja Clara le ayuda a llevar las cuentas de su negocio desde el celular, sin complicarse.

Toque "Vendí", conteste tres preguntas cortas y listo. Cierre su caja al final del día y sepa cuánto ganó. No necesita saber de contabilidad ni tener internet.

PARA QUIÉN ES
Para negocios pequeños: pulperías, venta de combustible por litro, pipas de agua, cilindros de gas, mototaxis, repuestos, perfumes, puestos y vendedores en ruta.

QUÉ PUEDE HACER
• Anotar ventas paso a paso: qué vendió, cuánto y cómo le pagaron.
• Ver cuánto dar de vuelto.
• Anotar la forma de pago: efectivo, transferencia, tarjeta, pago sin contacto o crédito.
• Registrar compras y gastos, con foto del recibo si quiere.
• Contar los billetes al cerrar el día y ver si sobra o falta dinero.
• Llevar las ventas a crédito y los abonos de cada cliente.
• Ver cuánto vendió y cuánto ganó hoy, esta semana o este mes.
• Saber cuánto inventario le queda y recibir aviso cuando está bajo.
• Enviar recibos y recordatorios de cobro por WhatsApp.
• Compartir el resumen del día y un informe en PDF.

FÁCIL DESDE EL PRIMER DÍA
• Unas pocas preguntas al empezar y ya puede vender.
• Botones grandes con dibujos y palabras de todos los días.
• Botón "Escuchar": la app le lee cada pregunta en voz alta.
• La app recuerda sus proveedores, sus gastos y los montos que más usa.
• Modo claro y oscuro.

FUNCIONA SIN INTERNET
Todo se guarda en su celular. Puede vender y cerrar su caja aunque no tenga señal.

SUS DATOS SON SOLO SUYOS
• Los datos de su negocio se guardan en su celular, no en nuestros servidores.
• No hay cuentas, anuncios ni estadísticas de uso.
• No pedimos ni guardamos números de tarjeta.

CON VENDEDORES
Cada vendedor entra con su PIN y solo ve lo que necesita para vender y cerrar su caja. Si sus vendedores usan su propio celular, puede conectarlos: sus ventas le llegan solas cuando hay internet, cifradas para que nadie más pueda leerlas. Los costos y las ganancias no llegan al celular del vendedor, y si alguien deja de trabajar con usted, le quita el acceso con un toque.

IMPORTANTE
Caja Clara no cobra ni recibe dinero. Solo anota las ventas y la forma de pago que usted elige.
Como los datos están en su celular, haga una copia de seguridad de vez en cuando: es un archivo con contraseña que usted guarda donde quiera. Si pierde el celular, con esa copia recupera su negocio.
```

## Otros datos de la ficha

| Campo | Valor |
| --- | --- |
| Categoría | Empresa |
| Precio | Gratis |
| Anuncios | No |
| Correo de contacto | honorconsultancyservices@gmail.com |
| Identificador de la app | `hn.cajaclara.app` |
| Política de privacidad | https://jpereza219.github.io/mi-negocio-app/privacidad.html |
| Seguridad de los datos | No se recopilan ni se comparten datos. Los datos que pasan entre celulares van cifrados de extremo a extremo y el desarrollador no puede leerlos. |
| Público objetivo | Mayores de 18 años |

## Pendiente antes de publicar

- Comprobar en Google Play que el nombre "Caja Clara" esté libre. No se pudo comprobar desde el entorno de desarrollo.

## Imágenes (carpeta `docs/tienda/`)

| Archivo | Dónde va en la consola |
| --- | --- |
| `icono-512.png` | Ícono de la app |
| `portada-1024x500.png` | Gráfico de funciones |
| `captura-1.png` a `captura-8.png` (1080 × 1920) | Capturas de teléfono, en ese orden |

Se generan con `node herramientas/tienda.cjs` a partir de la app y los datos de ejemplo. Conviene repetirlas si cambian las pantallas.

## Respuestas para "Contenido de la app"

| Pregunta de Google | Respuesta |
| --- | --- |
| Acceso a la app | Todas las funciones están disponibles sin acceso especial. Instrucción para quien revisa: en la primera pantalla tocar "Cargar datos de ejemplo", elegir un negocio, elegir al dueño y escribir el PIN 1234. |
| Anuncios | No contiene anuncios |
| Clasificación de contenido | Categoría "Utilidad, productividad, comunicación u otra". Responder "No" a violencia, sexo, lenguaje, sustancias, apuestas y compras digitales. |
| Público objetivo | 18 años o más. No está dirigida a niños. |
| App de noticias, de salud o gubernamental | No |
| Funciones financieras | "Mi app no ofrece funciones financieras": no presta, no transfiere, no cobra ni guarda dinero; solo anota las ventas de un negocio. Si la consola muestra otra lista de opciones, elegir la que diga lo mismo. |
| Identificador de publicidad | No lo usa |
| Seguridad de los datos: ¿recopila o comparte datos? | No. Los datos se quedan en el celular; entre los celulares del negocio viajan cifrados de extremo a extremo y se borran del servidor a los 7 días. |

La consola cambia sus preguntas de vez en cuando. Si aparece una que no está aquí, conviene revisarla antes de contestar.

## Mensaje para las 12 personas de la prueba

```
Hola. Estoy probando Caja Clara, una app para llevar las cuentas de un negocio pequeño. ¿Me ayuda a probarla 14 días? Solo tiene que abrir este enlace, instalarla y usarla unos minutos cada par de días:
[enlace de la prueba]
Haga como si vendiera algo, anote un gasto y cierre el día. Si algo no se entiende, cuénteme cuál pantalla fue. Es gratis y sus datos se quedan en su celular.
```
