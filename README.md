# The Hope Good

A donation platform for zakat and charity. One Next.js app serves four things:

| Area                    | URL                | Who uses it                                                                 |
| ----------------------- | ------------------ | --------------------------------------------------------------------------- |
| Donor site              | `/`                | Donors: browse campaigns, give through Stripe, use the zakat calculator     |
| Admin panel             | `/admin`           | Staff: campaigns, donations, organizations, users, roles, logs              |
| Organization portal     | `/org`             | Registered charities: apply, then run their own campaigns after approval    |
| API                     | `/api`             | Checkout, Stripe webhook, login (Better Auth), contact form                 |

A separate **worker** process sends receipts and runs scheduled clean-up jobs.

The donor site is in English, Urdu and Arabic (Urdu and Arabic are right to left). The admin panel and organization portal are English only.

## Tech stack

Next.js 16 (App Router, React 19), TypeScript, PostgreSQL with Prisma 7, Better Auth, Stripe Checkout, pg-boss (job queue in Postgres), next-intl, Tailwind CSS 4 with shadcn/ui, Cloudinary (images and private documents), Brevo or SMTP for email, Cloudflare Turnstile, Vitest.

> **Next.js 16 differs from older versions.** Middleware is `src/proxy.ts`, caching uses `"use cache"` with `cacheTag`/`updateTag`, and `cacheComponents` is on. Read `node_modules/next/dist/docs/` before changing framework-level code. See [AGENTS.md](AGENTS.md).

## Quick start

You need Node.js 26, npm and Docker.

```bash
npm install                  # also runs prisma generate
cp .env.example .env         # set BETTER_AUTH_SECRET at least (openssl rand -base64 32)
npm run db:up                # PostgreSQL on port 5433, stripe-mock on 12111
npm run db:migrate           # apply migrations to the local database
npm run db:seed              # sample campaigns and a $500 guest threshold
npm run dev                  # http://localhost:3000
npm run worker               # second terminal: receipts and scheduled jobs
```

Emails are saved as `.eml` files in `.mail/` instead of being sent. Open them to click verification and reset links.

To get into the admin panel: sign up on the site, open the verification email in `.mail/`, then run `npm run admin:grant -- you@example.org SUPER`. Sign in at `/admin/login`; you will be asked to set up an authenticator app.

Full details, including every environment variable and real Stripe test payments: [docs/setup.md](docs/setup.md).

## Commands

| Command                                  | Does                                                    |
| ---------------------------------------- | ------------------------------------------------------- |
| `npm run dev`                            | Dev server on port 3000                                 |
| `npm run worker`                         | Job worker (receipts, scheduled jobs) with tsx          |
| `npm run check`                          | ESLint, type check and Prettier check. Run before a PR  |
| `npm test`                               | Vitest unit and integration tests (needs `db:up`)       |
| `npm run build` / `npm run build:worker` | Production builds of the web app and the worker         |
| `npm run format`                         | Format every file with Prettier                         |
| `npm run db:up`                          | Start local Postgres and stripe-mock in Docker          |
| `npm run db:migrate`                     | Create and apply a migration (local only)               |
| `npm run db:seed`                        | Add sample data (local only)                            |
| `npm run admin:grant -- <email> <SUPER\|NONE>` | Make a verified login a super admin, or remove access |

## Documentation

Read in this order if you are new:

1. [Setup](docs/setup.md): run it locally, environment variables, test payments
2. [Architecture](docs/architecture.md): processes, request flow, folder layout, module rules
3. [Data model](docs/data-model.md): tables, statuses and how money is stored
4. [Donations](docs/donations.md): checkout, Stripe webhook, receipts, background jobs
5. [Access control](docs/access-control.md): donors, admins, roles, two-factor, audit log, organizations
6. [Organizations](docs/organizations.md): the charity application and campaign review flow
7. [Languages](docs/i18n.md): translations, right-to-left layout, per-language content
8. [Testing](docs/testing.md): unit, integration and end-to-end tests
9. [Deployment](docs/deployment.md): VPS (PM2 + Nginx) and Railway (Docker)
10. [Contributing](docs/contributing.md): conventions and step-by-step recipes for common changes

Other references:

- [The Hope Good – Architecture.md](<The Hope Good – Architecture.md>): the original design decisions and build plan. Its build checklist is ticked for what is in the code. Where it and `docs/` disagree, `docs/` and the code win.
- [src/modules/README.md](src/modules/README.md): module import rules
- [deploy/README.md](deploy/README.md): one-time server setup

## Folder map

```
src/
  app/
    [locale]/        donor site pages (one tree for en, ur, ar)
    admin/           admin panel (English only)
    org/             organization portal (English only)
    api/             route handlers: auth, checkout, Stripe webhook, contact
  modules/           business logic, one folder per area (pages stay thin)
  lib/               shared infrastructure: db, auth, mail, queue, rate limits
  components/        React components (ui/ is shadcn, admin/ and org/ per area)
  i18n/              next-intl routing and request config
  worker/            the background job process
  proxy.ts           request proxy (Next.js 16's name for middleware)
messages/            UI text: en.json, ur.json, ar.json
prisma/              schema, migrations, seed
tests/               Vitest tests
e2e/                 Playwright end-to-end test harness
deploy/              server setup, deploy and backup scripts
scripts/             one-off admin scripts
```

## Not built yet

Planned in the design notes but not in the code:

- **Settings screen.** The guest threshold, fees and gift limits are changed in the `Setting` table with SQL (see [docs/donations.md](docs/donations.md#settings)). The threshold defaults to 0, so every donor must log in until it is set.
- **Donor account page** with donation history and receipt downloads. Guest gifts are linked to the account in the database, but donors cannot see them yet.
- **Donations export** (CSV or Excel), **nightly Stripe vs database reconciliation** and the **annual tax summary** email.
- **Error pages** (`error.tsx`, `global-error.tsx`) and a health-check URL for uptime monitoring.
- **End-to-end test specs.** The Playwright harness in `e2e/` is ready (`npx playwright test`), but has no specs. There is no CI workflow either.
