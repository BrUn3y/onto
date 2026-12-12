# Onto v0.1.0

The first public Deskathon preview turns a conversation into an editable project brief and compares quotes for the same scope. The connected demo focuses on residential solar in Guadalajara and Zapopan. It shows why the lowest price is not always the best fit: one sample offer leaves out the paperwork with CFE.

## What’s included

- **Guided preview:** Five browser-only examples in Mexican Spanish: solar, plumbing, web design, cleaning, and painting. No account, backend requests, or AI.
- **Connected solar demo:** Approve and save a brief, invite fictional providers, collect quotes from separate tabs, and compare price, timing, warranty, and exclusions. The public solar workflow does not require an account or access code and does not use AI.
- **Optional Gemini mode:** Gemini on Vertex AI asks follow-up questions and drafts a brief. Google ADK saves only the fields the customer explicitly approves. The hosted Gemini demo requires an access code.
- **WhatsApp draft:** After saving the brief, review and edit a request. The customer selects a recipient and sends it manually; Onto does not send or track messages.
- **Offline Deska panel:** Compare three fictional solar quotes and see which include CFE paperwork. The panel source is included in the repository; this release does not publish it to the Deska Marketplace.

## Try it

- [Guided demo](https://brun3y.github.io/onto/#demo) and [connected solar demo](https://brun3y.github.io/onto/?demo=connected#demo)
- [Deskathon presentation (1:50, YouTube)](https://youtu.be/jvDGS1RnSWY)
- [Recorded Gemini and ADK walkthrough with Spanish captions](https://brun3y.github.io/onto/demo-video/)
- [Local setup and test instructions](https://github.com/BrUn3y/onto#run-the-static-preview)

## Scope and limitations

This is a prototype, not a marketplace for real providers. All providers and quotes are fictional; there is no provider registration or verification, live directory search, or automatic outreach. Photos stay in the browser and are not analyzed. The development workflow uses SQLite, and the optional live Gemini test needs Google Cloud credentials and may incur charges.

Created by [BrUn3y](https://github.com/BrUn3y).
