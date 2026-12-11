# Prompt: prototipo de la app de gestión para micronegocios

> Pegue este texto completo como primer mensaje en Claude Code (modelo Fable), dentro del repositorio del proyecto.
> Antes, guarde el documento de concepto exportado en Markdown como `docs/concepto.md`.

---

## Rol y objetivo

Usted es un desarrollador full-stack senior con experiencia en productos móviles para usuarios con poca experiencia digital. Va a construir un **prototipo funcional** de una app de gestión para micronegocios informales de Honduras: reventa de combustible por litro, pipas de agua, cilindros de gas, pulperías y similares.

El prototipo sirve para validar la idea con usuarios reales. Debe poder instalarse en un celular Android desde un enlace y funcionar sin internet.

Lea primero `docs/concepto.md`. Ese documento manda. Si algo de este prompt lo contradice, pregunte antes de seguir.

**Nombre provisional:** "Mi Negocio" (se cambiará después; centralícelo en una sola constante).

## Forma de trabajo

1. Empiece en modo plan: proponga la estructura del proyecto, el modelo de datos y la lista de pantallas. Espere mi aprobación antes de escribir código.
2. Construya por etapas pequeñas, en este orden: datos y cálculos → venta → compras → cierre del día → ventas a crédito → panel del dueño → configuración → PWA y despliegue.
3. Al terminar cada etapa: corra las pruebas, haga un commit con mensaje claro en español y resuma en 3 a 5 líneas lo que quedó hecho.
4. No agregue dependencias innecesarias. Cada dependencia nueva debe justificarse en una línea.

## Stack del prototipo

- React + TypeScript + Vite.
- Tailwind CSS.
- Datos locales en IndexedDB con Dexie. **Sin backend** en el prototipo; deje la capa de datos detrás de una interfaz (repositorio) para conectar Supabase después sin reescribir pantallas.
- PWA instalable (vite-plugin-pwa), funciona 100 % sin conexión.
- Pruebas unitarias con Vitest para toda la lógica de cálculo.
- Despliegue en GitHub Pages con GitHub Actions.
- Todo el texto de la interfaz en un archivo de textos (`src/textos/es.ts`), no escrito a mano dentro de los componentes.

## Tono y lenguaje (obligatorio)

- Neutral, serio y respetuoso. Sin humor, sin regionalismos, sin jerga ni expresiones coloquiales.
- Español sencillo y correcto. Se trata al usuario de "usted".
- Frases cortas; una idea por pantalla.
- Palabras comunes: "Registrar venta", "Registrar compra", "Cierre del día", "Dinero en caja", "Ventas a crédito", "Diferencia", "Ganancia", "Costo por litro".
- Prohibido en pantalla: términos contables o técnicos ("margen bruto", "costo promedio ponderado", "sincronización", "ID").
- Los errores dicen qué pasó y qué hacer. Ejemplo: "No hay suficiente producto en inventario. Revise la cantidad o registre una compra."

## Principios de interfaz

- Pensado primero para celular Android de gama baja (pantalla de 360 px de ancho).
- Botones de al menos 48 px de alto, con ícono **y** texto.
- Colores con significado fijo: verde = dinero que entra; rojo = faltante o alerta; azul = acción principal. El color nunca es la única señal.
- Letra grande y alto contraste, legible bajo el sol.
- Teclado numérico propio y grande para montos y cantidades.
- Montos siempre en formato "L 1,250.00". Cantidades con su unidad: "12.5 litros".
- Toda acción que guarda dinero o inventario muestra un resumen y pide confirmar.
- Navegación con barra inferior de máximo 4 opciones. La pantalla de inicio del vendedor es "Registrar venta".
- Accesibilidad: etiquetas para lectores de pantalla, foco visible, sin depender de gestos complejos.

## Conceptos y roles

- **Negocio**: tiene un dueño, uno o varios puntos de venta y productos.
- **Punto de venta**: fijo (una casa) o móvil (una pipa, una moto). Cada punto tiene su propio inventario y su propia caja.
- **Producto**: nombre, unidad base (litro, galón, barril, viaje, cilindro, unidad), precio de venta por unidad. Conversión opcional entre unidades (1 galón = 3.785 litros).
- **Dueño**: puede todo.
- **Vendedor**: solo registra ventas y hace el cierre de su punto. No ve costos ni ganancias, no cambia precios, no ve otros puntos, no borra ventas.
- En el prototipo, el acceso es por PIN de 4 dígitos por usuario y un selector de usuario en la pantalla de entrada. No hay cuentas en la nube.

## Módulos y criterios de aceptación

### 1. Registrar venta (pantalla principal del vendedor)
- Elegir producto (si hay uno solo, viene seleccionado).
- Escribir **cantidad o monto**: la app calcula el otro con el precio vigente.
- Elegir forma de pago: Efectivo, Transferencia, Tarjeta, Crédito, Otro.
- Si es Transferencia o Tarjeta: campo opcional "Número de referencia".
- Si es Crédito: cliente obligatorio (elegir o crear con nombre y teléfono).
- Confirmar → la venta se guarda con: punto, vendedor, fecha y hora, producto, cantidad, precio unitario, **costo por unidad vigente en ese momento**, forma de pago.
- Una venta se registra en 3 toques o menos en el caso común (efectivo, producto único).
- Anular una venta: solo antes del cierre del día y con motivo escrito. La venta anulada se conserva marcada, no se borra.
- Si la cantidad supera el inventario: advertencia (configurable por el dueño: avisar o bloquear).

### 2. Registrar compra (solo dueño)
- Fecha, punto que recibe, producto, cantidad, costo total, proveedor (opcional), nota (opcional).
- Suma al inventario del punto y recalcula el costo por unidad:
  `costo_nuevo = (unidades_en_inventario × costo_actual + costo_total_compra) / (unidades_en_inventario + unidades_compradas)`
- Si el inventario está en cero o negativo, el costo nuevo es el de la compra.
- Registrar **gastos** aparte (combustible de la pipa, flete, mantenimiento): fecha, punto, concepto, monto, si salió de la caja o no.

### 3. Cierre del día
- Por punto y por día. Lo hace el vendedor; el dueño lo puede revisar y marcar "Revisado".
- Muestra: total vendido, ventas por forma de pago, abonos recibidos, gastos pagados de la caja.
- **Dinero esperado en caja** = fondo inicial + ventas en efectivo + abonos en efectivo − gastos pagados de la caja.
- El vendedor escribe el dinero contado → la app muestra la **diferencia** (verde si cuadra o sobra, rojo si falta).
- Opcional: medir el inventario físico → diferencia contra el inventario esperado. El dueño define una tolerancia en porcentaje (por defecto 1 %); fuera de tolerancia se marca alerta.
- Una diferencia de inventario aceptada genera un **ajuste** con motivo.
- Después del cierre, las ventas de ese día quedan bloqueadas; solo se corrigen con un ajuste visible al dueño.

### 4. Ventas a crédito
- Lista de clientes con saldo pendiente, ordenada por monto.
- Registrar abono: monto y forma de pago. El abono en efectivo entra a la caja del día.
- Historial por cliente.

### 5. Panel del dueño
- Selector de periodo: Hoy, Esta semana, Este mes, rango personalizado. Selector de punto: Todos o uno.
- Tarjetas: Total vendido, Ganancia (ventas − costo de lo vendido), Gastos, Ganancia después de gastos, Unidades vendidas.
- Gráfico simple de ventas por día.
- Tabla por punto y por vendedor.
- Inventario actual por punto, con alerta de inventario bajo (umbral por producto).
- Historial de cierres con sus diferencias.
- Botón "Compartir resumen" que genera un texto listo para WhatsApp (Web Share API, con copia al portapapeles como alternativa).
- Exportar ventas, compras y cierres a CSV.

### 6. Configuración (solo dueño)
- Datos del negocio, puntos de venta, productos, precios (con historial de cambios), usuarios y PINes, tolerancia de inventario, comportamiento ante inventario insuficiente.
- Datos para transferencias del propio negocio (banco, tipo y número de cuenta, nombre del titular) y una imagen de QR opcional. En "Registrar venta", al elegir Transferencia, un botón muestra estos datos al cliente en pantalla completa.

## Pagos: lo que el prototipo hace y no hace

- La app **no procesa pagos, no recibe dinero y no guarda datos de tarjetas**. Nunca pida número de tarjeta.
- Tarjeta y transferencia se **registran**: el vendedor cobra con la herramienta de su banco y anota la referencia.
- Deje una interfaz `ProveedorDePago` con un método `crearCobro(monto, descripcion)` y una implementación vacía, documentada, para integrar más adelante una pasarela (por ejemplo PixelPay) usando la cuenta propia de cada comerciante. No la implemente en el prototipo.

## Reglas de datos

- Cada registro lleva: id único generado en el dispositivo (UUID), negocio, punto, usuario, fecha de creación.
- Nada se borra: se anula o se ajusta, y queda rastro de quién y cuándo.
- Guarde montos en centavos (enteros) y cantidades con 3 decimales para evitar errores de redondeo.
- Toda la lógica de cálculo (precio ↔ cantidad, costo por unidad, ganancia, dinero esperado, diferencias, inventario esperado) va en funciones puras con pruebas en Vitest, incluyendo casos borde: inventario en cero, compra con inventario negativo, venta anulada, abono parcial, cierre sin ventas.

## Datos de ejemplo

Incluya un botón en Configuración, "Cargar datos de ejemplo", que cree dos negocios de demostración con 30 días de movimientos realistas:

1. **Combustible**: un punto fijo, productos "Gasolina súper" y "Gasolina regular" por litro, compras por barril, dueño y un vendedor.
2. **Agua**: dos puntos móviles ("Pipa 1", "Pipa 2"), producto "Agua" por barril y por viaje, gastos de combustible de las pipas, dueño y dos choferes.

Incluya ventas en efectivo, transferencia, tarjeta y crédito, algunos cierres con diferencias pequeñas y uno con faltante fuera de tolerancia.

## Entregables

- Código en el repositorio con `README.md` en español: qué es, cómo correrlo, cómo desplegarlo y cómo instalarlo en el celular.
- App desplegada en GitHub Pages con enlace público.
- Pruebas pasando en CI.
- Un archivo `docs/decisiones.md` con las decisiones técnicas tomadas y lo que queda pendiente para la versión con nube.

## Antes de dar por terminado

- Revise cada pantalla a 360 px de ancho.
- Revise que ningún texto en pantalla use jerga, humor ni términos técnicos.
- Recorra estos flujos completos y confirme que los números cuadran a mano: una compra, diez ventas mixtas, una anulación, un abono y un cierre con faltante.
