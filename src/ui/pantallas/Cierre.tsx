import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cerrarDia, cierreDe, prepararCierre, repo, useConsulta } from '../../datos';
import { diferenciaDeCaja, estadoDeDiferencia } from '../../dominio/caja';
import { leerCantidad } from '../../dominio/cantidades';
import { formatearMonto, leerMonto, montoATexto } from '../../dominio/dinero';
import { diferenciaDeInventario } from '../../dominio/inventario';
import { formatearDia, hoy } from '../../dominio/periodos';
import { FORMAS_PAGO, idExistencia, type Producto } from '../../dominio/tipos';
import { useSesion } from '../../sesion/Sesion';
import { t } from '../../textos/es';
import { Aviso, Boton, CampoNumerico, Confirmacion, Fila, Pantalla, Tarjeta, Titulo } from '../componentes';
import { SelectorDePunto } from '../componentes/SelectorDePunto';
import { cant, mensajeDeError } from '../formato';
import { DetalleDeCierre, textoDiferenciaCaja, textoDiferenciaInventario } from './Cierres';

/** Cierre del día de un punto: resumen, dinero contado, diferencia y medición opcional del inventario. */
export function Cierre() {
  const { negocio, usuario, punto, esDueno } = useSesion();
  const dia = hoy();
  const navegar = useNavigate();
  const [fondo, setFondo] = useState<string>();
  const [contado, setContado] = useState('');
  const [medidos, setMedidos] = useState<Record<string, string>>({});
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState('');

  const fondoCentavos = fondo === undefined ? punto?.fondoInicial ?? 0 : leerMonto(fondo) ?? 0;
  const datos = useConsulta(async () => {
    if (!punto) return null;
    const [caja, cierre, productos, existencias] = await Promise.all([
      prepararCierre(repo, negocio.id, punto.id, dia, fondoCentavos), cierreDe(repo, negocio.id, punto.id, dia),
      repo.listar('productos', { negocioId: negocio.id }), repo.listar('existencias', { negocioId: negocio.id, puntoId: punto.id }),
    ]);
    return { caja, cierre, productos: productos.filter((p) => p.activo && !p.servicio).sort((a, b) => a.nombre.localeCompare(b.nombre)), existencias };
  }, [negocio.id, punto?.id, dia, fondoCentavos]);

  if (datos === undefined) return <Pantalla titulo={t.cierre.titulo} volver={esDueno}>{null}</Pantalla>;
  if (!datos || !punto) return <Pantalla titulo={t.cierre.titulo}><Aviso tipo="alerta">{t.venta.sinPunto}</Aviso></Pantalla>;

  if (datos.cierre) {
    return (
      <Pantalla titulo={t.cierre.titulo} volver={esDueno}>
        {esDueno && <SelectorDePunto />}
        <Aviso tipo="exito">{t.cierre.hecho}</Aviso>
        <DetalleDeCierre cierre={datos.cierre} />
      </Pantalla>
    );
  }

  const { caja } = datos;
  const contadoCentavos = leerMonto(contado);
  const diferencia = contadoCentavos === null ? null : diferenciaDeCaja(contadoCentavos, caja.esperado);
  const esperadoDe = (p: Producto) => datos.existencias.find((e) => e.id === idExistencia(punto.id, p.id))?.cantidad ?? 0;
  const mediciones = datos.productos
    .map((p) => ({ producto: p, medido: leerCantidad(medidos[p.id] ?? '') }))
    .filter((m): m is { producto: Producto; medido: number } => m.medido !== null)
    .map((m) => ({ ...m, esperado: esperadoDe(m.producto), ...diferenciaDeInventario(m.medido, esperadoDe(m.producto), negocio.toleranciaInventarioPct) }));

  const revisar = () => {
    setError('');
    if (contadoCentavos === null) return setError(t.cierre.contadoAyuda);
    setConfirmar(true);
  };
  const guardar = async () => {
    try {
      await cerrarDia(repo, usuario, {
        puntoId: punto.id, fondoInicial: fondoCentavos, contado: contadoCentavos ?? 0, dia,
        mediciones: mediciones.map((m) => ({ productoId: m.producto.id, medido: m.medido })),
      });
      setConfirmar(false);
    } catch (e) { setError(mensajeDeError(e)); }
  };

  return (
    <Pantalla titulo={t.cierre.titulo} volver={esDueno}>
      {esDueno && <SelectorDePunto />}
      <p className="font-semibold">{punto.nombre} · {formatearDia(dia)}</p>

      <Tarjeta>
        <Fila fuerte etiqueta={t.cierre.totalVendido} valor={formatearMonto(caja.totalVendido)} />
        <h3 className="font-bold mt-2">{t.cierre.ventasPorForma}</h3>
        {FORMAS_PAGO.filter((f) => f === 'efectivo' || caja.porFormaPago[f] !== 0).map((f) => <Fila key={f} etiqueta={t.formasPago[f]} valor={formatearMonto(caja.porFormaPago[f])} />)}
        {(caja.abonosEfectivo !== 0 || caja.abonosOtros !== 0) && <h3 className="font-bold mt-2">{t.cierre.abonosRecibidos}</h3>}
        {caja.abonosEfectivo !== 0 && <Fila etiqueta={t.cierre.abonosEfectivo} valor={formatearMonto(caja.abonosEfectivo)} />}
        {caja.abonosOtros !== 0 && <Fila etiqueta={t.cierre.abonosOtros} valor={formatearMonto(caja.abonosOtros)} />}
        {(caja.gastosCaja > 0 || caja.retiros > 0 || caja.ingresos > 0 || caja.pagosProveedores > 0) && <h3 className="font-bold mt-2">{t.cierre.movimientos}</h3>}
        {caja.gastosCaja > 0 && <Fila etiqueta={t.cierre.gastosCaja} valor={formatearMonto(caja.gastosCaja)} />}
        {caja.retiros > 0 && <Fila etiqueta={t.cierre.retiros} valor={formatearMonto(caja.retiros)} />}
        {caja.ingresos > 0 && <Fila etiqueta={t.cierre.ingresos} valor={formatearMonto(caja.ingresos)} />}
        {caja.pagosProveedores > 0 && <Fila etiqueta={t.cierre.pagosProveedores} valor={formatearMonto(caja.pagosProveedores)} />}
        {!!caja.cuota && <Fila fuerte etiqueta={t.cierre.cuota} valor={formatearMonto(caja.cuota)} />}
      </Tarjeta>
      <Boton variante="secundario" icono="efectivo" onClick={() => navegar('/caja')}>{t.cierre.registrarRetiro}</Boton>

      <CampoNumerico etiqueta={t.cierre.fondoInicial} ayuda={t.cierre.fondoAyuda} decimales={2}
        valor={fondo ?? montoATexto(punto.fondoInicial)} onCambio={setFondo} mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />

      <Tarjeta>
        <Fila fuerte etiqueta={t.cierre.esperado} valor={formatearMonto(caja.esperado)} />
      </Tarjeta>

      <CampoNumerico etiqueta={caja.cuota ? t.cierre.entregado : t.cierre.contado} ayuda={caja.cuota ? t.cierre.entregadoAyuda : t.cierre.contadoAyuda} decimales={2} valor={contado}
        onCambio={(v) => { setContado(v); setError(''); }} mostrar={(v) => formatearMonto(leerMonto(v) ?? 0)} />
      {diferencia !== null && (
        <Aviso tipo={estadoDeDiferencia(diferencia) === 'falta' ? 'alerta' : 'exito'}>
          {t.cierre.diferencia}: {textoDiferenciaCaja(diferencia)}
        </Aviso>
      )}

      {datos.productos.length > 0 && (
        <Tarjeta className="flex flex-col gap-3">
          <div>
            <Titulo>{t.cierre.medirInventario}</Titulo>
            <p className="text-slate-700">{t.cierre.medirAyuda}</p>
          </div>
          {datos.productos.map((p) => {
            const m = mediciones.find((x) => x.producto.id === p.id);
            return (
              <div key={p.id}>
                <CampoNumerico etiqueta={`${p.nombre} · ${t.cierre.medido}`} decimales={3} valor={medidos[p.id] ?? ''}
                  onCambio={(v) => setMedidos({ ...medidos, [p.id]: v })} mostrar={(v) => cant(leerCantidad(v) ?? 0, p.unidad)}
                  ayuda={`${t.cierre.esperadoInv}: ${cant(esperadoDe(p), p.unidad)}`} />
                {m && (
                  <div className="mt-2">
                    <Aviso tipo={m.alerta ? 'alerta' : 'exito'}>{textoDiferenciaInventario(m.diferencia, p.unidad, m.alerta)}</Aviso>
                  </div>
                )}
              </div>
            );
          })}
        </Tarjeta>
      )}

      {error && !confirmar && <Aviso tipo="error">{error}</Aviso>}
      <Boton icono="cierre" onClick={revisar}>{t.cierre.hacer}</Boton>

      {confirmar && diferencia !== null && (
        <Confirmacion titulo={t.cierre.resumen} textoConfirmar={t.cierre.confirmar} onConfirmar={guardar} onCancelar={() => setConfirmar(false)} error={error}>
          <Fila etiqueta={t.cierre.totalVendido} valor={formatearMonto(caja.totalVendido)} />
          {!!caja.cuota && <Fila etiqueta={t.cierre.cuota} valor={formatearMonto(caja.cuota)} />}
          <Fila etiqueta={t.cierre.esperado} valor={formatearMonto(caja.esperado)} />
          <Fila etiqueta={caja.cuota ? t.cierre.entregado : t.cierre.contado} valor={formatearMonto(contadoCentavos ?? 0)} />
          <Fila fuerte etiqueta={t.cierre.diferencia} valor={textoDiferenciaCaja(diferencia)} tono={diferencia < 0 ? 'rojo' : 'verde'} />
          {mediciones.map((m) => (
            <Fila key={m.producto.id} etiqueta={m.producto.nombre} valor={textoDiferenciaInventario(m.diferencia, m.producto.unidad, m.alerta)} tono={m.alerta ? 'rojo' : 'verde'} />
          ))}
          <p className="py-2 font-medium">{t.cierre.advertencia}</p>
        </Confirmacion>
      )}
    </Pantalla>
  );
}
