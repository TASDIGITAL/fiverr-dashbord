# Fiverr Performance Dashboard

Live dashboard for TAS Digital's Fiverr lead generation performance.

- `index.html` — dashboard UI (Chart.js, no build step)
- `_worker.js` — Cloudflare Pages Worker that proxies Airtable API server-side

## Deployment

Connected to Cloudflare Pages. Every push to `main` auto-deploys.

Required environment variables in Cloudflare Pages → Settings → Variables:
- `AIRTABLE_TOKEN` (Secret) — read-only PAT scoped to the Fiverr data base
- `AIRTABLE_BASE` (Plaintext) — `appjUSrk1HyF2lRGY`

## Data source

Airtable base "fiverr data" with two tables:
- Monthly Performance — one row per month (Nov 2024 onward)
- Daily Performance — one row per day (Apr 2025 onward)
