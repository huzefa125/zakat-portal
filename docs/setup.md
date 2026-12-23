# Setup

How to run the portal on your machine, and what every environment variable does.

## Prerequisites

- **Node.js 26** (the Dockerfiles and the worker build target `node26`)
- **npm** (the repo has a `package-lock.json`; use `npm ci` for a clean install)
- **Docker** for local Postgres and stripe-mock
- On Windows, **Microsoft Edge** is used to print receipt PDFs locally (`CHROMIUM_CHANNEL="msedge"`). On macOS or Linux, set `CHROMIUM_CHANNEL="chrome"` or install Playwright's Chromium with `npx playwright-core install chromium` and leave it empty.

## First run

```bash
npm install
cp .env.example .env
```

Edit `.env` and set at least `BETTER_AUTH_SECRET` (`openssl rand -base64 32`). The rest of the defaults work locally.

```bash
npm run db:up        # Postgres 17 on localhost:5433, stripe-mock on localhost:12111
npm run db:migrate   # applies prisma/migrations to the "zakat" database
npm run db:seed      # sample campaigns, guest threshold $500
npm run dev          # http://localhost:3000
```

In a second terminal:

```bash
npm run worker       # prints "worker ready"
```

Without the worker, donations still get marked as paid, but no receipt emails go out until it runs.

## Becoming an admin

1. Sign up at http://localhost:3000/signup.
2. Open the newest file in `.mail/` and follow the verification link.
3. `npm run admin:grant -- you@example.org SUPER`
4. Sign in at http://localhost:3000/admin/login. The panel asks you to set up an authenticator app (any TOTP app works) before it opens.

Super admins can then give other people roles from **Users** in the panel.

## Email locally

With `BREVO_API_KEY` and `SMTP_HOST` both empty, every email is written as an `.eml` file to `.mail/` (or `MAIL_DIR`). Open it in any mail client or a text editor to read links. In production, a missing mail setup throws instead.

## Payments locally

There are two levels.

**stripe-mock (no account needed).** `npm test` points the Stripe SDK at stripe-mock. It checks that the API calls are well formed, but it cannot show a payment page.

**Real Stripe test mode.** To click through a donation in the browser:

1. Put your Stripe test keys in `.env`: `STRIPE_SECRET_KEY="sk_test_..."`.
2. Install the [Stripe CLI](https://docs.stripe.com/stripe-cli) and run:
   ```bash
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```
3. Copy the `whsec_...` secret it prints into `STRIPE_WEBHOOK_SECRET` and restart `npm run dev`.
4. Donate on the site and pay with card `4242 4242 4242 4242`, any future date, any CVC.
5. With the worker running, the receipt appears in `.mail/`.

The seed sets the guest threshold to $500. Give more than that as a guest and the site asks you to log in.

## Environment variables

`.env.example` is the template. On a server the file lives at `/srv/zakat/shared/.env`. Never commit real values.

### Required

| Variable                         | Used for                                                                                     |
| -------------------------------- | -------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                   | Postgres connection. Local default: `postgresql://zakat:zakat_local@localhost:5433/zakat`    |
| `SITE_URL`                       | Public base URL. Used in emails, Stripe return links, and to switch on HTTPS-only headers     |
| `BETTER_AUTH_SECRET`             | Signs sessions and encrypts two-factor secrets. Changing it signs everyone out                |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Turnstile widget key. Inlined into the browser bundle **at build time**                       |
| `TURNSTILE_SECRET_KEY`           | Turnstile server check. The example values are Cloudflare's "always passes" test keys        |

### Payments

| Variable                | Used for                                                                 |
| ----------------------- | ------------------------------------------------------------------------ |
| `STRIPE_SECRET_KEY`     | Stripe API. Without it, checkout answers `PAYMENTS_NOT_CONFIGURED`       |
| `STRIPE_WEBHOOK_SECRET` | Verifies webhook signatures. Without it, the webhook answers 503         |
| `STRIPE_API_BASE`       | `host:port` of stripe-mock. Only accepted with an `sk_test_` key         |
| `STRIPE_TEST_SECRET`    | Overrides the dummy key the tests use with stripe-mock                   |

### Email

| Variable                                               | Used for                                                                |
| ------------------------------------------------------ | ----------------------------------------------------------------------- |
| `BREVO_API_KEY`                                        | Send through Brevo's HTTPS API. Takes priority over SMTP                |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | SMTP fallback. Port 465 uses TLS, anything else uses STARTTLS           |
| `MAIL_FROM`                                            | Sender, such as `The Hope Good <no-reply@example.org>`                   |
| `MAIL_DIR`                                             | Folder for `.eml` files when no sender is set. Default `.mail`          |
| `MAIL_TO_FILES`                                        | `1` forces file output even when a sender is set (used by e2e tests)    |
| `CONTACT_EMAIL`                                        | Where contact form messages go. Empty turns the form off                |

### Receipts and worker

| Variable              | Used for                                                                              |
| --------------------- | ------------------------------------------------------------------------------------- |
| `ORG_NAME`, `ORG_EIN` | Legal name and EIN printed on receipts. Receipts fail without them                    |
| `CHROMIUM_CHANNEL`    | Browser that prints PDFs: `msedge` on Windows, empty on servers (Playwright Chromium) |
| `RECEIPT_CONCURRENCY` | Receipts the worker prints at once. Default 4                                         |

### Organizations and images

| Variable         | Used for                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------ |
| `CLOUDINARY_URL` | `cloudinary://<key>:<secret>@<cloud>`. Campaign photos and private organization documents. Also read at build time, unless `CLOUDINARY_CLOUD_NAME` is set |
| `CLOUDINARY_CLOUD_NAME` | Just the cloud name, for Docker builds, so the API secret is not left in the image |
| `ORG_BANK_KEY`   | 32 random bytes, base64. Encrypts organizations' bank account numbers. **Losing it makes stored numbers unreadable** |

### Infrastructure

| Variable           | Used for                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `CLIENT_IP_HEADER` | Header holding the real client IP, for rate limits and logs. Default `x-real-ip` (set by our Nginx)      |
| `DB_POOL_MAX`      | Prisma pool size per process. Default 8. See the connection budget in [deployment.md](deployment.md)     |
| `WEB_INSTANCES`    | Web processes PM2 starts. Default 2                                                                      |
| `BACKUP_REMOTE`    | rclone remote for `deploy/backup.sh`                                                                     |

### Tests only

| Variable             | Used for                                                                 |
| -------------------- | ------------------------------------------------------------------------ |
| `ADMIN_2FA_OPTIONAL` | `1` lets admins in without an authenticator app. **Never set in production** |
| `NEXT_DIST_DIR`      | Separate build folder so e2e tests can run beside `next dev`             |
| `E2E_DATABASE_URL`   | Postgres server for the e2e database (default: the one in `.env`)        |
| `E2E_CHANNEL`        | Browser for Playwright. Default `msedge`                                 |

## Troubleshooting

- **`DATABASE_URL is not set`** in a script: scripts load `.env` through `dotenv/config`; run them from the repo root.
- **Prisma client missing or stale** after pulling: `npx prisma generate` (runs automatically on `npm install`).
- **Receipts fail with a browser error**: set `CHROMIUM_CHANNEL` to a browser you have, or run `npx playwright-core install chromium` and leave it empty.
- **Every visitor shares one rate limit** (a warning in production logs): `CLIENT_IP_HEADER` names a header your proxy does not set.
- **Port 5433 in use**: another Postgres from this compose file is running. `docker compose ps`.
