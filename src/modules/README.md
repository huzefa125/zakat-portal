# Modules

Business logic lives here, one folder per area. Pages and API routes stay thin and call into these.

| Folder      | Owns                                                                    |
| ----------- | ----------------------------------------------------------------------- |
| `donations` | Checkout, guest threshold, Stripe, receipts                             |
| `campaigns` | Campaigns and causes, campaign types, per-language content              |
| `donors`    | Donor accounts, history, guest linking                                  |
| `admin`     | Admin access and two-factor rule, roles, users, login log, audit log    |
| `orgs`      | Organization applications, their campaigns, review by admins            |
| `contact`   | The contact form                                                        |

## Importing

Server code (pages, server actions, API routes) imports a module through its `index.ts`, not its internal files.

Three exceptions, each for a reason the index cannot meet:

1. **Client components, and other modules,** may import a module's pure files directly: `campaigns/categories`, `donations/fees`, `donations/gift-types`, `orgs/rules`, `admin/permissions`. These hold no database or server code. The `index.ts` files do, and importing one would pull it into the browser bundle.
2. **Code the module index itself depends on** imports the single file it needs, to avoid an import cycle: `lib/auth.ts` uses `admin/login-events` (the admin index loads `lib/auth.ts`), `admin` uses `orgs/notify` (the orgs index loads the admin index), and pages and API routes use `donors/session` for the signed-in donor (it loads `lib/auth.ts`, which loads the donors index).
3. **The proxy and the worker** import single files (`campaigns/live`, `admin/login-events`) so they do not load React or Next.js request code they never use.

A new direct import should fit one of these; otherwise export what you need from the module's `index.ts`.
