# Contributing

Conventions for this codebase, and recipes for the changes people make most often.

## Workflow

- Branch from `main`. Keep one topic per branch.
- Commit messages follow Conventional Commits: `feat(admin): ...`, `fix(donations): ...`, `docs: ...`.
- Before a pull request: `npm run check` and `npm test` both pass.
- `AGENTS.md` has a block that `next dev` rewrites. Commit it as it is.

## Code conventions

- **Pages and routes stay thin.** Parse input, call a module function, render. Business rules live in `src/modules/<area>/`.
- **Import modules through `index.ts`**, with the exceptions in [src/modules/README.md](../src/modules/README.md).
- **Check access in the module function**, not only on the page: `requireAdmin(...)` or `requireOrgMember(...)` at the top of every read and action.
- **Audit every admin change** with `audit(...)` after it succeeds.
- **Validate input with zod** at the edge (route handlers, server actions).
- **Money in integer cents.** Format only for display, with `formatUsd`.
- **Per-process clients go on `globalThis`** (see `db.ts`, `queue.ts`), created on first use.
- **Logical CSS classes only** (`ms-`, `pe-`, `start-`...), so RTL works.
- **Join class names with `import { cn } from "cn"`** (shadcn's package). `src/lib/utils.ts` only re-exports it for the shadcn CLI.
- **Comments say why**, not what. Match the plain style of the existing comments.
- Copy and docs: plain sentences, no em dashes, no filler.
- Formatting is Prettier's defaults (`npm run format`). Linting is `eslint-config-next` with Prettier.

## Recipes

### Add a donor-facing page

1. Create `src/app/[locale]/<name>/page.tsx`. It receives the locale from the route; use `getTranslations` for text.
2. Add its strings to a namespace in `messages/en.json`, `ur.json` and `ar.json`.
3. Link to it with `Link` from `@/i18n/navigation` (not `next/link`), so the locale handling stays consistent.
4. Check it in Urdu or Arabic to confirm the layout mirrors.

### Add an admin page

1. Create `src/app/admin/(panel)/<name>/page.tsx`. The `(panel)` layout supplies the sidebar.
2. Put the data function in `src/modules/admin/` (or the owning module) and start it with `await requireAdmin("<permission>")`.
3. Add a sidebar entry in [src/components/admin/nav.ts](../src/components/admin/nav.ts) with the same `need`.
4. For server actions, put them in an `actions.ts` next to the page. Each one calls the module function, which checks access again.

### Add an admin permission

1. Add it to the `Permission` type and `PERMISSION_AREAS` in [permissions.ts](../src/modules/admin/permissions.ts). The roles screen picks it up automatically.
2. Use it in `requireAdmin` and `nav.ts`.
3. Extend `tests/permissions.test.ts`.

Existing roles do not get the new permission; a super admin adds it to the roles that need it.

### Add an audited admin action

1. Add the action name and its label to `AUDIT_ACTIONS` in [audit.ts](../src/modules/admin/audit.ts).
2. Call `await audit("area.verb", recordId, { ...details })` after the change succeeds.

### Change the database schema

1. Edit [prisma/schema.prisma](../prisma/schema.prisma), with a `///` comment on any field whose meaning is not obvious.
2. `npm run db:migrate -- --name what_changed`, then rename the folder to the next number (`0014_what_changed`).
3. Commit the schema and the migration together. Never edit a deployed migration.

See [data-model.md](data-model.md#migrations).

### Add a background job

1. Add a queue name to `QUEUES` and `createQueue` it in [src/lib/queue.ts](../src/lib/queue.ts).
2. Register a handler with `boss.work(...)` in [src/worker/index.ts](../src/worker/index.ts), and `boss.schedule(...)` if it is periodic.
3. Pass IDs only in job data, and make the handler idempotent. See the rules in [donations.md](donations.md#background-jobs).

### Add a setting

1. Add the key and default to `defaults` in [src/lib/settings.ts](../src/lib/settings.ts). Values must be non-negative integers.
2. Read it with `getSettings()`.

### Add a translation string

Add the same key to all three files in `messages/`. Keep `en.json` the reference. Nothing checks that `ur.json` and `ar.json` have every key, so compare them by hand.

### Add a shadcn component

```bash
npx shadcn add <component>
```

It lands in `src/components/ui/` (configured in [components.json](../components.json)). Change its left/right classes to logical ones if it has any.

### Add an environment variable

1. Read it where needed with `process.env.NAME`, and fail clearly if it is required and missing.
2. Add it to [.env.example](../.env.example) with a one-line comment.
3. Add it to the table in [setup.md](setup.md#environment-variables).
4. If the browser needs it, prefix it `NEXT_PUBLIC_` and pass it as a Docker build argument.
