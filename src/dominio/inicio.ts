import type { Centavos, Milesimas, Presentacion, Unidad } from './tipos';

/** Datos con los que se crea un negocio de una sola vez (asistente de inicio o formulario en archivo). */
export interface ProductoInicial {
  nombre: string;
  unidad: Unidad;
  precio: Centavos;
  presentaciones: Presentacion[];
  /** Lo que tiene hoy. Opcional: 0 si no se indica. */
  inventario: Milesimas;
  /** Lo que costó ese inventario en total. Obligatorio si hay inventario. */
  costoInventario: Centavos;
  /** Servicio: no lleva inventario. */
  servicio?: boolean;
}
export interface PuntoInicial { nombre: string; tipo: 'fijo' | 'movil' }
export interface VendedorInicial { nombre: string; pin: string; /** Posición en la lista de puntos. */ punto: number }
export interface DatosIniciales {
  negocio: string;
  dueno: string;
  pin: string;
  puntos: PuntoInicial[];
  productos: ProductoInicial[];
  vendedores: VendedorInicial[];
  /** Venta con varios productos a la vez. */
  variosProductos?: boolean;
}

/** Equivalencias conocidas, en milésimas de la unidad base: 1 galón = 3.785 litros. */
const EQUIVALENCIAS: Partial<Record<Unidad, Partial<Record<Unidad, Milesimas>>>> = {
  litro: { galon: 3785, barril: 208198 },
  galon: { barril: 55000 },
};
/** Cuántas unidades base equivale una unidad de la presentación, si es una medida conocida. */
export const equivalenciaConocida = (base: Unidad, presentacion: Unidad): Milesimas | undefined => EQUIVALENCIAS[base]?.[presentacion];

/** Tipos de negocio del asistente: cada uno propone un punto y productos para no empezar de cero. */
export type Giro = 'combustible' | 'agua' | 'gas' | 'mototaxi' | 'repuestos' | 'perfumes' | 'tienda';
export const GIROS: Giro[] = ['combustible', 'agua', 'gas', 'mototaxi', 'repuestos', 'perfumes', 'tienda'];
export const BASE_DE_GIRO: Record<Giro, {
  tipoPunto: 'fijo' | 'movil'; variosProductos?: boolean;
  productos: { unidad: Unidad; presentaciones: Presentacion[]; servicio?: boolean }[];
}> = {
  combustible: {
    tipoPunto: 'fijo',
    productos: [
      { unidad: 'litro', presentaciones: [{ unidad: 'galon', equivale: 3785 }] },
      { unidad: 'litro', presentaciones: [{ unidad: 'galon', equivale: 3785 }] },
    ],
  },
  agua: { tipoPunto: 'movil', productos: [{ unidad: 'barril', presentaciones: [] }] },
  gas: { tipoPunto: 'fijo', productos: [{ unidad: 'cilindro', presentaciones: [] }, { unidad: 'cilindro', presentaciones: [] }] },
  mototaxi: {
    tipoPunto: 'movil',
    productos: [{ unidad: 'viaje', presentaciones: [], servicio: true }, { unidad: 'viaje', presentaciones: [], servicio: true }],
  },
  repuestos: {
    tipoPunto: 'fijo', variosProductos: true,
    productos: [{ unidad: 'unidad', presentaciones: [] }, { unidad: 'servicio', presentaciones: [], servicio: true }],
  },
  perfumes: { tipoPunto: 'fijo', variosProductos: true, productos: [{ unidad: 'frasco', presentaciones: [] }] },
  tienda: { tipoPunto: 'fijo', variosProductos: true, productos: [{ unidad: 'unidad', presentaciones: [] }] },
};
