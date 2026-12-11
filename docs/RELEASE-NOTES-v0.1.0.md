# Onto v0.1.0 — draft release notes

Onto helps homeowners turn a conversation into a project brief and compare provider quotes. This first prototype focuses on residential solar in Guadalajara and Zapopan, with a Spanish-language interface.

- **Public preview:** [Try the solar example without an account](https://brun3y.github.io/onto/#demo). The providers and quotes are fictional, and the site does not run AI or receive provider submissions.
- **Local workflow:** Run FastAPI and SQLite to review and save a brief, approve invitations to fictional providers, collect quotes from separate browser tabs, and compare cost, timing, warranty, and exclusions. The customer makes the final choice.
- **Optional Gemini mode:** Gemini on Vertex AI can ask follow-up questions and draft the brief. ADK saves only the fields the customer explicitly approves. Only chat text goes to Vertex AI; photos are not uploaded or analyzed.

## Release checks

- [x] First public Pages build deployed from `688357b`. Signed-out Chromium checks at 390 and 1280 px found no failed requests or API calls.
- [x] Live Vertex AI flow verified in Chromium from editing the budget through two fictional quotes and a reload. The cheapest sample quote excludes CFE paperwork.
- [ ] Add the final video link (two minutes or less) and verify it without an account. The storyboard is not the video.
- [ ] Confirm the final release SHA, rerun CI and the public smoke check if the deployed revision changes, and obtain approval before creating the tag or release.

See the [local setup instructions](../README.md) and [end-to-end runbook](ONTO-E2E-DRAFT.md).
