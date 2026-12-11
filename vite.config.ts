import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base: './',
  server: mode === 'workflow' ? { proxy: { '/api': 'http://127.0.0.1:8000' } } : undefined,
}));
