import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// La app se publica en GitHub Pages bajo /mi-negocio-app/.
export default defineConfig({
  base: '/mi-negocio-app/',
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
