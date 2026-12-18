# Organizations

Registered charities can apply, be approved by staff, and then raise money through their own campaigns. Code: [src/modules/orgs](../src/modules/orgs). Pages: [src/app/org](../src/app/org) (portal) and [src/app/admin/(panel)/organizations](<../src/app/admin/(panel)/organizations>) (review).

## Lifecycle

```mermaid
flowchart LR
  A[Sign up at /org/signup] --> B[DRAFT<br/>fill in application]
  B -->|submit| C[SUBMITTED]
  C -->|admin: needs info + note| D[NEEDS_INFO]
  D -->|org fixes, resubmits| C
  C -->|admin: approve| E[APPROVED]
  C -->|admin: reject + note| F[REJECTED]
  D -->|admin: reject| F
  E -->|admin: suspend + note| G[SUSPENDED<br/>all campaigns off]
  G -->|admin: approve| E
```

- The organization can edit its application only in `DRAFT` or `NEEDS_INFO` (`isEditable` in [rules.ts](../src/modules/orgs/rules.ts)).
- Every admin decision emails the organization (`notifyOrg`). Submissions and new campaign requests email the admins who can act (`notifyAdmins`: super admins and roles with `organizations.manage` or `campaigns.manage`). Email failures are logged and never undo a change.

## The application

[applications.ts](../src/modules/orgs/applications.ts) handles each part:

- **Details:** legal name, country, address, registration number, contact details, bank account.
- **Documents:** required ones depend on country. India: registration, FCRA and PAN. Elsewhere: registration and a charity or tax-exempt certificate. "Other" is always allowed.
- **People:** at least the owners or trustees, each with an ID document.
- **Bank account:** number encrypted with `ORG_BANK_KEY`, last four digits kept in clear. The bank code label changes by country (IFSC, routing number, sort code).

Supported countries are listed in `COUNTRIES` in [rules.ts](../src/modules/orgs/rules.ts).

## Campaigns from organizations

Once `APPROVED`, an organization can request campaigns from the portal ([campaigns.ts](../src/modules/orgs/campaigns.ts)):

1. The organization fills in the campaign (it must pick a campaign type). It is saved with `isActive: false` and `review: PENDING`.
2. Staff with `campaigns.manage` see it on the admin campaigns screen and approve it (it goes live), ask for changes (`CHANGES`, with a note) or reject it.
3. While not approved, the organization can edit and resend it. Once approved, only staff can change it.

On the donor site, organization campaigns are listed at `/organization-campaigns`, filtered by campaign type. Checkout refuses a gift to any campaign whose organization is no longer `APPROVED`.

## Portal pages

| Path                | Shows                                                       |
| ------------------- | ----------------------------------------------------------- |
| `/org`              | Overview: status, totals                                    |
| `/org/apply`        | The application                                             |
| `/org/campaigns`    | The organization's campaigns and their review state         |
| `/org/donations`    | Paid gifts to the organization's campaigns                  |
