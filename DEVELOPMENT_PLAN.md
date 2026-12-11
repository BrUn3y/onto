# Onto — Deskathon development plan

Onto turns a conversation and photos into a project brief, finds local providers, and helps a customer collect and compare quotes. Build one convincing use case first: residential solar in Guadalajara and Zapopan. The site, demo, and customer-facing agent responses use Mexican Spanish. Repository documentation remains in English.

## 1. Brand and one-page experience

- Redraw the supplied ONTO wordmark and leaf mark. Keep SVG masters and transparent PNG exports.
- Use the supplied UI references as direction: warm ivory, sage, warm sand, rounded cards, soft shadows, and a readable dark green primary action. Support desktop and mobile from the same site.
- Build the hero, a short explanation, a prominent Demo section, and an FAQ. The main CTA takes visitors directly to the demo. Ship a clearly labeled local interaction preview until the backend is connected.

## 2. Build the full workflow locally

1. Start from an editable example or type a new project. Upload a photo, then use Gemini to clarify scope, area, timing, and budget. Let the customer confirm or edit the resulting brief. Report photo uncertainty rather than guessing.
2. Search a fictional Onto catalog and, when configured, Google Places. Show the source, service area, and available business contacts. Keep external listings distinct from fictional demo providers.
3. After user approval, let ADK create an in-app invitation for a registered provider. For external providers, offer call, website, or an editable WhatsApp message with a link to quote; the customer sends it and opening WhatsApp is not proof of delivery.
4. From an invitation-specific link, allow a provider to accept, decline, or submit a quote. Keep the project and statuses after refresh. Read submitted offers and compare total cost, timing, warranty, and exclusions. Only the customer chooses an offer.

Use Vite and TypeScript for the static frontend; FastAPI, Google ADK, and Gemini on Vertex AI for the backend. Give ADK concrete tools for saving briefs, finding providers, recording approved invitations, and comparing saved quotes. Gemini is the sole model integration; credit it in the agent header without a model selector. Do not persist original photos for this release.

**Local milestone:** The fictional catalog supports brief confirmation, saved projects, approved invitations, and quotes from separate tabs. The FastAPI prototype uses SQLite; the static preview still works without it. The continuous Chromium run passed with live Vertex AI (`gemini-3.5-flash`) and fictional data: Gemini asked a follow-up in Spanish, ADK saved the edited $82,000 MXN budget only after explicit approval, and two quotes appeared automatically and persisted after reload. See the [end-to-end runbook](docs/ONTO-E2E-DRAFT.md). Photo analysis, Places, external provider contact, ADK tools for provider search/invitations/comparison, Firestore, and cloud deployment remain pending.

**Manual WhatsApp fallback:** A confirmed, saved brief in the connected solar flow can open an editable quote request in WhatsApp with no preset recipient. The customer chooses the contact and sends the message; Onto neither sends nor records delivery. Automatically finding real contacts and adding an external quote-submission link are still pending.

**Guided preview:** Five fictional examples rotate on reload and can be selected manually. The homepage visual matches the selected example. These [scenario fixtures](docs/e2e-examples/README.md) support editing a draft, approving invitations, and comparing sample quotes without a backend; the connected solar workflow remains separate.

## 3. Verify before publishing

- Walk the happy path in two browser windows. Confirm that submitting a new quote changes the comparison.
- Check narrow and wide layouts, keyboard use, invalid photos, no results, duplicate submissions, expired quote links, and upstream failure states. Never pass simulated data off as a live result.
- Confirm demo providers cannot accidentally contact real businesses, public quote links do not expose private project data, and no key is included in the static build.

## 4. Publish with rollback

- After the local workflow passes, create a public `onto` GitHub repository, use small commits and pull requests, and publish the static frontend to GitHub Pages after CI passes.
- Use the existing GCP project `brun3y-d3d2a`. The default is Cloud Run with a dedicated service account and Vertex AI application credentials; Firestore can be provisioned through GCP or Firebase for shared state. `ibm-bob` is available if a VM is needed, but do not change it for frontend work. Keep Places credentials on the server and limit public demo usage.
- Tag the first verified release `v0.1.0`. For Pages rollback, restore the last known-good frontend with a revert PR and rerun the deployment; for a future Cloud Run rollout, move API traffic back to the previous healthy revision. Keep database changes backward-compatible.

**Static Pages deployment:** The [public preview](https://brun3y.github.io/onto/#demo) was [deployed from `688357b`](https://github.com/BrUn3y/onto/actions/runs/48723176670) after CI and Local API passed. Signed-out Chromium checks at 390 and 1280 px confirmed the solar example, the CFE comparison, the static-mode label, and no API calls or asset errors.

1. For future deployments, verify CI and Local API on the target `main` SHA. Pages uses GitHub Actions; manually run **Deploy to GitHub Pages** on `main` if needed. Publish only `dist/`; keep FastAPI, SQLite, and Vertex AI credentials private.
2. After deploying, smoke-test the public URL in a signed-out browser on mobile and desktop. Check asset paths under `/onto/`, homepage and demo rotation, the CFE exclusion in the solar example, and the simulation label. Keep the guided examples distinct from the connected workflow.
3. Before tagging `v0.1.0`, record the deployed SHA and smoke-test result, retain the continuous live E2E result, and have someone open the final video link without an account. See the [draft release notes](docs/RELEASE-NOTES-v0.1.0.md). Do not create or publish the tag or release without approval.

## Deskathon submission

Prepare the public repository, an English description, a runnable demo link, and an account-free video of at most two minutes. Show a quote arriving from a second provider window and why the cheapest offer leaves out a requirement. Prioritize a complete customer result and actual agent tool use; add the optional Deska community panel and an agent-callable comparison action after the core is stable.
