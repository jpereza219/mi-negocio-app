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

export type Unidad = 'litro' | 'galon' | 'barril' | 'viaje' | 'cilindro' | 'unidad';
export const UNIDADES: Unidad[] = ['litro', 'galon', 'barril', 'viaje', 'cilindro', 'unidad'];

/** 'sinContacto': cobro con tarjeta o celular acercado, hecho con la app del banco. La app solo lo registra. */
export type FormaPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'sinContacto' | 'credito' | 'otro';
export const FORMAS_PAGO: FormaPago[] = ['efectivo', 'transferencia', 'tarjeta', 'sinContacto', 'credito', 'otro'];

export type Rol = 'dueno' | 'vendedor';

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
  toleranciaInventarioPct: number;
  inventarioInsuficiente: 'avisar' | 'bloquear';
  transferencia?: DatosTransferencia;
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
  nota?: string;
  reciboAdjuntoId?: Id;
  inventarioAntes: Milesimas;
  costoAntes: CostoUnitario;
  costoDespues: CostoUnitario;
  /** Precio de venta vigente al comprar, para estimar la ganancia de la compra. */
  precioVigente: Centavos;
}

export interface Gasto extends Movimiento {
  concepto: string;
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
  creadoEn: string;
}

export const idExistencia = (puntoId: Id, productoId: Id) => `${puntoId}|${productoId}`;
