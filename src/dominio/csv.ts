/** Genera un CSV que Excel abre bien: separado por comas, comillas escapadas. */
export function aCsv(encabezados: string[], filas: (string | number)[][]): string {
  const celda = (v: string | number) => {
    // Un texto que empieza con = + - @ se abriría como fórmula en la hoja de cálculo: se marca como texto. Los números quedan igual.
    const t = typeof v === 'string' && /^[=+\-@]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v) ? `'${v}` : String(v);
    return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return [encabezados, ...filas].map((f) => f.map(celda).join(',')).join('\r\n') + '\r\n';
}

/** Monto para CSV: "1250.00", sin símbolo ni separador de miles. */
export const montoCsv = (centavos: number): string => (centavos / 100).toFixed(2);
export const cantidadCsv = (milesimas: number): string => (milesimas / 1000).toString();
