const TRAZOS = {
  venta: 'M3 6h2l2.4 10h10.2L20 8H7.5M9 20a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z',
  dia: 'M4 6h16M4 12h16M4 18h10',
  cierre: 'M6 11V8a6 6 0 1112 0v3M5 11h14v10H5z',
  panel: 'M4 20V10m6 10V4m6 16v-8m4 8H2',
  credito: 'M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21a8 8 0 0116 0',
  mas: 'M5 12h.01M12 12h.01M19 12h.01',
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
} as const;

export type NombreIcono = keyof typeof TRAZOS;

/** Ícono decorativo: siempre acompaña a un texto, por eso se oculta a los lectores de pantalla. */
export function Icono({ nombre, className = 'size-6' }: { nombre: NombreIcono; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
