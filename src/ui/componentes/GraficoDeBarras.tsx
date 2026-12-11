import { useState } from 'react';
import { formatearMonto } from '../../dominio/dinero';
import { formatearDia } from '../../dominio/periodos';
import type { Centavos, Dia } from '../../dominio/tipos';
import { t } from '../../textos/es';

/**
 * Barras de ventas por día. Una sola serie, un solo color.
 * Al tocar una barra se muestra su fecha y su monto; debajo hay una tabla con los mismos datos.
 */
export function GraficoDeBarras({ datos }: { datos: { dia: Dia; total: Centavos }[] }) {
  const [elegida, setElegida] = useState<number>();
  const maximo = Math.max(...datos.map((d) => d.total), 1);
  const total = datos.reduce((s, d) => s + d.total, 0);
  const ANCHO = 320, ALTO = 140, BASE = 120;
  const paso = ANCHO / datos.length;
  const anchoBarra = Math.max(2, Math.min(28, paso - 2));
  const sel = elegida !== undefined ? datos[elegida] : datos.reduce((m, d) => (d.total > m.total ? d : m), datos[0]);

  return (
    <figure>
      <p aria-live="polite" className="font-semibold tabular-nums min-h-7">
        {formatearDia(sel.dia)}: {formatearMonto(sel.total)}
      </p>
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} className="w-full" role="img" aria-label={t.panel.graficoDescripcion(datos.length, formatearMonto(total))}>
        <line x1="0" x2={ANCHO} y1={BASE + 0.5} y2={BASE + 0.5} className="stroke-slate-400" strokeWidth="1" />
        {datos.map((d, i) => {
          const alto = d.total > 0 ? Math.max(3, (d.total / maximo) * (BASE - 6)) : 0;
          const x = i * paso + (paso - anchoBarra) / 2;
          const r = Math.min(4, anchoBarra / 2, alto);
          return (
            <g key={d.dia} onClick={() => setElegida(i)} className="cursor-pointer">
              {/* Zona de toque más grande que la barra */}
              <rect x={i * paso} y="0" width={paso} height={BASE} fill="transparent" />
              {alto > 0 && (
                <path className={d.dia === sel.dia ? 'fill-barra-elegida' : 'fill-barra'}
                  d={`M${x},${BASE} V${BASE - alto + r} Q${x},${BASE - alto} ${x + r},${BASE - alto} H${x + anchoBarra - r} Q${x + anchoBarra},${BASE - alto} ${x + anchoBarra},${BASE - alto + r} V${BASE} Z`} />
              )}
            </g>
          );
        })}
        <text x="0" y={ALTO - 4} fontSize="11" className="fill-slate-700">{formatearDia(datos[0].dia).slice(0, 5)}</text>
        {datos.length > 1 && (
          <text x={ANCHO} y={ALTO - 4} fontSize="11" className="fill-slate-700" textAnchor="end">{formatearDia(datos[datos.length - 1].dia).slice(0, 5)}</text>
        )}
      </svg>
      <details>
        <summary className="min-h-12 flex items-center text-enlace underline font-semibold">{t.panel.verTabla}</summary>
        <table className="w-full text-sm">
          <thead><tr><th className="text-left font-semibold py-1">{t.comun.fecha}</th><th className="text-right font-semibold">{t.panel.totalVendido}</th></tr></thead>
          <tbody>
            {datos.map((d) => (
              <tr key={d.dia} className="border-t border-slate-200">
                <td className="py-1">{formatearDia(d.dia)}</td><td className="text-right tabular-nums">{formatearMonto(d.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
