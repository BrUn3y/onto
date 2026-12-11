# Onto v0.1.0 — draft release notes

Onto helps homeowners turn a conversation into a project brief and compare provider quotes. This first prototype focuses on residential solar in Guadalajara and Zapopan, with a Spanish-language interface.

- **Public preview:** [Try the guided examples](https://brun3y.github.io/onto/#demo) or [open the connected solar demo](https://brun3y.github.io/onto/?demo=connected#demo) to submit quotes as fictional providers. Neither mode requires an account or uses AI.
- **Local workflow:** Run FastAPI and SQLite to review and save a brief, approve invitations to fictional providers, collect quotes from separate browser tabs, and compare cost, timing, warranty, and exclusions. The customer makes the final choice.
- **Optional Gemini mode:** Gemini on Vertex AI can ask follow-up questions and draft the brief. ADK saves only the fields the customer explicitly approves. Only chat text goes to Vertex AI; photos are not uploaded or analyzed.

## Release checks

- [x] First public Pages build deployed from `688357b`. Signed-out Chromium checks at 390 and 1280 px found no failed requests or API calls.
- [x] Live Vertex AI flow verified in Chromium from editing the budget through two fictional quotes and a reload. The cheapest sample quote excludes CFE paperwork.
- [x] Record the live end-to-end demo. The 1:11 clip has es-MX narration and captions. The production build's `/onto/demo-video/` route played locally in Chromium at 320, 390, and 1280 px.
- [x] The [1:50 Deskathon presentation](https://youtu.be/jvDGS1RnSWY) plays without signing in. It is separate from the 1:11 recorded walkthrough.
- [ ] Verify public playback and captions of the [recorded walkthrough](https://brun3y.github.io/onto/demo-video/) after the final Pages deployment.
- [ ] Confirm the final release SHA, rerun CI and the public smoke check if the deployed revision changes, and obtain approval before creating the tag or release.

See the [local setup instructions](../README.md) and [end-to-end runbook](ONTO-E2E-DRAFT.md).
