/**
 * Modelo de datos.
 * - Montos: centavos enteros (L 12.50 = 1250).
 * - Cantidades: milésimas enteras de la unidad base (12.5 litros = 12500).
 * - Costo por unidad: diezmilésimas de lempira enteras (L 25.3478 = 253478),
 *   para que el costo promedio no acumule errores de redondeo.
 * - Día: texto 'AAAA-MM-DD' en hora local. Fecha y hora: texto ISO.
 */
export type Id = string;
export type Centavos = number;
export type Milesimas = number;
export type CostoUnitario = number;
export type Dia = string;

export type Unidad = 'litro' | 'galon' | 'barril' | 'viaje' | 'cilindro' | 'unidad' | 'frasco' | 'servicio';
export const UNIDADES: Unidad[] = ['litro', 'galon', 'barril', 'viaje', 'cilindro', 'unidad', 'frasco', 'servicio'];

/** 'sinContacto': cobro con tarjeta o celular acercado, hecho con la app del banco. La app solo lo registra. */
export type FormaPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'sinContacto' | 'credito' | 'otro';
export const FORMAS_PAGO: FormaPago[] = ['efectivo', 'transferencia', 'tarjeta', 'sinContacto', 'credito', 'otro'];

export type Rol = 'dueno' | 'vendedor';

/** Tipo de negocio: prepara los productos y adapta palabras, color e íconos de la app. */
export type Giro = 'combustible' | 'agua' | 'gas' | 'mototaxi' | 'repuestos' | 'perfumes' | 'tienda';
export const GIROS: Giro[] = ['combustible', 'agua', 'gas', 'mototaxi', 'repuestos', 'perfumes', 'tienda'];

export interface DatosTransferencia {
  banco: string;
  tipoCuenta: string;
  numeroCuenta: string;
  titular: string;
  qrAdjuntoId?: Id;
}

export interface Negocio {
  id: Id;
  nombre: string;
  moneda: 'HNL';
  /** Tipo de negocio. Los negocios creados antes de la versión 0.1.8 no lo tienen. */
  giro?: Giro;
  toleranciaInventarioPct: number;
  /** Ya no se usa: desde la versión 0.2 nunca se vende más de lo que hay en inventario. */
  inventarioInsuficiente: 'avisar' | 'bloquear';
  /** Venta con varios productos (tiendas, repuestos, perfumes). */
  variosProductos?: boolean;
  transferencia?: DatosTransferencia;
  /** Huella del código de recuperación del dueño (nunca el código). Sirve para poner un PIN nuevo si lo olvida. */
  recuperacion?: string;
  esEjemplo?: boolean;
  creadoEn: string;
}

export interface Usuario {
  id: Id;
  negocioId: Id;
  nombre: string;
  telefono?: string;
  rol: Rol;
  pin: string;
  /** Punto asignado. Obligatorio para el vendedor. */
  puntoId?: Id;
  activo: boolean;
  creadoEn: string;
}

export interface Punto {
  id: Id;
  negocioId: Id;
  nombre: string;
  tipo: 'fijo' | 'movil';
  /** Fondo inicial de caja sugerido al hacer el cierre. */
  fondoInicial: Centavos;
  /** Ubicación opcional de un punto fijo, tomada con el GPS del celular. */
  ubicacion?: { lat: number; lng: number };
  /**
   * Cuota diaria: lo que el encargado entrega cada día (por ejemplo, el chofer de un mototaxi).
   * Si hay cuota, no hace falta registrar cada viaje: el cierre compara lo entregado con la cuota.
   */
  cuotaDiaria?: Centavos;
  activo: boolean;
  creadoEn: string;
}

/** Otra unidad para comprar o vender el mismo producto: 1 galón = 3.785 litros. */
export interface Presentacion {
  unidad: Unidad;
  /** Cuántas unidades base equivale una unidad de esta presentación. */
  equivale: Milesimas;
}

export interface Producto {
  id: Id;
  negocioId: Id;
  nombre: string;
  unidad: Unidad;
  /** Precio de venta por unidad base. */
  precio: Centavos;
  /** Por debajo de esta cantidad se avisa de inventario bajo. */
  umbralBajo: Milesimas;
  presentaciones: Presentacion[];
  /** Servicio: no lleva inventario (viaje de mototaxi, mano de obra). */
  servicio?: boolean;
  /** Código o referencia para buscarlo (repuestos). */
  codigo?: string;
  /** Ícono elegido. Sin él, se sugiere uno por el nombre. */
  icono?: string;
  activo: boolean;
  creadoEn: string;
}

export interface CambioDePrecio {
  id: Id;
  negocioId: Id;
  productoId: Id;
  anterior: Centavos;
  nuevo: Centavos;
  usuarioId: Id;
  creadoEn: string;
}

/** Inventario y costo vigente de un producto en un punto. id = punto|producto. */
export interface Existencia {
  id: string;
  negocioId: Id;
  puntoId: Id;
  productoId: Id;
  cantidad: Milesimas;
  costo: CostoUnitario;
  /** El costo no se conoce en este celular (celular de un vendedor, o falta recibir el costo de una compra). */
  sinCosto?: boolean;
}

interface Movimiento {
  id: Id;
  negocioId: Id;
  puntoId: Id;
  usuarioId: Id;
  dia: Dia;
  creadoEn: string;
}

export interface Compra extends Movimiento {
  productoId: Id;
  /** Cantidad en unidad base. */
  cantidad: Milesimas;
  /** Tal como se escribió: 2 barriles. */
  cantidadEscrita: Milesimas;
  unidadEscrita: Unidad;
  costoTotal: Centavos;
  proveedor?: string;
  /** Comprada a crédito: el negocio le debe el costo total al proveedor hasta que lo pague. */
  aCredito?: boolean;
  nota?: string;
  reciboAdjuntoId?: Id;
  inventarioAntes: Milesimas;
  costoAntes: CostoUnitario;
  costoDespues: CostoUnitario;
  /** Precio de venta vigente al comprar, para estimar la ganancia de la compra. */
  precioVigente: Centavos;
  /** Copia sin costos, la que reciben los celulares de los vendedores. */
  sinCosto?: boolean;
}

export interface Gasto extends Movimiento {
  concepto: string;
  monto: Centavos;
  /** Si se pagó con dinero de la caja del punto. */
  deCaja: boolean;
}

/**
 * Dinero que sale o entra de la caja sin ser venta ni gasto:
 * retiro del dueño, depósito al banco o entrada de dinero (por ejemplo, cambio para dar vuelto).
 */
export type TipoMovimientoCaja = 'retiro' | 'deposito' | 'ingreso';
export const TIPOS_MOVIMIENTO_CAJA: TipoMovimientoCaja[] = ['retiro', 'deposito', 'ingreso'];

export interface MovimientoCaja extends Movimiento {
  tipo: TipoMovimientoCaja;
  monto: Centavos;
  nota?: string;
}

/** Pago a un proveedor por compras a crédito. El proveedor se identifica por su nombre. */
export interface PagoProveedor extends Movimiento {
  proveedor: string;
  monto: Centavos;
  /** Si se pagó con dinero de la caja del punto. */
  deCaja: boolean;
}

export interface Anulacion {
  por: Id;
  cuando: string;
  motivo: string;
}

export interface Venta extends Movimiento {
  productoId: Id;
  cantidad: Milesimas;
  precio: Centavos;
  /** Costo por unidad vigente al momento de vender. */
  costo: CostoUnitario;
  total: Centavos;
  formaPago: FormaPago;
  referencia?: string;
  capturaAdjuntoId?: Id;
  clienteId?: Id;
  anulada?: Anulacion;
  /** Ventas registradas juntas (varios productos en una misma venta) comparten este número. */
  ticketId?: Id;
  /** Precio de lista por unidad base cuando el dueño vendió a otro precio. */
  precioLista?: Centavos;
  /** Hecha en un celular sin costos: el celular del dueño le pone el costo al recibirla. */
  sinCosto?: boolean;
}

export interface Cliente {
  id: Id;
  negocioId: Id;
  usuarioId: Id;
  nombre: string;
  telefono?: string;
  creadoEn: string;
}

export interface Abono extends Movimiento {
  clienteId: Id;
  monto: Centavos;
  formaPago: Exclude<FormaPago, 'credito'>;
}

export interface MedicionInventario {
  productoId: Id;
  esperado: Milesimas;
  medido: Milesimas;
  diferencia: Milesimas;
  alerta: boolean;
  /** Ajuste generado cuando el dueño acepta la diferencia. */
  ajusteId?: Id;
}

export interface Cierre extends Movimiento {
  fondoInicial: Centavos;
  totalVendido: Centavos;
  porFormaPago: Record<FormaPago, Centavos>;
  abonosEfectivo: Centavos;
  abonosOtros: Centavos;
  gastosCaja: Centavos;
  /** Retiros del dueño y depósitos al banco. Los cierres anteriores a la versión 0.1.10 no lo tienen. */
  retiros?: Centavos;
  /** Entradas de dinero a la caja. */
  ingresos?: Centavos;
  /** Pagos a proveedores hechos con dinero de la caja. */
  pagosProveedores?: Centavos;
  /** Cuota diaria del punto el día del cierre; se suma al dinero esperado. */
  cuota?: Centavos;
  esperado: Centavos;
  contado: Centavos;
  diferencia: Centavos;
  inventario: MedicionInventario[];
  revisado?: { por: Id; cuando: string };
}

export interface Ajuste extends Movimiento {
  tipo: 'inventario' | 'venta';
  productoId?: Id;
  /** Cambio de inventario (positivo suma, negativo resta). */
  cantidad?: Milesimas;
  /** Corrección al total vendido (positivo suma, negativo resta). */
  monto?: Centavos;
  ventaId?: Id;
  cierreId?: Id;
  motivo: string;
}

export interface Adjunto {
  id: Id;
  negocioId: Id;
  blob: Blob;
  /** Foto del recibo de una compra: muestra costos, así que no llega a los celulares de los vendedores. */
  privado?: boolean;
  creadoEn: string;
}

/**
 * Celular conectado al negocio. Se guarda en todos los celulares para que el dueño vea cuáles hay y pueda quitarle el acceso a uno.
 * `publica`: su llave pública. `prueba`: firma con la llave del dueño; solo la tiene un celular del dueño.
 */
export interface Dispositivo {
  id: Id;
  negocioId: Id;
  /** Celular de un vendedor: el usuario que entra en él. */
  usuarioId?: Id;
  dueno: boolean;
  publica: string;
  prueba?: string;
  creadoEn: string;
  quitado?: { por: Id; cuando: string };
}

export const idExistencia = (puntoId: Id, productoId: Id) => `${puntoId}|${productoId}`;
