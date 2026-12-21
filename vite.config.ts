import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  base: './',
  // React and Tailwind are only used by the admin console (console.html); the game is plain TypeScript.
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
    // The game, the classic admin dashboard and the new admin console as separate pages.
    rollupOptions: { input: { main: 'index.html', admin: 'admin.html', console: 'console.html' } },
  },
  server: { host: true },
});
