import { expect, it } from 'vitest';
import { paraDecir } from './voz';

it('los montos se dicen con palabras', () => {
  expect(paraDecir('Son L 1,250.50.')).toBe('Son 1250 lempiras con 50.');
  expect(paraDecir('Total: L 90.00')).toBe('Total: 90 lempiras');
  expect(paraDecir('L 1.00 y L 0.05')).toBe('1 lempira y 0 lempiras con 5');
});
