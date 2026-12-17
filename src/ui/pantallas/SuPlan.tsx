import { repo, useConsulta, usoDeNegocios, usoDeVendedores } from '../../datos';
import { INICIO_DE_PLANES } from '../../config';
import { formatearDia } from '../../dominio/periodos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, Fila, Pantalla, Tarjeta, Titulo } from '../componentes';

const S = t.plan;

/** Qué incluye el plan del dueño y qué tiene hoy. No cobra nada: el cobro llega después de validar. */
export function SuPlan() {
  const { negocio } = useSesion();
  const uso = useConsulta(async () => ({
    negocios: await usoDeNegocios(repo),
    vendedores: await usoDeVendedores(repo, negocio.id),
  }), [negocio.id]);
  const activos = INICIO_DE_PLANES !== undefined;
  const deCupo = (cantidad: number, cupo?: number) => (cupo === undefined ? S.sinLimite(cantidad) : S.deCupo(cantidad, cupo));

  return (
    <Pantalla titulo={S.titulo} volver>
      <Aviso tipo="exito">{activos ? S.gratisActivo : S.gratisHoy}</Aviso>
      {uso && (
        <Tarjeta>
          <Titulo>{S.hoyTiene}</Titulo>
          <Fila etiqueta={S.negocios} valor={deCupo(uso.negocios.cantidad, uso.negocios.cupo)} />
          {!negocio.esEjemplo && <Fila etiqueta={S.vendedores(negocio.nombre)} valor={deCupo(uso.vendedores.cantidad, uso.vendedores.cupo)} />}
          {negocio.esEjemplo && <p className="text-slate-700">{S.ejemploNoCuenta}</p>}
        </Tarjeta>
      )}
      <Titulo>{activos ? S.planesTitulo : S.cuandoHaya}</Titulo>
      <Tarjeta>
        <p className="font-semibold">{S.gratisNombre}</p>
        <p>{S.gratisIncluye}</p>
      </Tarjeta>
      <Tarjeta>
        <p className="font-semibold">{S.pagoNombre}</p>
        <p>{S.pagoIncluye}</p>
        <p className="text-slate-700">{S.precioPendiente}</p>
      </Tarjeta>
      <Titulo>{S.promesasTitulo}</Titulo>
      <ul className="list-disc pl-5 flex flex-col gap-1">
        {(activos ? [S.conservaDesde(formatearDia((INICIO_DE_PLANES ?? "").slice(0, 10))), ...S.promesas] : [S.conserva, ...S.promesas]).map((p) => <li key={p}>{p}</li>)}
      </ul>
    </Pantalla>
  );
}
