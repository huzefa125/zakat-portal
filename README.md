# Zakat Portal

Donor site, admin panel and API in one Next.js app. Design decisions are in [Zakat Portal – Architecture.md](<Zakat Portal – Architecture.md>).

## Local development

```bash
npm install
cp .env.example .env     # then set BETTER_AUTH_SECRET and the Stripe test keys
npm run db:up            # PostgreSQL and stripe-mock in Docker
npm run db:migrate
npm run db:seed          # sample campaign, $500 guest threshold
npm run dev              # http://localhost:3000
npm run worker           # second terminal: receipts and scheduled jobs
```

## Commands

| Command              | Does                                      |
| -------------------- | ----------------------------------------- |
| `npm run check`      | Lint, type check and formatting check     |
| `npm run build`      | Production build                          |
| `npm test`           | Tests (needs the database running)        |
| `npm run format`     | Format all files                          |
| `npm run db:migrate` | Create and apply a migration (local only) |

## Testing payments locally

`npm test` runs the app's Stripe calls against [stripe-mock](https://github.com/stripe/stripe-mock), which `npm run db:up` starts. It needs no Stripe account, but it cannot show the payment page or take a payment. For that, put real test keys in `.env`.

With the [Stripe CLI](https://docs.stripe.com/stripe-cli), run `stripe listen --forward-to localhost:3000/api/stripe/webhook` and put the secret it prints in `STRIPE_WEBHOOK_SECRET`. Pay with card `4242 4242 4242 4242`. Emails are saved in `.mail/`.

## Layout

- `src/app/[locale]/` pages, one tree for all three languages
- `src/modules/` business logic ([notes](src/modules/README.md))
- `src/i18n/`, `messages/` languages
- `prisma/` database schema and migrations
- `deploy/` server setup, deploy and backup scripts ([guide](deploy/README.md))

Use Tailwind logical classes (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), never left/right ones, so Urdu and Arabic mirror correctly.
