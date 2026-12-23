# The Hope Good: Architecture

Dec 4, 2026 · @Huzef

## Overview

The portal is one Next.js codebase serving the public donor site, the admin panel, the organization portal (registered organizations apply and run their own campaigns) and the API, for a US-based organization. The target is 1 lakh+ visitors a day, which averages only 1 to 2 requests per second.

The real load test is Ramadan, especially the last 10 nights, when most Zakat is given and traffic spikes far above the daily average. Static files and images are cached at Cloudflare. HTML pages are served by the app, because all languages share one URL, so the load test must cover that page traffic.

## Tech stack

Every layer below is decided; only the monitoring tool is still open.

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js, modular monolith | One codebase for donor site, admin and API |
| Database | PostgreSQL + Prisma, self-hosted (same VPS at launch, own VPS before Ramadan) | Relational data for money; cheapest option, \~$0 to $9/month |
| Payments | Stripe Checkout, Stripe's hosted page (credit + debit) | Card data goes browser → Stripe, never through our server |
| Background jobs | pg-boss + separate worker process, bundled with esbuild at deploy | Queue lives in Postgres, so no Redis to run; no TypeScript compiled at runtime |
| Images | Cloudinary | Upload, resize and CDN handled for us |
| Email | Brevo HTTPS API (Nodemailer SMTP as fallback) | Mail sent straight from a VPS lands in spam; HTTPS works where SMTP ports are blocked |
| Edge | Cloudflare (free plan) | CDN, DDoS shield, edge rate limits, Turnstile captcha |
| App rate limiting | rate-limiter-flexible, Postgres store | One shared counter across all PM2 processes |
| Process manager | Nginx + PM2 (web in cluster mode, 1 worker) | Nginx: SSL and cheap early rate limits; PM2: crash restarts, multiple CPU cores |
| Hosting | Google Cloud Compute Engine e2-medium (Mumbai) at launch; DB on its own VM before Ramadan | Moved from the Hostinger plan; same Nginx + PM2 + Postgres layout |
| Login | Better Auth, email + password with email verification; authenticator-app two-factor required for admins | Runs in our app and database |
| Receipt PDFs | Headless Chromium (Playwright) in the worker | Renders Urdu and Arabic text correctly |
| Monitoring | Self-hosted, tool not chosen yet | Not decided |

## Languages

The portal launches in English, Urdu and Arabic; two of the three are right-to-left, so this is set up in Phase 0, not added later.

- **UI text:** JSON message files per language (`en.json`, `ur.json`, `ar.json`) through next-intl. One URL for all languages: the donor picks from a menu in the nav, the choice is saved in a cookie, and a first visit follows the browser language.
- **Right-to-left layout:** `<html dir="rtl">` for Urdu and Arabic; Tailwind logical classes (`ms-`, `me-`, `ps-`, `pe-`, `start`, `end`) instead of left/right, so one layout flips correctly.
- **Fonts:** a Nastaliq font for Urdu and an Arabic font, loaded only on those routes.
- **Admin-written content** (campaign titles, descriptions) is not in the JSON files: each such field is stored per language, and admin forms show one input per language, falling back to English when one is empty.
- **Donor language:** saved on the donor and on each donation, so receipts and emails go out in the language used at checkout.
- **Numbers and money:** formatted with `Intl.NumberFormat` per language; amounts stay in USD.
- **SEO trade-off:** with no per-language URLs there are no `hreflang` tags, and search engines will mainly index English.

## System architecture

&#91;embedded content: system architecture · edge, app VPS, database VPS, external services\]

Every request passes Cloudflare first. The web app and worker run side by side on the app VPS, both reading and writing the private Postgres VPS, which also holds the job queue.

## Guest donation vs login

Donations up to a set amount go through as guest (name + email only); above it, the donor must log in or create an account. This replaces the earlier "accounts always required" decision.

1. Donor enters an amount.
2. Server checks the amount, plus that email's guest donations in the last 24 hours, against the threshold.
3. Within the threshold → guest checkout: name, email, Turnstile captcha, then Stripe.
4. Over the threshold → login or signup first, then Stripe.

- **Threshold is a setting**, stored in the database and editable in the admin panel, not hard-coded.
- **Checked on the server** when the Stripe Checkout Session is created; a check only in the UI can be bypassed by editing the request.
- **24-hour total per email** stops one large gift being split into several small guest ones.
- **Guest history links up later:** when a guest signs up with the same email, past donations and receipts attach to the new account.
- **Guest checkout is the bot target:** card-testing bots use small amounts with stolen cards, so it gets Turnstile plus a strict per-IP rate limit.

## Background jobs

Slow or retry-able work runs in a separate worker process through pg-boss, so web requests return fast and nothing is lost if a process crashes. The worker shares the same repo and Prisma models as the web app.

| Job | Trigger |
| --- | --- |
| Send receipt (PDF + email) | Stripe payment-succeeded webhook |
| Admin CSV / Excel export | Admin clicks export |
| Nightly reconciliation, Stripe vs database | Scheduled, every night |
| Annual tax summary to each donor | Scheduled, once a year |

Rules every job follows:

- **Idempotent:** running a job twice gives the same result. Example: skip the receipt if `receiptSentAt` is already set.
- **Webhook dedupe:** store each processed Stripe event ID; Stripe can deliver the same event more than once.
- **Stripe idempotency keys** on every payment-creating call, so a retry never charges twice.
- **IDs only in job data** (e.g. `donationId`); the worker reads fresh data from the database.

## Security

Security is layered: Cloudflare stops bulk abuse at the edge, the app guards sensitive routes, and card data never touches our servers.

- **Edge:** all traffic through Cloudflare; the VPS firewall accepts ports 80/443 only from Cloudflare IP ranges (origin lock), so the server IP cannot be hit directly and the cf-connecting-ip header can be trusted.
- **Rate limits:** Cloudflare rules for bulk traffic; app-level limits on login, OTP, donate and guest checkout.
- **Payments:** Stripe Checkout (hosted page); every webhook's signature is verified before it is trusted.
- **Admin panel:** role-based permissions; two-factor sign-in (authenticator app, with backup codes) required for every admin account before the panel opens; an audit log of every admin change (who, what, which record, IP) that super admins can read and nobody can edit. A separate admin subdomain is still to do.
- **Database:** at launch Postgres listens on localhost only; after the split, its port is open only to the app VPS IP, over SSL.
- **Secrets:** in environment variables on the server, never committed to the repo.

## Backups and operations

A daily off-site database backup, tested by restoring it, is the one non-negotiable item here: this is donation money.

- **Daily `pg_dump`** of Postgres, copied off the VPS to Backblaze B2 or Amazon S3. A backup on the same VPS dies with it.
- **Monthly restore test** into a scratch database, to prove the backups actually work.
- **PM2** restarts crashed processes; log rotation keeps the disk from filling.
- **Self-hosted monitoring:** uptime checks and error alerts for web, worker and database.
- **Load test before every Ramadan**, at well above normal traffic.

## Running cost

These figures were worked out for the earlier Hostinger plan. Hosting has since moved to Google Cloud, so the server rows need recalculating; the other rows still hold. Stripe fees are the real cost and grow with donations.

| Item | Launch | After DB split |
| --- | --- | --- |
| Hostinger KVM 4 (app, worker, DB at launch) | \~$13 | \~$13 |
| Hostinger KVM 2 (DB) | Not needed | \~$9 |
| Cloudflare, Cloudinary, monitoring | $0 (free plans) | $0 |
| Brevo (receipts, login emails) | $0 (free plan to start) | Paid plan once volume needs it |
| Backblaze B2 backups | \~$0 (first 10 GB free) | \~$0 |
| **Total per month** | **\~$15** | **\~$24** |

Hostinger prices are introductory and paid upfront; check the renewal price at checkout. Domain is extra (\~$12 to $15/year).

**Stripe:** 2.9% + 30¢ per card payment as standard, or 2.2% + 30¢ for an approved 501(c)(3) when 80%+ of volume is tax-deductible donations (American Express stays at 3.5%). On $100,000/month of donations, the nonprofit rate saves about $700/month, so the client should apply before launch.

## Build phases

Ticked items are built and can be checked in the code (as of Dec 16, 2026). Server and account items (VPS, Cloudflare, backups, monitoring, Stripe live mode) are left unticked here: confirm them on the server.

The build runs in six phases; each one starts only when the previous one meets its "done when" line. Phases 0 to 4 are the launch; phase 5 is after launch.

### Phase 0: Foundation

- [x] Repo: Next.js + TypeScript, ESLint/Prettier, shared folders for modules (`donations`, `campaigns`, `donors`, `admin`)
- [x] Prisma schema v1: Donor, Donation, Campaign, Setting, ProcessedStripeEvent
- [ ] VPS setup: Nginx, PM2, Postgres on localhost, firewall with Cloudflare-only origin lock
- [ ] Cloudflare: DNS, SSL, caching rules, Bot Fight Mode
- [ ] Daily `pg_dump` to Backblaze B2
- [x] One-command deploy script

* [x] i18n: next-intl, language menu in the nav (one URL, cookie), JSON message files, RTL layout and fonts

Done when: a "hello world" page deploys to the live domain through Cloudflare, and a backup file lands in B2.

### Phase 1: Donation core (the money path)

- [x] Campaign / cause pages (read from DB)
- [x] Checkout with Stripe's hosted page: credit + debit, "cover the processing fee" checkbox
- [x] Guest vs login threshold, checked on the server
- [x] Donor signup / login
- [x] Stripe webhook: signature check, event dedupe, idempotency keys
- [x] pg-boss worker: receipt PDF + email through Brevo
- [x] Turnstile + rate limits on checkout, login, sign-up and password reset

Done when: a test-mode donation goes from checkout to a PAID row and a receipt email, and a replayed webhook sends no second receipt.

### Phase 2: Admin panel

- [x] Two-factor login (authenticator app) and roles
- [ ] Admin subdomain, separate session
- [x] Campaign and content forms, image upload to Cloudinary
- [x] Donations list with filters
- [ ] CSV export as a worker job
- [ ] Settings screen (guest threshold and similar)
- [x] Audit log of admin actions

* [x] One input per language (EN / UR / AR) on campaign and content forms

Done when: the client can create a campaign, see its donations and export them without developer help.

### Phase 3: Donor account and reports

- [ ] Donor dashboard: donation history, receipt downloads
- [x] Guest donations attach to the account on signup (same email)
- [ ] Annual tax summary job
- [ ] Nightly Stripe vs database reconciliation

Done when: a donor sees every past gift, including guest ones, and reconciliation reports zero mismatches.

### Phase 4: Hardening and go-live

- [ ] Self-hosted monitoring: uptime, errors, disk, CPU alerts
- [ ] Restore test from a B2 backup
- [ ] Load test at well above normal traffic
- [ ] Security pass: headers, admin access, secrets, dependency audit
- [ ] Stripe live mode + nonprofit rate applied
- [ ] Before the first Ramadan: move Postgres to its own KVM 2

Done when: the site is live on Stripe live mode, and the load test passes with CPU under \~70%.

### Phase 5: After launch

- [ ] Recurring donations
- [x] Multiple organizations
- [ ] Mobile app
- [ ] Languages beyond English, Urdu, Arabic

## Open questions

- [ ] Guest threshold amount (client to decide)
- [ ] Threshold per single donation, or per email over 24 hours (current default)
- [ ] Recipients: US only or international
- [x] Auth library: Better Auth
- [ ] Self-hosted monitoring tool
