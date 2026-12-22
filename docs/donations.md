# Donations

The money path: from the donate button to a receipt in the donor's inbox. Code is in [src/modules/donations](../src/modules/donations).

## Flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant W as Web (/api/donations/checkout)
  participant DB as Postgres
  participant S as Stripe
  participant K as Worker
  B->>W: amount, checkoutId, (name, email), Turnstile token
  W->>DB: lock email, check guest threshold, create PENDING donation
  W->>S: create Checkout Session (idempotency key)
  W-->>B: Stripe page URL
  B->>S: donor pays on Stripe's hosted page
  S->>W: webhook payment_intent.succeeded
  W->>DB: record event ID, set PAID, queue receipt job (one transaction)
  K->>DB: claim donation
  K->>K: print PDF with Chromium
  K->>B: email receipt (Brevo / SMTP)
```

## 1. Starting a checkout

`POST /api/donations/checkout` ([route](../src/app/api/donations/checkout/route.ts), logic in [checkout.ts](../src/modules/donations/checkout.ts)):

1. Rate limit (`checkout`, per IP), JSON only, schema check, Turnstile.
2. If the visitor is signed in with a verified email, they give as themselves; otherwise as a guest with the name and email they typed.
3. In one transaction:
   - A Postgres advisory lock on the email, so parallel requests cannot each pass the 24-hour check.
   - The campaign must be active, and if it belongs to an organization, that organization must be `APPROVED`.
   - `checkoutId` is a UUID made by the browser. A retry with the same ID and same details reuses the donation; different details give `CHECKOUT_CONFLICT`.
   - **Guest threshold:** a guest's non-failed guest donations in the last 24 hours plus this one must not exceed `guestThresholdCents`. Otherwise `LOGIN_REQUIRED` (HTTP 403), and the form sends them to log in.
4. A Stripe Checkout Session is created with idempotency key `checkout:<donationId>`, expiring in one hour, in USD only. The donation ID goes in the session and PaymentIntent metadata.

Error codes the browser handles: `AMOUNT_OUT_OF_RANGE`, `DETAILS_REQUIRED`, `LOGIN_REQUIRED`, `CAMPAIGN_NOT_FOUND`, `CHECKOUT_CONFLICT`, `CAPTCHA_FAILED`, `TOO_MANY_REQUESTS`, `PAYMENTS_NOT_CONFIGURED`.

## 2. The Stripe webhook

`POST /api/stripe/webhook` ([route](../src/app/api/stripe/webhook/route.ts), logic in [webhook.ts](../src/modules/donations/webhook.ts)):

1. Verifies the signature against the raw body with `STRIPE_WEBHOOK_SECRET`.
2. In one transaction: inserts the event ID into `ProcessedStripeEvent` (a duplicate stops here), applies the change, and queues the receipt job through the same transaction. Either all of it commits or none does.
3. Any error returns 500, so Stripe delivers the event again.

| Event                           | Effect                                                                     |
| ------------------------------- | -------------------------------------------------------------------------- |
| `payment_intent.succeeded`      | Checks the amount matches, sets `PAID`, queues the receipt                 |
| `payment_intent.processing`     | `PENDING` → `PROCESSING` (bank debits that settle in days)                 |
| `payment_intent.payment_failed` | `PROCESSING` → `FAILED`. A declined card stays `PENDING`                   |
| `payment_intent.canceled`       | `PENDING`/`PROCESSING` → `FAILED`                                          |
| `charge.refunded`               | Raises `refundedCents`; a full refund sets `REFUNDED`                      |
| `charge.dispute.created`        | → `DISPUTED`                                                               |
| `charge.dispute.closed`         | Lost → `REFUNDED`; won → back to `PAID`                                    |
| `checkout.session.completed`    | Monthly gift: links the subscription to its `RecurringGift`                |
| `customer.subscription.created`, `.updated`, `.deleted`, `.paused`, `.resumed` | Syncs the monthly gift's status, amount and next payment date |
| `invoice.paid`                  | Monthly gift: records the month as a `PAID` donation, queues the receipt   |
| `invoice.payment_failed`        | Monthly gift: → `PAST_DUE`, emails the donor once per month                |

Status updates use `updateMany` with a `status in (...)` guard, so events arriving out of order never overwrite a later state (a late `succeeded` cannot undo a refund).

For subscription and invoice events the webhook first reads the subscription from Stripe, outside the transaction, so a late or out-of-order event always applies the current state. A canceled monthly gift is never revived.

Register exactly these events on the Stripe webhook endpoint. See [deploy/README.md](../deploy/README.md#7-payments-email-and-settings-phase-1).

## Monthly gifts

Signed-in donors can give monthly to the general fund or a Zakat category (not to a campaign, and not Fitr, Fidya or Kaffarah). Logic in [recurring.ts](../src/modules/donations/recurring.ts), Stripe calls in [recurring-stripe.ts](../src/modules/donations/recurring-stripe.ts).

- **Start:** the donate form posts `recurring: true` to the checkout route. `startRecurring` makes a `RecurringGift` (`INCOMPLETE`), the donor's Stripe customer (once, saved on `Donor.stripeCustomerId`) and a Stripe Checkout page in subscription mode. The first payment is taken on that page; later ones on the same date each month.
- **Each month:** `invoice.paid` creates a `Donation` with `recurringGiftId` and `stripeInvoiceId` (unique, so a replayed invoice is recorded once). Fees come out of the amount at the rates in force that month, as for a one-time gift; the actual Stripe fee replaces the estimate later.
- **Manage:** My Donations lists the donor's monthly gifts. `POST /api/recurring/[id]` changes the amount (from the next payment, no proration), pauses (months are skipped, not charged later), resumes or cancels. `POST /api/recurring/[id]/card` opens Stripe's page to replace the card.
- **Emails** (`send-recurring-notice`): started, amount changed, paused, resumed, stopped, payment failed, and a reminder 3 days before each payment. A row lock in `applySubscription` makes sure the donor's own change and the matching webhook send one email between them.

Stripe Dashboard setup: save a customer portal configuration (Settings > Billing > Customer portal) in test and live mode, or the "Update card" page cannot open.

## 3. Receipts

`sendReceipt(donationId)` in [receipt.ts](../src/modules/donations/receipt.ts), run by the worker:

1. **Claims** the donation: sets `receiptClaimedAt` only if it is `PAID`, has no `receiptSentAt`, and no other claim is younger than 10 minutes. No claim means another job has it, so it returns `skipped`.
2. Renders the receipt in the donor's checkout language. The PDF is printed by headless Chromium ([receipt-pdf.ts](../src/modules/donations/receipt-pdf.ts)) because PDF libraries do not shape Urdu and Arabic text correctly. Noto fonts are embedded.
3. Emails it with the PDF attached, then sets `receiptSentAt`. On failure it clears the claim and throws, and pg-boss retries (up to 8 times, with backoff).

Running it twice never sends twice.

## Background jobs

Defined in [src/lib/queue.ts](../src/lib/queue.ts), handled in [src/worker/index.ts](../src/worker/index.ts). Schedules are cron in UTC.

| Queue             | When                     | Does                                                                                           |
| ----------------- | ------------------------ | ---------------------------------------------------------------------------------------------- |
| `send-receipt`    | Queued by the webhook    | Prints and emails one receipt                                                                  |
| `expire-pending`  | Every 10 minutes         | Expires Stripe pages for donations `PENDING` over an hour, sets them `FAILED`                  |
| `sweep-receipts`  | Every 10 minutes (at :05) | Re-queues paid donations with no receipt after 10 minutes and no live job. A safety net        |
| `send-recurring-notice` | Queued by the webhook or a donor's change | Emails the donor about their monthly gift                                         |
| `remind-recurring` | Hourly (at :20)         | Queues a reminder for active monthly gifts charged in the next 3 days, once per payment        |
| `prune-events`    | 03:30 daily              | Deletes Stripe event IDs older than 30 days                                                    |
| `prune-logins`    | 03:45 daily              | Deletes sign-in attempts older than 90 days                                                    |

Rules for any new job:

- **Job data holds IDs only.** The worker reads fresh rows from the database.
- **Idempotent.** Running a job twice must give the same result. Use a "done" timestamp or a status guard.
- **Queue inside the transaction** that makes the job necessary (`enqueueReceipt(id, tx)`), so a rolled-back change leaves no job behind.
- Only the worker runs schedules and maintenance (`queue({ worker: true })`). Web processes only send jobs.

## Settings

`getSettings()` in [src/lib/settings.ts](../src/lib/settings.ts) reads these keys from the `Setting` table. Values are integers.

| Key                   | Default        | Meaning                                                               |
| --------------------- | -------------- | --------------------------------------------------------------------- |
| `guestThresholdCents` | `0`            | Max a guest can give per email in 24 hours. 0 means everyone logs in  |
| `minDonationCents`    | `100`          | Smallest gift ($1)                                                    |
| `maxDonationCents`    | `10000000`     | Largest gift ($100,000)                                               |
| `feePercentBps`       | `290`          | Stripe percentage for "cover the fee", in basis points (2.9%)        |
| `feeFixedCents`       | `30`           | Stripe fixed fee for "cover the fee"                                  |

There is no admin screen for these yet. Set one with SQL:

```sql
INSERT INTO "Setting" (key, value, "updatedAt") VALUES ('guestThresholdCents', '50000', now())
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = now();
```

## Guest gifts joining an account

When a login verifies its email, `linkVerifiedDonor` ([modules/donors](../src/modules/donors/index.ts)) attaches the `Donor` row with that email to the user, so past guest gifts appear on the account. It runs only after verification, so nobody can claim someone else's history by typing their email.

## Testing payments

See [setup.md](setup.md#payments-locally) for clicking through a real test payment, and [testing.md](testing.md) for the automated tests. `PaymentGateway` in [stripe.ts](../src/modules/donations/stripe.ts) wraps the four Stripe calls the flow makes, so tests can substitute their own.
