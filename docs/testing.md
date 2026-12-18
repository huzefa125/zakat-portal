# Testing

## Before every pull request

```bash
npm run check   # ESLint, TypeScript (after next typegen), Prettier check
npm test        # Vitest
```

## Unit and integration tests (Vitest)

Tests are in [tests/](../tests), one file per area: `donations`, `campaigns`, `money`, `permissions`, `rate-limit`, `secret-box`, `stripe`, `zakat`.

They need `npm run db:up` running. Setup ([vitest.config.mts](../vitest.config.mts), [tests/setup.ts](../tests/setup.ts)):

- A separate database, `zakat_test`, on the local Postgres. `prisma migrate deploy` runs on it before the tests.
- Files run one at a time (`fileParallelism: false`) because they share that database.
- Stripe calls go to **stripe-mock** on port 12111 with the dummy key `sk_test_123`. No Stripe account is needed.
- Email is never sent; `SMTP_HOST` is empty, so mail is written to files.
- Only `STRIPE_TEST_SECRET` and `STRIPE_API_BASE` are read from your `.env`, so tests never touch real keys.

Run one file: `npx vitest run tests/donations.test.ts`. Watch mode: `npx vitest`.

Code that calls Stripe takes a `PaymentGateway` argument ([stripe.ts](../src/modules/donations/stripe.ts)), and `sendReceipt` accepts `deliver` and `render` functions, so tests can pass stand-ins instead of the real services.

## End-to-end tests (Playwright)

The harness is ready in [e2e/](../e2e) and [playwright.config.ts](../playwright.config.ts), but there are no spec files yet. When specs are added:

```bash
npm run db:up
npx playwright test
```

What the harness does:

- Starts its own dev server on **port 3200** (build folder `.next-e2e`) and its own worker, so it can run beside your normal `npm run dev`.
- Drops and recreates a database named `zakat_e2e` on every run ([e2e/prepare.ts](../e2e/prepare.ts)). It refuses to reset any other database name.
- Seeds a super admin `admin@e2e.test` (see [e2e/env.ts](../e2e/env.ts)). `ADMIN_2FA_OPTIONAL=1` lets it in with a password only.
- Saves every email to `e2e/.files/mail`, whatever mail settings `.env` has.
- Uses Stripe only if `.env` has an `sk_test_` key; otherwise checkout is off. Webhook events are signed with a local test secret.
- Uses installed Microsoft Edge by default (`E2E_CHANNEL` to change).

Helpers for specs are in [e2e/support.ts](../e2e/support.ts).

## What to test when you change...

| Change                         | Add or update                                                      |
| ------------------------------ | ------------------------------------------------------------------ |
| Checkout, threshold, fees      | `tests/donations.test.ts`                                          |
| Webhook handling               | `tests/donations.test.ts`, and replay the event twice              |
| A permission or role rule      | `tests/permissions.test.ts`                                        |
| Money formatting or zakat maths | `tests/money.test.ts`, `tests/zakat.test.ts`                      |
| A new rate-limit rule          | `tests/rate-limit.test.ts`                                         |
