# NIZAMY Cloudflare migration

Full move of nizamy.com from Exabytes shared hosting to Cloudflare,
started 12 Dec 2026 during an Exabytes outage that took the site and
@nizamy.com / @dariloteng.com email down. Frontend code is unchanged:
Workers serve the same `/api/*.php` paths the site already calls.

## Architecture

- Frontend: Cloudflare Pages (pending deploy + apex cutover).
- `worker/api-worker.js` (`nizamy-api`): posts, categories, auth,
  sitemap, health. Port of `api/*.php`. D1 + KV bindings.
- `worker/gemini-worker.js` (`nizamy-gemini`): Halal Scanner.
  Faithful port of `api/gemini.php` (model, prompt, validation,
  10 analyses/IP/hour, Indonesian errors).
- `worker/autoblog-worker.js` (`nizamy-autoblog`): auto blog
  generator, port of `scripts/auto-blog-nizamy.php`. Cron Trigger
  `14 2 * * 2,5` UTC, Tue/Fri 09:14 Asia/Jakarta, matching the
  deleted cPanel cron. Gemini `gemini-3.6-flash` writes the article,
  Unsplash search/photos supplies the featured image, posts publish
  to D1 as `auto-generated`. History tables `topic_history` (68 rows
  migrated) and `unsplash_history` (43 rows migrated) prevent topic
  and photo repeats. The fetch handler only reports status and never
  triggers generation.
- Database: Cloudflare D1 `nizamy-db` (`d1/schema.sql`, port of
  `api/schema.sql` MySQL). Categories seeded; posts/admin migrate
  from MySQL after Exabytes recovers.
- KV `nizamy-rate-limit`: scanner + login rate limits (fail-open).
- Email stays on Exabytes. DNS in Cloudflare: mail A DNS-only to
  origin, MX to `mail.nizamy.com`, SPF/DKIM/DMARC copied, service
  subdomains DNS-only, only apex + www proxied.

## Cloudflare IDs (no secret values in this repo)

- Account: `5b109a5411a5dea5d8ac4e77764ba28f`
- Zone nizamy.com: `cb29fadbba8ecdad7a88d2693bad126f`
- Nameservers: `coby.ns.cloudflare.com`, `sierra.ns.cloudflare.com`
  (changed at Exabytes billing 12 Dec 2026; propagation pending)
- D1 `nizamy-db`: `42e98d6b-1cba-4ffd-944f-9aa117b8e635`
- KV `nizamy-rate-limit`: `0ee2bfb480f14c8ebde7c210648c8a58`
- Workers: `nizamy-api`, `nizamy-gemini`, `nizamy-autoblog`
  (test: `https://nizamy-api.shaifullah-akbar.workers.dev/api/health.php`)

## Secrets (set on Workers, never in repo or chat)

- `AUTH_SECRET` on `nizamy-api`: set 12 Dec 2026. Signs admin tokens
  (HMAC, 7-day expiry). Login contract unchanged for the admin app.
- `GEMINI_API_KEY` on `nizamy-gemini`: pending, set by Arief from the
  value in the old server `api/.env`.
- `GEMINI_API_KEY` and `UNSPLASH_KEY` on `nizamy-autoblog`: pending,
  set by Arief from `api/.env`. The autoblog schedule is live, so
  set both before the next Tue/Fri 09:14 run or that run logs a
  missing-secret error and publishes nothing.

## Admin password

Existing password preserved. Run `hash-admin-password.mjs` locally,
type the current admin password, paste only the printed PBKDF2 hash
for seeding into D1 `admin_users`. No bcrypt runs in the Worker
(pure-JS bcrypt exceeds the Workers Free CPU budget on login).

## Remaining steps

1. Nameserver propagation, zone activation.
2. Set `GEMINI_API_KEY` secret; test scanner end to end.
3. Seed admin user from local PBKDF2 hash; test login.
4. Export MySQL posts from Exabytes after recovery; import to D1;
   verify counts, slugs, published posts, sitemap.
5. Deploy frontend to Pages; add Worker routes `nizamy.com/api/*.php`;
   cut apex + www from Exabytes origin to Pages; verify site, blog,
   scanner, admin, email.
6. Delete the `nizamy-move-write` API token after cutover.

## CI/CD (no manual builds)

Repo: `github.com/ariefShaifullah/nizamy`, production branch `main`.
Native Cloudflare Git integration (no API token stored in GitHub):

- Frontend: Cloudflare Pages connected to the repo. Build command
  `npm run build`, output directory `dist`, Node from `.nvmrc` (22).
  Every push to `main` builds and deploys production; other branches
  get preview deployments. `public/_redirects` provides the SPA
  fallback; static assets and `/api/*.php` Worker routes win over it.
- Workers: Workers Builds connected to the same repo, watch path
  `cloudflare/**`, root directory `cloudflare/worker`, deploy commands
  `wrangler deploy -c wrangler.api.toml` and
  `wrangler deploy -c wrangler.gemini.toml`. `nizamy-autoblog` is
  deployed via API for now; connect Workers Builds for it the same
  way if desired, deploy command
  `npx wrangler deploy -c wrangler.autoblog.toml`.

## Redeploy

```sh
cd cloudflare/worker
wrangler deploy -c wrangler.api.toml
wrangler deploy -c wrangler.gemini.toml
wrangler deploy -c wrangler.autoblog.toml
```
