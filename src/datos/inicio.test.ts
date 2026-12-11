import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { abrirBase } from './dexie/bd';
import { RepositorioDexie } from './dexie/repositorioDexie';
import { ErrorDeNegocio } from './errores';
import { crearNegocioCompleto, registrarVenta } from './operaciones';
import { generarPlantilla, leerPlantilla, separarCsv } from './plantilla';
import type { DatosIniciales } from '../dominio/inicio';
import { idExistencia } from '../dominio/tipos';

const base = (): DatosIniciales => ({
  negocio: 'Agua Clara', dueno: 'Rosa', pin: '4321',
  puntos: [{ nombre: 'Pipa 1', tipo: 'movil' }, { nombre: 'Pipa 2', tipo: 'movil' }],
  productos: [
    { nombre: 'Agua', unidad: 'barril', precio: 2500, presentaciones: [{ unidad: 'viaje', equivale: 50000 }], inventario: 40000, costoInventario: 40000 },
    { nombre: 'Hielo', unidad: 'unidad', precio: 1500, presentaciones: [], inventario: 0, costoInventario: 0 },
  ],
  vendedores: [{ nombre: 'José', pin: '1111', punto: 1 }],
});
let n = 0;
const repoNuevo = () => new RepositorioDexie(abrirBase(`inicio-${++n}`));

describe('crear el negocio completo', () => {
  it('crea negocio, puntos, productos, vendedores e inventario con su costo', async () => {
    const repo = repoNuevo();
    const { negocio, dueno, puntos, productos } = await crearNegocioCompleto(repo, base(), 'Inventario al empezar');
    const f = { negocioId: negocio.id };
    expect((await repo.listar('puntos', f)).map((p) => p.nombre).sort()).toEqual(['Pipa 1', 'Pipa 2']);
    const usuarios = await repo.listar('usuarios', f);
    expect(usuarios).toHaveLength(2);
    expect(usuarios.find((u) => u.rol === 'vendedor')).toMatchObject({ nombre: 'José', pin: '1111', puntoId: puntos[1].id });
    expect(await repo.listar('cambiosDePrecio', f)).toHaveLength(2);
    // 40 barriles por L 400: costo de L 10 por barril, en el primer punto.
    expect(await repo.obtener('existencias', idExistencia(puntos[0].id, productos[0].id))).toMatchObject({ cantidad: 40000, costo: 100000 });
    expect(await repo.obtener('existencias', idExistencia(puntos[0].id, productos[1].id))).toBeUndefined();
    const compras = await repo.listar('compras', f);
    expect(compras).toHaveLength(1);
    expect(compras[0].nota).toBe('Inventario al empezar');
    // Queda listo para vender: 2 barriles a L 25 dejan 38 en inventario.
    const venta = await registrarVenta(repo, dueno, { puntoId: puntos[0].id, productoId: productos[0].id, cantidad: 2000, total: 5000, formaPago: 'efectivo' });
    expect(venta.costo).toBe(100000);
    expect((await repo.obtener('existencias', idExistencia(puntos[0].id, productos[0].id)))?.cantidad).toBe(38000);
  });

  it('rechaza datos incompletos y no guarda nada', async () => {
    const casos: [Partial<DatosIniciales>, string][] = [
      [{ negocio: ' ' }, 'nombreObligatorio'],
      [{ pin: '12' }, 'pinInvalido'],
      [{ productos: [] }, 'productoObligatorio'],
      [{ puntos: [] }, 'puntoObligatorio'],
      [{ productos: [{ ...base().productos[1], precio: 0 }] }, 'precioObligatorio'],
      [{ productos: [{ ...base().productos[0], costoInventario: 0 }] }, 'costoInventarioObligatorio'],
      [{ vendedores: [{ nombre: 'X', pin: '1', punto: 0 }] }, 'pinInvalido'],
      [{ vendedores: [{ nombre: 'X', pin: '1111', punto: 5 }] }, 'puntoObligatorio'],
    ];
    for (const [cambio, clave] of casos) {
      const repo = repoNuevo();
      await expect(crearNegocioCompleto(repo, { ...base(), ...cambio }, 'x')).rejects.toMatchObject({ clave });
      await expect(crearNegocioCompleto(repo, { ...base(), ...cambio }, 'x')).rejects.toBeInstanceOf(ErrorDeNegocio);
      expect(await repo.negocios()).toHaveLength(0);
    }
  });
});

describe('formulario en archivo', () => {
  it('el formulario descargado se puede leer tal como viene', () => {
    const { datos, errores } = leerPlantilla(generarPlantilla());
    expect(errores).toEqual([]);
    expect(datos).toMatchObject({ negocio: 'Mi negocio', dueno: 'Su nombre', pin: '1234', puntos: [{ nombre: 'Casa', tipo: 'fijo' }] });
    expect(datos?.productos).toEqual([
      { nombre: 'Gasolina súper', unidad: 'litro', precio: 3200, presentaciones: [], inventario: 100000, costoInventario: 250000 },
      { nombre: 'Gasolina regular', unidad: 'litro', precio: 2900, presentaciones: [], inventario: 0, costoInventario: 0 },
    ]);
    expect(datos?.vendedores).toEqual([{ nombre: 'Nombre del vendedor', pin: '1111', punto: 0 }]);
  });

  it('acepta punto y coma, coma decimal, columnas en otro orden, plurales y PIN sin ceros', () => {
    const texto = '﻿Nombre;Tipo;Detalle;PIN;Precio;Inventario;Costo\r\n'
      + 'Agua Clara;negocio;;;;;\r\nRosa;dueño;;123;;;\r\nPipa 1;punto;Móvil;;;;\r\nPipa 2;punto;movil;;;;\r\n'
      + '"Agua; dulce";producto;Barriles;;L 25,50;"1.200,5";"12.000,00"\r\nJosé;vendedor;pipa 2;7;;;\r\n';
    const { datos, errores } = leerPlantilla(texto);
    expect(errores).toEqual([]);
    expect(datos).toMatchObject({ negocio: 'Agua Clara', dueno: 'Rosa', pin: '0123' });
    expect(datos?.puntos).toEqual([{ nombre: 'Pipa 1', tipo: 'movil' }, { nombre: 'Pipa 2', tipo: 'movil' }]);
    expect(datos?.productos[0]).toMatchObject({ nombre: 'Agua; dulce', unidad: 'barril', precio: 2550, inventario: 1200500, costoInventario: 1200000 });
    expect(datos?.vendedores).toEqual([{ nombre: 'José', pin: '0007', punto: 1 }]);
  });

  it('sin fila de punto crea uno por defecto', () => {
    const { datos } = leerPlantilla('tipo,nombre,detalle,precio,pin\nnegocio,N\ndueno,D,,,1234\nproducto,P,unidad,10\n');
    expect(datos?.puntos).toEqual([{ nombre: 'Principal', tipo: 'fijo' }]);
  });

  it('dice qué fila corregir y no devuelve datos', () => {
    const { datos, errores } = leerPlantilla(
      'tipo,nombre,detalle,precio,inventario,costo,pin\nnegocio,N\ndueno,D,,,,,12345\ncliente,X\nproducto,,litro,10\nproducto,P,tonel,10\n'
      + 'producto,P,litro,0\nproducto,P,litro,10,abc\nproducto,P,litro,10,5\nvendedor,V,Otro,,,,1111\n');
    expect(datos).toBeNull();
    expect(errores.map((e) => e.match(/^Fila (\d+)/)?.[1])).toEqual(['3', '4', '5', '6', '7', '8', '9', '10']);
  });

  it('avisa si faltan los títulos o los datos principales', () => {
    expect(leerPlantilla('hola,mundo\n1,2\n').errores).toHaveLength(1);
    expect(leerPlantilla('').datos).toBeNull();
    expect(leerPlantilla('tipo,nombre\nnegocio,N\n').errores).toEqual(['Falta la fila del dueño con su PIN.']);
    expect(leerPlantilla('tipo,nombre,pin\nnegocio,N\ndueno,D,1234\n').errores).toEqual(['Falta al menos una fila de producto.']);
  });

  it('separa celdas con comillas, comas y saltos de línea', () => {
    expect(separarCsv('a,"b,""c""\nd"\n1,2').filas).toEqual([['a', 'b,"c"\nd'], ['1', '2']]);
  });
});
