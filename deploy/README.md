# Server setup

One-time steps for an Ubuntu VPS (currently a Google Cloud e2-medium). Replace `example.org` and passwords. For Railway instead, see [docs/deployment.md](../docs/deployment.md).

## 1. Packages

Install Node.js (same major version as development), Nginx, PostgreSQL, rclone and ufw. Then `npm install -g pm2`.

The `pg_dump` version must be at least the PostgreSQL server version.

## 2. User, folders, database

```bash
adduser --disabled-password deploy          # add your SSH key to ~deploy/.ssh/authorized_keys
mkdir -p /srv/zakat/{releases,shared}
chown -R deploy:deploy /srv/zakat
sudo -u postgres createuser --pwprompt zakat
sudo -u postgres createdb --owner=zakat zakat
```

Chromium (for receipt PDFs) needs system libraries and fonts, once, as root: `npx playwright-core install-deps chromium` and `apt install fonts-noto-core`.

Keep PostgreSQL's `listen_addresses` at `localhost`. Create `/srv/zakat/shared/.env` from `.env.example` and `chmod 600` it.

## 3. Nginx and firewall

1. Create a Cloudflare Origin Certificate and save it to `/etc/ssl/cloudflare/origin.pem` and `origin.key`.
2. Copy `nginx.conf` to `/etc/nginx/sites-available/zakat`, link it into `sites-enabled`, remove the default site.
3. Run `firewall.sh` as root. If SSH is not on port 22, set `SSH_PORT` first, or you will be locked out.

## 4. Cloudflare

- DNS: `A` record to the server, proxied (orange cloud).
- SSL/TLS: Full (strict). Turn on "Always Use HTTPS".
- Bot Fight Mode: on. Confirm Stripe webhooks still arrive with it on.
- Caching: cache `/_next/static/*` and public images. Do not cache HTML: every language shares one URL, so a cached page would be served in the wrong language. Never cache `/api/*`.

## 5. Backups

1. Create a private Backblaze B2 bucket and an application key limited to it.
2. As `deploy`, run `rclone config` to add a remote named `b2`.
3. Set `BACKUP_REMOTE` in the shared `.env`.
4. Add the cron line from the top of `backup.sh`.
5. Add a B2 lifecycle rule for how long to keep old dumps.

## 6. Deploy

From your machine, in the repo:

```bash
bash deploy/deploy.sh deploy@SERVER
```

First time only, as `deploy`, run `pm2 startup` and follow its instruction so processes return after a reboot. Also install `pm2-logrotate`: `pm2 install pm2-logrotate`.

## 7. Payments, email and settings

- Stripe: add a webhook endpoint `https://example.org/api/stripe/webhook` for `payment_intent.succeeded`, `payment_intent.processing`, `payment_intent.payment_failed`, `payment_intent.canceled`, `charge.refunded`, `charge.dispute.created`, `charge.dispute.closed`, and for monthly gifts `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.paid` and `invoice.payment_failed`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`. Also save a customer portal configuration (Settings > Billing > Customer portal), which the "Update card" button on monthly gifts uses.
- Turnstile: create a widget in Cloudflare and replace both test keys.
- Email: in Brevo, verify the sending domain (SPF and DKIM records in Cloudflare DNS), create an API key and set `BREVO_API_KEY` and `MAIL_FROM`. SMTP (`SMTP_*`) still works as a fallback where outgoing SMTP ports are open.
- Receipts: set `ORG_NAME` and `ORG_EIN` to the real legal values, and leave `CHROMIUM_CHANNEL` empty.
- Organizations: set `CLOUDINARY_URL` and `ORG_BANK_KEY` (`openssl rand -base64 32`). Keep a copy of `ORG_BANK_KEY` outside the server: without it, saved bank account numbers cannot be read. For the AI document check, set `GEMINI_API_KEY` from a Google AI Studio project with billing turned on (the free tier lets Google use the files), or set `GEMINI_VERTEX_PROJECT` to use Vertex AI, billed to the Cloud project (the VM's service account needs the `cloud-platform` scope and the Vertex AI User role).
- Guest threshold: every donor must log in until it is set (there is no admin screen for it yet). For $500:

```sql
INSERT INTO "Setting" (key, value, "updatedAt") VALUES ('guestThresholdCents', '50000', now())
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = now();
```

## Server setup is done when

- `https://example.org` loads through Cloudflare, and the server IP does not answer directly.
- Running `backup.sh` prints `OK` and the file is visible in B2.
