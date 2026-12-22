# Access control

Who can sign in, what they can see, and how that is enforced.

## One login system, three kinds of user

Every person has one Better Auth `User` (email and password, email verification required). What they can do depends on extra fields:

| Kind                 | How it is decided                                     | Where they go          |
| -------------------- | ----------------------------------------------------- | ---------------------- |
| Donor                | Any verified user                                     | Donor site             |
| Admin                | `User.isSuperAdmin`, or `User.roleId` set             | `/admin`               |
| Organization member  | An `OrgMember` row                                    | `/org`                 |

Better Auth is configured in [src/lib/auth.ts](../src/lib/auth.ts) and served at `/api/auth/*` ([route](../src/app/api/auth/[...all]/route.ts)). Notable settings:

- Passwords of at least 10 characters. Verification email on sign-up and on sign-in while unverified.
- Password reset signs out every session.
- A signed cookie caches the session for 5 minutes, for the site header only. `requireAdmin`, `requireOrgUser` and `currentDonor` pass `disableCookieCache`, so a revoked session stops working at once.
- Opening a verification link proves who owns the email, not who chose the password. A browser that did not sign up (or enter the right password) is asked to set a new password, and the old one is dropped ([auth-hooks.ts](../src/lib/auth-hooks.ts)).
- Turnstile is required on auth forms (captcha plugin).
- Better Auth's own rate limiter is off; the shared Postgres limits apply instead: `auth` per IP in the route; `signIn` per account and IP, `signInAll` per account and `emailRequest` in a hook that runs after the captcha; `authEmail` when an email is really sent.
- Every email sign-in attempt is written to `LoginEvent`: the password step, the authenticator code step, and the first blocked attempt per IP in 10 minutes.

## Admins

Code: [src/modules/admin](../src/modules/admin).

### Checking access

Call **`requireAdmin(need?)`** at the top of every admin data read and server action. It:

1. Redirects to `/admin/login` if there is no session.
2. Redirects to `/admin/no-access` if the user is neither super admin nor has a role.
3. Redirects to `/admin/two-factor` if the admin has no authenticator app.
4. Redirects to `/admin` if they lack `need`.

Access is read from the database on every request (cached per request with React `cache`), so a role change takes effect at once. The proxy's cookie check is only a shortcut; never rely on it.

Use `can(admin, need)` to show or hide buttons. Hiding a button is not a check: the action must still call `requireAdmin`.

### Permissions and roles

Permissions are listed in [permissions.ts](../src/modules/admin/permissions.ts):

| Area          | View                 | Manage                    |
| ------------- | -------------------- | ------------------------- |
| Donations     | `donations.view`     |                           |
| Campaigns     | `campaigns.view`     | `campaigns.manage`        |
| Organizations | `organizations.view` | `organizations.manage` (also shows full bank numbers) |
| Users         | `users.view`         | `users.manage`            |
| Login log     | `logins.view`        |                           |

- A **role** is a named set of permissions. Granting "manage" always adds "view".
- **Super admins** have every permission, plus things only they can do (`need: "super"`): manage roles, assign roles, read the audit log.
- `isSuperAdmin` is set only by `npm run admin:grant`, never from a web form, so nobody can raise their own access.
- Admin sidebar links and their required permissions are in [src/components/admin/nav.ts](../src/components/admin/nav.ts).

### Two-factor sign-in

Every admin must set up an authenticator app (TOTP, with backup codes) before the panel opens. Secrets are stored encrypted with `BETTER_AUTH_SECRET` in `TwoFactor`. `ADMIN_2FA_OPTIONAL=1` turns the rule off for end-to-end tests only.

### Adding people

**Users → Add** in the panel creates the account and emails an invite, which is a password-reset link marked `invite=1`. The link lasts one hour; after that the person uses "Forgot password".

### Audit log

Call **`audit(action, targetId?, details?)`** after every successful admin change. Action names and their labels are in `AUDIT_ACTIONS` in [audit.ts](../src/modules/admin/audit.ts); add new ones there. `audit` never throws, so a logging failure cannot block or undo the change. Only super admins can read the log at `/admin/audit`, and nothing in the app edits or deletes it.

## Organization members

Code: [src/modules/orgs/access.ts](../src/modules/orgs/access.ts).

- `requireOrgUser()`: signed in, with or without an organization yet. For sign-up and the start of an application.
- `requireOrgMember(roles?)`: signed in and part of an organization, optionally with role `OWNER` or `MEMBER`. Without an organization, redirects to `/org/apply`.

Every portal query is scoped by the member's `organizationId`, so one organization can never read another's records. The flow is described in [organizations.md](organizations.md).

## Donors

Donors need no special check: the checkout route reads the session and treats a verified user as a signed-in donor. A verified email links the user to their `Donor` row and past guest gifts.

## Sensitive data

- **Bank account numbers** are encrypted with AES-256-GCM using `ORG_BANK_KEY` ([secret-box.ts](../src/lib/secret-box.ts)). Only the last four digits are stored in clear. Only `organizations.manage` sees the full number.
- **Organization documents and ID files** are private Cloudinary files, opened only through signed links that expire in 10 minutes. Uploads are checked by their first bytes (PDF, PNG, JPG, at most 5 MB), not by file name.
- **Client IP** comes only from the header named in `CLIENT_IP_HEADER`. Never use `X-Forwarded-For`, which visitors can forge.
