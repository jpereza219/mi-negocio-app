import { aBase64, canalDe, cifrar, deBase64, descifrar, firmar, llaveEntre, llaveValida, nuevaLlave, nuevoParDeLlaves } from './cifrado';
import { TABLAS_ENVIADAS, type AlmacenDeSinc, type EstadoSinc, type Mensaje, type Puente, type Registros, type RegistrosEnTexto } from './tipos';
import type { Dispositivo, Id, Negocio } from '../dominio/tipos';

/** El servidor borra los mensajes a los 7 días. Con medio día de margen se pide una copia completa. */
export const DIAS_EN_SERVIDOR = 7;
const LIMITE_SIN_CONEXION = (DIAS_EN_SERVIDOR - 0.5) * 24 * 3600 * 1000;
/** Tamaño máximo de un mensaje antes de comprimir y cifrar (en letras). El servidor acepta hasta 1,000,000 ya cifrado. */
const MAX_MENSAJE = 450_000;

export class ErrorDeSinc extends Error {
  constructor(public clave: 'codigoInvalido' | 'sinDatos' | 'sinConexion' | 'servidor' | 'soloDueno' | 'yaEsDueno') { super(clave); }
}

type Foto = { __foto: string; tipo: string };
const esFoto = (v: unknown): v is Foto => !!v && typeof v === 'object' && '__foto' in v;

/** Convierte las fotos a texto para poder enviarlas dentro del mensaje. */
export async function aTexto(registros: Registros): Promise<RegistrosEnTexto> {
  const salida: RegistrosEnTexto = {};
  for (const n of TABLAS_ENVIADAS) {
    const lista = registros[n];
    if (!lista?.length) continue;
    salida[n] = await Promise.all(lista.map(async ({ r, t, b }) => {
      const copia: Record<string, unknown> = { ...r };
      for (const [k, v] of Object.entries(copia)) {
        if (v instanceof Blob) copia[k] = { __foto: aBase64(new Uint8Array(await v.arrayBuffer())), tipo: v.type } satisfies Foto;
      }
      return b === undefined ? { r: copia, t } : { r: copia, t, b };
    }));
  }
  return salida;
}
export function deTexto(registros: RegistrosEnTexto): Registros {
  const salida: Record<string, unknown> = {};
  for (const n of TABLAS_ENVIADAS) {
    const lista = registros[n];
    if (!Array.isArray(lista)) continue;
    salida[n] = lista.filter((x) => x && typeof x.t === 'number' && x.r && typeof (x.r as { id?: unknown }).id === 'string').map(({ r, t, b }) => {
      const copia: Record<string, unknown> = { ...(r as object) };
      for (const [k, v] of Object.entries(copia)) if (esFoto(v)) copia[k] = new Blob([deBase64(v.__foto)], { type: v.tipo });
      return typeof b === 'number' ? { r: copia, t, b } : { r: copia, t };
    });
  }
  return salida as Registros;
}

/** Parte los registros en mensajes que no pasen del tamaño máximo. Un registro más grande que el máximo no se envía. */
function enPartes(registros: RegistrosEnTexto): RegistrosEnTexto[] {
  const partes: RegistrosEnTexto[] = [];
  let actual: RegistrosEnTexto = {}, peso = 0;
  for (const n of TABLAS_ENVIADAS) {
    for (const x of registros[n] ?? []) {
      const p = JSON.stringify(x).length;
      if (p > MAX_MENSAJE * 1.4) continue;
      if (peso && peso + p > MAX_MENSAJE) { partes.push(actual); actual = {}; peso = 0; }
      (actual[n] ??= []).push(x);
      peso += p;
    }
  }
  if (peso) partes.push(actual);
  return partes;
}

/**
 * Lo que reciben los celulares de los vendedores: sin el costo de las compras ni de las ventas,
 * y sin las fotos de los recibos de compra. Las cantidades sí viajan: el vendedor necesita su inventario.
 */
export function sinCostos(registros: Registros): Registros {
  const salida: Registros = { ...registros };
  if (registros.compras) salida.compras = registros.compras.map((x) => ({ ...x, r: { ...x.r, costoTotal: 0, costoAntes: 0, costoDespues: 0, reciboAdjuntoId: undefined, sinCosto: true } }));
  if (registros.ventas) salida.ventas = registros.ventas.map((x) => ({ ...x, r: { ...x.r, costo: 0, sinCosto: true } }));
  if (registros.adjuntos) {
    const recibos = new Set((registros.compras ?? []).map((x) => x.r.reciboAdjuntoId));
    salida.adjuntos = registros.adjuntos.filter((x) => !x.r.privado && !recibos.has(x.r.id));
  }
  return salida;
}

async function enviarA(puente: Puente, canal: string, llave: string, de: string, tipo: 'cambios' | 'copia', registros: Registros) {
  for (const parte of enPartes(await aTexto(registros))) {
    await puente.enviar(canal, await cifrar(llave, { v: 1, de, tipo, registros: parte } satisfies Mensaje));
  }
}

async function enviarRegistros(puente: Puente, e: EstadoSinc, tipo: 'cambios' | 'copia', registros: Registros) {
  if (e.llaveDueno && e.canalDueno) {
    await enviarA(puente, e.canalDueno, e.llaveDueno, e.dispositivo, tipo, registros);
    await enviarA(puente, e.canal, e.llave, e.dispositivo, tipo, sinCostos(registros));
  } else {
    await enviarA(puente, e.canal, e.llave, e.dispositivo, tipo, registros);
  }
}

/** Registro de este celular, con su llave pública. Si es del dueño, lleva la prueba firmada con la llave del dueño. */
async function miDispositivo(e: EstadoSinc): Promise<Dispositivo> {
  return {
    id: e.dispositivo, negocioId: e.negocioId, usuarioId: e.usuarioId, dueno: !!e.llaveDueno, publica: e.publica!,
    prueba: e.llaveDueno ? await firmar(e.llaveDueno, `${e.dispositivo}|${e.publica}`) : undefined, creadoEn: new Date().toISOString(),
  };
}

/** Prueba de que un celular es del dueño: solo se puede firmar con la llave del dueño. */
export async function esDelDueno(d: Dispositivo, llaveDueno: string): Promise<boolean> {
  return d.dueno && !!d.prueba && d.prueba === await firmar(llaveDueno, `${d.id}|${d.publica}`);
}

/** Da de alta este celular entre los del negocio (se guarda aquí y se envía a los demás). */
async function registrarDispositivo(almacen: AlmacenDeSinc, puente: Puente, e: EstadoSinc) {
  const previo = (await almacen.todo(e.negocioId)).dispositivos?.find((x) => x.r.id === e.dispositivo)?.r;
  const d = { ...(await miDispositivo(e)), creadoEn: previo?.creadoEn ?? new Date().toISOString() };
  const registros: Registros = { dispositivos: [{ r: d, t: Date.now() }] };
  await almacen.aplicar(e.negocioId, registros);
  await enviarRegistros(puente, e, 'cambios', registros);
}

/**
 * Celulares conectados antes de la versión con llaves propias: se crean sus llaves.
 * El celular del dueño crea también la llave del dueño, si no la tiene.
 */
async function prepararLlaves(almacen: AlmacenDeSinc, puente: Puente, e: EstadoSinc): Promise<EstadoSinc> {
  if (e.privada && e.publica) return e;
  const listo: EstadoSinc = { ...e, ...(await nuevoParDeLlaves()) };
  // La llave del dueño la crea el primer celular del dueño que se actualiza; los demás se conectan de nuevo con una invitación.
  const hayDueno = ((await almacen.todo(e.negocioId)).dispositivos ?? []).some((x) => x.r.dueno && !x.r.quitado);
  if (!listo.usuarioId && !listo.llaveDueno && !hayDueno) {
    listo.llaveDueno = nuevaLlave(); listo.canalDueno = await canalDe(listo.llaveDueno); listo.cursorDueno = 0;
  }
  listo.falta = listo.llaveDueno ? ['registro', 'copia'] : ['registro'];
  await almacen.guardarSinc(listo);
  return completar(almacen, puente, listo);
}

/** Sube una copia completa del negocio. Sirve 7 días: con ella se conecta un celular nuevo o se pone al día uno atrasado. */
export async function subirCopia(almacen: AlmacenDeSinc, puente: Puente, e: EstadoSinc) {
  await enviarRegistros(puente, e, 'copia', await almacen.todo(e.negocioId));
}

/** Hace lo que quedó pendiente en `falta`, en orden, y lo va quitando de la lista a medida que se logra. */
async function completar(almacen: AlmacenDeSinc, puente: Puente, e: EstadoSinc): Promise<EstadoSinc> {
  let estado = e;
  while (estado.falta?.length) {
    const [paso, ...resto] = estado.falta;
    if (paso === 'registro') await registrarDispositivo(almacen, puente, estado);
    else if (paso === 'copia') await subirCopia(almacen, puente, estado);
    else await puente.enviar(estado.canal, await cifrar(estado.llave, { v: 1, de: estado.dispositivo, tipo: 'pedirCopia' } satisfies Mensaje));
    estado = { ...estado, falta: resto.length ? resto : undefined };
    await almacen.guardarSinc(estado);
  }
  return estado;
}

/** El dueño activa la conexión: se crea la llave en este celular y se sube la primera copia. Devuelve el código de invitación. */
export async function activar(almacen: AlmacenDeSinc, puente: Puente, negocioId: Id): Promise<string> {
  const previo = await almacen.leerSinc(negocioId);
  if (previo) return previo.llave;
  const llave = nuevaLlave(), llaveDueno = nuevaLlave();
  const e: EstadoSinc = {
    negocioId, llave, canal: await canalDe(llave), dispositivo: crypto.randomUUID(), cursor: 0,
    llaveDueno, canalDueno: await canalDe(llaveDueno), cursorDueno: 0, ...(await nuevoParDeLlaves()),
  };
  await almacen.aplicar(negocioId, { dispositivos: [{ r: await miDispositivo(e), t: Date.now() }] });
  await subirCopia(almacen, puente, e);
  await almacen.guardarSinc({ ...e, ultimaVez: new Date().toISOString() });
  return llave;
}

/** Llaves nuevas que el dueño envió a este celular al quitarle el acceso a otro. */
type CambioDeLlaves = { quitado: true } | { quitado: false; llave?: string; llaveDueno?: string };

async function leerLlaves(e: EstadoSinc, mensaje: Mensaje): Promise<CambioDeLlaves> {
  if (mensaje.quitados?.includes(e.dispositivo)) return { quitado: true };
  const mia = mensaje.llaves?.[e.dispositivo];
  if (!mia || !mensaje.pub || !e.privada) return { quitado: false };
  try {
    const { llave, llaveDueno } = await descifrar(await llaveEntre(e.privada, mensaje.pub), mia) as { llave?: string; llaveDueno?: string };
    return llave && llaveValida(llave) ? { quitado: false, llave, llaveDueno: llaveDueno && llaveValida(llaveDueno) ? llaveDueno : undefined } : { quitado: false };
  } catch { return { quitado: false }; }
}

/** Recibe lo nuevo de un buzón y lo aplica. Se detiene si llega un cambio de llaves. */
async function recibirDe(almacen: AlmacenDeSinc, puente: Puente, e: EstadoSinc, canal: string, llave: string, desde: number, negocioId?: Id) {
  let cursor = desde, pidieronCopia = false, leidos = 0, cambiados = 0;
  let negocio: Negocio | undefined;
  let llaves: CambioDeLlaves | undefined;
  let vencida = false, copias = 0;
  for (let hayMas = true; hayMas && !llaves;) {
    const lote = await puente.recibir(canal, cursor);
    for (const m of lote.mensajes) {
      cursor = Math.max(cursor, m.id);
      let mensaje: Mensaje;
      try { mensaje = await descifrar(llave, m.datos) as Mensaje; } catch { continue; } // No es de este negocio o llegó dañado.
      leidos++;
      if (mensaje.de === e.dispositivo) continue;
      if (mensaje.tipo === 'pedirCopia') { pidieronCopia = true; continue; }
      if (mensaje.tipo === 'llaves') {
        // Al unirse: si en este buzón se avisó un cambio de llaves, la invitación es de antes y ya no sirve.
        if (!negocioId) { vencida = true; continue; }
        llaves = await leerLlaves(e, mensaje);
        break;
      }
      if (!mensaje.registros) continue;
      if (mensaje.tipo === 'copia') copias++;
      const registros = deTexto(mensaje.registros);
      negocio ??= registros.negocios?.[0]?.r;
      const id = negocioId ?? negocio?.id;
      if (id) cambiados += await almacen.aplicar(id, registros);
    }
    hayMas = lote.hayMas && lote.mensajes.length > 0;
  }
  return { cursor, pidieronCopia, leidos, cambiados, negocio, llaves, vencida, copias };
}

/** Recibe del buzón de todos y, en un celular del dueño, también del buzón del dueño. */
async function recibir(almacen: AlmacenDeSinc, puente: Puente, e: EstadoSinc, negocioId?: Id) {
  const todos = await recibirDe(almacen, puente, e, e.canal, e.llave, e.cursor, negocioId);
  if (!e.llaveDueno || !e.canalDueno || todos.llaves) return { ...todos, cursorDueno: e.cursorDueno ?? 0 };
  const dueno = await recibirDe(almacen, puente, e, e.canalDueno, e.llaveDueno, e.cursorDueno ?? 0, negocioId ?? todos.negocio?.id);
  return {
    ...todos, cursorDueno: dueno.cursor, pidieronCopia: todos.pidieronCopia || dueno.pidieronCopia,
    leidos: todos.leidos + dueno.leidos, cambiados: todos.cambiados + dueno.cambiados, negocio: todos.negocio ?? dueno.negocio,
    copias: todos.copias + dueno.copias,
  };
}

/** Un celular nuevo se une con el código de invitación: baja la copia del negocio y queda conectado. */
export async function unirse(almacen: AlmacenDeSinc, puente: Puente, codigo: string): Promise<Negocio> {
  const llave = codigoDe(codigo);
  const usuarioId = usuarioDe(codigo);
  // La llave del dueño solo va en la invitación de un celular del dueño.
  const llaveDueno = usuarioId ? undefined : llaveDuenoDe(codigo);
  if (!llave) throw new ErrorDeSinc('codigoInvalido');
  const e: EstadoSinc = {
    negocioId: '', llave, canal: await canalDe(llave), dispositivo: crypto.randomUUID(), cursor: 0, usuarioId,
    ...(llaveDueno ? { llaveDueno, canalDueno: await canalDe(llaveDueno), cursorDueno: 0 } : {}), ...(await nuevoParDeLlaves()),
  };
  // Primera pasada sin guardar nada: solo para saber de qué negocio es el código.
  const visto = await recibir({ ...almacen, aplicar: async () => 0 } as AlmacenDeSinc, puente, e);
  if (visto.vencida) throw new ErrorDeSinc('codigoInvalido');
  if (!visto.negocio) throw new ErrorDeSinc(visto.leidos ? 'sinDatos' : 'codigoInvalido');
  const negocioId = visto.negocio.id;
  const previo = await almacen.leerSinc(negocioId);
  const habia = !!(await almacen.todo(negocioId)).negocios?.length;
  // El dueño abrió en su propio celular la invitación de un vendedor: si se aceptara, ya no podría entrar como dueño.
  if (usuarioId && habia && !previo?.usuarioId) throw new ErrorDeSinc('yaEsDueno');
  if (previo && !previo.desconectado && previo.llave === llave) { // Este celular ya estaba conectado a ese negocio.
    if (llaveDueno && !previo.llaveDueno) { // Pasa a ser un celular del dueño: recibe también los costos.
      const dueno: EstadoSinc = { ...previo, usuarioId: undefined, llaveDueno, canalDueno: e.canalDueno, cursorDueno: 0, falta: ['registro', ...(previo.falta ?? []).filter((x) => x !== 'registro')] };
      await almacen.guardarSinc(dueno);
      await completar(almacen, puente, dueno);
    } else {
      const mismo = { ...previo, usuarioId };
      if (previo.usuarioId !== usuarioId) await almacen.guardarSinc(mismo);
      await completar(almacen, puente, mismo);
    }
    return visto.negocio;
  }
  // Se anota antes de empezar: si se corta el internet a la mitad, lo que falte se hace después.
  // Copia: este celular ya tenía datos del negocio (por ejemplo, ventas que el dueño perdió con su celular) y los comparte.
  // Pedir copia: la invitación se usó cuando la copia completa ya se borró del servidor.
  const falta: EstadoSinc['falta'] = ['registro', ...(habia ? ['copia' as const] : []), ...(visto.copias ? [] : ['pedirCopia' as const])];
  await almacen.guardarSinc({ ...e, negocioId, falta });
  const { cursor, cursorDueno, llaves } = await recibir(almacen, puente, { ...e, negocioId }, negocioId);
  if (llaves) { // El dueño cambió las llaves mientras este celular se unía: la invitación ya no sirve. Lo que ya había aquí no se toca.
    if (previo) await almacen.guardarSinc(previo);
    else if (!habia) await almacen.borrarNegocio(negocioId);
    throw new ErrorDeSinc('codigoInvalido');
  }
  const listo: EstadoSinc = { ...e, negocioId, cursor, cursorDueno, falta, ultimaVez: new Date().toISOString() };
  await almacen.guardarSinc(listo);
  await completar(almacen, puente, listo);
  return visto.negocio;
}

/** Acepta el código solo o el enlace completo de invitación. */
export function codigoDe(textoPegado: string): string | null {
  return textoPegado.trim().split(/[/\s=?&#]/).find(llaveValida) ?? null;
}

/** Invitación de un celular del dueño: lleva también la llave del dueño, en /d/<llave>. */
export function llaveDuenoDe(textoPegado: string): string | undefined {
  const m = textoPegado.match(/\/d\/([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/)?.[1];
  return m && llaveValida(m) ? m : undefined;
}

/** Invitación de vendedor: el enlace termina en /v/<id del usuario>. */
export function usuarioDe(textoPegado: string): string | undefined {
  return textoPegado.match(/\/v\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i)?.[1];
}

/**
 * Envía lo pendiente y recibe lo nuevo. Se puede llamar las veces que haga falta:
 * repetir un envío o recibir dos veces lo mismo no duplica nada.
 */
export async function sincronizar(almacen: AlmacenDeSinc, puente: Puente, negocioId: Id, ahora = new Date()): Promise<{ enviados: number; recibidos: number; quitado?: boolean }> {
  const leido = await almacen.leerSinc(negocioId);
  if (!leido || leido.desconectado) return { enviados: 0, recibidos: 0 };
  let e = leido;
  try {
    const atrasado = !!e.ultimaVez && ahora.getTime() - new Date(e.ultimaVez).getTime() > LIMITE_SIN_CONEXION;
    const pendientes = await almacen.pendientes(negocioId);
    for (const p of pendientes) await enviarRegistros(puente, e, 'cambios', p.registros);
    await almacen.quitarPendientes(pendientes.map((p) => p.n));

    const { cursor, cursorDueno, pidieronCopia, cambiados, llaves } = await recibir(almacen, puente, e, negocioId);
    if (llaves?.quitado) {
      // El dueño le quitó el acceso a este celular: se borra el negocio de aquí.
      await almacen.borrarNegocio(negocioId);
      return { enviados: pendientes.length, recibidos: 0, quitado: true };
    }
    if (llaves) {
      if (!llaves.llave) { // Cambio de llaves sin llave para este celular (por ejemplo, conectado con una versión anterior).
        await almacen.guardarSinc({ ...e, cursor, desconectado: true });
        return { enviados: pendientes.length, recibidos: cambiados };
      }
      const nuevo: EstadoSinc = {
        ...e, llave: llaves.llave, canal: await canalDe(llaves.llave), cursor: 0,
        llaveDueno: llaves.llaveDueno, canalDueno: llaves.llaveDueno ? await canalDe(llaves.llaveDueno) : undefined, cursorDueno: 0,
        // Lo que este celular envió al buzón viejo después del cambio ya nadie lo lee: sube su copia al buzón nuevo.
        falta: ['registro', 'copia'],
      };
      await almacen.guardarSinc(nuevo);
      await completar(almacen, puente, nuevo);
      const siguiente = await sincronizar(almacen, puente, negocioId, ahora);
      return { enviados: pendientes.length + siguiente.enviados, recibidos: cambiados + siguiente.recibidos, quitado: siguiente.quitado };
    }
    e = await prepararLlaves(almacen, puente, e);
    e = await completar(almacen, puente, e);
    e = await repetirAvisos(puente, e, ahora);
    if (e.llaveDueno) await almacen.completarCostos(negocioId);
    if (atrasado) {
      // Estuvo sin conexión más tiempo del que el servidor guarda: pide una copia a los demás y sube la suya.
      await puente.enviar(e.canal, await cifrar(e.llave, { v: 1, de: e.dispositivo, tipo: 'pedirCopia' } satisfies Mensaje));
    }
    if (atrasado || pidieronCopia) await subirCopia(almacen, puente, e);
    // Las ventas a las que este celular les puso el costo quedaron en la cola: se envían ya.
    const completadas = e.llaveDueno ? await almacen.pendientes(negocioId) : [];
    for (const p of completadas) await enviarRegistros(puente, e, 'cambios', p.registros);
    await almacen.quitarPendientes(completadas.map((p) => p.n));
    // Si mientras tanto cambiaron las llaves, no se escriben encima las de antes.
    if ((await almacen.leerSinc(negocioId))?.llave !== e.llave) return { enviados: pendientes.length, recibidos: cambiados };
    await almacen.guardarSinc({ ...e, cursor, cursorDueno, ultimaVez: ahora.toISOString(), error: undefined });
    return { enviados: pendientes.length, recibidos: cambiados };
  } catch (error) {
    const clave = error instanceof ErrorDeSinc ? error.clave : 'sinConexion';
    const actual = await almacen.leerSinc(negocioId);
    if (actual) await almacen.guardarSinc({ ...actual, error: clave === 'servidor' ? 'servidor' : 'sinConexion' });
    throw error instanceof ErrorDeSinc ? error : new ErrorDeSinc('sinConexion');
  }
}

/** Cada 5 días (el servidor borra a los 7) y para los últimos 12 cambios. */
const REPETIR_AVISO = 5 * 24 * 3600 * 1000;
const MAX_ANTERIORES = 12;

/** Vuelve a dejar en los buzones viejos el aviso del cambio de llaves, para los celulares que aún no lo leyeron. */
async function repetirAvisos(puente: Puente, e: EstadoSinc, ahora: Date): Promise<EstadoSinc> {
  if (!e.anteriores?.some((a) => ahora.getTime() - new Date(a.enviado).getTime() > REPETIR_AVISO)) return e;
  const anteriores = [];
  for (const a of e.anteriores) {
    if (ahora.getTime() - new Date(a.enviado).getTime() <= REPETIR_AVISO) { anteriores.push(a); continue; }
    await puente.enviar(a.canal, await cifrar(a.llave, a.aviso));
    anteriores.push({ ...a, enviado: ahora.toISOString() });
  }
  return { ...e, anteriores };
}

/**
 * El dueño le quita el acceso a un celular (por ejemplo, el de un vendedor que ya no trabaja con él).
 * Se crean llaves nuevas y se envían a cada uno de los demás celulares, cerradas con la llave entre ese celular y este.
 * El celular quitado no puede leerlas: deja de recibir datos y, si se conecta, borra el negocio.
 * Las invitaciones anteriores dejan de servir.
 */
export async function quitarAcceso(almacen: AlmacenDeSinc, puente: Puente, negocioId: Id, dispositivoId: string, porUsuarioId: Id, ahora = new Date()) {
  await sincronizar(almacen, puente, negocioId, ahora);
  const e = await almacen.leerSinc(negocioId);
  if (!e?.llaveDueno || !e.privada || !e.publica) throw new ErrorDeSinc('soloDueno');
  if (dispositivoId === e.dispositivo) throw new ErrorDeSinc('soloDueno');
  const dispositivos = ((await almacen.todo(negocioId)).dispositivos ?? []).map((x) => x.r);
  const quitado = dispositivos.find((d) => d.id === dispositivoId);
  if (!quitado) return;
  const llave = nuevaLlave(), llaveDueno = nuevaLlave();
  const llaves: Record<string, string> = {};
  for (const d of dispositivos) {
    if (d.id === e.dispositivo || d.id === dispositivoId || d.quitado) continue;
    const dueno = await esDelDueno(d, e.llaveDueno);
    llaves[d.id] = await cifrar(await llaveEntre(e.privada, d.publica), dueno ? { llave, llaveDueno } : { llave });
  }
  const marca = { r: { ...quitado, quitado: { por: porUsuarioId, cuando: ahora.toISOString() } }, t: ahora.getTime() };
  await almacen.aplicar(negocioId, { dispositivos: [marca] });
  // El aviso va por el buzón de todos, cerrado con la llave de antes: así llega también a los vendedores.
  const aviso: Mensaje = { v: 1, de: e.dispositivo, tipo: 'llaves', pub: e.publica, llaves, quitados: [dispositivoId] };
  await puente.enviar(e.canal, await cifrar(e.llave, aviso));
  const anteriores = [...(e.anteriores ?? []), { llave: e.llave, canal: e.canal, aviso, enviado: ahora.toISOString() }].slice(-MAX_ANTERIORES);
  const nuevo: EstadoSinc = { ...e, llave, canal: await canalDe(llave), cursor: 0, llaveDueno, canalDueno: await canalDe(llaveDueno), cursorDueno: 0, anteriores, falta: ['registro', 'copia'] };
  await almacen.guardarSinc(nuevo);
  await completar(almacen, puente, nuevo);
}

/** Código de invitación: la llave del negocio y, para un celular del dueño, su llave; para un vendedor, quién es. */
export function codigoDeInvitacion(e: EstadoSinc, usuarioId?: Id): string {
  if (usuarioId) return `${e.llave}/v/${usuarioId}`;
  return e.llaveDueno ? `${e.llave}/d/${e.llaveDueno}` : e.llave;
}
