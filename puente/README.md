# Servidor puente

Buzón que pasa los cambios de un celular a otro. Guarda **solo texto cifrado**: la llave está
únicamente en los celulares del negocio, así que el servidor (y quien lo administra) no puede leer nada.
Cada mensaje se borra a los 7 días.

Corre en Cloudflare Workers con una base D1. El plan gratuito alcanza para el prototipo.

## Publicarlo (una sola vez)

Necesita una cuenta gratuita de Cloudflare y Node 22 en una computadora.

```bash
cd puente
npm install
npx wrangler login
npx wrangler d1 create mi-negocio-puente      # copie el database_id que muestra a wrangler.toml
npx wrangler d1 execute mi-negocio-puente --remote --file=esquema.sql
npx wrangler deploy                           # muestra la dirección: https://mi-negocio-puente.<cuenta>.workers.dev
```

Después, en GitHub: **Settings → Secrets and variables → Actions → Variables → New repository variable**,
con nombre `PUENTE_URL` y la dirección anterior como valor. La siguiente publicación de la app ya la usa.

## Probarlo en la computadora

```bash
npm run dev                                   # http://127.0.0.1:8787
VITE_PUENTE_URL=http://127.0.0.1:8787 npm run dev   # en la carpeta principal, en otra terminal
```

## Qué hace

| Petición | Resultado |
| --- | --- |
| `POST /c/{canal}` con el texto cifrado | Guarda el mensaje. Máximo 1,000,000 de letras por mensaje y 20,000 mensajes por negocio. |
| `GET /c/{canal}?desde=N` | Entrega los mensajes posteriores a `N`, en orden. |

`canal` son 32 letras que salen de la llave, pero con ellas no se puede obtener la llave.
