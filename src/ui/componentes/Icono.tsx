const TRAZOS = {
  voz: 'M4 10v4h4l5 4V6L8 10zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11',
  venta: 'M3 6h2l2.4 10h10.2L20 8H7.5M9 20a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z',
  dia: 'M4 6h16M4 12h16M4 18h10',
  cierre: 'M6 11V8a6 6 0 1112 0v3M5 11h14v10H5z',
  panel: 'M4 20V10m6 10V4m6 16v-8m4 8H2',
  credito: 'M6 3h9l4 4v14H6zM9 9h4M9 13h7M9 17h7',
  mas: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  volver: 'M15 5l-7 7 7 7',
  borrar: 'M9 5h11v14H9l-6-7zM13 9l4 6m0-6l-4 6',
  ok: 'M5 13l4 4L19 7',
  alerta: 'M12 9v4m0 4h.01M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
  info: 'M12 16v-5m0-3h.01M12 21a9 9 0 100-18 9 9 0 000 18z',
  error: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9 9l6 6m0-6l-6 6',
  compra: 'M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10',
  gasto: 'M4 6h16v12H4zM4 10h16M8 15h3',
  config: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.3l2-1.5-2-3.4-2.3.9a7 7 0 00-2.2-1.3L14 3h-4l-.4 2.4a7 7 0 00-2.2 1.3l-2.3-.9-2 3.4 2 1.5a7 7 0 000 2.6l-2 1.5 2 3.4 2.3-.9a7 7 0 002.2 1.3L10 21h4l.4-2.4a7 7 0 002.2-1.3l2.3.9 2-3.4-2-1.5c.07-.4.1-.9.1-1.3z',
  salir: 'M10 5H5v14h5M14 8l4 4-4 4M18 12H9',
  efectivo: 'M3 7h18v10H3zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  transferencia: 'M4 9h13l-3-3M20 15H7l3 3',
  tarjeta: 'M3 6h18v12H3zM3 10h18M7 15h4',
  contacto: 'M6 8a6 6 0 010 8M10 5.5a10 10 0 010 13M14 3a14 14 0 010 18M2.5 12h.01',
  otro: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9.5a2.5 2.5 0 114 2c-.8.6-1.5 1-1.5 2m0 3h.01',
  compartir: 'M8 12l8-5M8 12l8 5M6 14a2 2 0 100-4 2 2 0 000 4zm12-5a2 2 0 100-4 2 2 0 000 4zm0 10a2 2 0 100-4 2 2 0 000 4z',
  descargar: 'M12 4v11m0 0l-4-4m4 4l4-4M5 20h14',
  agregar: 'M12 5v14M5 12h14',
  buscar: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  quitar: 'M6 6l12 12M18 6L6 18',
  ubicacion: 'M12 21s-7-6.2-7-12a7 7 0 0114 0c0 5.8-7 12-7 12zM12 11.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  siguiente: 'M9 5l7 7-7 7',
  imagen: 'M4 5h16v14H4zM4 16l4.5-4.5 3.5 3.5 3-3 5 5M9 9.5h.01',
  archivo: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  repetir: 'M4 12a8 8 0 0114-5.3L20 9M20 4v5h-5M20 12a8 8 0 01-14 5.3L4 15M4 20v-5h5',
  gota: 'M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z',
  celular: 'M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2',
  foto: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16a3 3 0 100-6 3 3 0 000 6z',
  editar: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2',
  usuario: 'M16 8a4 4 0 11-8 0 4 4 0 018 0zM4 21a8 8 0 0116 0',
  tienda: 'M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 01-6 0 3 3 0 01-6 0 3 3 0 01-6 0zM10 20v-5h4v5',
  inventario: 'M4 7h16v13H4zM8 7V4h8v3M4 12h16',
  // Íconos de productos y tipos de negocio.
  barril: 'M7 3h10c1.3 3 1.3 15 0 18H7c-1.3-3-1.3-15 0-18zM6.2 8h11.6M6.2 16h11.6',
  pipa: 'M2 7.5A3.5 3.5 0 015.5 4h5a3.5 3.5 0 010 7h-5A3.5 3.5 0 012 7.5zM3 11v5M15 16V9h3l3 4v3h-1M8 16h6M5.5 18a2 2 0 100-4 2 2 0 000 4zm11 0a2 2 0 100-4 2 2 0 000 4z',
  bidon: 'M6 7h9l3 3v10H6zM9 4h4v3M9.5 12.5l5 5m0-5l-5 5',
  surtidor: 'M4 21V5a2 2 0 012-2h6a2 2 0 012 2v16M2 21h14M6 8h6M14 11h2a1.5 1.5 0 011.5 1.5v4a1.5 1.5 0 003 0V8L18 5.5',
  cilindro: 'M9 3h6M12 3v2M7 10a5 5 0 0110 0v9a2 2 0 01-2 2H9a2 2 0 01-2-2zM7 13h10',
  llama: 'M12 21a6 6 0 006-6c0-4-3-6-3-10-3 1.5-4 4-4 6.5-1-.7-1.7-1.7-2-3C7.5 10.5 6 12.5 6 15a6 6 0 006 6z',
  mototaxi: 'M4 12V6a1 1 0 011-1h9l4 6M3 12h15l3 3v1H3zM8 5v7M6.5 19a2 2 0 100-4 2 2 0 000 4zm11 0a2 2 0 100-4 2 2 0 000 4z',
  moto: 'M5 18a3 3 0 100-6 3 3 0 000 6zm14 0a3 3 0 100-6 3 3 0 000 6zM5 15h5l3-5h3l3 5M13 10l-2-3H8M16 10l-1-3h2',
  carro: 'M2 15v-3.5L5 11l3-4h7l3.5 4 3 .5V15h-2M9 15h6M6.5 17a2 2 0 100-4 2 2 0 000 4zm11 0a2 2 0 100-4 2 2 0 000 4zM5 11h13.5',
  ruta: 'M8 19h8a3.5 3.5 0 000-7H8a3.5 3.5 0 010-7h8M4.5 19h.01M19.5 5h.01',
  llanta: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 15a3 3 0 100-6 3 3 0 000 6zM12 3v6m0 6v6M3 12h6m6 0h6',
  bujia: 'M12 2v3M9.5 5h5v4h-5zM10 9h4v3h-4zM8.5 12h7l-1 6h-5zM12 18v2l2 1',
  aceite: 'M3 11h11l5-4 2 1.5L16 14v5H3zM6 11V8h5v3',
  bateria: 'M3 8h18v12H3zM6 8V5h3v3M15 8V5h3v3M6 14h3M15 14h4M17 12v4',
  filtro: 'M7 4h10v16H7zM7 8h10M7 16h10M10 8v8M14 8v8',
  llave: 'M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z',
  tuerca: 'M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5zM12 15a3 3 0 100-6 3 3 0 000 6z',
  frenos: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM12 6.5h.01M17.5 12h.01M12 17.5h.01M6.5 12h.01',
  foco: 'M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0012 3z',
  cadena: 'M9 15l6-6M8 10.5L5.5 13a3.5 3.5 0 005 5L13 15.5M16 13.5l2.5-2.5a3.5 3.5 0 00-5-5L11 8.5',
  perfume: 'M10 3h4v3h-4zM12 6v2M6 8h12v12a1 1 0 01-1 1H7a1 1 0 01-1-1zM9 13h6',
  botella: 'M10 2h4v4l2 3v12H8V9l2-3zM8 13h8',
  caja: 'M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10',
  bolsa: 'M5 8h14l-1 13H6zM9 8V6a3 3 0 016 0v2',
  etiqueta: 'M3 12V3h9l9 9-9 9zM7.5 7.5h.01',
  martillo: 'M14 4l6 6-2 2-6-6zM13 7l-9 9 4 4 9-9',
  camisa: 'M8 3L3 6l2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 01-8 0z',
  comida: 'M3 12h18a9 9 0 01-18 0zM8 4c0 2 2 2 2 4M13 4c0 2 2 2 2 4',
} as const;

export type NombreIcono = keyof typeof TRAZOS;

/** Íconos que se pueden elegir para un producto, en el orden en que se ofrecen. */
export const ICONOS_PRODUCTO = ["gota", "barril", "pipa", "bidon", "surtidor", "cilindro", "llama", "mototaxi", "moto", "carro", "ruta", "llanta", "bujia", "aceite", "bateria", "filtro", "llave", "tuerca", "frenos", "foco", "cadena", "perfume", "botella", "caja", "bolsa", "etiqueta", "martillo", "camisa", "comida", "tienda"] as const satisfies readonly NombreIcono[];
export type IconoProducto = (typeof ICONOS_PRODUCTO)[number];

/** Ícono decorativo: siempre acompaña a un texto, por eso se oculta a los lectores de pantalla. */
export function Icono({ nombre, className = 'size-6' }: { nombre: NombreIcono; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
