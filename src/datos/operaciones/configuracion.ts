import { ErrorDeNegocio } from '../errores';
import type { Repositorio } from '../repositorio';
import type { Centavos, Negocio, Producto, Punto, Usuario } from '../../dominio/tipos';
import { exigirDueno, nuevoId } from './comunes';

const pinValido = (pin: string) => /^\d{4}$/.test(pin);

/** Primer uso: crea el negocio, su primer punto de venta y el dueño. */
export async function crearNegocio(
  repo: Repositorio, d: { negocio: string; punto: string; dueno: string; pin: string }, ahora = new Date(),
): Promise<{ negocio: Negocio; dueno: Usuario; punto: Punto }> {
  if (!d.negocio.trim() || !d.punto.trim() || !d.dueno.trim()) throw new ErrorDeNegocio('nombreObligatorio');
  if (!pinValido(d.pin)) throw new ErrorDeNegocio('pinInvalido');
  const creadoEn = ahora.toISOString();
  const negocio: Negocio = {
    id: nuevoId(), nombre: d.negocio.trim(), moneda: 'HNL', toleranciaInventarioPct: 1, inventarioInsuficiente: 'avisar', creadoEn,
  };
  const punto: Punto = { id: nuevoId(), negocioId: negocio.id, nombre: d.punto.trim(), tipo: 'fijo', fondoInicial: 0, activo: true, creadoEn };
  const dueno: Usuario = { id: nuevoId(), negocioId: negocio.id, nombre: d.dueno.trim(), rol: 'dueno', pin: d.pin, activo: true, creadoEn };
  await repo.guardar({ negocios: [negocio], puntos: [punto], usuarios: [dueno] });
  return { negocio, dueno, punto };
}

export async function guardarNegocio(repo: Repositorio, usuario: Usuario, negocio: Negocio) {
  exigirDueno(usuario);
  if (!negocio.nombre.trim()) throw new ErrorDeNegocio('nombreObligatorio');
  await repo.guardar({ negocios: [negocio] });
}

export async function guardarPunto(repo: Repositorio, usuario: Usuario, punto: Punto) {
  exigirDueno(usuario);
  if (!punto.nombre.trim()) throw new ErrorDeNegocio('nombreObligatorio');
  await repo.guardar({ puntos: [punto] });
}

export async function guardarUsuario(repo: Repositorio, usuario: Usuario, editado: Usuario) {
  exigirDueno(usuario);
  if (!editado.nombre.trim()) throw new ErrorDeNegocio('nombreObligatorio');
  if (!pinValido(editado.pin)) throw new ErrorDeNegocio('pinInvalido');
  if (editado.rol === 'vendedor' && !editado.puntoId) throw new ErrorDeNegocio('puntoObligatorio');
  await repo.guardar({ usuarios: [editado] });
}

/** Guarda un producto. Si el precio cambia, queda en el historial de precios. */
export async function guardarProducto(repo: Repositorio, usuario: Usuario, producto: Producto, ahora = new Date()) {
  exigirDueno(usuario);
  if (!producto.nombre.trim()) throw new ErrorDeNegocio('nombreObligatorio');
  if (!(producto.precio > 0)) throw new ErrorDeNegocio('montoInvalido');
  const anterior: Centavos | undefined = (await repo.obtener('productos', producto.id))?.precio;
  await repo.guardar({
    productos: [producto],
    cambiosDePrecio: anterior === producto.precio ? [] : [{
      id: nuevoId(), negocioId: producto.negocioId, productoId: producto.id,
      anterior: anterior ?? 0, nuevo: producto.precio, usuarioId: usuario.id, creadoEn: ahora.toISOString(),
    }],
  });
}
