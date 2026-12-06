#!/usr/bin/env bash
# Daily database backup, copied off the server. Cron (as the deploy user):
#   15 3 * * * bash /srv/zakat/current/deploy/backup.sh >> /srv/zakat/shared/backup.log 2>&1
set -euo pipefail

set -a; . /srv/zakat/shared/.env; set +a
: "${DATABASE_URL:?}" "${BACKUP_REMOTE:?}"

FILE="zakat-$(date -u +%Y%m%dT%H%M%SZ).dump"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

pg_dump --format=custom --file="$TMP/$FILE" "$DATABASE_URL"
# Fails if the archive is unreadable.
pg_restore --list "$TMP/$FILE" > /dev/null
rclone copy "$TMP/$FILE" "$BACKUP_REMOTE"
rclone lsf "$BACKUP_REMOTE/$FILE" | grep -qx "$FILE"

echo "$(date -u +%FT%TZ) OK $FILE"
