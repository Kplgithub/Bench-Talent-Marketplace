#!/usr/bin/env bash
# Runs on the server after `git pull`. Works with PM2 (default) or Docker Compose (DEPLOY_MODE=docker).
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "${DEPLOY_MODE:-pm2}" = "docker" ]; then
  docker compose -f deploy/docker-compose.yml build
  docker compose -f deploy/docker-compose.yml run --rm api node dist/db/migrate.js
  docker compose -f deploy/docker-compose.yml up -d
  exit 0
fi

npm ci
npm run build
npm run migrate
npm run seed            # reference data only when SEED_DEMO=false; never duplicates
pm2 startOrReload deploy/ecosystem.config.cjs --update-env
pm2 save
