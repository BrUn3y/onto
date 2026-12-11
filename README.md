# Onto

One request. Local providers. Comparable quotes.

This milestone includes the responsive landing page and interactive frontend preview in Mexican Spanish, plus the Onto brand assets. The preview takes a project description and an optional photo, walks through a sample brief, and shows fictional providers and quotes. It does not call Gemini, search live listings, upload photos, or contact businesses.

## Run locally

```sh
npm ci
npm run dev
```

Use a supported Node.js release (22.12+ or 24 LTS). Run `npm run build` to type-check and build the static site. Use `npm run preview` to serve the `dist` build locally.

## Project files

- [Development plan](DEVELOPMENT_PLAN.md)
- `public/assets/onto-logo.svg` and `public/assets/onto-mark.svg`: brand masters.
- `public/assets/onto-logo.png` and `public/assets/onto-mark.png`: transparent PNG exports.
- Hero photograph: [Watt A Lot on Unsplash](https://unsplash.com/photos/a-house-with-solar-panels-gqpuuF3a2tY). Illustrative only; not a project in the demo catalog.
