import { describe, expect, it } from 'vitest';
import { cupo, lleno, PLANES } from './planes';

const INICIO = '2027-03-01T00:00:00.000Z';

describe('planes', () => {
  it('sin fecha de inicio no hay límites', () => {
    expect(cupo(PLANES.gratis.negocios, undefined, [])).toBeUndefined();
    expect(lleno(undefined, 50)).toBe(false);
  });

  it('el plan gratis permite 1 negocio y 2 vendedores', () => {
    expect(cupo(PLANES.gratis.negocios, INICIO, [])).toBe(1);
    expect(cupo(PLANES.gratis.vendedoresPorNegocio, INICIO, [])).toBe(2);
    expect(lleno(2, 1)).toBe(false);
    expect(lleno(2, 2)).toBe(true);
  });

  it('el plan de pago no limita vendedores', () => {
    expect(cupo(PLANES.pago.vendedoresPorNegocio, INICIO, ['2027-01-01'])).toBeUndefined();
    expect(cupo(PLANES.pago.negocios, INICIO, [])).toBe(5);
  });

  it('conserva lo creado antes de los planes, pero no deja agregar más', () => {
    const vendedores = ['2026-12-01T10:00:00.000Z', '2027-01-05T10:00:00.000Z', '2027-02-20T10:00:00.000Z', '2027-02-28T23:59:00.000Z'];
    const c = cupo(PLANES.gratis.vendedoresPorNegocio, INICIO, vendedores);
    expect(c).toBe(4);
    expect(lleno(c, 4)).toBe(true);
    // Uno creado después del inicio no aumenta el cupo.
    expect(cupo(PLANES.gratis.vendedoresPorNegocio, INICIO, [...vendedores, '2027-03-02T00:00:00.000Z'])).toBe(4);
  });
});
