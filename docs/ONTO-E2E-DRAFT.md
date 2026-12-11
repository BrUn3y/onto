# Onto — Deskathon end-to-end runbook (draft)

**Status: passed.** The verification agent ran this scenario on one project in Chromium, using live Vertex AI (`gemini-3.5-flash`) and a temporary SQLite database. The edited $82,000 MXN budget was saved only after confirmation and survived reload; both fictional quotes arrived automatically and survived reload. Provider tabs showed no private brief and offered no second submission after the quote was registered. The build and 11 backend tests also passed. The steps below are kept for reproduction and recording.

## 1. Prepare a safe run

- Use a fresh browser context and a fresh temporary SQLite database. Do not reset an existing customer session, overwrite its database, or stop an existing server. Keep both services on loopback; if the default ports are occupied, run an isolated instance or coordinate before restarting anything.
- See `README.md` for dependencies and ADC setup. The previously tested configuration was project `brun3y-d3d2a`, location `global`, model `gemini-3.5-flash`. Credentials stay on the machine. Do not print or record tokens, owner keys, or invitation URLs.
- Start the API from the repo root in a terminal with free default ports:

  ```sh
  export ONTO_DB_PATH="$(mktemp -d)/onto-e2e.sqlite3"
  export ONTO_VERTEX_PROJECT=brun3y-d3d2a
  export ONTO_VERTEX_LOCATION=global
  export ONTO_VERTEX_MODEL=gemini-3.5-flash
  uv run --project backend --locked --extra agent uvicorn app:app --app-dir backend --host 127.0.0.1 --port 8000
  ```

- Run `npm run dev:workflow` in a second terminal (`npm ci` first if dependencies are missing). Open `http://127.0.0.1:5173/?demo=connected#demo` in the fresh browser context and keep the same origin throughout. Check that `GET /api/capabilities` returns `{"gemini":true}` and the UI says **Demo local · Gemini en Vertex AI**. If Vertex AI fails, capture the sanitized error and mark the live run blocked; do not silently substitute the static demo or a stub.
- Use only the invented example below. Chat text goes to Vertex AI. Skip photos for this run: they are neither uploaded nor analyzed. All providers are fictional; do not contact any real business.

## 2. Walk the flow

| Step | Action | Expected result |
|---|---|---|
| 1. Start the project | In the customer tab, type: “Quiero instalar paneles solares en una casa de Zapopan e incluir el trámite con CFE.” | Gemini asks at least one follow-up in Spanish. Wording and question order may vary. |
| 2. Complete the brief | Answer the questions with: “Me gustaría que queden instalados dentro de un mes. Mi presupuesto máximo es de $85,000 MXN.” | An editable brief shows scope (residential solar and CFE paperwork), location (Zapopan), timing (one month), and budget ($85,000 MXN). No project is saved yet. |
| 3. Review and approve | Change **Presupuesto** to “Hasta $82,000 MXN”. Observe that editing alone does not send `POST /api/agent/projects`; if checking the isolated database, `projects` is still empty. Then click **Confirmar y guardar proyecto**. | One successful save (`201`). The saved budget is exactly the edited value. Reload the customer tab on the same origin and confirm that the project and edit are restored. No invitations are issued by saving alone. |
| 4. First quote | In the customer tab, click **Aprobar invitación** for **Solar Loma**, then **Abrir enlace del proveedor ↗**. In that provider tab, use **Aceptar invitación → Llenar con un ejemplo → Enviar cotización**. Return to the customer tab. | The provider sees a registration confirmation, not the customer's private brief. The customer sees Solar Loma's $72,000 MXN quote after switching back. If refresh on return fails, note it separately and try **Actualizar cotizaciones**. |
| 5. Second quote | Repeat for **Voltio Verde** using its own invitation in a separate tab. Return to the same customer project. | The comparison changes from one quote to two. Both include price, timing, warranty, CFE coverage, and exclusions as shown below. |
| 6. Verify persistence | Reload the customer tab and revisit each provider tab. | Both quotes remain in the comparison; providers see confirmation and cannot resubmit via the form. The customer decides which offer to pursue; Onto does not pick or accept one. |

| Fictional provider | Total | Timing | Warranty | CFE paperwork | Exclusions |
|---|---:|---:|---|---|---|
| Solar Loma | $72,000 MXN | 5 weeks | 2 years on installation | Not included | CFE paperwork and processing |
| Voltio Verde | $79,000 MXN | 4 weeks | 2 years on installation | Included | Roof modifications |

**Takeaway to show:** Solar Loma costs $7,000 MXN less but omits a requirement from the confirmed brief: CFE paperwork. Voltio Verde includes it. Lower price does not mean the same scope.

## 3. Recording and handoff

For a video of at most two minutes, show **0:00–0:40** Gemini's follow-up, the budget edit and explicit save; **0:40–1:25** both provider submissions in their own tabs; **1:25–1:50** the comparison updating and the CFE trade-off. Cut waiting time if needed, but do not replace live results with the static preview. Crop or hide the address bar on provider tabs so invitation tokens are not visible. Use Mexican Spanish for the demo narration and labels.

Report the commit/branch, browser, Gemini model, and pass/fail/blocked for each step. Note whether quotes appeared automatically or only after manual refresh. Attach sanitized evidence of the edited brief and the two-quote comparison if available. Call out anything untested; do not claim a continuous live run if only the pieces were tested separately. Do not deploy, publish, or change credentials as part of this handoff.
