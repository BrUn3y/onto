# Onto

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/onto-logo-dark.svg">
  <img src="public/assets/onto-logo.svg" alt="Onto logo" width="180">
</picture>

One request. Local providers. Comparable quotes.

**Author:** [BrUn3y](https://github.com/BrUn3y)

## About Onto

Getting several quotes for the same project is hard when each offer covers something different. Onto is a Deskathon prototype that turns a conversation into a project brief you can review and edit. Once you approve it, fictional providers can quote against the same request, so you can compare price, timing, warranty, and exclusions side by side.

The first connected workflow focuses on residential solar in Guadalajara and Zapopan. For example, a lower price can leave out the paperwork with Mexico’s Federal Electricity Commission (CFE). Onto surfaces that difference; the customer decides which offer fits.

The guided examples run in the browser without a backend. The connected solar workflow saves the approved brief, generates invitations, and collects quotes from separate browser tabs. An optional Gemini mode on Vertex AI can ask follow-up questions and draft the brief; Google ADK saves it only after the customer confirms it. The interface is in Mexican Spanish. Providers and quotes are fictional: the demo does not search live listings, upload photos, or contact businesses.

## Deskathon presentation

<a href="https://youtu.be/jvDGS1RnSWY"><img src="public/assets/onto-video-poster.jpg" alt="Watch the 1:50 Onto Deskathon presentation on YouTube" width="560"></a>

[Watch on YouTube (1:50)](https://youtu.be/jvDGS1RnSWY)

## Try the public preview

[Open the Onto demo](https://brun3y.github.io/onto/#demo) without an account. It rotates through five [guided examples](docs/e2e-examples/README.md) on reload: solar, plumbing, web design, cleaning, and painting. The homepage artwork and project card match the current scenario and update when you pick another. Each example lets you edit and approve a draft, simulate invitations, and compare two sample quotes without using an API or contacting providers.

[Open the connected public solar demo](https://brun3y.github.io/onto/?demo=connected#demo) to approve fictional provider invitations and compare submitted quotes. It is separate from the guided examples. In public mode, it runs without a code and does not use AI. A deployment can also offer **Probar con Gemini (requiere código)** against a separate private HTTPS API. It sends chat text to Vertex AI after activation; photos stay in the browser. See the [private Gemini deployment guide](deploy/vm/README.md#optional-private-gemini-demo-from-pages). The local workflow below also supports quote submissions and optional Gemini brief drafting.

For the AI-assisted workflow, see the [recorded Gemini and ADK walkthrough](https://brun3y.github.io/onto/demo-video/). The recording is not the public, no-code workflow.

## Architecture

```mermaid
flowchart TD
    A["GitHub Actions"] -->|Builds with Vite| B["GitHub Pages: static frontend"]
    B -->|Serves HTML, CSS and JavaScript| C["Browser: customer or invited provider"]
    C -->|Guided mode| D["Five scripted scenarios<br/>No API calls or saved projects"]
    C -->|Public solar demo over HTTPS| E
    C -->|Private solar demo over HTTPS| G

    subgraph GoogleCloud["Google Cloud"]
        E["Compute Engine: Caddy → FastAPI<br/>No access code, no AI"] --> F[("Public SQLite on the VM")]
        G["Cloud Run: FastAPI<br/>Code to start projects or use AI"] --> H[("Private SQLite<br/>Ephemeral container storage")]
        G --> I["Google ADK: draft and approved save"]
        I -->|Service account via ADC| J["Gemini on Vertex AI"]
        K["Secret Manager"] -.->|Supplies the demo code| G
    end
```

- **Quote workflow:** FastAPI stores the confirmed brief, invitations and quotes in the database for the selected mode. The customer uses a project access key, and each fictional provider uses a separate invitation token to submit a quote without seeing the private brief. The customer tab refreshes the comparison as quotes arrive.
- **AI and photos:** On Pages, only the protected Gemini mode sends chat text to Vertex AI. Drafting cannot write to the database; after confirmation, the ADK save tool stores exactly the brief the customer approved. Photos stay in the browser in every mode.
- **Local development:** Vite proxies `/api` to FastAPI on loopback. The local workflow uses its own SQLite database and can run with or without Gemini.

See the [public API deployment guide](deploy/vm/README.md) and the [protected Gemini deployment guide](deploy/cloud-run/README.md).

### Google Cloud services

| Service | How Onto uses it |
| --- | --- |
| Compute Engine | Hosts the public solar API and its SQLite database on a VM. Caddy handles HTTPS; this mode does not call Vertex AI. |
| Cloud Run | Runs the separate, code-protected Gemini API as a container. Its SQLite database is temporary. |
| Vertex AI | Serves the Gemini model that asks follow-up questions and drafts the brief. Google ADK and the Google Gen AI SDK are server-side libraries, not separate hosted services. |
| Secret Manager | Stores the private demo code and supplies it to the Cloud Run container. The code is not embedded in the Pages build. |
| Identity and Access Management (IAM) | Grants the Cloud Run service account access to Vertex AI and the demo secret. The API uses Application Default Credentials (ADC) without a downloaded key. |
| Artifact Registry | Stores the protected API's container image for Cloud Run. |
| Cloud Build and Cloud Logging | When the Cloud Build deployment path is used, it builds the API image from a GitHub commit, pushes it to Artifact Registry, and sends build logs to Cloud Logging. |

Deployment is run from Cloud Shell using the Google Cloud CLI. Google Places and Firestore are not used by the demo.

## GitHub Actions pipelines

[![CI](https://github.com/BrUn3y/onto/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/BrUn3y/onto/actions/workflows/ci.yml)
[![Local API](https://github.com/BrUn3y/onto/actions/workflows/local-api.yml/badge.svg?branch=main)](https://github.com/BrUn3y/onto/actions/workflows/local-api.yml)
[![Browser E2E](https://github.com/BrUn3y/onto/actions/workflows/browser-e2e.yml/badge.svg?branch=main)](https://github.com/BrUn3y/onto/actions/workflows/browser-e2e.yml)
[![Deploy to GitHub Pages](https://github.com/BrUn3y/onto/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/BrUn3y/onto/actions/workflows/pages.yml)

The three validation workflows run independently on pull requests and pushes to `main`. All four workflows can also be started manually from the [Actions tab](https://github.com/BrUn3y/onto/actions).

### CI — frontend and Deska panel ([workflow](.github/workflows/ci.yml))

1. Check out the repository and set up Node.js 22 with npm caching.
2. Install locked dependencies with `npm ci`.
3. Type-check TypeScript and build the static site with `npm run build`.
4. Test the standalone panel with `node --test tests/deska-panel.test.mjs`.

### Local API — FastAPI and ADK ([workflow](.github/workflows/local-api.yml))

1. Check out the repository and set up `uv` with Python 3.12.
2. Run `uv run --project backend --locked --extra agent python -m unittest discover -s backend -v` to verify the quote API and ADK integration with a stub model.

### Browser E2E — Playwright ([workflow](.github/workflows/browser-e2e.yml))

1. Check out the repository and set up Node.js 22, `uv`, and Python 3.12.
2. Run `npm ci` and `npx playwright install --with-deps chromium`.
3. Run `npm run test:e2e` against the local frontend and API. This suite does not call live Vertex AI.

### Deploy to GitHub Pages — static site ([workflow](.github/workflows/pages.yml))

1. On a push to `main` or a manual run on `main`, proceed only if Pages is enabled with **GitHub Actions** configured as its source.
2. Check out the repository, set up Node.js 22, and run `npm ci`.
3. Build with `npm run build`, using the repository's `VITE_ONTO_*` variables for public frontend configuration.
4. Configure Pages and upload `dist/` as the Pages deployment artifact.
5. After the build job succeeds, the deploy job publishes the artifact to the `github-pages` environment.

The Pages workflow runs separately from the validation workflows and deploys only the static frontend. It does not deploy either backend.

## Development tools and services

| Area | Tools and services | How Onto uses them |
| --- | --- | --- |
| Frontend | HTML, CSS, TypeScript, Vite, Node.js, npm | A framework-free interface. Vite serves the dev site, proxies API calls in local workflow mode, and builds the static preview. npm installs from `package-lock.json`; `tsc` checks types before the build. |
| Local API and storage | Python, uv, FastAPI, Pydantic, Uvicorn, SQLite | uv manages the locked Python environment. FastAPI and Pydantic validate project and quote requests, Uvicorn serves the loopback API, and SQLite stores projects, invitations, and quotes. |
| Optional AI | Google Agent Development Kit (ADK), Google Gen AI SDK, Gemini on Google Cloud Vertex AI, Google Cloud CLI and Application Default Credentials (ADC) | ADK runs the Gemini brief agent and exposes one approval-gated tool, `save_confirmed_brief`. `gemini-3.5-flash` was tested with live Vertex AI. The Google Cloud CLI configures ADC locally for server-side access; no credentials go into the frontend. |
| Testing | Python `unittest`, FastAPI `TestClient`, Playwright with Chromium | Backend tests cover the quote API and the ADK runner with a stub model. Playwright tests the local quote workflow in Chromium, including photo attachments and quote comparison. Neither suite needs Google credentials. |
| Source control, CI, and hosting | Git, GitHub, GitHub CLI (`gh`), GitHub Actions, GitGuardian, GitHub Pages, Google Compute Engine, Caddy, Cloud Run | Actions builds and tests the app. Pages serves the static `dist/` build. The public solar API runs on a VM behind Caddy; the protected Gemini API can run separately on Cloud Run. |
| Development workspace | Deska and the Pi coding agent | Deska is used for task coordination and browser previews. Pi is used for coding and verification. Neither is a runtime dependency of Onto. |
| Typography and artwork | Fontsource (Inter and Newsreader), Unsplash | Fonts and artwork are served locally. See the hero photo credit below. |

**Manual WhatsApp fallback:** After confirming and saving a solar brief, choose **Preparar WhatsApp** to review and edit a quote request prefilled with the project, general location, timing, and budget. Only **Abrir WhatsApp** opens the draft; the customer chooses the recipient and sends it. Onto does not provide a phone number, include access keys or attachments, send messages, track delivery, or collect WhatsApp replies. The [self-contained walkthrough](public/whatsapp-test/index.html) uses fictional data and simulates link creation without opening WhatsApp. After the site is deployed, it is served at `/onto/whatsapp-test/` on GitHub Pages.

**Not integrated:** Google Places, automatic outreach to external providers, Firestore, and photo analysis are planned or under evaluation. The [offline Deska panel](#deska-community-panel) is a separate sample, not a client for the connected workflow.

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

Open `http://localhost:5173/?demo=connected#demo` (or select **Probar el flujo solar conectado** from the guided examples), choose the solar example and the suggested answers, then select **Confirmar y guardar proyecto**. Approve an invitation for Solar Loma. Open its link in another tab, accept, and use **Llenar con un ejemplo** before submitting the quote. Repeat for Voltio Verde. The customer tab checks for new quotes automatically; **Actualizar cotizaciones** also refreshes it. Solar Loma's example costs less but excludes the CFE paperwork.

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

## Browser end-to-end tests

With Node.js, Python 3.12+, and `uv` installed, run:

```sh
npm ci
npx playwright install chromium
npm run test:e2e
```

The Chromium suite starts Vite and the real FastAPI app on dedicated loopback ports (`48170` and `48171`), uses a temporary SQLite database, and runs without Gemini or Google credentials. It attaches a synthetic PNG to a solar conversation, checks the local preview, saves the brief after approval, collects two fictional quotes in separate tabs, and checks what survives a reload. It verifies that the photo stays in the customer tab and is never sent to the API. A second check covers removing an attachment and rejecting invalid ones. Browser tests on `48172` use mocked HTTPS origins to verify that guided, public, and private Gemini modes stay separate, activation rejects invalid codes, and private provider invitations work without a demo code. No live Vertex service is called in CI. The same suite runs in the **Browser E2E** GitHub Actions workflow.

To run only the opt-in live Gemini test, use the Vertex AI configuration and Application Default Credentials described above. Set `ONTO_VERTEX_PROJECT` to your billing-enabled project:

```sh
ONTO_E2E_LIVE_GEMINI=1 ONTO_VERTEX_PROJECT='your-project-id' \
  ONTO_VERTEX_LOCATION=global ONTO_VERTEX_MODEL=gemini-3.5-flash npm run test:e2e
```

This test makes real Vertex AI requests with fictional text and may incur charges. It uses a disposable database, verifies a follow-up and an editable draft, checks that ADK only saves after approval, and submits two fictional quotes. It does not exercise the code-protected Pages deployment.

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
