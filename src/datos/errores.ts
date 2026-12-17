/**
 * Error de una regla del negocio. `clave` apunta a un mensaje de src/textos/es.ts (errores),
 * para que el texto que ve el usuario no esté escrito dentro del código.
 */
export type ClaveDeError =
  | 'soloDueno' | 'otroPunto' | 'cantidadInvalida' | 'montoInvalido' | 'clienteObligatorio'
  | 'nombreObligatorio' | 'diaCerrado' | 'inventarioInsuficiente' | 'ventaYaAnulada'
  | 'motivoObligatorio' | 'abonoMayorQueSaldo' | 'cierreYaHecho' | 'noEncontrado'
  | 'diferenciaYaAceptada' | 'conceptoObligatorio' | 'pinInvalido' | 'ejemploYaCargado' | 'puntoObligatorio'
  | 'productoObligatorio' | 'precioObligatorio' | 'costoInventarioObligatorio'
  | 'limiteNegocios' | 'limiteVendedores' | 'sinEspacio' | 'proveedorObligatorio' | 'pagoMayorQueDeuda' | 'codigoIncorrecto';

export class ErrorDeNegocio extends Error {
  constructor(public clave: ClaveDeError) {
    super(clave);
    this.name = 'ErrorDeNegocio';
  }
}
