/** Genera un CSV que Excel abre bien: separado por comas, comillas escapadas. */
export function aCsv(encabezados: string[], filas: (string | number)[][]): string {
  const celda = (v: string | number) => {
    const t = String(v);
    return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return [encabezados, ...filas].map((f) => f.map(celda).join(',')).join('\r\n') + '\r\n';
}

/** Monto para CSV: "1250.00", sin símbolo ni separador de miles. */
export const montoCsv = (centavos: number): string => (centavos / 100).toFixed(2);
export const cantidadCsv = (milesimas: number): string => (milesimas / 1000).toString();
