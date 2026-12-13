import { describe, expect, it } from 'vitest';
import { iconoDe } from './iconoProducto';

const p = (nombre: string, extra: Partial<{ unidad: 'unidad' | 'frasco' | 'viaje' | 'litro'; icono: string; servicio: boolean }> = {}) =>
  ({ nombre, unidad: 'unidad' as const, ...extra });

describe('ícono sugerido para un producto', () => {
  it('sale del nombre, sin importar tildes ni mayúsculas', () => {
    expect(iconoDe(p('Bujía NGK BKR5E'))).toBe('bujia');
    expect(iconoDe(p('Gasolina súper', { unidad: 'litro' }))).toBe('surtidor');
    expect(iconoDe(p('Diésel', { unidad: 'litro' }))).toBe('surtidor');
    expect(iconoDe(p('Viaje dentro de la colonia', { unidad: 'viaje' }))).toBe('ruta');
    expect(iconoDe(p('Llanta 3.00-18'))).toBe('llanta');
    expect(iconoDe(p('Instalación (mano de obra)', { servicio: true }))).toBe('llave');
    expect(iconoDe(p('Agua'))).toBe('gota');
    expect(iconoDe(p('Filtro de aceite Toyota'))).toBe('filtro');
    expect(iconoDe(p('Aceite 15W40 galón'))).toBe('aceite');
  });
  it('si el nombre no dice nada, usa la unidad o el tipo de negocio', () => {
    expect(iconoDe(p('Acqua di Gio 100 ml', { unidad: 'frasco' }))).toBe('perfume');
    expect(iconoDe(p('Producto X'), 'tienda')).toBe('caja');
    expect(iconoDe(p('Producto X'))).toBe('etiqueta');
  });
  it('respeta el ícono que eligió el dueño', () => {
    expect(iconoDe(p('Bujía', { icono: 'caja' }))).toBe('caja');
    expect(iconoDe(p('Bujía', { icono: 'no-existe' }))).toBe('bujia');
  });
});
