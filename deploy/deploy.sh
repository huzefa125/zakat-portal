#!/usr/bin/env bash
# One-command deploy, run from your machine:  bash deploy/deploy.sh deploy@SERVER
# Deploys the current commit. Builds in a new folder, then switches over,
# so the running site is untouched if the build fails.
set -euo pipefail

TARGET="${1:?usage: deploy.sh user@server}"
REF="$(git rev-parse --short HEAD)"
RELEASE="$(date -u +%Y%m%d%H%M%S)-$REF"
DIR="/srv/zakat/releases/$RELEASE"

if [ -n "$(git status --porcelain)" ]; then
  echo "Uncommitted changes. Commit first." >&2
  exit 1
fi

git archive --format=tar HEAD | ssh "$TARGET" "mkdir -p '$DIR' && tar -x -C '$DIR'"

ssh "$TARGET" "bash -s" <<REMOTE
set -euo pipefail
cd '$DIR'
ln -s /srv/zakat/shared/.env .env
set -a; . ./.env; set +a
npm ci
npx prisma generate
npx prisma migrate deploy
npx playwright-core install chromium
npm run build
npm run build:worker
ln -sfn '$DIR' /srv/zakat/current
pm2 startOrReload /srv/zakat/current/ecosystem.config.cjs --update-env
pm2 save
# Keep the five newest releases.
ls -1dt /srv/zakat/releases/* | tail -n +6 | xargs -r rm -rf
REMOTE

echo "Deployed $RELEASE"
