import { ErrorDeSinc } from './motor';
import type { Puente } from './tipos';

/** Servidor puente por HTTP. Ver la carpeta puente/ del repositorio. */
export class PuenteHttp implements Puente {
  constructor(private url: string) {}

  private async pedir(ruta: string, cuerpo?: string) {
    let r: Response;
    try {
      r = await fetch(`${this.url.replace(/\/$/, '')}${ruta}`, { signal: AbortSignal.timeout(60_000), ...(cuerpo === undefined ? {} : { method: 'POST', body: cuerpo, headers: { 'content-type': 'text/plain' } }) });
    } catch { throw new ErrorDeSinc('sinConexion'); }
    if (!r.ok) throw new ErrorDeSinc('servidor');
    return r.json();
  }

  async enviar(canal: string, datos: string) { await this.pedir(`/c/${canal}`, datos); }
  recibir(canal: string, desde: number) { return this.pedir(`/c/${canal}?desde=${desde}`); }
}

/** Puente en memoria, para las pruebas. `ahora` permite simular el paso de los días. */
export class PuenteEnMemoria implements Puente {
  mensajes: { id: number; canal: string; datos: string; creado: number }[] = [];
  ahora = () => Date.now();
  caido = false;
  private n = 0;

  async enviar(canal: string, datos: string) {
    if (this.caido) throw new ErrorDeSinc('sinConexion');
    this.mensajes.push({ id: ++this.n, canal, datos, creado: this.ahora() });
  }
  async recibir(canal: string, desde: number) {
    if (this.caido) throw new ErrorDeSinc('sinConexion');
    const vigentes = this.mensajes.filter((m) => m.canal === canal && m.id > desde && m.creado > this.ahora() - 7 * 24 * 3600 * 1000);
    return { mensajes: vigentes.slice(0, 3).map(({ id, datos }) => ({ id, datos })), hayMas: vigentes.length > 3 };
  }
}
