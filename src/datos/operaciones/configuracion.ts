import { ErrorDeNegocio } from '../errores';
import type { Repositorio } from '../repositorio';
import type { DatosIniciales } from '../../dominio/inicio';
import type { Centavos, Negocio, Producto, Punto, Usuario } from '../../dominio/tipos';
import { INICIO_DE_PLANES } from '../../config';
import { cupo, lleno, PLANES, type Plan } from '../../dominio/planes';
import { exigirDueno, nuevoId } from './comunes';
import { huellaDeCodigo, nuevoCodigoDeRecuperacion } from '../recuperacion';

/** Plan de este celular. Mientras no se cobre dentro de la app, todos están en el gratis. */
export const planActual = (): Plan => 'gratis';

/** Negocios propios (sin los de ejemplo) y cuántos permite el plan. */
export async function usoDeNegocios(repo: Repositorio, inicio = INICIO_DE_PLANES) {
  const propios = (await repo.negocios()).filter((n) => !n.esEjemplo);
  return { cantidad: propios.length, cupo: cupo(PLANES[planActual()].negocios, inicio, propios.map((n) => n.creadoEn)) };
}

/** Vendedores activos de un negocio y cuántos permite el plan. */
export async function usoDeVendedores(repo: Repositorio, negocioId: string, inicio = INICIO_DE_PLANES, sin?: string) {
  const activos = (await repo.listar('usuarios', { negocioId })).filter((u) => u.rol === 'vendedor' && u.activo);
  return {
    cantidad: activos.filter((u) => u.id !== sin).length,
    cupo: cupo(PLANES[planActual()].vendedoresPorNegocio, inicio, activos.map((u) => u.creadoEn)),
  };
}

async function revisarLimiteDeNegocios(repo: Repositorio) {
  const uso = await usoDeNegocios(repo);
  if (lleno(uso.cupo, uso.cantidad)) throw new ErrorDeNegocio('limiteNegocios');
}
import { registrarCompra } from './compras';

const pinValido = (pin: string) => /^\d{4}$/.test(pin);

/** Primer uso: crea el negocio, su primer punto de venta y el dueño. */
export async function crearNegocio(
  repo: Repositorio, d: { negocio: string; punto: string; dueno: string; pin: string }, ahora = new Date(),
): Promise<{ negocio: Negocio; dueno: Usuario; punto: Punto; codigo: string }> {
  if (!d.negocio.trim() || !d.punto.trim() || !d.dueno.trim()) throw new ErrorDeNegocio('nombreObligatorio');
  if (!pinValido(d.pin)) throw new ErrorDeNegocio('pinInvalido');
  await revisarLimiteDeNegocios(repo);
  const creadoEn = ahora.toISOString();
  const negocio: Negocio = {
    id: nuevoId(), nombre: d.negocio.trim(), moneda: 'HNL', toleranciaInventarioPct: 1, inventarioInsuficiente: 'bloquear', creadoEn,
  };
  const punto: Punto = { id: nuevoId(), negocioId: negocio.id, nombre: d.punto.trim(), tipo: 'fijo', fondoInicial: 0, activo: true, creadoEn };
  const dueno: Usuario = { id: nuevoId(), negocioId: negocio.id, nombre: d.dueno.trim(), rol: 'dueno', pin: d.pin, activo: true, creadoEn };
  const codigo = nuevoCodigoDeRecuperacion();
  negocio.recuperacion = await huellaDeCodigo(codigo, negocio.id);
  await repo.guardar({ negocios: [negocio], puntos: [punto], usuarios: [dueno] });
  return { negocio, dueno, punto, codigo };
}

/**
 * Crea de una vez el negocio con sus puntos, productos y vendedores.
 * El inventario que se tiene hoy entra como una primera compra en el primer punto,
 * para que el costo por unidad quede calculado desde el inicio.
 */
export async function crearNegocioCompleto(
  repo: Repositorio, d: DatosIniciales, notaInventario: string, ahora = new Date(),
): Promise<{ negocio: Negocio; dueno: Usuario; puntos: Punto[]; productos: Producto[]; codigo: string }> {
  if (!d.negocio.trim() || !d.dueno.trim()) throw new ErrorDeNegocio('nombreObligatorio');
  if (!pinValido(d.pin)) throw new ErrorDeNegocio('pinInvalido');
  if (d.puntos.length === 0) throw new ErrorDeNegocio('puntoObligatorio');
  if (d.productos.length === 0) throw new ErrorDeNegocio('productoObligatorio');
  if ([...d.puntos, ...d.productos, ...d.vendedores].some((x) => !x.nombre.trim())) throw new ErrorDeNegocio('nombreObligatorio');
  if (d.productos.some((p) => !(p.precio > 0))) throw new ErrorDeNegocio('precioObligatorio');
  if (d.productos.some((p) => p.inventario > 0 && !(p.costoInventario > 0))) throw new ErrorDeNegocio('costoInventarioObligatorio');
  if (d.vendedores.some((v) => !pinValido(v.pin))) throw new ErrorDeNegocio('pinInvalido');
  if (d.vendedores.some((v) => !d.puntos[v.punto])) throw new ErrorDeNegocio('puntoObligatorio');
  const cupoVendedores = cupo(PLANES[planActual()].vendedoresPorNegocio, INICIO_DE_PLANES, []);
  if (cupoVendedores !== undefined && d.vendedores.length > cupoVendedores) throw new ErrorDeNegocio('limiteVendedores');
  await revisarLimiteDeNegocios(repo);

  const creadoEn = ahora.toISOString();
  const negocio: Negocio = {
    id: nuevoId(), nombre: d.negocio.trim(), moneda: 'HNL', toleranciaInventarioPct: 1, inventarioInsuficiente: 'bloquear',
    variosProductos: d.variosProductos || undefined, giro: d.giro, creadoEn,
  };
  const codigo = nuevoCodigoDeRecuperacion();
  negocio.recuperacion = await huellaDeCodigo(codigo, negocio.id);
  const comun = { negocioId: negocio.id, activo: true, creadoEn };
  const puntos: Punto[] = d.puntos.map((p) => ({ ...comun, id: nuevoId(), nombre: p.nombre.trim(), tipo: p.tipo, fondoInicial: 0 }));
  const dueno: Usuario = { ...comun, id: nuevoId(), nombre: d.dueno.trim(), rol: 'dueno', pin: d.pin };
  const vendedores: Usuario[] = d.vendedores.map((v) => ({ ...comun, id: nuevoId(), nombre: v.nombre.trim(), rol: 'vendedor', pin: v.pin, puntoId: puntos[v.punto].id }));
  const productos: Producto[] = d.productos.map((p) => ({
    ...comun, id: nuevoId(), nombre: p.nombre.trim(), unidad: p.unidad, precio: p.precio, umbralBajo: 0,
    presentaciones: p.presentaciones.filter((x) => x.equivale > 0 && x.unidad !== p.unidad), servicio: p.servicio || undefined,
  }));
  await repo.guardar({
    negocios: [negocio], puntos, usuarios: [dueno, ...vendedores], productos,
    cambiosDePrecio: productos.map((p) => ({ id: nuevoId(), negocioId: negocio.id, productoId: p.id, anterior: 0, nuevo: p.precio, usuarioId: dueno.id, creadoEn })),
  });
  for (const [i, p] of d.productos.entries()) {
    if (p.inventario > 0 && !p.servicio) {
      await registrarCompra(repo, dueno, { puntoId: puntos[0].id, productoId: productos[i].id, cantidad: p.inventario, costoTotal: p.costoInventario, nota: notaInventario, ahora });
    }
  }
  return { negocio, dueno, puntos, productos, codigo };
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
  if (editado.rol === 'vendedor' && editado.activo) {
    const anterior = (await repo.listar('usuarios', { negocioId: editado.negocioId })).find((u) => u.id === editado.id);
    // Volver a guardar a un vendedor que ya estaba activo nunca se bloquea.
    if (!(anterior?.rol === 'vendedor' && anterior.activo)) {
      const uso = await usoDeVendedores(repo, editado.negocioId, INICIO_DE_PLANES, editado.id);
      if (lleno(uso.cupo, uso.cantidad)) throw new ErrorDeNegocio('limiteVendedores');
    }
  }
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

/** Crea un código de recuperación nuevo (el anterior deja de servir). Solo dueño. Devuelve el código para mostrarlo una vez. */
export async function nuevoCodigoDelNegocio(repo: Repositorio, usuario: Usuario): Promise<string> {
  exigirDueno(usuario);
  const negocio = await repo.obtener('negocios', usuario.negocioId);
  if (!negocio) throw new ErrorDeNegocio('noEncontrado');
  const codigo = nuevoCodigoDeRecuperacion();
  await repo.guardar({ negocios: [{ ...negocio, recuperacion: await huellaDeCodigo(codigo, negocio.id) }] });
  return codigo;
}

/** El dueño olvidó su PIN: con el código de recuperación pone uno nuevo. No hace falta haber entrado. */
export async function restablecerPin(repo: Repositorio, usuarioId: string, codigo: string, pinNuevo: string): Promise<Usuario> {
  const usuario = await repo.obtener('usuarios', usuarioId);
  if (!usuario || usuario.rol !== 'dueno') throw new ErrorDeNegocio('soloDueno');
  const negocio = await repo.obtener('negocios', usuario.negocioId);
  if (!negocio?.recuperacion || (await huellaDeCodigo(codigo, negocio.id)) !== negocio.recuperacion) throw new ErrorDeNegocio('codigoIncorrecto');
  if (!pinValido(pinNuevo)) throw new ErrorDeNegocio('pinInvalido');
  const nuevo = { ...usuario, pin: pinNuevo };
  await repo.guardar({ usuarios: [nuevo] });
  return nuevo;
}
