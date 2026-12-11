import { defineConfig } from '@playwright/test';

const uiPort = 48170;
const apiPort = 48171;
const baseURL = `http://127.0.0.1:${uiPort}`;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL, browserName: 'chromium', serviceWorkers: 'block' },
  webServer: [
    {
      command: `uv run --project backend --locked python tests/e2e/serve_api.py ${apiPort}`,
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
