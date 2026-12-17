import type {
  Abono, Adjunto, Ajuste, CambioDePrecio, Cierre, Cliente, Compra, Dia, Existencia, Gasto, Id,
  Dispositivo, MovimientoCaja, Negocio, PagoProveedor, Producto, Punto, Usuario, Venta,
} from '../dominio/tipos';

/** Las tablas del modelo y el tipo de registro de cada una. */
export interface Tablas {
  negocios: Negocio;
  usuarios: Usuario;
  puntos: Punto;
  productos: Producto;
  cambiosDePrecio: CambioDePrecio;
  existencias: Existencia;
  compras: Compra;
  gastos: Gasto;
  ventas: Venta;
  clientes: Cliente;
  abonos: Abono;
  cierres: Cierre;
  ajustes: Ajuste;
  movimientosCaja: MovimientoCaja;
  pagosProveedores: PagoProveedor;
  adjuntos: Adjunto;
  dispositivos: Dispositivo;
}
export type Tabla = keyof Tablas;

/** Tablas cuyos registros llevan día y punto, y se pueden filtrar por ellos. */
export type TablaConDia = 'compras' | 'gastos' | 'ventas' | 'abonos' | 'cierres' | 'ajustes' | 'movimientosCaja' | 'pagosProveedores';

export interface Filtro {
  negocioId: Id;
  puntoId?: Id;
  /** Días incluidos, 'AAAA-MM-DD'. Solo aplican a las tablas con día. */
  desde?: Dia;
  hasta?: Dia;
}

/** Conjunto de registros que se guardan juntos: o se guardan todos o ninguno. */
export type Lote = { [K in Tabla]?: Tablas[K][] };

/**
 * Capa de datos. Las pantallas y las operaciones solo conocen esta interfaz.
 * Hoy la implementa Dexie (IndexedDB); mañana puede implementarla Supabase.
 * No existe "borrar": los registros se anulan o se ajustan.
 */
export interface Repositorio {
  negocios(): Promise<Negocio[]>;
  obtener<K extends Tabla>(tabla: K, id: string): Promise<Tablas[K] | undefined>;
  listar<K extends Exclude<Tabla, 'negocios'>>(tabla: K, filtro: Filtro): Promise<Tablas[K][]>;
  /** Inserta o reemplaza por id, en una sola transacción. */
  guardar(lote: Lote): Promise<void>;
}
