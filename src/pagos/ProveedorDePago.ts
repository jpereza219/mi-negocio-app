import type { Centavos } from '../dominio/tipos';

/**
 * Punto de conexión para una pasarela de pago (nivel 2 del concepto).
 *
 * El prototipo NO procesa pagos, no recibe dinero y no guarda datos de tarjetas:
 * la tarjeta y la transferencia solo se registran, con su número de referencia.
 *
 * Más adelante, una implementación (por ejemplo para PixelPay) puede crear un cobro
 * usando la cuenta propia de cada comerciante. Reglas para esa implementación:
 * - Las llaves del comerciante viven en una función en la nube, nunca en el celular.
 * - El cliente paga en la página de la pasarela; la app nunca ve la tarjeta.
 * - La pasarela confirma el pago a la nube y esta marca la venta como pagada.
 * - El dinero va directo del cliente a la cuenta del comerciante.
 */
export interface Cobro {
  /** Identificador del cobro en la pasarela. */
  id: string;
  /** Enlace donde el cliente paga. */
  enlace: string;
}

export interface ProveedorDePago {
  crearCobro(monto: Centavos, descripcion: string): Promise<Cobro>;
}

/** Implementación vacía: el prototipo no tiene pasarela conectada. */
export class SinProveedorDePago implements ProveedorDePago {
  crearCobro(_monto: Centavos, _descripcion: string): Promise<Cobro> {
    return Promise.reject(new Error('No hay una pasarela de pago conectada.'));
  }
}
