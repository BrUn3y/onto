# Onto

One request. Local providers. Comparable quotes.

Onto has two demo modes in Mexican Spanish. The static preview uses fictional providers and fixed sample quotes without a server. The local workflow saves a project, generates invitations for fictional providers, and compares quotes submitted in another tab. Neither mode calls Gemini, searches live listings, uploads photos, or contacts businesses.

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

Run the API tests with:

```sh
uv run --project backend --locked python -m unittest discover -s backend -v
```

## Project files

- [Development plan](DEVELOPMENT_PLAN.md)
- `public/assets/onto-logo.svg` and `public/assets/onto-mark.svg`: brand masters.
- `public/assets/onto-logo.png` and `public/assets/onto-mark.png`: transparent PNG exports.
- Hero photograph: [Watt A Lot on Unsplash](https://unsplash.com/photos/a-house-with-solar-panels-gqpuuF3a2tY). Illustrative only; not a project in the demo catalog.
