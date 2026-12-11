import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_ONTO_');
  function httpsOrigin(name: string) {
    const origin = env[name]?.trim().replace(/\/$/, '');
    if (origin) {
      const url = URL.parse(origin);
      if (!url || url.protocol !== 'https:' || url.origin !== origin) {
        throw new Error(`${name} must be an HTTPS origin without a path, e.g. https://api.example.org`);
      }
    }
    return origin;
  }
  if (mode !== 'workflow') {
    const origin = httpsOrigin('VITE_ONTO_API_ORIGIN');
    const gemini = httpsOrigin('VITE_ONTO_GEMINI_API_ORIGIN');
    if (gemini && gemini === origin) throw new Error('The Gemini API must use a separate HTTPS origin.');
  }
  const localApiPort = process.env.ONTO_LOCAL_API_PORT ?? '8000';
  return {
    base: './',
    build: { rolldownOptions: { input: ['index.html', 'proveedores.html'] } },
    server: mode === 'workflow' ? { proxy: { '/api': `http://127.0.0.1:${localApiPort}` } } : undefined,
  };
});
