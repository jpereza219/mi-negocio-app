import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { abrirBase } from '../datos/dexie/bd';
import { RepositorioDexie } from '../datos/dexie/repositorioDexie';
import { cargarEjemplo } from '../datos/ejemplo';
import {
  ajustarInventario, anularVenta, ponerCostoDeCompra, crearNegocioCompleto, guardarProducto, registrarCompra, registrarVenta,
} from '../datos/operaciones';
import { recalcularExistencias } from '../dominio/existencias';
import type { Negocio, Producto, Punto, Usuario } from '../dominio/tipos';
import { canalDe, cifrar, descifrar, llaveEntre, llaveValida, nuevaLlave, nuevoParDeLlaves } from './cifrado';
import { activar, ErrorDeSinc, codigoDe, codigoDeInvitacion, esDelDueno, llaveDuenoDe, quitarAcceso, sincronizar, unirse, usuarioDe } from './motor';
import { PuenteEnMemoria } from './puente';

let n = 0;
const celular = () => new RepositorioDexie(abrirBase(`sinc-${++n}`));
const DIA = 24 * 3600 * 1000;
const porId = <T extends { id: string }>(xs: T[]) => [...xs].sort((a, b) => a.id.localeCompare(b.id));
const inventario = async (r: RepositorioDexie, negocioId: string) => porId(await r.listar('existencias', { negocioId }));

let dueno: RepositorioDexie, vendedor: RepositorioDexie, puente: PuenteEnMemoria;
let negocio: Negocio, usuarioDueno: Usuario, usuarioVendedor: Usuario, punto: Punto, gasolina: Producto, codigo: string;

beforeEach(async () => {
  dueno = celular(); vendedor = celular(); puente = new PuenteEnMemoria();
  const creado = await crearNegocioCompleto(dueno, {
    negocio: 'Combustible El Roble', dueno: 'Juan', pin: '2468', puntos: [{ nombre: 'Casa', tipo: 'fijo' }],
    productos: [{ nombre: 'Gasolina', unidad: 'litro', precio: 3200, presentaciones: [], inventario: 200000, costoInventario: 500000 }],
    vendedores: [{ nombre: 'María', pin: '1111', punto: 0 }],
  }, 'Inventario al empezar');
  ({ negocio, dueno: usuarioDueno } = creado); punto = creado.puntos[0]; gasolina = creado.productos[0];
  await activar(dueno, puente, negocio.id);
  codigo = codigoDeInvitacion((await dueno.leerSinc(negocio.id))!);
  await unirse(vendedor, puente, codigo);
  usuarioVendedor = (await vendedor.listar('usuarios', { negocioId: negocio.id })).find((u) => u.rol === 'vendedor')!;
});
const vender = (r: RepositorioDexie, u: Usuario, litros: number) =>
  registrarVenta(r, u, { puntoId: punto.id, productoId: gasolina.id, cantidad: litros * 1000, total: litros * 3200, formaPago: 'efectivo' });

describe('cifrado', () => {
  it('lo cifrado solo se lee con la misma llave', async () => {
    const llave = nuevaLlave();
    expect(llaveValida(llave)).toBe(true);
    const mensaje = await cifrar(llave, { venta: 'L 320.00 a Don Pedro', lista: [1, 2, 3] });
    expect(mensaje).not.toContain('Pedro');
    expect(await descifrar(llave, mensaje)).toEqual({ venta: 'L 320.00 a Don Pedro', lista: [1, 2, 3] });
    await expect(descifrar(nuevaLlave(), mensaje)).rejects.toThrow();
    await expect(descifrar(llave, mensaje.slice(0, -8) + 'AAAAAAA=')).rejects.toThrow();
  });
  it('el nombre del buzón sale de la llave y no la revela', async () => {
    const llave = nuevaLlave();
    expect(await canalDe(llave)).toMatch(/^[0-9a-f]{32}$/);
    expect(await canalDe(llave)).toBe(await canalDe(llave));
    expect(await canalDe(llave)).not.toBe(await canalDe(nuevaLlave()));
  });
  it('acepta el código solo o dentro del enlace', () => {
    const llave = nuevaLlave();
    expect(codigoDe(` https://ejemplo.hn/app/#/unir/${llave}\n`)).toBe(llave);
    expect(codigoDe(llave)).toBe(llave);
    expect(codigoDe('hola')).toBeNull();
  });
});

describe('conexión entre celulares', () => {
  it('el celular nuevo recibe el negocio completo con su inventario', async () => {
    const f = { negocioId: negocio.id };
    expect(await vendedor.negocios()).toEqual(await dueno.negocios());
    expect(porId(await vendedor.listar('usuarios', f))).toEqual(porId(await dueno.listar('usuarios', f)));
    expect(porId(await vendedor.listar('productos', f))).toEqual(porId(await dueno.listar('productos', f)));
    expect(await inventario(vendedor, negocio.id)).toEqual([expect.objectContaining({ cantidad: 200000, costo: 250000 })]);
  });

  it('el servidor solo guarda texto cifrado', () => {
    const todo = JSON.stringify(puente.mensajes);
    for (const secreto of ['Roble', 'Juan', 'María', '2468', 'Gasolina', codigo, negocio.id]) expect(todo).not.toContain(secreto);
    expect(puente.mensajes.length).toBeGreaterThan(0);
  });

  it('un código equivocado no conecta y no guarda nada', async () => {
    const otro = celular();
    await expect(unirse(otro, puente, nuevaLlave())).rejects.toMatchObject({ clave: 'codigoInvalido' });
    await expect(unirse(otro, puente, 'abc')).rejects.toMatchObject({ clave: 'codigoInvalido' });
    expect(await otro.negocios()).toEqual([]);
  });

  it('la venta del vendedor llega al dueño y el inventario baja', async () => {
    const venta = await vender(vendedor, usuarioVendedor, 10);
    expect(await vendedor.contarPendientes(negocio.id)).toBe(1);
    expect(await sincronizar(vendedor, puente, negocio.id)).toEqual({ enviados: 1, recibidos: 0 });
    expect(await vendedor.contarPendientes(negocio.id)).toBe(0);
    // Llega por los dos buzones (sin costos y con costos) y queda la copia con costos.
    expect((await sincronizar(dueno, puente, negocio.id)).recibidos).toBeGreaterThan(0);
    expect(await dueno.obtener('ventas', venta.id)).toEqual(venta);
    expect((await inventario(dueno, negocio.id))[0].cantidad).toBe(190000);
    // Recibir de nuevo no duplica nada.
    expect((await sincronizar(dueno, puente, negocio.id)).recibidos).toBe(0);
    expect(await dueno.listar('ventas', { negocioId: negocio.id })).toHaveLength(1);
  });

  it('sin conexión la venta queda pendiente y sale cuando vuelve la red', async () => {
    puente.caido = true;
    await vender(vendedor, usuarioVendedor, 5);
    await expect(sincronizar(vendedor, puente, negocio.id)).rejects.toMatchObject({ clave: 'sinConexion' });
    expect(await vendedor.contarPendientes(negocio.id)).toBe(1);
    expect((await vendedor.leerSinc(negocio.id))?.error).toBe('sinConexion');
    puente.caido = false;
    await sincronizar(vendedor, puente, negocio.id);
    expect((await vendedor.leerSinc(negocio.id))?.error).toBeUndefined();
    await sincronizar(dueno, puente, negocio.id);
    expect((await inventario(dueno, negocio.id))[0].cantidad).toBe(195000);
  });

  it('si los dos trabajan al mismo tiempo, los dos celulares terminan iguales', async () => {
    const v1 = await vender(vendedor, usuarioVendedor, 10);
    await vender(vendedor, usuarioVendedor, 20);
    await registrarCompra(dueno, usuarioDueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 100000, costoTotal: 280000 });
    await ajustarInventario(dueno, usuarioDueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: -1500, motivo: 'Derrame' });
    await anularVenta(vendedor, usuarioVendedor, v1.id, 'Error al cobrar');
    for (const r of [vendedor, dueno, vendedor, dueno]) await sincronizar(r, puente, negocio.id);
    const f = { negocioId: negocio.id };
    // 200 − 20 (la de 10 se anuló) + 100 − 1.5 = 278.5 litros
    expect((await inventario(dueno, negocio.id))[0].cantidad).toBe(278500);
    expect(await inventario(vendedor, negocio.id)).toEqual(await inventario(dueno, negocio.id));
    for (const tabla of ['ventas', 'compras', 'ajustes'] as const) expect(porId(await vendedor.listar(tabla, f))).toEqual(porId(await dueno.listar(tabla, f)));
    expect((await dueno.obtener('ventas', v1.id))?.anulada?.motivo).toBe('Error al cobrar');
  });

  it('un cambio de precio del dueño llega al vendedor, y un cambio viejo no pisa uno nuevo', async () => {
    await guardarProducto(dueno, usuarioDueno, { ...gasolina, precio: 3350 });
    await sincronizar(dueno, puente, negocio.id);
    await sincronizar(vendedor, puente, negocio.id);
    expect((await vendedor.obtener('productos', gasolina.id))?.precio).toBe(3350);
    expect(await vendedor.aplicar(negocio.id, { productos: [{ r: { ...gasolina, precio: 1 }, t: 5 }] })).toBe(0);
    expect((await vendedor.obtener('productos', gasolina.id))?.precio).toBe(3350);
  });
  it('si dos celulares cambian el mismo precio sin enterarse, avisa en el que perdió su cambio', async () => {
    const espera = () => new Promise((r) => setTimeout(r, 5));
    // El segundo celular del dueño es el mismo usuario dueño en otro teléfono.
    await guardarProducto(dueno, usuarioDueno, { ...gasolina, precio: 3300 });
    await espera();
    await guardarProducto(vendedor, usuarioDueno, { ...gasolina, precio: 3400 });
    await sincronizar(dueno, puente, negocio.id);
    await sincronizar(vendedor, puente, negocio.id);
    await sincronizar(dueno, puente, negocio.id);
    expect((await dueno.obtener('productos', gasolina.id))?.precio).toBe(3400);
    expect((await vendedor.obtener('productos', gasolina.id))?.precio).toBe(3400);
    const avisos = await dueno.avisosDeCambios(negocio.id);
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ tabla: 'productos', nombre: 'Gasolina', precioAntes: 3300, precioAhora: 3400 });
    expect(await vendedor.avisosDeCambios(negocio.id)).toHaveLength(0);
    await dueno.marcarAvisosVistos(avisos.map((x) => x.id));
    expect(await dueno.avisosDeCambios(negocio.id)).toHaveLength(0);
  });

  it('cambios uno después del otro no son un cambio cruzado', async () => {
    await guardarProducto(dueno, usuarioDueno, { ...gasolina, precio: 3300 });
    await sincronizar(dueno, puente, negocio.id);
    await sincronizar(vendedor, puente, negocio.id);
    await guardarProducto(vendedor, usuarioDueno, { ...gasolina, precio: 3400 });
    await sincronizar(vendedor, puente, negocio.id);
    await sincronizar(dueno, puente, negocio.id);
    expect((await dueno.obtener('productos', gasolina.id))?.precio).toBe(3400);
    expect(await dueno.avisosDeCambios(negocio.id)).toHaveLength(0);
    expect(await vendedor.avisosDeCambios(negocio.id)).toHaveLength(0);
  });

  it('un servicio vendido en otro celular no crea inventario', async () => {
    const lavado: Producto = { ...gasolina, id: crypto.randomUUID(), nombre: 'Lavado', unidad: 'servicio', precio: 10000, presentaciones: [], servicio: true };
    await guardarProducto(dueno, usuarioDueno, lavado);
    await sincronizar(dueno, puente, negocio.id);
    await sincronizar(vendedor, puente, negocio.id);
    await registrarVenta(vendedor, usuarioVendedor, { puntoId: punto.id, productoId: lavado.id, cantidad: 1000, total: 10000, formaPago: 'efectivo' });
    await sincronizar(vendedor, puente, negocio.id);
    await sincronizar(dueno, puente, negocio.id);
    expect(await dueno.listar('ventas', { negocioId: negocio.id })).toHaveLength(1);
    expect((await inventario(dueno, negocio.id)).some((x) => x.productoId === lavado.id)).toBe(false);
    expect(await inventario(dueno, negocio.id)).toEqual(await inventario(vendedor, negocio.id));
  });

  it('no acepta registros de otro negocio', async () => {
    expect(await vendedor.aplicar(negocio.id, { productos: [{ r: { ...gasolina, id: 'x', negocioId: 'otro' }, t: Date.now() }] })).toBe(0);
  });

  it('tras más de 7 días sin conexión se pone al día con una copia completa', async () => {
    const venta = await vender(vendedor, usuarioVendedor, 10);
    await sincronizar(vendedor, puente, negocio.id);
    const despues = Date.now() + 8 * DIA;
    puente.ahora = () => despues; // El servidor ya borró la venta.
    await sincronizar(dueno, puente, negocio.id, new Date(despues));
    expect(await dueno.obtener('ventas', venta.id)).toBeUndefined();
    await sincronizar(vendedor, puente, negocio.id, new Date(despues)); // Ve el pedido y sube su copia.
    await sincronizar(dueno, puente, negocio.id, new Date(despues));
    expect(await dueno.obtener('ventas', venta.id)).toEqual(venta);
    expect(await inventario(vendedor, negocio.id)).toEqual(await inventario(dueno, negocio.id));
  });

  it('un negocio sin conectar no deja nada en la cola', async () => {
    const solo = celular();
    const { negocio: otro } = await crearNegocioCompleto(solo, {
      negocio: 'N', dueno: 'D', pin: '1234', puntos: [{ nombre: 'P', tipo: 'fijo' }],
      productos: [{ nombre: 'X', unidad: 'unidad', precio: 100, presentaciones: [], inventario: 0, costoInventario: 0 }], vendedores: [],
    }, '');
    expect(await solo.contarPendientes(otro.id)).toBe(0);
    expect(await sincronizar(solo, puente, otro.id)).toEqual({ enviados: 0, recibidos: 0 });
  });
});

describe('celulares de vendedores y quitar el acceso', () => {
  let celVendedor: RepositorioDexie;
  const estado = async (r: RepositorioDexie) => (await r.leerSinc(negocio.id))!;
  const dispositivos = async (r: RepositorioDexie) => (await r.todo(negocio.id)).dispositivos!.map((x) => x.r);
  beforeEach(async () => {
    celVendedor = celular();
    const maria = (await dueno.listar('usuarios', { negocioId: negocio.id })).find((u) => u.rol === 'vendedor')!;
    const invitacion = codigoDeInvitacion(await estado(dueno), maria.id);
    expect(usuarioDe(`unir/${invitacion}`)).toBe(maria.id);
    expect(llaveDuenoDe(`unir/${invitacion}`)).toBeUndefined();
    await unirse(celVendedor, puente, invitacion);
  });

  it('las llaves de dos celulares dan la misma llave entre ellos', async () => {
    const a = await nuevoParDeLlaves(), b = await nuevoParDeLlaves(), c = await nuevoParDeLlaves();
    expect(await llaveEntre(a.privada, b.publica)).toBe(await llaveEntre(b.privada, a.publica));
    expect(await llaveEntre(c.privada, b.publica)).not.toBe(await llaveEntre(a.privada, b.publica));
  });

  it('el celular del vendedor recibe cantidades pero no costos', async () => {
    const e = await estado(celVendedor);
    expect(e.llaveDueno).toBeUndefined();
    const [compra] = await celVendedor.listar('compras', { negocioId: negocio.id });
    expect(compra).toMatchObject({ cantidad: 200000, costoTotal: 0, costoDespues: 0, sinCosto: true });
    expect(await inventario(celVendedor, negocio.id)).toEqual([expect.objectContaining({ cantidad: 200000, costo: 0, sinCosto: true })]);
    // Una compra nueva del dueño llega sin costo; al dueño en su otro celular, con costo.
    await registrarCompra(dueno, usuarioDueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 100000, costoTotal: 280000 });
    await sincronizar(dueno, puente, negocio.id);
    await sincronizar(celVendedor, puente, negocio.id);
    await sincronizar(vendedor, puente, negocio.id);
    expect((await celVendedor.listar('compras', { negocioId: negocio.id })).every((c) => c.costoTotal === 0)).toBe(true);
    expect((await inventario(celVendedor, negocio.id))[0].cantidad).toBe(300000);
    expect(await inventario(vendedor, negocio.id)).toEqual(await inventario(dueno, negocio.id));
    expect((await inventario(vendedor, negocio.id))[0].sinCosto).toBeUndefined();
  });

  it('la venta del vendedor llega sin costo y el celular del dueño le pone el costo', async () => {
    const maria = (await celVendedor.listar('usuarios', { negocioId: negocio.id })).find((u) => u.rol === 'vendedor')!;
    const venta = await vender(celVendedor, maria, 10);
    expect(venta).toMatchObject({ costo: 0, sinCosto: true });
    await sincronizar(celVendedor, puente, negocio.id);
    await sincronizar(dueno, puente, negocio.id);
    expect(await dueno.obtener('ventas', venta.id)).toMatchObject({ costo: 250000 });
    expect((await dueno.obtener('ventas', venta.id))!.sinCosto).toBeUndefined();
    // El otro celular del dueño recibe la venta con su costo; el del vendedor la sigue viendo sin costo.
    await sincronizar(vendedor, puente, negocio.id);
    await sincronizar(celVendedor, puente, negocio.id);
    expect(await vendedor.obtener('ventas', venta.id)).toMatchObject({ costo: 250000 });
    expect(await celVendedor.obtener('ventas', venta.id)).toMatchObject({ costo: 0 });
  });

  it('cada celular queda registrado; solo los del dueño tienen la prueba válida', async () => {
    await sincronizar(dueno, puente, negocio.id);
    const lista = await dispositivos(dueno);
    expect(lista).toHaveLength(3);
    const kd = (await estado(dueno)).llaveDueno!;
    const delDueno = await Promise.all(lista.map((d) => esDelDueno(d, kd)));
    expect(delDueno.filter(Boolean)).toHaveLength(2);
    expect(lista.find((d) => d.usuarioId)?.dueno).toBe(false);
  });

  it('quitar el acceso: el celular quitado borra el negocio y los demás siguen conectados', async () => {
    await sincronizar(dueno, puente, negocio.id);
    const delVendedor = (await dispositivos(dueno)).find((d) => d.usuarioId)!;
    // Otro vendedor que se queda.
    const otro = celular();
    await unirse(otro, puente, codigoDeInvitacion(await estado(dueno), usuarioVendedor.id));
    await sincronizar(dueno, puente, negocio.id);
    const llaveVieja = (await estado(dueno)).llave;

    await quitarAcceso(dueno, puente, negocio.id, delVendedor.id, usuarioDueno.id);
    expect((await estado(dueno)).llave).not.toBe(llaveVieja);
    expect((await dispositivos(dueno)).find((d) => d.id === delVendedor.id)?.quitado).toBeTruthy();

    // El celular quitado: al conectarse, borra el negocio.
    expect((await sincronizar(celVendedor, puente, negocio.id)).quitado).toBe(true);
    expect(await celVendedor.negocios()).toEqual([]);
    expect(await celVendedor.listar('ventas', { negocioId: negocio.id })).toEqual([]);
    expect(await celVendedor.leerSinc(negocio.id)).toBeUndefined();

    // Los demás reciben la llave nueva y siguen recibiendo cambios.
    await sincronizar(vendedor, puente, negocio.id);
    await sincronizar(otro, puente, negocio.id);
    expect((await estado(vendedor)).llave).toBe((await estado(dueno)).llave);
    expect((await estado(vendedor)).llaveDueno).toBe((await estado(dueno)).llaveDueno);
    expect((await estado(otro)).llave).toBe((await estado(dueno)).llave);
    expect((await estado(otro)).llaveDueno).toBeUndefined();
    const venta = await vender(otro, usuarioVendedor, 3);
    await sincronizar(otro, puente, negocio.id);
    await sincronizar(dueno, puente, negocio.id);
    expect(await dueno.obtener('ventas', venta.id)).toMatchObject({ costo: 250000 });

    // La invitación vieja ya no sirve.
    await expect(unirse(celular(), puente, `${llaveVieja}/v/${usuarioVendedor.id}`)).rejects.toMatchObject({ clave: 'codigoInvalido' });
  });

  it('un celular que se hace pasar por el dueño no recibe la llave del dueño', async () => {
    await sincronizar(dueno, puente, negocio.id);
    const kd = (await estado(dueno)).llaveDueno!;
    const delVendedor = (await dispositivos(dueno)).find((d) => d.usuarioId)!;
    expect(await esDelDueno({ ...delVendedor, dueno: true, prueba: 'inventada' }, kd)).toBe(false);
    const yo = (await estado(dueno)).dispositivo;
    const solo = (await dispositivos(dueno)).find((d) => d.id !== delVendedor.id && d.id !== yo)!;
    // Quitar el otro celular del dueño: el del vendedor recibe la llave nueva, pero no la del dueño.
    await quitarAcceso(dueno, puente, negocio.id, solo.id, usuarioDueno.id);
    await sincronizar(celVendedor, puente, negocio.id);
    expect((await estado(celVendedor)).llave).toBe((await estado(dueno)).llave);
    expect((await estado(celVendedor)).llaveDueno).toBeUndefined();
    expect((await sincronizar(vendedor, puente, negocio.id)).quitado).toBe(true);
  });
});

describe('nada se pierde al conectar, quitar accesos o cambiar de celular', () => {
  const estado = async (r: RepositorioDexie) => (await r.leerSinc(negocio.id))!;
  const f = () => ({ negocioId: negocio.id });
  const conVendedor = async () => {
    const c = celular();
    await sincronizar(dueno, puente, negocio.id);
    await unirse(c, puente, codigoDeInvitacion(await estado(dueno), usuarioVendedor.id));
    await sincronizar(dueno, puente, negocio.id);
    return c;
  };
  const dispositivoDe = async (r: RepositorioDexie) => (await estado(r)).dispositivo;

  it('abrir una invitación vieja no borra el negocio del celular', async () => {
    const maria = await conVendedor(), sale = await conVendedor();
    const vieja = codigoDeInvitacion(await estado(dueno), usuarioVendedor.id), viejaDueno = codigoDeInvitacion(await estado(dueno));
    await quitarAcceso(dueno, puente, negocio.id, await dispositivoDe(sale), usuarioDueno.id);
    await sincronizar(maria, puente, negocio.id);
    await vender(maria, usuarioVendedor, 3);
    const antes = await estado(maria);
    await expect(unirse(maria, puente, vieja)).rejects.toMatchObject({ clave: 'codigoInvalido' });
    await expect(unirse(dueno, puente, viejaDueno)).rejects.toMatchObject({ clave: 'codigoInvalido' });
    expect(await maria.listar('ventas', f())).toHaveLength(1);
    expect(await estado(maria)).toEqual(antes);
    expect(await dueno.negocios()).toHaveLength(1);
    await sincronizar(maria, puente, negocio.id);
    await sincronizar(dueno, puente, negocio.id);
    expect(await dueno.listar('ventas', f())).toHaveLength(1);
  });

  it('el dueño que abre la invitación de su vendedor sigue siendo dueño', async () => {
    const antes = await estado(dueno);
    await expect(unirse(dueno, puente, codigoDeInvitacion(antes, usuarioVendedor.id))).rejects.toMatchObject({ clave: 'yaEsDueno' });
    expect(await estado(dueno)).toEqual(antes);
  });

  it('el celular de un vendedor pasa a ser del dueño con la invitación del dueño', async () => {
    const maria = await conVendedor();
    await unirse(maria, puente, codigoDeInvitacion(await estado(dueno)));
    expect((await estado(maria)).usuarioId).toBeUndefined();
    expect((await estado(maria)).llaveDueno).toBe((await estado(dueno)).llaveDueno);
  });

  it('una venta anulada sin internet queda anulada aunque el dueño le haya puesto el costo después', async () => {
    const maria = await conVendedor();
    const venta = await vender(maria, usuarioVendedor, 10);
    await sincronizar(maria, puente, negocio.id);
    await anularVenta(maria, usuarioVendedor, venta.id, 'Error');
    await new Promise((r) => setTimeout(r, 5));
    await sincronizar(dueno, puente, negocio.id); // Recibe la venta sin anular y le pone el costo, más tarde que la anulación.
    for (const r of [maria, dueno, maria, dueno]) await sincronizar(r, puente, negocio.id);
    for (const r of [maria, dueno]) {
      expect((await r.obtener('ventas', venta.id))?.anulada?.motivo).toBe('Error');
      expect((await inventario(r, negocio.id))[0].cantidad).toBe(200000);
    }
    expect((await dueno.obtener('ventas', venta.id))?.costo).toBe(250000);
  });

  it('con el reloj de otro celular adelantado, el cambio de aquí igual llega', async () => {
    const maria = await conVendedor();
    const adelantada = { ...gasolina, precio: 3300 }, t = Date.now() + 600_000;
    await dueno.aplicar(negocio.id, { productos: [{ r: adelantada, t }] });
    await maria.aplicar(negocio.id, { productos: [{ r: adelantada, t }] });
    await guardarProducto(dueno, usuarioDueno, { ...adelantada, precio: 3400 });
    await sincronizar(dueno, puente, negocio.id);
    await sincronizar(maria, puente, negocio.id);
    expect((await maria.obtener('productos', gasolina.id))?.precio).toBe(3400);
  });

  it('el dueño restaura una copia vieja en otro celular y recupera las ventas que tiene su vendedor', async () => {
    const maria = await conVendedor();
    const nuevoDueno = celular();
    await nuevoDueno.aplicar(negocio.id, await dueno.todo(negocio.id)); // La copia de ayer.
    const venta = await vender(maria, usuarioVendedor, 4);
    await sincronizar(maria, puente, negocio.id);
    await activar(nuevoDueno, puente, negocio.id);
    await unirse(maria, puente, codigoDeInvitacion(await estado(nuevoDueno), usuarioVendedor.id));
    await sincronizar(nuevoDueno, puente, negocio.id);
    expect(await nuevoDueno.obtener('ventas', venta.id)).toMatchObject({ total: venta.total });
  });

  /** Puente que falla en los envíos indicados (contando desde 1). */
  const conCortes = (cortes: number[]) => { let n = 0; return {
    enviar: async (c: string, d: string) => { if (cortes.includes(++n)) throw new ErrorDeSinc('sinConexion'); await puente.enviar(c, d); },
    recibir: puente.recibir.bind(puente),
  }; };

  it.each([1, 2])('si el internet se corta al conectarse (envío %i), lo que faltó se comparte después', async (corte) => {
    const maria = await conVendedor(), nuevoDueno = celular();
    await nuevoDueno.aplicar(negocio.id, await dueno.todo(negocio.id));
    const venta = await vender(maria, usuarioVendedor, 4);
    await sincronizar(maria, puente, negocio.id);
    await activar(nuevoDueno, puente, negocio.id);
    const codigoNuevo = codigoDeInvitacion(await estado(nuevoDueno), usuarioVendedor.id);
    await expect(unirse(maria, conCortes([corte]), codigoNuevo)).rejects.toMatchObject({ clave: 'sinConexion' });
    await unirse(maria, puente, codigoNuevo);
    await sincronizar(nuevoDueno, puente, negocio.id);
    expect(await nuevoDueno.obtener('ventas', venta.id)).toBeTruthy();
    expect(await nuevoDueno.obtener('dispositivos', await dispositivoDe(maria))).toBeTruthy();
    expect((await estado(maria)).falta).toBeUndefined();
  });

  it('un celular que pasa a ser del dueño lo sigue siendo aunque el internet se corte al conectarlo', async () => {
    const maria = await conVendedor(), sale = await conVendedor();
    const invitacion = codigoDeInvitacion(await estado(dueno));
    await expect(unirse(maria, conCortes([1]), invitacion)).rejects.toBeTruthy();
    await sincronizar(maria, puente, negocio.id);
    await quitarAcceso(dueno, puente, negocio.id, await dispositivoDe(sale), usuarioDueno.id);
    await sincronizar(maria, puente, negocio.id);
    expect((await estado(maria)).llaveDueno).toBe((await estado(dueno)).llaveDueno);
  });

  it('una compra que vuelve sin costo no pone en cero el de las ventas, y el dueño lo puede escribir', async () => {
    const maria = await conVendedor(), nuevoDueno = celular();
    await nuevoDueno.aplicar(negocio.id, await dueno.todo(negocio.id)); // Copia vieja: aún no tiene la compra.
    const compra = await registrarCompra(dueno, usuarioDueno, { puntoId: punto.id, productoId: gasolina.id, cantidad: 200000, costoTotal: 700000 });
    await sincronizar(dueno, puente, negocio.id);
    await sincronizar(maria, puente, negocio.id);
    await activar(nuevoDueno, puente, negocio.id);
    await unirse(maria, puente, codigoDeInvitacion(await estado(nuevoDueno), usuarioVendedor.id));
    const venta = await vender(maria, usuarioVendedor, 10);
    await sincronizar(maria, puente, negocio.id);
    await sincronizar(nuevoDueno, puente, negocio.id);
    expect((await nuevoDueno.obtener('compras', compra.id))?.sinCosto).toBe(true);
    expect(await nuevoDueno.obtener('ventas', venta.id)).toMatchObject({ costo: 250000, sinCosto: true }); // Estimado.
    await ponerCostoDeCompra(nuevoDueno, usuarioDueno, compra.id, 700000);
    const lista = (await nuevoDueno.obtener('ventas', venta.id))!;
    expect(lista.costo).toBe(300000); // (5,000 + 7,000) / 400 litros = L 30.
    expect(lista.sinCosto).toBeUndefined();
    expect(await inventario(nuevoDueno, negocio.id)).toEqual([expect.objectContaining({ cantidad: 390000, costo: 300000 })]);
  });

  it('dos celulares del dueño terminan con el mismo costo aunque cada uno haya puesto otro', async () => {
    const venta = await vender(await conVendedor(), usuarioVendedor, 5);
    const { sinCosto: _, ...base } = venta;
    await dueno.aplicar(negocio.id, { ventas: [{ r: { ...base, costo: 250000 }, t: 10 }] });
    await dueno.aplicar(negocio.id, { ventas: [{ r: { ...base, costo: 0, sinCosto: true }, t: 20 }] }); // Por el buzón de todos.
    expect((await dueno.obtener('ventas', venta.id))?.costo).toBe(250000);
    await dueno.aplicar(negocio.id, { ventas: [{ r: { ...base, costo: 350000 }, t: 20 }] }); // El mismo cambio, por el del dueño.
    expect((await dueno.obtener('ventas', venta.id))?.costo).toBe(350000);
  });

  it('un celular semanas sin internet se entera del cambio de llaves y sigue conectado', async () => {
    const maria = await conVendedor(), sale = await conVendedor(), sale2 = await conVendedor();
    const real = Date.now();
    let ahora = real;
    puente.ahora = () => ahora;
    await quitarAcceso(dueno, puente, negocio.id, await dispositivoDe(sale), usuarioDueno.id, new Date(ahora));
    await sincronizar(sale2, puente, negocio.id, new Date(ahora));
    await quitarAcceso(dueno, puente, negocio.id, await dispositivoDe(sale2), usuarioDueno.id, new Date(ahora));
    const venta = await vender(maria, usuarioVendedor, 2); // Sin internet.
    for (let dia = 1; dia <= 20; dia++) { ahora = real + dia * DIA; await sincronizar(dueno, puente, negocio.id, new Date(ahora)); }
    await sincronizar(maria, puente, negocio.id, new Date(ahora));
    await sincronizar(dueno, puente, negocio.id, new Date(ahora));
    expect((await estado(maria)).llave).toBe((await estado(dueno)).llave);
    expect(await dueno.obtener('ventas', venta.id)).toBeTruthy();
    expect((await sincronizar(sale, puente, negocio.id, new Date(ahora))).quitado).toBe(true);
  });

  it('ponerse al día no escribe encima de unas llaves nuevas', async () => {
    const llave = nuevaLlave();
    const lento = { enviar: puente.enviar.bind(puente), recibir: async (c: string, d: number) => {
      const r = await puente.recibir(c, d);
      await dueno.guardarSinc({ ...(await estado(dueno)), llave });
      return r;
    } };
    await sincronizar(dueno, lento, negocio.id);
    expect((await estado(dueno)).llave).toBe(llave);
  });
});

describe('inventario recalculado', () => {
  it('da lo mismo que el inventario guardado en los datos de ejemplo', async () => {
    const r = celular();
    await cargarEjemplo(r, new Date(2026, 11, 10, 9, 0));
    for (const negocio of await r.negocios()) {
      const f = { negocioId: negocio.id };
      const calculado = recalcularExistencias(negocio.id, await r.listar('compras', f), await r.listar('ventas', f), await r.listar('ajustes', f));
      const guardado = await r.listar('existencias', f);
      for (const g of guardado) {
        const c = calculado.find((x) => x.id === g.id);
        expect(c?.cantidad ?? 0, `${negocio.nombre} cantidad`).toBe(g.cantidad);
        expect(c?.costo ?? 0, `${negocio.nombre} costo`).toBe(g.costo);
      }
    }
  });
});
