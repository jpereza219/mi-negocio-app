# Concepto: app de gestión para micronegocios

Dec 10, 2026 · @Juan José

## Visión y problema

Una app de celular, simple y barata, para que un micronegocio informal registre lo que compra y lo que vende, cierre su caja cada día y sepa si está ganando dinero. No está atada a un rubro: sirve igual para reventa de combustible, pipas de agua, cilindros de gas, pulperías o puestos de comida.

**El problema.** Estos negocios manejan sobre todo efectivo y llevan las cuentas de memoria o en un cuaderno. No saben con precisión cuánto vendieron en el día, cuánto producto les queda, si hay faltantes en caja o en inventario, ni cuál es su margen real después de comprar el suministro. Cuando otra persona vende por ellos (esposa, familiar, ayudante, chofer de la pipa), el dueño pierde visibilidad. Un ERP o CRM es caro, complejo y no está pensado para ellos.

**Casos que originan la idea.**

- **Reventa de gasolina en colonia de difícil acceso:** compra en tanques, vende por litro a mototaxis; vende el dueño o su familia.
- **Pipas de agua:** compra agua a granel, vende por viaje o barril; el punto de venta es móvil y el dueño quiere ver las ventas de cada pipa.

**Propuesta de valor en una frase:** "Sabé cuánto vendiste, cuánto te queda y cuánto ganaste, desde tu celular y aunque no haya señal."

**Principio rector:** la app nunca toca ni custodia el dinero. Registra las ventas y, cuando el cliente paga con tarjeta o transferencia, se apoya en herramientas de bancos y pasarelas ya autorizadas.

## Usuarios y roles

Un negocio tiene un dueño, uno o varios puntos de venta y uno o varios vendedores. El dueño también puede vender.

| Rol | Quién es | Qué puede hacer | Qué no puede hacer |
| --- | --- | --- | --- |
| Dueño (administrador) | La persona dueña del negocio | Todo: configurar productos y precios, registrar compras, ver reportes de todos los puntos, agregar y quitar vendedores, ajustar inventario, aprobar cierres | — |
| Vendedor | Familiar, empleado o chofer de la pipa | Registrar ventas en su punto asignado, ver su resumen del día, hacer su cierre de caja | Ver costos y ganancias, cambiar precios, borrar ventas ya cerradas, ver otros puntos |

**Punto de venta.** Es el lugar o la unidad donde se vende y donde está el inventario: una casa (fijo) o una pipa, moto o carretón (móvil). Cada punto lleva su propio inventario y su propia caja. Ejemplos: "Casa colonia X", "Pipa 1", "Pipa 2".

**Acceso del vendedor sin complicaciones.** El dueño agrega al vendedor con su número de celular; el vendedor entra con un PIN de 4 dígitos, sin correo ni contraseña larga. Un mismo celular puede tener varios vendedores (turnos) con PIN distinto.

## Tono, lenguaje e interfaz

La app habla con un tono neutral, serio y respetuoso, en español sencillo y correcto. No usa humor, regionalismos ni jerga. Debe poder usarla cualquier persona, tenga el nivel de estudios que tenga.

**Lenguaje.**

- Frases cortas, una idea por pantalla. Se trata al usuario de "usted".
- Palabras comunes y precisas: "Registrar venta", "Cierre del día", "Dinero en caja", "Ventas a crédito" (no "fiado"), "Diferencia" (no "descuadre").
- Nada de términos contables o técnicos en pantalla: "Ganancia" en vez de "margen bruto", "Costo por litro" en vez de "costo promedio ponderado".
- Los mensajes de error dicen qué pasó y qué hacer: "No hay suficiente producto en inventario. Revise la cantidad o registre una compra."

**Interfaz.**

- Botones grandes (mínimo 48 px de alto), con ícono y texto, nunca solo ícono.
- Colores con significado fijo: verde = dinero que entra, rojo = faltante o alerta, azul = acción principal. El color nunca es la única señal: siempre va con texto.
- Tipografía grande y alto contraste, legible bajo el sol.
- Teclado numérico grande para montos y cantidades; los montos se muestran como "L 1,250.00".
- Cada acción importante pide confirmación con un resumen claro antes de guardar.

## Alcance del MVP por módulo

El MVP tiene seis módulos. Todo lo demás queda para versiones posteriores.

1. **Configuración del negocio**
   - Nombre del negocio, moneda (Lempiras), puntos de venta.
   - Productos con su unidad de medida: litro, galón, barril, viaje, cilindro, unidad. Se pueden crear varios productos (por ejemplo, gasolina súper y regular, o agua de 1 barril y de media pipa).
   - Precio de venta por unidad, editable solo por el dueño, con historial de cambios.
   - Conversión de unidades opcional (1 galón = 3.785 litros; 1 pipa = N barriles) para comprar en una unidad y vender en otra.
2. **Compras / suministro**
   - Registrar cada compra: fecha, proveedor (opcional), producto, cantidad, costo total, punto que la recibe, foto del recibo (opcional).
   - Cada compra suma al inventario del punto y actualiza el costo promedio.
   - Gastos operativos aparte del suministro: combustible de la pipa, flete, embudos, mantenimiento.
3. **Ventas (pantalla principal del vendedor)**
   - Registrar una venta en dos o tres toques: producto, cantidad o monto en Lempiras (la app calcula lo otro), método de pago.
   - Métodos de pago: efectivo, transferencia, tarjeta, crédito (fiado) y otro.
   - Cliente opcional; obligatorio solo si es fiado.
   - Anular una venta solo antes del cierre y con motivo.
   - Funciona sin internet y sincroniza al recuperar señal.
4. **Cierre diario (caja e inventario)**
   - El vendedor cuenta el efectivo y, si quiere, mide el inventario físico.
   - La app compara contra lo esperado y muestra sobrantes o faltantes.
   - El cierre queda firmado por el vendedor y el dueño lo puede aprobar.
5. **Fiados (cuentas por cobrar)**
   - Lista de clientes con saldo pendiente y registro de abonos. Es muy común en colonias y rara vez lo controlan bien.
6. **Panel del dueño**
   - Hoy, semana y mes: ventas, unidades vendidas, ganancia bruta, por punto y por vendedor.
   - Inventario actual por punto, con alerta de inventario bajo.
   - Rentabilidad por compra (lote) y por periodo.
   - Historial de cierres con diferencias.
   - Exportar a Excel/CSV y compartir el resumen del día por WhatsApp.

## Reglas de negocio: inventario, costo y cierre

El inventario se lleva por punto de venta y por producto, en la unidad base del producto. Toda la rentabilidad sale de tres números: lo que se compró, lo que se vendió y lo que queda.

**Inventario teórico (por punto y producto)**

```latex
\text{Inventario esperado} = \text{Inventario inicial} + \text{Compras} - \text{Ventas} \pm \text{Ajustes}
```

**Costo promedio ponderado.** Cada compra recalcula el costo por unidad. Es el método más simple de explicar a un usuario sin formación contable.

```latex
\text{Costo promedio nuevo} = \frac{\text{Unidades en inventario} \times \text{Costo promedio actual} + \text{Costo total de la compra}}{\text{Unidades en inventario} + \text{Unidades compradas}}
```

**Ganancia bruta de una venta** = (precio de venta por unidad − costo promedio vigente) × unidades vendidas. Se guarda el costo vigente en cada venta, para que el historial no cambie cuando llegue una compra nueva.

**Ganancia neta del periodo** = ganancia bruta − gastos operativos registrados.

**Cierre de caja.**

- Efectivo esperado = fondo inicial + ventas en efectivo + abonos de fiados en efectivo − gastos pagados de la caja.
- Diferencia de caja = efectivo contado − efectivo esperado.
- Las ventas con tarjeta y transferencia se listan aparte; no entran al conteo de efectivo.

**Cierre de inventario (opcional pero recomendado).**

- Diferencia de inventario = medición física − inventario esperado.
- En líquidos (gasolina, agua) habrá mermas por evaporación, derrame o medición. El dueño define una tolerancia (por ejemplo 1 %); arriba de eso, la app marca alerta.
- Una diferencia aceptada se registra como ajuste de inventario con motivo.

**Reglas de integridad.**

- Una venta cerrada no se borra; solo se corrige con un movimiento de ajuste visible al dueño.
- Todo movimiento guarda quién, cuándo y en qué punto.
- No se puede vender más de lo que hay en inventario sin una advertencia (configurable: bloquear o solo avisar).

## Pagos sin manejar el dinero

La app es software de gestión, no un proveedor de pagos. El dinero va siempre del cliente a la cuenta del comerciante, a través de un banco o pasarela autorizada. La app solo registra la venta y, cuando se pueda, recibe la confirmación del pago.

**Por qué importa.** En Honduras, quien brinda servicios de pagos electrónicos necesita autorización o registro ante el BCH y queda bajo supervisión de la CNBS ([Reglamento BCH, Acuerdo 13/2022](https://www.tsc.gob.hn/web/leyes/Acuerdo-13-2022-BCH.pdf)). Los contratos de adquirencia también definen la figura de "facilitador de pago", que afilia comercios por su cuenta ([contrato de afiliación BAC](https://www.baccredomatic.com/sites/default/files/2024-04/CONTRATO_DE_AFILIACION_Final_aprobado_V13_18032024_R11_final.pdf)). Este producto no será ninguna de las dos cosas: no recibe fondos, no afilia comercios y no guarda datos de tarjetas.

**Qué hay disponible hoy en Honduras**

| Opción | Quién la ofrece | Qué hace | ¿API para integrarla? |
| --- | --- | --- | --- |
| [TapiYa](https://www.latribuna.hn/2026/10/21/ficohsa-y-visa-presentan-tapiya-una-nueva-forma-de-recibir-y-enviar-dinero-desde-el-celular/) | Ficohsa + Visa | Cobrar desde la app del banco con tap de tarjeta Visa, QR o enlace; el dinero cae en la cuenta del comerciante | No se encontró API pública; es una función dentro de la app del banco |
| [HIT](https://www.baccredomatic.com/es-hn/empresas) | BAC | Convierte un Android en punto de venta | No se encontró API pública para Honduras |
| [Compra-Click](https://www.baccredomatic.com/es-hn/pymes/comercio-afiliado) | BAC | Enlaces de pago generados desde la banca en línea | No se encontró API pública para Honduras; BAC tiene un [API Center](https://www.baccredomatic.com/es-cr/empresas/api-center) en Costa Rica |
| [PixelPay](https://pixelpay.zendesk.com/hc/en-us/articles/26839300348436-Collection-Generator-via-API) | Pixel (San Pedro Sula) | Pasarela de pago con enlaces y checkout para tarjetas | Sí: endpoint para generar cobros desde software de terceros |
| Banco Atlántida | Atlántida | Banca móvil y billetera | No se encontró API pública para comercios |
| Tigo Money | Tigo | Billetera móvil muy usada fuera de la banca | No se encontró API pública para comercios |

No hay banca abierta con APIs públicas en Honduras: [Open Banking Tracker](https://www.openbankingtracker.com/country/hn) no registra ningún sandbox bancario en el país. Por eso la integración directa con Ficohsa, BAC o Atlántida requiere un convenio comercial con cada banco, no es algo que se conecte por cuenta propia.

**Estrategia por niveles**

1. **Nivel 1 (MVP): registrar, no integrar.** El vendedor cobra con la herramienta que ya tenga (TapiYa, HIT, un enlace o una transferencia). En la app marca la venta como "tarjeta" o "transferencia" y anota la referencia o adjunta captura. Para transferencias, la app muestra los datos de cuenta o el QR del propio comerciante. Cero riesgo regulatorio, cero costo de integración.
2. **Nivel 2: enlaces de pago por API.** Cada comerciante abre su propia cuenta en una pasarela (PixelPay como primer candidato) y pega sus llaves en la app. La app genera el cobro con esas llaves, el cliente paga en la página de la pasarela y un webhook marca la venta como pagada. La app nunca ve la tarjeta ni toca el dinero.
3. **Nivel 3: cobro con tarjeta en el celular (tap on phone).** Cuando un adquirente local ofrezca un SDK de tap on phone para terceros, integrarlo de la misma forma: el comerciante con su propia afiliación, la app solo como interfaz. [Mastercard y TODOMOVIL](https://www.revistaeyn.com/eyn-brandlab/mastercard-y-todomovil-se-unen-para-acelerar-la-evolucion-del-ecosistema-financiero-en-honduras-AE11374675) ya preparan esa tecnología para microcomercios en Honduras.

El mismo módulo de pagos se reutiliza en la app de puestos de comida.

## Arquitectura técnica

La app trabaja primero sin conexión: todo se guarda en el celular y se sincroniza con la nube cuando hay señal. Android primero, porque es lo que usa la mayoría de este público.

| Capa | Propuesta inicial | Por qué |
| --- | --- | --- |
| App móvil | React Native con Expo (o Flutter) | Un solo código para Android y luego iOS; buen soporte offline |
| Base local | SQLite en el celular | Ventas y cierres funcionan sin internet |
| Nube | Supabase (Postgres + autenticación + funciones) | Barato al inicio, SQL estándar, reglas de acceso por fila para separar negocios y roles |
| Sincronización | Cola local de movimientos con ID único generado en el celular | Evita duplicados al reconectar; el servidor nunca reescribe ventas, solo agrega |
| Pagos (nivel 2) | Función en la nube que llama a la pasarela con las llaves del comerciante y recibe su webhook | Las llaves y la confirmación quedan fuera del celular |
| Reportes | Vistas SQL por negocio, punto y periodo; exportación CSV | Lo mismo alimenta el panel y un Power BI futuro |

**Modelo de datos mínimo:** negocio, usuario, rol, punto de venta, producto, unidad, compra, gasto, venta, pago, cliente, abono, cierre, ajuste. Cada movimiento lleva negocio, punto, usuario, fecha y un ID generado en el celular.

**Diseño para este público.** Botones grandes, pocos campos, números en Lempiras sin decimales innecesarios, lenguaje local ("fiado", "caja", "cuadrar"), modo de alto contraste para uso al sol y la opción de dictar la venta por voz en una versión futura.

**Prototipo.** Para validar con usuarios antes de programar la app nativa, el prototipo puede ser una app web instalable (PWA) con datos guardados en el navegador. Es más rápido de construir y se comparte con un enlace.

## Modelo de cobro

Propuesta para validar: un plan gratis que enganche y un plan pagado que se justifique solo con evitar descuadres. Los precios son hipótesis y se prueban con los primeros usuarios.

| Plan | Precio mensual (hipótesis) | Incluye |
| --- | --- | --- |
| Gratis | L 0 | 1 punto de venta, 1 usuario, ventas y compras ilimitadas, cierre diario, historial de 30 días |
| Negocio | L 150–250 | Hasta 3 puntos y 5 vendedores, rentabilidad y costo promedio, fiados, historial completo, exportar, resumen por WhatsApp |
| Flota | Por punto adicional (por ejemplo L 75) | Para pipas o rutas con varios vehículos; panel comparativo por unidad |

**Reglas de cobro.**

- Sin comisión sobre las ventas: la app no toca el dinero, así que tampoco cobra porcentaje.
- Pago mensual por transferencia, tarjeta o recarga en agentes; descuento por pago anual.
- Primer mes del plan pagado gratis.

**Argumento de venta:** si el plan cuesta L 200 al mes y el negocio vende L 3,000 diarios, basta con detectar un faltante de L 7 por día para pagarlo.

**Ingresos posibles a futuro:** acuerdos de referencia con pasarelas o bancos por comercios que abran su cuenta de cobro desde la app, y reportes de ventas que el comerciante podría usar para pedir crédito (siempre con su consentimiento).

## Fuera de alcance y riesgos

**Fuera del MVP.**

- Facturación electrónica o fiscal ante el SAR.
- Recibir, guardar o transferir dinero; billetera propia; préstamos.
- Nómina, contabilidad completa, CRM.
- Rastreo GPS de las pipas (posible más adelante).

**Riesgos.**

| Riesgo | Mitigación |
| --- | --- |
| Que el usuario deje de registrar después de la primera semana | Venta en dos toques, resumen diario por WhatsApp, recordatorio de cierre |
| Pérdida de datos si se pierde o se daña el celular | Sincronización automática en cuanto haya señal; aviso de "X ventas sin respaldar" |
| Desconfianza del vendedor ("me están vigilando") | Presentarlo como herramienta que protege al vendedor cuando la caja cuadra |
| Clientes en actividades informales o sin permiso | Marca y mercadeo para micronegocios en general; términos de uso que exijan cumplir la ley aplicable a cada actividad |
| Que una integración de pagos se interprete como servicio de pago | Solo integraciones donde el comerciante tiene su propia cuenta con la pasarela; consulta legal antes del nivel 2 |
| Datos personales y de ventas de terceros | Política de privacidad clara, datos de cada negocio separados por reglas de acceso, nada se comparte sin consentimiento |

## Preguntas abiertas y siguiente paso

- [ ] Nombre de la app.
- [ ] ¿Cómo mide hoy tu amigo el inventario (por tanque, por galón, a ojo)? Define cómo será el cierre de inventario.
- [ ] ¿El vendedor tiene su propio celular o comparte el del dueño?
- [ ] ¿Cuánto pagarían al mes tu amigo y un dueño de pipas? Validar el rango L 150–250 con ambos.
- [ ] Consultar con PixelPay sus condiciones para integradores y si cada comerciante puede abrir cuenta siendo persona natural.
- [ ] Consulta legal breve sobre el nivel 2 de pagos antes de construirlo.

**Siguiente paso:** con este concepto aprobado, se escribe el prompt para que Claude (Fable o Claude Code) construya un prototipo clicable (PWA) con los seis módulos del MVP, datos de ejemplo de una reventa de combustible y una pipa de agua, y el pago en nivel 1.

## Fuentes

- [Reglamento BCH para proveedores de servicios de pagos electrónicos (Acuerdo 13/2022)](https://www.tsc.gob.hn/web/leyes/Acuerdo-13-2022-BCH.pdf)
- [Ficohsa y Visa presentan TapiYa – La Tribuna](https://www.latribuna.hn/2026/10/21/ficohsa-y-visa-presentan-tapiya-una-nueva-forma-de-recibir-y-enviar-dinero-desde-el-celular/)
- [BAC Honduras – Empresas (HIT)](https://www.baccredomatic.com/es-hn/empresas)
- [BAC Honduras – Comercio afiliado (Compra-Click)](https://www.baccredomatic.com/es-hn/pymes/comercio-afiliado)
- [Contrato de afiliación BAC Honduras](https://www.baccredomatic.com/sites/default/files/2024-04/CONTRATO_DE_AFILIACION_Final_aprobado_V13_18032024_R11_final.pdf)
- [PixelPay – Generador de cobros vía API](https://pixelpay.zendesk.com/hc/en-us/articles/26839300348436-Collection-Generator-via-API)
- [Open Banking Tracker – Honduras](https://www.openbankingtracker.com/country/hn)
- [Mastercard y TODOMOVIL – E&N](https://www.revistaeyn.com/eyn-brandlab/mastercard-y-todomovil-se-unen-para-acelerar-la-evolucion-del-ecosistema-financiero-en-honduras-AE11374675)
