# Web app (Railway "web" service).
# Migrations are not run here, so replicas starting together cannot race.
# In Railway, set the service's Pre-Deploy Command to: npx prisma migrate deploy
FROM node:26-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

# Donors download receipts and annual statements from My Donations, printed
# here with Chromium. Noto covers Arabic and Urdu. Installed to a shared path
# so the unprivileged "node" user can run it.
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN npx playwright-core install --with-deps chromium \
  && apt-get install -y --no-install-recommends fonts-noto-core \
  && rm -rf /var/lib/apt/lists/*

COPY . .
# Inlined into the browser bundle at build time, so it must be a build arg.
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
# next.config needs the cloud name to allow uploaded photos. Never pass
# CLOUDINARY_URL here: it holds the API secret, and build args stay in the image.
ARG CLOUDINARY_CLOUD_NAME
RUN npm run build \
  && chown -R node:node /app/.next

ENV NODE_ENV=production
# The server only needs to write its cache in .next; everything else stays root-owned.
USER node
CMD ["sh", "-c", "npx next start -H 0.0.0.0 -p ${PORT:-3000}"]
