# Onto

One request. Local providers. Comparable quotes.

Onto has a static preview and a local quote workflow in Mexican Spanish. The static preview uses fictional providers and fixed sample quotes without a server. The local workflow saves a project, generates invitations for fictional providers, and compares quotes submitted in another tab. An opt-in Gemini on Vertex AI mode can prepare the brief and save it through Google ADK. All provider data is fictional. Neither mode searches live listings, uploads photos, or contacts businesses.

## Run the static preview

```sh
npm ci
npm run dev
```

Use a supported Node.js release (22.12+ or 24 LTS). Run `npm run build` to type-check and build the static site. Use `npm run preview` to serve the `dist` build locally.

## Run the local quote workflow

Requires Node.js 22.12+ or 24 LTS, Python 3.12+, and [uv](https://docs.astral.sh/uv/).

```sh
npm ci
uv run --project backend --locked uvicorn app:app --app-dir backend --host 127.0.0.1 --port 8000
```

In a second terminal:

```sh
npm run dev:workflow
```

Open `http://localhost:5173/#demo`, choose the solar example and the suggested answers, then select **Confirmar y guardar proyecto**. Approve an invitation for Solar Loma. Open its link in another tab, accept, and use **Llenar con un ejemplo** before submitting the quote. Repeat for Voltio Verde. The customer tab checks for new quotes automatically; **Actualizar cotizaciones** also refreshes it. Solar Loma's example costs less but excludes the CFE paperwork.

The local API uses `backend/onto.sqlite3` by default; set `ONTO_DB_PATH` to use another database file. The browser remembers the customer access key on that origin, so use the same URL when reloading. Resetting the demo forgets that key in the browser; it does not delete server records. Invitation links expire after seven days and show no customer brief or photos. This is a local-only demo: keep both servers on loopback, use fictional data, and do not expose the API to the internet. The regular production build remains static.

### Optional: use Gemini and ADK for the brief

Use a Google Cloud project with billing and the Vertex AI API enabled, an available Gemini model that supports structured output and function calling, and Application Default Credentials with Vertex AI inference access. For local development, `gcloud auth application-default login` sets up ADC. Do not put a key or credentials in the frontend or repository.

In the API terminal, replace the standard command with:

```sh
export ONTO_VERTEX_PROJECT=brun3y-d3d2a
export ONTO_VERTEX_LOCATION=global
export ONTO_VERTEX_MODEL='<available Gemini model ID>'
uv run --project backend --locked --extra agent uvicorn app:app --app-dir backend --host 127.0.0.1 --port 8000
```

Set the model ID and location from the project's Vertex AI model catalog. Keep `npm run dev:workflow` in the second terminal and reload the customer page. Choose **Usar el ejemplo solar** or type a fictitious project, answer the follow-up, and edit the summary before saving. The conversation can draft but has no write tool. **Confirmar y guardar proyecto** enables an ADK tool that writes exactly the approved fields to SQLite; the model cannot replace them. Only the conversation text goes to Vertex AI as input; photos are not uploaded or analyzed. The manual quote workflow still works when `ONTO_VERTEX_PROJECT` and `ONTO_VERTEX_MODEL` are unset.

Run the API tests (including the real ADK runner with a stub model, no Google credentials needed):

```sh
uv run --project backend --locked --extra agent python -m unittest discover -s backend -v
```

## Deska community panel

**Onto — Cotizaciones** is a separate offline panel in [`deska-panel/`](deska-panel/). It compares three fictional solar quotes from Zapopan. The CFE switch distinguishes the lowest price from the lowest price that includes the paperwork. All offers remain visible. The only saved data is the switch setting, stored through the Deska SDK. No Vite server, API, sign-in, or live AI is needed to use the panel.

- **Load locally:** In the Deska desktop app, open **Marketplace → Tuyos → Mis paneles → Crear un panel → Cargar una carpeta** and select `deska-panel/` (the folder that contains `panel.json`).
- **Verify:** Run `node --test tests/deska-panel.test.mjs`. The package also passes the [official Deska browser preview checker](https://deska.dev/es/docs/panel-debugging) in light and dark themes. Before submitting, load the exact folder in the desktop app and verify keyboard focus, resizing, reload, reset, and operation without network access. The bundled screenshots were captured with the official preview host; verify that they match the desktop rendering.
- **Submit for review:** From the loaded folder in Deska, choose **Enviar a revisión**. Check the author, version, captures, and empty permissions list before confirming. Suggested release notes: “Primera versión: compara tres cotizaciones solares ficticias de Zapopan y distingue cuáles incluyen el trámite con CFE. Funciona sin conexión y no requiere permisos.” The panel is not listed publicly until Deska approves it. This repository does not upload the package automatically.

## Project files

- [Development plan](DEVELOPMENT_PLAN.md)
- [Deska integration plan](DESKA_INTEGRATION_PLAN.md)
- `public/assets/onto-logo.svg` and `public/assets/onto-mark.svg`: brand masters.
- `public/assets/onto-logo.png` and `public/assets/onto-mark.png`: transparent PNG exports.
- Hero photograph: [Watt A Lot on Unsplash](https://unsplash.com/photos/a-house-with-solar-panels-gqpuuF3a2tY). Illustrative only; not a project in the demo catalog.
