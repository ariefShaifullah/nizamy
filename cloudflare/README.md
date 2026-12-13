# NIZAMY on Cloudflare

Production setup for nizamy.com on Cloudflare, migrated from Exabytes
shared hosting on 12 Dec 2026. The frontend is unchanged: Workers
serve the same `/api/*.php` paths the site already calls.

## Architecture

- Frontend: Cloudflare Pages, deployed from this repo's `main` branch.
- `worker/api-worker.js` (`nizamy-api`): posts, categories, auth,
  sitemap, and health endpoints, backed by D1 and KV bindings.
- `worker/gemini-worker.js` (`nizamy-gemini`): Halal Scanner, with
  per-IP rate limiting through KV.
- `worker/autoblog-worker.js` (`nizamy-autoblog`): scheduled article
  generator. Cron trigger `14 2 * * 3,6` UTC runs Tuesday and Friday
  at 09:14 Asia/Jakarta. It writes with Gemini, picks a featured image
  from Unsplash, and publishes to D1. Topic and photo history tables
  prevent repeats. The fetch handler only reports status and never
  triggers generation.
- Database: Cloudflare D1, schema in `d1/schema.sql`.
- Email stays on Exabytes. Only the apex and `www` are proxied through
  Cloudflare; mail records are DNS-only.

Resource IDs and account details are intentionally not documented
here. They live in the Cloudflare dashboard and the Wrangler config
files used for deployment.

## Secrets

Secret values are set on the Workers and never stored in this repo:

- `AUTH_SECRET` on `nizamy-api`, used to sign admin tokens.
- `GEMINI_API_KEY` on `nizamy-gemini` and `nizamy-autoblog`.
- `UNSPLASH_KEY` on `nizamy-autoblog`.

Local secret files such as `.env` and `.dev.vars` are git-ignored.

## Admin password

`hash-admin-password.mjs` runs locally and prints a PBKDF2 hash for
seeding the D1 `admin_users` table. The password itself never leaves
the machine running the script, and no password or hash is stored in
this repo.

## CI/CD

Native Cloudflare Git integration deploys from this repo:

- Frontend: Cloudflare Pages builds `main` with `npm run build` and
  serves the `dist` output. `public/_redirects` provides the SPA
  fallback; static assets and `/api/*.php` Worker routes take
  precedence.
- Workers: Workers Builds watches `cloudflare/**` and deploys
  `nizamy-api` and `nizamy-gemini` from `cloudflare/worker`.
  `nizamy-autoblog` is deployed manually for now.

## Manual redeploy

```sh
cd cloudflare/worker
wrangler deploy -c wrangler.api.toml
wrangler deploy -c wrangler.gemini.toml
wrangler deploy -c wrangler.autoblog.toml
```
