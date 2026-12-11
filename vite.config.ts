import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { NOMBRE_APP } from './src/config';

// DESTINO=app construye la versión que va dentro de la app de Android o iPhone (carpeta dist-app).
const PARA_APP = process.env.DESTINO === 'app';
// La versión web se publica en GitHub Pages bajo /mi-negocio-app/.
const BASE = PARA_APP ? './' : '/mi-negocio-app/';

export default defineConfig({
  base: BASE,
  build: { outDir: PARA_APP ? 'dist-app' : 'dist' },
  plugins: [
    react(),
    tailwindcss(),
    // El nombre de la app sale de una sola constante, también en index.html.
    { name: 'nombre-de-la-app', transformIndexHtml: (html) => html.replaceAll('%NOMBRE_APP%', NOMBRE_APP) },
    VitePWA({
      // Dentro de la app instalada los archivos ya están en el teléfono: no hace falta guardarlos de nuevo.
      disable: PARA_APP,
      registerType: 'autoUpdate',
      includeAssets: ['icono.svg', 'icono-apple.png'],
      manifest: {
        name: NOMBRE_APP,
        short_name: NOMBRE_APP,
        description: 'Ventas, compras, cierre del día y ganancia de su negocio. Funciona sin internet.',
        lang: 'es',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f1f5f9',
        theme_color: '#1d4ed8',
        icons: [
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icono-mascara-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'], navigateFallback: `${BASE}index.html` },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
