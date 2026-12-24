import { normal } from '../dominio/sugerencias';
import type { Giro, Producto } from '../dominio/tipos';
import { ICONOS_PRODUCTO, type IconoProducto } from './componentes/Icono';


/** Palabras del nombre que sugieren un ícono. Gana la primera que aparece en la lista. */
const POR_PALABRA: [RegExp, IconoProducto][] = [
  [/mototaxi/, 'mototaxi'], [/viaje|carrera/, 'ruta'], [/mandado|encargo|envio|regalo|envoltura/, 'bolsa'],
  [/mano de obra|instalacion|reparacion|servicio|taller|cambio de/, 'llave'],
  [/agua/, 'gota'], [/gasolina|diesel|combustible|kerosen/, 'surtidor'], [/gas|cilindro|tambo/, 'cilindro'],
  [/llanta|neumatico|tubo/, 'llanta'], [/bujia/, 'bujia'], [/filtro/, 'filtro'], [/aceite|lubricante/, 'aceite'], [/bateria/, 'bateria'],
  [/freno|pastilla|zapata|disco/, 'frenos'], [/refrigerante|liquido|anticongelante/, 'botella'], [/foco|bombillo|luz|faro/, 'foco'],
  [/cadena|arrastre|pinon|kit/, 'cadena'], [/tornillo|tuerca|rotula|empaque|perno|termostato/, 'tuerca'],
  [/perfume|colonia|fragancia|loción|locion|splash/, 'perfume'], [/crema|shampoo|champu|jabon|desodorante/, 'botella'],
  [/camisa|ropa|pantalon|blusa/, 'camisa'], [/comida|almuerzo|baleada|pollo|tortilla/, 'comida'],
  [/moto/, 'moto'], [/carro|vehiculo|auto/, 'carro'], [/barril|bidon/, 'barril'],
];

const POR_GIRO: Record<Giro, IconoProducto> = {
  agua: 'gota', combustible: 'surtidor', gas: 'cilindro', mototaxi: 'ruta', repuestos: 'tuerca', perfumes: 'perfume', tienda: 'caja',
};

/** Ícono para un producto: el que eligió el dueño o uno sugerido por el nombre, la unidad o el tipo de negocio. */
export function iconoDe(p: Pick<Producto, 'nombre' | 'unidad' | 'icono' | 'servicio'>, giro?: Giro): IconoProducto {
  if (p.icono && (ICONOS_PRODUCTO as readonly string[]).includes(p.icono)) return p.icono as IconoProducto;
  const n = normal(p.nombre);
  const porNombre = POR_PALABRA.find(([r]) => r.test(n));
  if (porNombre) return porNombre[1];
  if (p.unidad === 'frasco') return 'perfume';
  if (p.unidad === 'cilindro') return 'cilindro';
  if (p.unidad === 'viaje') return 'ruta';
  if (p.servicio) return 'llave';
  return giro ? POR_GIRO[giro] : 'etiqueta';
}

/** Ícono para un gasto, según su nombre: ayuda a encontrarlo sin leer. */
export function iconoDeGasto(concepto: string): IconoProducto | 'gasto' | 'celular' | 'tienda' | 'usuario' {
  const n = normal(concepto);
  if (/recarga|telefono|celular|internet/.test(n)) return 'celular';
  if (/alquiler|renta|local$/.test(n) && !/luz|agua/.test(n)) return 'tienda';
  if (/sueldo|salario|pago a|ayudante/.test(n)) return 'usuario';
  if (/flete|transporte|\bbus|\btaxi/.test(n)) return 'carro';
  if (/comida|almuerzo|desayuno|cena|refresco/.test(n)) return 'comida';
  if (/mantenimiento|arreglo|reparacion|taller/.test(n)) return 'llave';
  if (/luz|energia/.test(n)) return 'foco';
  return POR_PALABRA.find(([r]) => r.test(n))?.[1] ?? 'gasto';
}
