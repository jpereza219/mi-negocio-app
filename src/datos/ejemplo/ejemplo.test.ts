import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { abrirBase } from '../dexie/bd';
import { RepositorioDexie } from '../dexie/repositorioDexie';
import { resumenCaja } from '../../dominio/caja';
import { resumenPeriodo } from '../../dominio/ganancia';
import { inventarioEsperado } from '../../dominio/inventario';
import { FORMAS_PAGO } from '../../dominio/tipos';
import { cargarEjemplo } from './index';
import { generarEjemplo } from './generar';

const ahora = new Date(2026, 11, 11, 10, 0);

describe('datos de ejemplo', () => {
  const [combustible, agua] = generarEjemplo(ahora);

  it('crea los dos negocios con sus puntos, productos y usuarios', () => {
    expect(combustible.puntos!.map((p) => [p.nombre, p.tipo])).toEqual([['Casa', 'fijo']]);
    expect(combustible.productos!.map((p) => p.nombre)).toEqual(['Gasolina súper', 'Gasolina regular']);
    expect(combustible.usuarios!.map((u) => u.rol)).toEqual(['dueno', 'vendedor']);
    expect(combustible.compras!.every((c) => c.unidadEscrita === 'barril')).toBe(true);
    expect(agua.puntos!.map((p) => [p.nombre, p.tipo])).toEqual([['Pipa 1', 'movil'], ['Pipa 2', 'movil']]);
    expect(agua.usuarios!.map((u) => u.rol)).toEqual(['dueno', 'vendedor', 'vendedor']);
    expect(agua.gastos!.some((g) => g.concepto === 'Combustible de la pipa')).toBe(true);
  });

  for (const [nombre, lote] of [['combustible', combustible], ['agua', agua]] as const) {
    it(`${nombre}: 30 días con todas las formas de pago y números que cuadran`, () => {
      const ventas = lote.ventas!;
      expect(new Set(ventas.map((v) => v.dia)).size).toBe(31);
      for (const f of FORMAS_PAGO) expect(ventas.some((v) => v.formaPago === f), f).toBe(true);
      expect(ventas.filter((v) => v.formaPago === 'credito').every((v) => v.clienteId)).toBe(true);
      expect(lote.abonos!.length).toBeGreaterThan(0);
      expect(lote.cierres!.length).toBe(30 * lote.puntos!.length);
      expect(lote.cierres!.some((c) => c.diferencia < 0)).toBe(true);
      expect(resumenPeriodo(ventas, lote.gastos!).ganancia).toBeGreaterThan(0);

      // Cada cierre coincide con el cálculo de caja de ese día y ese punto.
      for (const c of lote.cierres!) {
        const delDia = <T extends { dia: string; puntoId: string }>(xs: T[]) => xs.filter((x) => x.dia === c.dia && x.puntoId === c.puntoId);
        const caja = resumenCaja(c.fondoInicial, delDia(ventas), delDia(lote.abonos!), delDia(lote.gastos!));
        expect(c.esperado).toBe(caja.esperado);
        expect(c.diferencia).toBe(c.contado - c.esperado);
      }
      // El inventario guardado coincide con compras − ventas ± ajustes.
      for (const e of lote.existencias!) {
        const dePunto = <T extends { puntoId: string }>(xs: T[]) => xs.filter((x) => x.puntoId === e.puntoId);
        expect(e.cantidad).toBe(inventarioEsperado(0, dePunto(lote.compras!), dePunto(ventas), dePunto(lote.ajustes!), e.productoId));
      }
    });
  }

  it('incluye un cierre con faltante fuera de tolerancia y una venta anulada', () => {
    const fuera = combustible.cierres!.filter((c) => c.inventario.some((m) => m.alerta));
    expect(fuera).toHaveLength(1);
    expect(fuera[0].diferencia).toBe(-18000);
    expect(fuera[0].revisado).toBeUndefined();
    expect(combustible.ventas!.filter((v) => v.anulada)).toHaveLength(1);
  });

  it('se carga una sola vez', async () => {
    const repo = new RepositorioDexie(abrirBase('prueba-ejemplo'));
    await cargarEjemplo(repo, ahora);
    expect(await repo.negocios()).toHaveLength(2);
    await expect(cargarEjemplo(repo, ahora)).rejects.toMatchObject({ clave: 'ejemploYaCargado' });
  });
});
