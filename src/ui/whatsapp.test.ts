import { describe, expect, it } from 'vitest';
import { enlaceWhatsApp, telefonoParaWhatsApp } from './whatsapp';
import { textoDeRecibo, textoDeRecordatorio } from './recibo';

describe('WhatsApp', () => {
  it('completa los números de 8 cifras con el código de Honduras', () => {
    expect(telefonoParaWhatsApp('9900-0001')).toBe('50499000001');
    expect(telefonoParaWhatsApp('+504 9900 0001')).toBe('50499000001');
    expect(telefonoParaWhatsApp('123')).toBeUndefined();
    expect(telefonoParaWhatsApp(undefined)).toBeUndefined();
  });
  it('arma el enlace con el texto codificado', () => {
    expect(enlaceWhatsApp('50499000001', 'Total: L 5.00')).toBe('https://wa.me/50499000001?text=Total%3A%20L%205.00');
  });
  it('el recibo lleva productos, total y forma de pago', () => {
    const r = textoDeRecibo({
      negocio: 'Gasito', ahora: new Date(2026, 11, 17, 15, 5), formaPago: 'efectivo', cliente: 'Ana',
      lineas: [{ producto: 'Gas 25 lb', cantidad: '1 cilindro', total: 38000 }, { producto: 'Regulador', cantidad: '1 unidad', total: 15000 }],
    });
    expect(r).toContain('Gasito');
    expect(r).toContain('17/12/2026');
    expect(r).toContain('Cliente: Ana');
    expect(r).toContain('- Gas 25 lb: 1 cilindro · L 380.00');
    expect(r).toContain('Total: L 530.00');
    expect(r).toContain('Efectivo');
  });
  it('el recordatorio dice el saldo', () => {
    expect(textoDeRecordatorio('Gasito', 'Ana', 12050)).toContain('L 120.50');
  });
});
