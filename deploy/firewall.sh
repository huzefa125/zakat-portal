#!/usr/bin/env bash
# Origin lock: ports 80/443 accept traffic only from Cloudflare. Run as root.
# Also writes the Nginx list that makes CF-Connecting-IP the client address.
# Re-run monthly in case Cloudflare's ranges change.
set -euo pipefail

SSH_PORT="${SSH_PORT:-22}"
V4="$(curl -fsS https://www.cloudflare.com/ips-v4)"
V6="$(curl -fsS https://www.cloudflare.com/ips-v6)"
RANGES="$(printf '%s\n%s\n' "$V4" "$V6" | grep -E '^[0-9a-fA-F:.]+/[0-9]+$')"

# Refuse to reset the firewall from a short or broken download.
[ "$(echo "$RANGES" | wc -l)" -ge 10 ] || { echo "Bad Cloudflare IP list" >&2; exit 1; }

ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow "$SSH_PORT"/tcp
for range in $RANGES; do
  ufw allow proto tcp from "$range" to any port 80,443
done
ufw --force enable

{
  for range in $RANGES; do echo "set_real_ip_from $range;"; done
  echo "real_ip_header CF-Connecting-IP;"
} > /etc/nginx/conf.d/cloudflare-realip.conf
nginx -t && systemctl reload nginx
