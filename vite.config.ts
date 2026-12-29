import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsInlineLimit: 4096
  },
  optimizeDeps: {
    exclude: ['@dimforge/rapier3d-compat']
  }
});
