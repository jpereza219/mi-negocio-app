import { aCsv } from '../dominio/csv';
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { abrirBase } from './dexie/bd';
import { RepositorioDexie } from './dexie/repositorioDexie';
import { aplicarCatalogo, generarCatalogo, leerCatalogo, planDeCatalogo } from './catalogo';
import { crearNegocio, guardarProducto, nuevoId } from './operaciones';
import { idExistencia, type Producto } from '../dominio/tipos';

describe('lista de productos en archivo', () => {
  it('lee el archivo, avisa errores por fila y reconoce productos por código o nombre', () => {
    const texto = [
      '# instrucciones', 'Nombre;Código;Unidad;Precio;Inventario;Costo',
      'Filtro de aceite;FA-100;unidad;150,00;10;1.000,00',
      'Bujía;;unidad;L 80;;',
      'Sin precio;;unidad;;;',
      'Pastillas;PF-1;caja;200;;',
      'Bujía;;unidad;90;;',
      'Inventario sin costo;;unidad;50;3;',
    ].join('\n');
    const { filas, errores } = leerCatalogo(texto);
    expect(filas.map((f) => [f.nombre, f.precio, f.inventario, f.costo])).toEqual([['Filtro de aceite', 15000, 10000, 100000], ['Bujía', 8000, 0, 0]]);
    expect(errores).toHaveLength(4);
    expect(errores[0]).toMatch(/^Fila 5:/);

    const viejo = (nombre: string, precio: number, codigo?: string): Producto => ({
      id: nuevoId(), negocioId: 'n', nombre, codigo, unidad: 'unidad', precio, umbralBajo: 0, presentaciones: [], activo: true, creadoEn: '',
    });
    const plan = planDeCatalogo(filas, [viejo('Filtro aceite Toyota', 14000, 'fa-100'), viejo('BUJIA', 8000)]);
    expect(plan.nuevos).toHaveLength(0);
    expect(plan.cambios.map((c) => c.fila.precio)).toEqual([15000]);
    expect(plan.sinCambios).toBe(1);
    expect(plan.inventarioIgnorado).toBe(1);
  });

  it('descargar y volver a cargar sin cambios no cambia nada; los nuevos entran con su inventario', async () => {
    const repo = new RepositorioDexie(abrirBase(`catalogo-${Date.now()}`));
    const { dueno, punto } = await crearNegocio(repo, { negocio: 'Repuestos', punto: 'Tienda', dueno: 'Ana', pin: '1234' });
    const bujia: Producto = { id: nuevoId(), negocioId: dueno.negocioId, nombre: 'Bujía, "NGK"', unidad: 'unidad', precio: 8050, umbralBajo: 0, presentaciones: [], activo: true, creadoEn: '' };
    await guardarProducto(repo, dueno, bujia);
    const productos = await repo.listar('productos', { negocioId: dueno.negocioId });
    const otraVez = leerCatalogo(generarCatalogo(productos));
    expect(otraVez.errores).toEqual([]);
    const igual = planDeCatalogo(otraVez.filas, productos);
    expect([igual.nuevos.length, igual.cambios.length, igual.sinCambios]).toEqual([0, 0, 1]);

    const { filas } = leerCatalogo('nombre,codigo,unidad,precio,inventario,costo,servicio\nCadena,CD-1,unidad,450,4,1200,\nBujía NGK,,unidad,85,,\nMano de obra,,servicio,200,,,si');
    await aplicarCatalogo(repo, dueno, planDeCatalogo(filas, productos), punto.id);
    const despues = await repo.listar('productos', { negocioId: dueno.negocioId });
    const cadena = despues.find((p) => p.nombre === 'Cadena')!;
    expect(cadena.codigo).toBe('CD-1');
    expect((await repo.obtener('existencias', idExistencia(punto.id, cadena.id)))?.cantidad).toBe(4000);
    expect(despues).toHaveLength(4);
    expect(despues.find((p) => p.nombre === 'Mano de obra')?.servicio).toBe(true);
  });

  it('dos productos con el mismo nombre y código distinto no se confunden, y 1,250 son mil doscientos cincuenta', () => {
    const { filas } = leerCatalogo('nombre;codigo;unidad;precio\nFiltro de aceite;F2;unidad;1,250');
    expect(filas[0].precio).toBe(125000);
    const f1: Producto = { id: '1', negocioId: 'n', nombre: 'Filtro de aceite', codigo: 'F1', unidad: 'unidad', precio: 15000, umbralBajo: 0, presentaciones: [], activo: true, creadoEn: '' };
    expect(planDeCatalogo(filas, [f1])).toMatchObject({ nuevos: [{ codigo: 'F2' }], cambios: [] });
    // Excel le quitó el cero al código: es el mismo producto.
    const excel = leerCatalogo('nombre;codigo;unidad;precio\nFiltro de aceite;750100;unidad;160').filas;
    expect(planDeCatalogo(excel, [{ ...f1, codigo: '0750100' }])).toMatchObject({ nuevos: [], cambios: [{ fila: { precio: 16000 } }] });
    expect(planDeCatalogo(excel, [{ ...f1, codigo: '0750100', precio: 16000 }]).sinCambios).toBe(1);
  });

  it('un texto que parece fórmula no se ejecuta en la hoja de cálculo', () => {
    expect(aCsv(['a', 'b'], [['=1+1', '-50.00'], ['@x', 3]])).toBe("a,b\r\n'=1+1,-50.00\r\n'@x,3\r\n");
  });
});
