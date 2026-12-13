import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { abrirBase } from '../datos/dexie/bd';
import { RepositorioDexie } from '../datos/dexie/repositorioDexie';
import { cargarEjemplo } from '../datos/ejemplo';
import {
  ajustarInventario, anularVenta, crearNegocioCompleto, guardarProducto, registrarCompra, registrarVenta,
} from '../datos/operaciones';
import { recalcularExistencias } from '../dominio/existencias';
import type { Negocio, Producto, Punto, Usuario } from '../dominio/tipos';
import { canalDe, cifrar, descifrar, llaveValida, nuevaLlave } from './cifrado';
import { activar, codigoDe, sincronizar, unirse } from './motor';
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
  codigo = await activar(dueno, puente, negocio.id);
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
    expect((await sincronizar(dueno, puente, negocio.id)).recibidos).toBe(1);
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
