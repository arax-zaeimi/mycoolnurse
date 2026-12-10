import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
    // The game, and the admin dashboard as a second page.
    rollupOptions: { input: { main: 'index.html', admin: 'admin.html' } },
  },
  server: { host: true },
});
