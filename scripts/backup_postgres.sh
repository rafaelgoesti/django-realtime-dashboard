#!/usr/bin/env bash
set -euo pipefail
umask 077

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.production.yml}"
ENV_FILE="${ENV_FILE:-.env.production}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
configured_retention=""
if [[ -f "$ENV_FILE" ]]; then
  configured_retention="$(sed -n 's/^BACKUP_RETENTION_DAYS=//p' "$ENV_FILE" | tail -n 1)"
fi
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-${configured_retention:-14}}"
if [[ ! "$BACKUP_RETENTION_DAYS" =~ ^[0-9]+$ ]]; then
  echo "BACKUP_RETENTION_DAYS precisa ser um número inteiro." >&2
  exit 2
fi

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
backup_file="$BACKUP_DIR/dashboard-$(date -u +%Y%m%dT%H%M%SZ).dump"
compose=(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE")
if [[ -n "${COMPOSE_PROJECT_NAME:-}" ]]; then
  compose+=(-p "$COMPOSE_PROJECT_NAME")
fi

"${compose[@]}" exec -T db \
  sh -ec 'pg_dump --format=custom --username="$POSTGRES_USER" --dbname="$POSTGRES_DB"' \
  > "$backup_file"

chmod 600 "$backup_file"
find "$BACKUP_DIR" -type f -name 'dashboard-*.dump' \
  -mtime "+$BACKUP_RETENTION_DAYS" -delete

printf 'Backup concluído: %s\n' "$backup_file"
