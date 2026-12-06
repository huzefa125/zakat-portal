# Modules

Business logic lives here, one folder per area. Pages and API routes stay thin and call into these.

| Folder      | Owns                                            |
| ----------- | ----------------------------------------------- |
| `donations` | Checkout, guest threshold, Stripe, receipts     |
| `campaigns` | Campaigns and causes, per-language content      |
| `donors`    | Donor accounts, history, guest linking          |
| `admin`     | Admin users, roles, audit log, settings         |

Other code imports a module through its `index.ts`, not its internal files.
