import { describe, expect, it } from 'vitest';
import { equivalenciaConocida } from './inicio';
import { filtrarSugerencias, masRepetidos, masUsados } from './sugerencias';

describe('sugerencias de texto', () => {
  it('ordena por uso, sin repetir y sin distinguir mayúsculas ni tildes', () => {
    expect(masUsados(['Texaco', 'Puma', 'texaco', undefined, ' ', 'Uno', 'PUMA', 'Texaco'])).toEqual(['Texaco', 'Puma', 'Uno']);
  });
  it('con el mismo uso, primero el más reciente', () => {
    expect(masUsados(['Flete', 'Comida'])).toEqual(['Flete', 'Comida']);
  });
  it('completa con los valores por defecto que no se han usado', () => {
    expect(masUsados(['flete'], ['Combustible', 'Flete'])).toEqual(['flete', 'Combustible']);
  });
  it('filtra por lo escrito y no sugiere lo que ya está escrito', () => {
    const s = ['Combustible', 'Comida', 'Flete'];
    expect(filtrarSugerencias(s, '')).toEqual(s);
    expect(filtrarSugerencias(s, 'com')).toEqual(['Combustible', 'Comida']);
    expect(filtrarSugerencias(s, 'COMIDA')).toEqual([]);
    expect(filtrarSugerencias(['Camión'], 'camion ')).toEqual([]);
    expect(filtrarSugerencias(s, '', 2)).toHaveLength(2);
  });
});

describe('valores rápidos', () => {
  it('sin historial usa los valores por defecto', () => {
    expect(masRepetidos([], [5000, 10000, 20000, 50000])).toEqual([5000, 10000, 20000, 50000]);
  });
  it('pone primero los que se repiten y completa con los de por defecto, de menor a mayor', () => {
    expect(masRepetidos([15000, 15000, 30000, 30000, 30000, 7300], [5000, 10000, 20000, 50000])).toEqual([5000, 10000, 15000, 30000]);
  });
  it('ignora los valores no válidos, los que no se repiten y los ceros', () => {
    expect(masRepetidos([7300, 7300, 0, 0, 2500], [1000, 2000], 4, (n) => n % 500 === 0)).toEqual([1000, 2000]);
  });
});

describe('equivalencias conocidas', () => {
  it('conoce galón y barril en litros, y barril en galones', () => {
    expect(equivalenciaConocida('litro', 'galon')).toBe(3785);
    expect(equivalenciaConocida('litro', 'barril')).toBe(208198);
    expect(equivalenciaConocida('galon', 'barril')).toBe(55000);
    expect(equivalenciaConocida('barril', 'viaje')).toBeUndefined();
  });
});
