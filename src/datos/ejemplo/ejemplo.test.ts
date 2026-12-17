import { deudasConProveedores } from '../../dominio/credito';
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
  const lotes = generarEjemplo(ahora);
  const [agua, combustible, mototaxis, perfumes, repuestosCarro, repuestosMoto] = lotes;

  it('crea los seis negocios con sus puntos, productos y usuarios', () => {
    expect(lotes.map((l) => l.negocios![0].nombre)).toEqual([
      'Agua Los Pinos (ejemplo)', 'Combustible La Esperanza (ejemplo)', 'Mototaxis El Sitio (ejemplo)',
      'Perfumería Aroma (ejemplo)', 'Repuestos El Motor (ejemplo)', 'MotoRepuestos Don Beto (ejemplo)',
    ]);
    expect(combustible.puntos!.map((p) => [p.nombre, p.tipo])).toEqual([['Casa', 'fijo']]);
    expect(combustible.productos!.map((p) => p.nombre)).toEqual(['Gasolina súper', 'Gasolina regular', 'Diésel']);
    expect(combustible.usuarios!.map((u) => u.rol)).toEqual(['dueno', 'vendedor']);
    expect(combustible.compras!.every((c) => c.unidadEscrita === 'barril')).toBe(true);
    expect(agua.puntos!.map((p) => [p.nombre, p.tipo])).toEqual([['Pipa 1', 'movil'], ['Pipa 2', 'movil']]);
    expect(agua.usuarios!.map((u) => u.rol)).toEqual(['dueno', 'vendedor', 'vendedor']);
    expect(agua.gastos!.some((g) => g.concepto === 'Combustible de la pipa')).toBe(true);
    expect(mototaxis.productos!.every((p) => p.servicio)).toBe(true);
    expect(mototaxis.existencias).toHaveLength(0);
    for (const l of [perfumes, repuestosCarro, repuestosMoto]) {
      expect(l.negocios![0].variosProductos).toBe(true);
      expect(l.productos!.filter((p) => !p.servicio).every((p) => p.codigo)).toBe(true);
      expect(l.ventas!.some((v) => v.ticketId)).toBe(true);
    }
    expect(repuestosCarro.productos!.length).toBeGreaterThan(20);
    // Combustible: compras a crédito con un pago parcial, y depósitos al banco.
    expect(deudasConProveedores(combustible.compras!, combustible.pagosProveedores!)[0].saldo).toBeGreaterThan(0);
    expect(combustible.movimientosCaja!.length).toBeGreaterThan(3);
  });

  it('ningún ejemplo vende más de lo que tiene', () => {
    for (const l of lotes) for (const e of l.existencias!) expect(e.cantidad, l.negocios![0].nombre).toBeGreaterThanOrEqual(0);
  });

  for (const lote of lotes) {
    const nombre = lote.negocios![0].nombre;
    const variado = lote === combustible || lote === agua;
    it(`${nombre}: 30 días de ventas y números que cuadran`, () => {
      const ventas = lote.ventas!;
      expect(new Set(ventas.map((v) => v.dia)).size).toBe(31);
      if (variado) for (const f of FORMAS_PAGO) expect(ventas.some((v) => v.formaPago === f), f).toBe(true);
      expect(ventas.filter((v) => v.formaPago === 'credito').every((v) => v.clienteId)).toBe(true);
      expect(lote.abonos!.length).toBeGreaterThan(0);
      expect(lote.cierres!.length).toBe(30 * lote.puntos!.length);
      if (lote === mototaxis) expect(lote.cierres!.filter((c) => c.cuota === 60000)).toHaveLength(30);
      expect(lote.cierres!.some((c) => c.diferencia < 0)).toBe(true);
      expect(resumenPeriodo(ventas, lote.gastos!).ganancia).toBeGreaterThan(0);

      // Cada cierre coincide con el cálculo de caja de ese día y ese punto.
      for (const c of lote.cierres!) {
        const delDia = <T extends { dia: string; puntoId: string }>(xs: T[]) => xs.filter((x) => x.dia === c.dia && x.puntoId === c.puntoId);
        const caja = resumenCaja(c.fondoInicial, delDia(ventas), delDia(lote.abonos!), delDia(lote.gastos!), [], delDia(lote.movimientosCaja ?? []), delDia(lote.pagosProveedores ?? []));
        expect(c.esperado).toBe(caja.esperado + (c.cuota ?? 0));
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
    expect(await repo.negocios()).toHaveLength(6);
    await expect(cargarEjemplo(repo, ahora)).rejects.toMatchObject({ clave: 'ejemploYaCargado' });
  });
});
