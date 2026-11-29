import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // relative base: works on GitHub Pages (/medtech/), Vercel, Netlify and any subfolder
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          leaflet: ['leaflet', 'react-leaflet'],
          pdf: ['jspdf'],
        },
      },
    },
  },
  test: {
    environment: 'node',
  },
});
