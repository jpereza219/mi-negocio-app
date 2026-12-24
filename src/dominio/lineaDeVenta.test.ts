import { describe, expect, it } from 'vitest';
import { calcularLinea, pagosPosibles } from './lineaDeVenta';
import type { Producto } from './tipos';

const gasolina: Producto = {
  id: 'g', negocioId: 'n', nombre: 'Súper', unidad: 'litro', precio: 3000, umbralBajo: 0,
  presentaciones: [{ unidad: 'galon', equivale: 3785 }], activo: true, creadoEn: '',
} as Producto;

describe('línea de venta', () => {
  it('por cantidad calcula el total, y por monto la cantidad', () => {
    expect(calcularLinea(gasolina, undefined, 'cantidad', '3')).toMatchObject({ cantidad: 3000, total: 9000 });
    expect(calcularLinea(gasolina, undefined, 'monto', '100')).toMatchObject({ cantidad: 3333, total: 10000 });
  });
  it('en otra unidad descuenta la cantidad en la unidad del inventario', () => {
    expect(calcularLinea(gasolina, 'galon', 'cantidad', '2').cantidad).toBe(7570);
  });
  it('un viaje no se vende por monto', () => {
    expect(calcularLinea({ ...gasolina, unidad: 'viaje', presentaciones: [] }, undefined, 'monto', '2')).toMatchObject({ modoReal: 'cantidad', total: 6000 });
  });
});

describe('pagos posibles', () => {
  it('propone billetes que dan vuelto, sin el pago justo', () => {
    expect(pagosPosibles(9000)).toEqual([10000, 20000, 50000]);
    expect(pagosPosibles(10000).every((x) => x > 10000)).toBe(true);
    expect(pagosPosibles(13500)).toEqual([14000, 15000, 20000, 50000]);
  });
});
