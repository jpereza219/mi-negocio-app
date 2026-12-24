/**
 * Servidor puente de Caja Clara (Cloudflare Workers + D1).
 *
 * Es un buzón: guarda mensajes cifrados y los entrega en orden a los celulares del mismo negocio.
 * No tiene la llave, así que no puede leer nada. Cada mensaje se borra a los 7 días.
 *
 *   POST /c/{canal}            guarda un mensaje (texto cifrado en base64). Responde { id }.
 *   GET  /c/{canal}?desde=N    entrega los mensajes con id mayor que N. Responde { mensajes, hayMas }.
 */
const DIAS = 7;
const MAX_MENSAJE = 1_000_000; // letras por mensaje
const MAX_POR_CANAL = 20_000; // mensajes guardados por negocio
const MAX_RESPUESTA = 3_000_000; // letras por respuesta
const CABECERAS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'cache-control': 'no-store',
};
const responder = (cuerpo, status = 200) => Response.json(cuerpo, { status, headers: CABECERAS });

export default {
  async fetch(peticion, env) {
    if (peticion.method === 'OPTIONS') return new Response(null, { status: 204, headers: CABECERAS });
    const url = new URL(peticion.url);
    const canal = url.pathname.match(/^\/c\/([0-9a-f]{32})$/)?.[1];
    if (!canal) return responder({ error: 'ruta' }, 404);
    const vence = Date.now() - DIAS * 24 * 3600 * 1000;

    // Un mismo origen no puede llenar el servidor ni gastar la cuota de todos. El celular reintenta solo más tarde.
    if (env.LIMITE) {
      const { success } = await env.LIMITE.limit({ key: peticion.headers.get('cf-connecting-ip') ?? 'sin-ip' });
      if (!success) return responder({ error: 'espere' }, 429);
    }

    if (peticion.method === 'POST') {
      const datos = await peticion.text();
      if (!datos || datos.length > MAX_MENSAJE || !/^[A-Za-z0-9+/=]+$/.test(datos)) return responder({ error: 'mensaje' }, 400);
      // La limpieza y el conteo leen muchas filas: se hacen en uno de cada 20 envíos.
      if (Math.random() < 0.05) {
        await env.DB.prepare('DELETE FROM mensajes WHERE creado < ?').bind(vence).run();
        const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM mensajes WHERE canal = ?').bind(canal).first();
        if (n >= MAX_POR_CANAL) return responder({ error: 'lleno' }, 429);
      }
      const r = await env.DB.prepare('INSERT INTO mensajes (canal, datos, creado) VALUES (?, ?, ?)').bind(canal, datos, Date.now()).run();
      return responder({ id: r.meta.last_row_id });
    }

    if (peticion.method === 'GET') {
      const desde = Number(url.searchParams.get('desde')) || 0;
      const { results } = await env.DB.prepare(
        'SELECT id, datos FROM mensajes WHERE canal = ? AND id > ? AND creado >= ? ORDER BY id LIMIT 21',
      ).bind(canal, desde, vence).all();
      const mensajes = [];
      let peso = 0;
      for (const m of results.slice(0, 20)) {
        if (mensajes.length && peso + m.datos.length > MAX_RESPUESTA) break;
        mensajes.push(m);
        peso += m.datos.length;
      }
      return responder({ mensajes, hayMas: mensajes.length < results.length });
    }
    return responder({ error: 'metodo' }, 405);
  },
};
