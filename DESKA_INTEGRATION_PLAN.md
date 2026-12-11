# Onto — Deska integration plan

**Status:** Proposed; no panel implemented or submitted.

**Branch:** `feat/deska-integration`, based on `origin/main` at `0958566` (local quotes and opt-in ADK brief already merged).

## 1. Goal and scope

Deliver an installable **Onto — Cotizaciones** panel that demonstrates the value of comparing scope, not just price. In Mexican Spanish, show a fictional residential solar brief for Zapopan and three comparable offers. A customer should understand why the lowest price might not meet their needs without opening the full website or creating an account.

Keep two experiences distinct:

| Surface | Purpose | Data and runtime |
| --- | --- | --- |
| Deska's built-in browser panel | Run the existing, full Onto demo on the project canvas. | Static Vite demo, or the existing Vite + FastAPI/SQLite workflow in local mode. No new integration code. |
| Onto community panel | Install a compact, offline example that works independently. | Packaged HTML/CSS/JS and fictional fixtures only; no Vite process, API, credentials, or live AI. |

**Out of scope for v0.1.0:** chat, photo upload or analysis, real projects or providers, invitations, Gemini/Vertex AI, account linking, sync, rooms, external links, network access, and MCP. The community panel must never imply it received a quote or contacted a business. Keep existing GitHub Pages and backend behavior unchanged.

## 2. Baseline and demo flow

The static example was verified in Deska's browser through to the comparison. For repeatable testing, run `npm ci` once and `npm run dev -- --host 127.0.0.1`; in a Deska browser panel, open the URL printed by Vite with `/#demo` appended. Select the solar example, Zapopan, a start next month, and the suggested budget. Open the example providers, then the quote comparison.

To show an actual transition in the **fictional local workflow**, follow the two-server commands in `README.md`: run FastAPI on loopback and `npm run dev:workflow -- --host 127.0.0.1`; use the same browser origin throughout. Confirm the brief, approve the fictional Solar Loma and Voltio Verde invitations, and submit their examples from separate provider tabs. Verify that the customer tab shows both offers and flags the CFE exclusion. Do not enable Gemini or use real contact details for this walkthrough. This is a regression/demo procedure, not a dependency of the community panel.

## 3. Community panel v0.1.0

### Experience and rules

1. Open directly to a populated example labeled **«Datos ficticios · Sin conexión a Onto»**. Show the four brief fields: Proyecto, Zona, Plazo, Presupuesto. Keep the sample brief fixed in v0.1.0.
2. Show each quote's total in MXN, weeks, warranty, exclusions, and whether it includes **trámite con CFE**. Use `Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 })`. Default to sorting by price, with provider ID as a stable tie-breaker. Offer a **«El trámite con CFE es indispensable»** switch, on by default.
3. Keep nonmatching offers visible, labeled **«No cumple este requisito»**, when the switch is on. With the fixture below, identify Solar Loma as the cheapest overall and Voltio Verde as the cheapest that meets the CFE requirement; neither is an automatic recommendation. With the switch off, remove only the requirement warning; leave inclusions and exclusions visible. In tests, cover no eligible offers and equal prices without falsely reporting a unique cheapest offer.
4. Remember only the switch and offer **«Restablecer ejemplo»**. Reset restores the default. No user-entered text, photos, project keys, or invite tokens may enter the package, logs, or storage. If the SDK cannot initialize, show a clear fallback; if storage fails or is invalid, the comparison remains usable with defaults and an appropriate status message.

Fixtures match the existing static prices and local quote form (`src/main.ts` and `src/workflow.ts`). All three offers use the sample installation warranty of two years; the other two exclude roof modifications.

| Fictional provider | Total | Duration | Includes CFE | Sample exclusion |
| --- | ---: | ---: | --- | --- |
| Solar Loma | $72,000 MXN | 5 weeks | No | CFE paperwork |
| Voltio Verde | $79,000 MXN | 4 weeks | Yes | Roof modifications |
| Estudio Casa Solar | $84,000 MXN | 3 weeks | Yes | Roof modifications |

### Packaging and implementation

Use a self-contained `deska-panel/` folder, loaded directly in Deska. No separate frontend framework or build pipeline is needed for this package. Use fictional data in tests and screenshots.

| Path | Responsibility |
| --- | --- |
| `deska-panel/panel.json` | Schema 1; candidate ID `onto-cotizaciones`; version `0.1.0`; SDK 1; validate category, author and availability before submission; `contributes.panel` points to `index.html`, scope `workspace`, starting size 560 × 740. Set `permissions: []` and `network: []`. |
| `deska-panel/index.html`, `app.css`, `app.js`, `icon.svg` | Semantic UI in `es-MX`; load classic `/__deska/sdk.js` before the app module; use `deska.ready()` before SDK calls; follow Deska theme tokens with Onto's leaf mark and card hierarchy. No external assets or scripts. |
| `deska-panel/fixtures.mjs`, `compare.mjs` | Fictional fixture and pure comparison logic. Keep data numeric until formatting; return sorted copies, not mutated input. Reuse this logic if MCP is added. Keep the existing website untouched in v0.1; verify parity with the web example when its fixture changes. |
| `deska-panel/preferences.mjs` | Versioned CFE preference stored through the Deska SDK. |
| `tests/deska-panel.test.mjs` | Node built-in tests for fixture parity, comparison rules, storage defaults, manifest and package boundaries. Keep tests outside the loaded package. |
| `deska-panel/screenshots/` | Light and dark preview captures included for review. Verify against desktop rendering before submission. Not required for local folder loading. |

Persist a versioned JSON preference such as `{ "schemaVersion": 1, "requiresCfe": true }` in `deska.storage`. It is shared by copies of this package on the computer, not a per-project data store, even with workspace scope. Tie the panel to neither `localStorage` nor `sessionStorage`, and do not assume a reload preserves DOM state. Rebuild from the fixture and the stored preference, keep text insertion safe, and avoid background polling. Bound the startup wait so a missing or unresponsive bridge cannot block comparison.

**Integration boundary:** packaged panels have an opaque origin, `network` is limited to declared HTTPS hosts, and APIs must pass the sandbox's CORS rules. Onto's relative `/api` relies on Vite's local HTTP proxy; it will not point to the Onto server from an installed panel. Do not tunnel, expose, or loosen CORS on the local API to make the panel work.

## 4. Delivery and acceptance gates

| Phase | Work | Exit criteria |
| --- | --- | --- |
| A — Scaffold | Add the manifest, SDK bootstrap, theme and icon. Load `deska-panel/` via **Marketplace → Tuyos → Mis paneles → Crear un panel → Cargar una carpeta**. | Deska validates the folder and opens the panel from the canvas. Record desktop version and manifest/permission results. The panel loads with Vite and FastAPI stopped. |
| B — Compare | Add fictional brief, quote cards, CFE switch, notes and versioned preference. Add pure logic and storage tests. | Default and toggled behavior match §3; closing/reopening restores the switch; reset restores defaults. Storage failure is nonfatal. Only bundled assets load. |
| C — Verify and document | Add README run instructions; run the checks below; gather screenshots and a short walkthrough. | Desktop, keyboard, offline and regression checks pass. Record test results and at least one view in each theme. Recommended Deskathon sequence: show the full flow in the browser, then the compact offline result in the panel. |
| D — Optional Marketplace release | Confirm package ID, author and rights; add screenshots and release notes. Submit only after owner approval. | Deska accepts the submission; call it published only after Deska approves it. Keep the local-loading path available if review is pending. |

### Verification matrix

| Check | Expected result |
| --- | --- |
| Unit tests: `node --test tests/deska-panel.test.mjs` | Sort correctly without mutating input; cover ties, empty offers and no CFE matches; reject malformed stored versions; validate manifest paths and that network/permission declarations are empty. |
| Deska desktop, local folder | Check light and dark themes, keyboard-only navigation, focus visibility, long labels, and resized panels (target widths 320 and 560 px). The warning uses text, not color alone. Reload, close/reopen and open a second copy. Test offline and confirm the panel makes no external requests. |
| Website and backend regression | Run `npm ci && npm run build` and `uv run --project backend --locked --extra agent python -m unittest discover -s backend -v`. Repeat the two-tab local flow in §2 before promoting the demo. This does not require a live Vertex AI call. |
| Release check | Private data scan of package and screenshots. Capture 1–5 PNG, JPEG or WebP files in `screenshots/`, each ≤2 MB and 320–4096 px per side. Test the exact submitted folder in Deska, not only a browser or the SDK preview tool. |

**v0.1.0 status:** Implemented. Unit tests, the official Deska browser preview checks, the web build, and the 11 backend tests passed. The preview also passed keyboard, reload/reset, malformed and full storage, theme switching, and narrow-width checks, with requests limited to the local preview host and package. Desktop folder QA and Marketplace submission are still pending; see [the README](README.md#deska-community-panel).

Versioning: keep the same panel ID for compatible updates, and bump the version above every submission, including rejected ones. For a broken published release, fix forward with a new version; if necessary, hide the listing while it is addressed. Hiding does not remove installed copies. Keep the browser-based demo usable independently as the fallback.

## 5. Optional v0.2: read-only comparison for agents

Only start after the offline panel passes QA. Add one opt-in MCP `read` action, `compare_demo_quotes`, using the shared pure comparison logic. Require the `agent` permission and use SDK 8 / Deska desktop 2.9.0 for the documented `agent.summary`. Before `deska.ready()`, register the `agent.action` listener; respond once via `deska.agent.respond`, including when Deska loads a hidden copy. Do not read the UI preference for action results: the input determines the calculation.

Keep the contract small: input `{ scenario: 'solar-zapopan', requiresCfe: boolean }`; output the scenario, a fictional-data flag and a price-sorted array (max 3) with provider name, price, weeks, CFE inclusion and requirement match. Define bounded input/output schemas using the supported JSON Schema subset, with no open text input or undeclared fields. No writes, secrets, chat content, live project data, or provider links. Consent is not presumed: on supported desktop versions MCP access can span local supervised tasks across projects if enabled. The UI must still work when MCP is denied or disabled. Test valid/invalid schemas, action timeout/error handling, closed-panel execution and disabled permissions using **Probar una acción** and one supervised local task. An agent read may trigger Deska's approval flow.

**Decision before publishing any MCP release:** the offline package may keep its ID for MCP only if it is committed to staying offline. Deska's MCP manifest rules block network, embeds, account and `open-url`, with restrictions across versions of the same ID. If a connected panel is ever needed, treat it as a separate product/package and security review, not a flag added to this panel; use a dedicated production HTTPS API and design auth, authorization, CORS and data minimization first. Do not connect the current local workflow to that hypothetical package.

## Official references

- [Browser panel](https://deska.dev/es/docs/browser-widgets) and [first panel tutorial](https://deska.dev/es/docs/tutorial-first-panel)
- [Manifest](https://deska.dev/es/docs/panel-manifest), [SDK](https://deska.dev/es/docs/panel-sdk), [theme tokens](https://deska.dev/es/docs/panel-theming), and [sandbox](https://deska.dev/es/docs/panel-sandbox)
- [Testing and debugging](https://deska.dev/es/docs/panel-debugging), [examples](https://deska.dev/es/docs/panel-examples), and [submission and review](https://deska.dev/es/docs/panel-publishing)
- [MCP for panels](https://deska.dev/es/docs/panel-mcp)
