import { defineConfig } from 'vite';
export default defineConfig({
  root: 'web',
  server: { host: '127.0.0.1', proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true, changeOrigin: false } } },
  build: { outDir: '../dist', emptyOutDir: true, sourcemap: false, target: 'es2022' }
});
