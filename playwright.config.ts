import { defineConfig } from '@playwright/test';

const uiPort = 48170;
const apiPort = 48171;
const baseURL = `http://127.0.0.1:${uiPort}`;
const liveGemini = process.env.ONTO_E2E_LIVE_GEMINI === '1';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: liveGemini ? 150_000 : 45_000,
  grep: liveGemini ? /@live-gemini/ : undefined,
  grepInvert: liveGemini ? undefined : /@live-gemini/,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL, browserName: 'chromium', serviceWorkers: 'block' },
  webServer: [
    ...(liveGemini ? [] : [{
      command: 'npm run dev -- --host 127.0.0.1 --port 48172 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:48172',
      env: {
        VITE_ONTO_API_ORIGIN: 'https://public.onto.example',
        VITE_ONTO_PUBLIC_DEMO: '1',
        VITE_ONTO_GEMINI_API_ORIGIN: 'https://private.onto.example',
      },
      reuseExistingServer: false,
    }]),
    {
      command: `uv run --project backend --locked${liveGemini ? ' --extra agent' : ''} python tests/e2e/serve_api.py ${apiPort}`,
      url: `http://127.0.0.1:${apiPort}/healthz`,
      reuseExistingServer: false,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
    {
      // Run next to an existing developer preview without reusing it.
      command: `npm run dev:workflow -- --host 127.0.0.1 --port ${uiPort} --strictPort --bypass-lock`,
      env: { ONTO_LOCAL_API_PORT: String(apiPort) },
      url: baseURL,
      reuseExistingServer: false,
    },
  ],
});
