import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_ONTO_');
  const origin = env.VITE_ONTO_API_ORIGIN?.trim().replace(/\/$/, '');
  if (mode !== 'workflow' && origin) {
    const url = URL.parse(origin);
    if (!url || url.protocol !== 'https:' || url.origin !== origin) {
      throw new Error('VITE_ONTO_API_ORIGIN must be an HTTPS origin without a path, e.g. https://api.example.org');
    }
  }
  const localApiPort = process.env.ONTO_LOCAL_API_PORT ?? '8000';
  return {
    base: './',
    server: mode === 'workflow' ? { proxy: { '/api': `http://127.0.0.1:${localApiPort}` } } : undefined,
  };
});
