import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

// Vite is the dev server + bundler for the React side.
// base: './' makes the built files load correctly inside Electron.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  server: { port: 5173, strictPort: true },
  resolve: {
    // "@/..." imports point into src/ — required by shadcn/ui components.
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
});
