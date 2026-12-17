import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { abrirBase } from '../datos/dexie/bd';
import { RepositorioDexie } from '../datos/dexie/repositorioDexie';
import { cargarEjemplo } from '../datos/ejemplo';
import { idExistencia } from '../dominio/tipos';
import { copiaVencida, crearCopia, ErrorDeCopia, restaurarCopia } from './copia';

let n = 0;
const nuevo = () => new RepositorioDexie(abrirBase(`copia-${++n}`));

describe('copia de seguridad', () => {
  it('se restaura completa en otro celular, con fotos, y el inventario queda igual', async () => {
    const a = nuevo();
    await cargarEjemplo(a, new Date(2026, 11, 10, 9));
    const negocio = (await a.negocios()).find((x) => x.giro === 'combustible')!;
    await a.guardar({ adjuntos: [{ id: 'foto-1', negocioId: negocio.id, blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }), creadoEn: '2026-12-10' }] });
    const archivo = await crearCopia(a, negocio.id, negocio.nombre, 'secreta123');
    expect(archivo).not.toContain(negocio.nombre);

    const b = nuevo();
    await expect(restaurarCopia(b, archivo, 'otra-clave')).rejects.toEqual(new ErrorDeCopia('contrasenaIncorrecta'));
    const r = await restaurarCopia(b, archivo, 'secreta123');
    expect(r.nombre).toBe(negocio.nombre);
    const f = { negocioId: negocio.id };
    expect((await b.listar('ventas', f)).length).toBe((await a.listar('ventas', f)).length);
    expect((await b.listar('cierres', f)).length).toBe((await a.listar('cierres', f)).length);
    const foto = await b.obtener('adjuntos', 'foto-1');
    expect(new Uint8Array(await foto!.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    const punto = (await a.listar('puntos', f))[0];
    const producto = (await a.listar('productos', f))[0];
    const id = idExistencia(punto.id, producto.id);
    expect((await b.obtener('existencias', id))?.cantidad).toBe((await a.obtener('existencias', id))?.cantidad);
  });

  it('rechaza archivos que no son copias y contraseñas cortas', async () => {
    const a = nuevo();
    await expect(restaurarCopia(a, 'hola', 'secreta123')).rejects.toEqual(new ErrorDeCopia('archivoInvalido'));
    await expect(restaurarCopia(a, '{"formato":"otro"}', 'secreta123')).rejects.toEqual(new ErrorDeCopia('archivoInvalido'));
    await expect(crearCopia(a, 'x', 'x', '123')).rejects.toEqual(new ErrorDeCopia('contrasenaCorta'));
  });

  it('recuerda hacer la copia cada 7 días', () => {
    const ahora = new Date(2026, 11, 17);
    expect(copiaVencida('2026-12-15T00:00:00Z', undefined, ahora)).toBe(false);
    expect(copiaVencida('2026-12-01T00:00:00Z', undefined, ahora)).toBe(true);
    expect(copiaVencida('2026-12-01T00:00:00Z', '2026-12-14T00:00:00Z', ahora)).toBe(false);
  });
});
