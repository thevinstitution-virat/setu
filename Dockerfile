# VBiz Pro: one image for the web app and the worker (roadmap §4, owner decision 1: Coolify).
#   web:    npm run start:prod   (applies migrations, then serves on $PORT, default 3000)
#   worker: npm run worker       (background jobs and schedules)
# Build: docker build -t setu .

FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS build
WORKDIR /app
COPY . .
ARG NEXT_PUBLIC_WHATSAPP_NUMBER=""
ARG NEXT_PUBLIC_SENTRY_DSN=""
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_WHATSAPP_NUMBER=$NEXT_PUBLIC_WHATSAPP_NUMBER NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN
# Prisma's config wants DATABASE_URL even to generate; nothing connects during the build.
ARG DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build
# Node's default heap is not enough for this build any more; without a limit of
# its own it OOMs on smaller machines depending on how much memory is free.
ENV NODE_OPTIONS=--max-old-space-size=6144
RUN npx prisma generate && npm run build

FROM node:22-bookworm-slim AS run
WORKDIR /app
# Debian bookworm's postgresql-client is 15, and pg_dump 15 refuses to dump a
# 16 server ("aborting because of server version mismatch"), which silently
# broke every nightly backup. Take the client from the PostgreSQL project's own
# repository instead: 17 dumps 16 and 17 servers alike.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates curl \
  && install -d /usr/share/postgresql-common/pgdg \
  && curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc https://www.postgresql.org/media/keys/ACCC4CF8.asc \
  && echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt bookworm-pgdg main" > /etc/apt/sources.list.d/pgdg.list \
  && apt-get update && apt-get install -y --no-install-recommends postgresql-client-17 \
  && apt-get purge -y --auto-remove curl \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system setu && useradd --system --gid setu --home /app setu
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 STORAGE_DIR=/data/storage
# The worker runs TypeScript with tsx, and migrations need the Prisma CLI, so the full node_modules ships.
COPY --from=build --chown=setu:setu /app /app
RUN mkdir -p /data/storage /data/backups && chown -R setu:setu /data
USER setu
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["npm", "run", "start:prod"]
