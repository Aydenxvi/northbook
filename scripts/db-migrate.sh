#!/usr/bin/env bash
# Applies every prisma/migrations/*/migration.sql file, in order, to
# $DATABASE_URL. Each file is wrapped in a transaction and tracked in a
# _migrations table so re-running this script is a no-op for already-applied
# migrations.
set -euo pipefail

cd "$(dirname "$0")/.."

if [ -z "${DATABASE_URL:-}" ]; then
  if [ -f .env ]; then
    export "$(grep -E '^DATABASE_URL=' .env | xargs)"
  fi
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is not set (checked env and .env)" >&2
  exit 1
fi

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q <<'SQL'
CREATE TABLE IF NOT EXISTS "_migrations" (
  "name" TEXT PRIMARY KEY,
  "appliedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
SQL

for dir in prisma/migrations/*/; do
  name=$(basename "$dir")
  file="$dir/migration.sql"
  [ -f "$file" ] || continue

  already=$(psql "$DATABASE_URL" -t -A -c "SELECT 1 FROM \"_migrations\" WHERE name = '$name'")
  if [ "$already" = "1" ]; then
    echo "skip  $name (already applied)"
    continue
  fi

  echo "apply $name"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -1 \
    -c "$(cat "$file")" \
    -c "INSERT INTO \"_migrations\" (name) VALUES ('$name')"
done

echo "Migrations up to date."
