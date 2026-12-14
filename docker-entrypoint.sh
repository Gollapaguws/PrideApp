#!/bin/sh
# Container entrypoint.
#
# 1. Wait for Postgres.
# 2. Push the Prisma schema.
# 3. Seed the categories, plans, countries and sample listings (idempotent upserts).
# 4. Start Next.js.
#
# This makes a fresh deploy need no manual steps. Set SKIP_DB_SETUP=1 to skip steps 1-3.
set -e

if [ "${SKIP_DB_SETUP:-0}" = "1" ]; then
  echo "[entrypoint] SKIP_DB_SETUP=1, going straight to the app"
  exec "$@"
fi

echo "[entrypoint] waiting for the database"
attempt=0
until npx prisma db execute --stdin --schema prisma/schema.prisma <<'SQL' >/dev/null 2>&1
SELECT 1;
SQL
do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 60 ]; then
    echo "[entrypoint] database did not answer after 60 tries, starting the app anyway"
    exec "$@"
  fi
  sleep 2
done
echo "[entrypoint] database is up"

echo "[entrypoint] pushing schema"
npx prisma db push --skip-generate

echo "[entrypoint] seeding"
node prisma/seed.js

echo "[entrypoint] starting the app"
exec "$@"
