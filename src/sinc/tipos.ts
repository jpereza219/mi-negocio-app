import type { Tabla, Tablas } from '../datos/repositorio';
import type { Id } from '../dominio/tipos';

/** El inventario no viaja: cada celular lo calcula con los movimientos. */
export type TablaEnviada = Exclude<Tabla, 'existencias'>;
export const TABLAS_ENVIADAS: TablaEnviada[] = [
  'negocios', 'usuarios', 'puntos', 'productos', 'cambiosDePrecio', 'clientes', 'compras', 'gastos', 'ventas', 'abonos', 'cierres', 'ajustes', 'movimientosCaja', 'pagosProveedores', 'adjuntos', 'dispositivos',
];

/**
 * Registros con la hora de su último cambio (`t`, milisegundos). Si dos celulares cambian el mismo registro, queda el más reciente.
 * `b`: la versión que tenía el celular cuando lo cambió. Si es más vieja que la de quien lo recibe,
 * los dos lo cambiaron sin enterarse y se avisa al dueño.
 */
export type Registros = { [K in TablaEnviada]?: { r: Tablas[K]; t: number; b?: number }[] };

/** Registros que el dueño edita (los demás solo se agregan): en ellos se buscan cambios cruzados. */
export const TABLAS_EDITABLES: TablaEnviada[] = ['negocios', 'usuarios', 'puntos', 'productos', 'clientes'];

/** Aviso de un cambio hecho en este celular que quedó reemplazado por el de otro celular. Solo vive en este celular. */
export interface AvisoDeCambio {
  id: string;
  negocioId: Id;
  tabla: TablaEnviada;
  registroId: Id;
  nombre: string;
  /** Precio que había puesto este celular y el que quedó (solo productos, si cambió). */
  precioAntes?: number;
  precioAhora?: number;
  creadoEn: string;
  visto?: boolean;
}

/** Estado de la conexión de un negocio en este celular. */
export interface EstadoSinc {
  negocioId: Id;
  /** Llave de cifrado. Solo está en los celulares del negocio. */
  llave: string;
  canal: string;
  /** Identifica a este celular entre los del negocio. */
  dispositivo: string;
  /** Último mensaje del servidor que ya se recibió. */
  cursor: number;
  /** Última vez que se envió y recibió todo sin errores. */
  ultimaVez?: string;
  error?: 'sinConexion' | 'servidor';
  /** Celular de un vendedor: solo ese usuario puede entrar en este celular. */
  usuarioId?: Id;
  /** Llave del dueño: solo la tienen sus celulares. Con ella viajan los costos, que no llegan a los vendedores. */
  llaveDueno?: string;
  canalDueno?: string;
  cursorDueno?: number;
  /** Llaves propias de este celular (ver Dispositivo). La privada nunca sale de aquí. */
  privada?: JsonWebKey;
  publica?: string;
  /** El negocio cambió de llave y no se la dieron a este celular: quedó desconectado. */
  desconectado?: boolean;
  /** Lo que falta avisar a los demás después de conectarse o de cambiar de llaves. Si se corta el internet, se reintenta al ponerse al día. */
  falta?: ('registro' | 'copia' | 'pedirCopia')[];
  /**
   * Buzones que este celular del dueño dejó al cambiar las llaves, con el aviso del cambio. El aviso se repite
   * cada pocos días: así un celular que estuvo semanas sin internet también se entera y sigue conectado.
   */
  anteriores?: { llave: string; canal: string; aviso: Mensaje; enviado: string }[];
}

export interface Pendiente { n: number; negocioId: Id; t: number; registros: Registros }

/** Lo que el motor de conexión necesita de la base de datos del celular. */
export interface AlmacenDeSinc {
  leerSinc(negocioId: Id): Promise<EstadoSinc | undefined>;
  listarSinc(): Promise<EstadoSinc[]>;
  guardarSinc(estado: EstadoSinc): Promise<void>;
  pendientes(negocioId: Id): Promise<Pendiente[]>;
  contarPendientes(negocioId: Id): Promise<number>;
  quitarPendientes(ns: number[]): Promise<void>;
  /** Guarda lo recibido de otro celular y recalcula el inventario. Devuelve cuántos registros cambiaron. */
  aplicar(negocioId: Id, registros: Registros): Promise<number>;
  /** Todos los registros del negocio, para la copia completa. */
  todo(negocioId: Id): Promise<Registros>;
  /** Celular del dueño: pone el costo a las ventas hechas en celulares sin costos. Devuelve cuántas completó. */
  completarCostos(negocioId: Id): Promise<number>;
  /** Borra el negocio de este celular (cuando el dueño le quitó el acceso). */
  borrarNegocio(negocioId: Id): Promise<void>;
}

/** Mensaje entre celulares, antes de cifrar. */
export interface Mensaje {
  v: 1;
  de: string;
  tipo: 'cambios' | 'copia' | 'pedirCopia' | 'llaves';
  registros?: RegistrosEnTexto;
  /** tipo 'llaves': llave pública de quien envía, llaves nuevas cifradas para cada celular y celulares quitados. */
  pub?: string;
  llaves?: Record<string, string>;
  quitados?: string[];
}
/** Igual que Registros, pero con las fotos convertidas a texto para poder enviarlas. */
export type RegistrosEnTexto = { [K in TablaEnviada]?: { r: unknown; t: number; b?: number }[] };

/** Servidor puente: guarda mensajes cifrados por 7 días y los entrega en orden. No puede leerlos. */
export interface Puente {
  enviar(canal: string, datos: string): Promise<void>;
  recibir(canal: string, desde: number): Promise<{ mensajes: { id: number; datos: string }[]; hayMas: boolean }>;
}
