# Architecture

How the pieces fit together. For why each tool was chosen, see the original design notes in [The Hope Good – Architecture.md](<../The Hope Good – Architecture.md>).

## Shape of the system

A **modular monolith**: one Next.js codebase, one Postgres database, two kinds of process.

```mermaid
flowchart LR
  Browser -->|HTTPS| CF[Cloudflare<br/>CDN, WAF, Turnstile]
  CF --> Nginx[Nginx<br/>SSL, sets X-Real-IP]
  Nginx --> Web[Web processes<br/>next start, PM2 cluster]
  Web --> PG[(PostgreSQL<br/>app data, job queue,<br/>rate-limit counters)]
  Worker[Worker process<br/>pg-boss + Chromium] --> PG
  Web -->|create checkout page| Stripe
  Stripe -->|webhook| Web
  Worker -->|receipt email| Brevo[Brevo / SMTP]
  Web -->|auth email| Brevo
  Web -->|photos, documents| Cloudinary
```

- **Web** (`next start`): pages, server actions and API routes. Stateless, so PM2 runs several in cluster mode.
- **Worker** (`src/worker/index.ts`, bundled to `build/worker.mjs`): one process that runs pg-boss jobs. It prints receipt PDFs with headless Chromium and runs scheduled clean-up.
- **Postgres** holds everything: app tables, the pg-boss queue (schema `pgboss`), and rate-limit counters (table `rate_limit`). There is no Redis.

Web and worker share the same code and Prisma client. A web request never does slow work itself: it writes to the database and queues a job.

## A request, step by step

1. **`src/proxy.ts`** runs first (Next.js 16 renamed middleware to proxy).
   - `/admin/*` and `/org/*`: if there is no session cookie, redirect to that area's login. This is only a fast pre-check; each page checks the session and permissions again on the server.
   - Everything else goes through next-intl, which picks the language from the `NEXT_LOCALE` cookie (or the browser on a first visit) and rewrites internally to `/[locale]/...`. URLs never contain the language.
   - `/campaigns/<slug>` for a campaign that is missing or not live gets rewritten to a real 404. This must happen in the proxy because the page streams and cannot change its status once started. Each process keeps the set of live slugs in memory (`modules/campaigns/live.ts`), reloaded every 30 seconds or when an unknown slug arrives, so a page view costs no database query.
2. **The page or route** under `src/app/` handles the request. Pages stay thin: they parse input and call a module function.
3. **The module** in `src/modules/<area>/` checks access (`requireAdmin`, `requireOrgMember`), reads or writes the database, queues jobs and expires caches.

## Folder layout

```
src/app/[locale]/         donor site: home, campaigns, organization-campaigns,
                          donate, calculator, contact, login, signup, password reset
src/app/admin/(panel)/    admin pages behind requireAdmin; login and two-factor pages sit outside the group
src/app/org/(portal)/     organization portal pages behind requireOrgUser / requireOrgMember
src/app/api/
  auth/[...all]/          Better Auth handler, with rate limits and the login log
  donations/checkout/     POST: start a donation, returns the Stripe page URL
  stripe/webhook/         POST: Stripe events
  contact/                POST: contact form
src/modules/              business logic (see below)
src/lib/                  infrastructure shared by modules
src/components/           UI; ui/ is shadcn (generated, edit with care)
src/generated/prisma/     Prisma client output (generated, git-ignored)
```

### `src/lib`: infrastructure

| File               | Does                                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------- |
| `db.ts`            | Prisma client, created on first use, one per process                                      |
| `auth.ts`          | Better Auth config: email and password, verification, Turnstile, two-factor, login hook  |
| `auth-client.ts`   | Better Auth browser client                                                                |
| `mail.ts`          | `sendMail`: Brevo API, else SMTP, else `.eml` files                                       |
| `queue.ts`         | pg-boss setup, queue names, `enqueueReceipt`                                              |
| `rate-limit.ts`    | `allow(rule, key)`: Postgres-backed limits shared across processes                        |
| `request.ts`       | `clientIp`: reads the trusted IP header                                                   |
| `settings.ts`      | `getSettings`: values from the `Setting` table with defaults                              |
| `turnstile.ts`     | Server-side captcha check                                                                 |
| `cloudinary.ts`    | Public image upload, private document upload and signed download links                    |
| `secret-box.ts`    | AES-256-GCM `seal` / `open` for bank account numbers                                      |
| `translate.ts`     | Translations outside a page (emails, receipts, worker)                                    |
| `money.ts`         | Cents to formatted USD per locale                                                         |
| `zakat.ts`, `market-prices.ts` | Zakat calculator maths, and gold, silver and currency prices from public APIs |
| `list-params.ts`   | Shared parsing of sort, direction and page for admin tables                               |

### `src/modules`: business logic

| Module      | Owns                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------ |
| `donations` | Checkout and guest threshold, Stripe gateway, webhook handling, receipts, expiry of abandoned checkouts |
| `campaigns` | Public campaign list (cached), zakat categories, campaign types, per-language text                     |
| `donors`    | Linking a verified login to its donor record and past guest gifts                                      |
| `admin`     | Admin access and 2FA rule, permissions, roles, users and invites, login log, audit log, dashboards     |
| `orgs`      | Organization applications, documents, review by admins, organizations' own campaigns, notifications   |
| `contact`   | The contact form                                                                                       |

**Import rule:** server code imports a module through its `index.ts`. The exceptions (pure files that client components may import, and a few direct imports that avoid cycles) are listed in [src/modules/README.md](../src/modules/README.md). Keep to them: importing an `index.ts` from a client component pulls database code into the browser bundle.

## Caching

`cacheComponents` is on, so data is dynamic unless a function opts in with `"use cache"`.

| Cached function                  | Profile   | Cleared by                         |
| -------------------------------- | --------- | ---------------------------------- |
| `listCampaigns` (campaign pages) | `minutes` | `updateTag` on any campaign change |
| `activeCampaignTypes`            | `hours`   | `updateTag` on campaign type edits |
| `donorCount`, `feeSettings`      | `minutes` | time only                          |
| `marketPrices` (calculator)      | `hours`   | time only                          |

- **The cache is per process.** Next.js keeps `"use cache"` entries in each process's memory, and `updateTag` clears only the process that ran the action. With several PM2 web processes, an admin's edit shows at once on the process that handled it, and on the others when their entry expires (about a minute for `minutes`). To make edits show everywhere at once, add a shared cache handler (`cacheHandlers` in `next.config.ts`).
- Admin and portal pages read `headers()` before calling auth. That marks them dynamic, so `next build` never tries to run auth, whose secrets exist only at runtime.
- Cloudflare must **not** cache HTML: every language shares one URL, so a cached page would be served in the wrong language. Only `/_next/static/*` and images are cached at the edge.

## Process-wide singletons

`db()`, `auth()`, `queue()`, `stripe()`, the SMTP transport and the rate-limit pool are each created once per process and stored on `globalThis`, so Next.js dev reloads do not open new connection pools. Follow the same pattern for any new client.

## Security layers

| Layer       | What it does                                                                                                   |
| ----------- | -------------------------------------------------------------------------------------------------------------- |
| Cloudflare  | DDoS shield, bot rules, Turnstile. The VPS firewall only accepts 80/443 from Cloudflare IPs                     |
| Nginx       | SSL, sets `X-Real-IP` from `CF-Connecting-IP`. The app never trusts `X-Forwarded-For`                           |
| Headers     | CSP, `X-Frame-Options: DENY`, HSTS on HTTPS, set in `next.config.ts`                                           |
| Rate limits | `checkout` 10 per 10 min per IP; `auth` 60 per 10 min per IP; `signIn` 10 per hour per account and IP; `signInAll` 100 per hour per account; `emailRequest` 5 per hour per address and IP; `authEmail` 6 emails per hour per address and kind; `contact` 5 per hour; `orgUpload` 30 per hour per organization |
| Captcha     | Turnstile on guest checkout, sign-in, sign-up and password reset                                               |
| Payments    | Card data goes from the browser to Stripe's hosted page. Webhook signatures are verified                       |
| Access      | Session and permissions checked on the server in every admin and portal read and action                        |
| Secrets     | Bank numbers encrypted at rest; organization documents stored privately, opened by 10-minute signed links      |

More in [access-control.md](access-control.md).
