# Data model

The schema is [prisma/schema.prisma](../prisma/schema.prisma). Its comments are the detailed reference; this page is the overview.

## Rules that apply everywhere

- **Money is integer cents, in USD.** Never use floats for amounts. `amountCents` is the gift; `feeCoveredCents` is the extra a donor adds to cover Stripe's fee; the charge is their sum.
- **Admin-written text is per language.** `Campaign.title`, `Campaign.description` and `CampaignType.name` are JSON like `{ "en": "...", "ur": "...", "ar": "..." }`. `en` is required; empty languages fall back to English (`localized()` in `modules/campaigns`).
- **Emails are stored lower-cased and trimmed** (`normalizeEmail`), so one person maps to one `Donor` row.
- **IDs** are cuids, except Better Auth tables, which use the IDs Better Auth generates.

## Main tables

```mermaid
erDiagram
  User ||--o| Donor : "has (once verified)"
  User ||--o| OrgMember : "belongs to one org"
  User }o--o| Role : "admin role"
  Donor ||--o{ Donation : makes
  Campaign ||--o{ Donation : receives
  Organization ||--o{ Campaign : runs
  Organization ||--o{ OrgMember : has
  Organization ||--o{ OrgPerson : "owners, trustees"
  Organization ||--o{ OrgDocument : uploads
  CampaignType ||--o{ Campaign : classifies
  User ||--o{ AuditLog : "admin actions"
  User ||--o{ LoginEvent : "sign-in attempts"
```

| Table                  | Holds                                                                                                       |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| `Donor`                | One row per email that ever gave. `userId` is set once the email is verified on a login                     |
| `Donation`             | One checkout attempt and its outcome. See statuses below                                                    |
| `Campaign`             | A cause. `organizationId` null means the platform's own campaign                                            |
| `CampaignType`         | Admin-managed kinds of campaign ("Help a child"). Organizations must pick one                               |
| `Organization`         | A charity's application and profile, including encrypted bank details                                      |
| `OrgMember`            | A login that can use the portal. One organization per login                                                 |
| `OrgPerson`, `OrgDocument` | Owners or trustees with ID files, and registration documents. Files are private on Cloudinary           |
| `Setting`              | Key and JSON value for things staff change without a deploy (guest threshold, fees, limits)                 |
| `ProcessedStripeEvent` | Stripe event IDs already handled. The primary key stops double processing. Pruned after 30 days            |
| `Role`                 | A named list of admin permissions                                                                           |
| `AuditLog`             | Every admin change: who, what, which record, IP. Never edited from the app                                  |
| `LoginEvent`           | Every email sign-in attempt, passed or failed. Kept 90 days                                                 |
| `User`, `Session`, `Account`, `Verification`, `TwoFactor` | Better Auth tables. `User.isSuperAdmin` and `User.roleId` are ours   |
| `rate_limit`           | Counters for rate-limiter-flexible. Not used through Prisma                                                 |

## Donation statuses

```mermaid
stateDiagram-v2
  [*] --> PENDING: checkout started
  PENDING --> PAID: payment_intent.succeeded
  PENDING --> PROCESSING: bank debit submitted
  PROCESSING --> PAID: succeeded
  PROCESSING --> FAILED: payment_failed
  PENDING --> FAILED: canceled, or abandoned 1 hour
  PAID --> REFUNDED: full refund
  PAID --> DISPUTED: dispute opened
  DISPUTED --> PAID: dispute won
  DISPUTED --> REFUNDED: dispute lost
```

- A declined card leaves the donation `PENDING`: the donor can still retry on the open Stripe page.
- Partial refunds keep `PAID` and raise `refundedCents`. Campaign totals subtract `refundedCents`.
- `receiptSentAt` and `receiptClaimedAt` make receipt sending safe to repeat. See [donations.md](donations.md).

## Organization and campaign review statuses

- `Organization.status`: `DRAFT` → `SUBMITTED` → `APPROVED`, or `NEEDS_INFO` (back to the org) or `REJECTED`. `APPROVED` can become `SUSPENDED`, which turns off all its campaigns; approving again reinstates it.
- `Campaign.review`: `APPROVED` for staff campaigns. Organization campaigns start `PENDING` and go to `APPROVED` (and live) or `CHANGES`.
- A campaign is public only when `isActive` is true. Checkout also requires an organization's campaign to belong to an `APPROVED` organization.

## Migrations

Migrations are in `prisma/migrations/`, numbered `0001_...`. To change the schema:

```bash
# edit prisma/schema.prisma
npm run db:migrate -- --name short_description   # creates and applies a migration locally
```

Rename the generated folder to the next number (`0014_short_description`) to keep the order readable, and commit it with the schema change. Servers run `prisma migrate deploy`, which only applies committed migrations. Never edit a migration that has already been deployed.

The Prisma client is generated to `src/generated/prisma` (git-ignored). Import types from `@/generated/prisma/client`.
