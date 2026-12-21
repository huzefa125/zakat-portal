# Deployment

The repo supports two targets. Both run the same two processes (web and worker) against one Postgres database.

## Option A: VPS with PM2 and Nginx

The main setup. One-time server preparation is in [deploy/README.md](../deploy/README.md).

| File                                               | Role                                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------ |
| [deploy/deploy.sh](../deploy/deploy.sh)            | One-command deploy from your machine                                     |
| [ecosystem.config.cjs](../ecosystem.config.cjs)    | PM2: `zakat-web` (cluster, `WEB_INSTANCES`) and `zakat-worker` (1 process) |
| [deploy/nginx.conf](../deploy/nginx.conf)          | SSL with a Cloudflare origin certificate, sets `X-Real-IP`               |
| [deploy/firewall.sh](../deploy/firewall.sh)        | ufw: 80/443 from Cloudflare IP ranges only                               |
| [deploy/backup.sh](../deploy/backup.sh)            | Daily `pg_dump` to Backblaze B2 through rclone                           |

Deploying:

```bash
bash deploy/deploy.sh deploy@SERVER
```

It refuses to run with uncommitted changes, then on the server:

1. Unpacks the current commit into `/srv/zakat/releases/<time>-<commit>`.
2. Links the shared `.env`, runs `npm ci`, `prisma generate`, `prisma migrate deploy`, installs Chromium, `npm run build` and `npm run build:worker`.
3. Points `/srv/zakat/current` at the new release and reloads PM2.
4. Keeps the five newest releases.

If the build fails, the running site is untouched. To roll back, point `current` at an older release and `pm2 reload all`. Database migrations are not rolled back automatically, so keep migrations backward compatible with the previous release where you can.

## Option B: Railway (Docker)

| File                                     | Role                                                                    |
| ---------------------------------------- | ----------------------------------------------------------------------- |
| [Dockerfile](../Dockerfile)              | Web service. Listens on `$PORT`                                         |
| [Dockerfile.worker](../Dockerfile.worker) | Worker service, on Playwright's image so Chromium and fonts are present |
| [railway.json](../railway.json)          | Runs `npx prisma migrate deploy` before each deploy                     |

Notes:

- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `CLOUDINARY_CLOUD_NAME` must be set as **build arguments**: the first is inlined into the browser bundle, the second allows Cloudinary images in `next.config.ts`. Set `CLOUDINARY_URL` as a normal runtime variable only. It holds the API secret, and build arguments stay readable in the image.
- Railway blocks outgoing SMTP, so set `BREVO_API_KEY`.
- Without our Nginx, set `CLIENT_IP_HEADER` to a header Railway's proxy sets and visitors cannot forge (for example `cf-connecting-ip` behind Cloudflare). Otherwise every visitor shares one rate limit.
- Keep the Playwright image tag in `Dockerfile.worker` equal to the `playwright-core` version in `package-lock.json`.

## Production checklist

- [ ] All required variables from [setup.md](setup.md#environment-variables) are set, with real values for `ORG_NAME`, `ORG_EIN`, Turnstile keys and `MAIL_FROM`.
- [ ] `ADMIN_2FA_OPTIONAL` and `MAIL_TO_FILES` are **not** set, and the Turnstile keys are real. On an `https://` site, sign-in and the worker refuse to run otherwise. Turnstile test keys are allowed only while Stripe uses a test key (a staging site).
- [ ] `ORG_BANK_KEY` and `BETTER_AUTH_SECRET` are stored safely outside the server too. Losing `ORG_BANK_KEY` loses every bank number.
- [ ] Stripe webhook registered at `https://<domain>/api/stripe/webhook` with the events listed in [donations.md](donations.md#2-the-stripe-webhook).
- [ ] The worker is running (`pm2 ls`, or the Railway worker service). Without it, no receipts go out.
- [ ] Cloudflare does not cache HTML or `/api/*`.
- [ ] Backups land in B2, and a restore has been tested.
- [ ] `guestThresholdCents` is set (it defaults to 0: everyone must log in).

## Database connection budget

Each process opens several pools:

| Process | Prisma (`DB_POOL_MAX`, default 8) | Rate limiter | pg-boss | Total |
| ------- | --------------------------------- | ------------ | ------- | ----- |
| Web     | 8                                 | 3            | 2       | 13    |
| Worker  | 8                                 | 0            | 5       | 13    |

With 4 web processes and the worker that is 65 connections. Keep the total across every server under Postgres `max_connections` (100 by default), with room for migrations and `psql`.

## Logs and operations

- PM2: `pm2 logs zakat-web`, `pm2 logs zakat-worker`. Install `pm2-logrotate` so logs do not fill the disk.
- The worker logs each receipt (`receipt <id>: sent|skipped`) and each clean-up job that changed something.
- Failed jobs stay in the `pgboss.job` table with their error; pg-boss retries receipts up to 8 times.
