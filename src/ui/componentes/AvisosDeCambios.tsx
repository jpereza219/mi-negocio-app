import { almacen, useConsulta } from '../../datos';
import { formatearMonto } from '../../dominio/dinero';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, Boton } from './base';

/** Cambios de este celular que quedaron reemplazados por los de otro celular del negocio. Solo para el dueño. */
export function AvisosDeCambios() {
  const { negocio, esDueno } = useSesion();
  const avisos = useConsulta(() => almacen.avisosDeCambios(negocio.id), [negocio.id]);
  if (!esDueno || !avisos?.length) return null;
  const C = t.cambiosCruzados;
  return (
    <Aviso tipo="alerta">
      <p className="font-bold">{C.titulo}</p>
      <p className="font-normal">{C.explicacion}</p>
      <ul className="list-disc pl-5 my-1">
        {avisos.map((a) => (
          <li key={a.id}>{a.precioAhora !== undefined && a.precioAntes !== undefined
            ? C.precio(a.nombre, formatearMonto(a.precioAhora), formatearMonto(a.precioAntes)) : C.otro(a.nombre)}</li>
        ))}
      </ul>
      <Boton variante="secundario" icono="ok" onClick={() => void almacen.marcarAvisosVistos(avisos.map((a) => a.id))}>{C.entendido}</Boton>
    </Aviso>
  );
}
