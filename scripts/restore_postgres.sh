#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $# -ne 1 || ! -f "$1" ]]; then
  echo "Uso: RESTORE_DATABASE=nome_novo $0 arquivo.dump" >&2
  exit 2
fi
if [[ -z "${RESTORE_DATABASE:-}" ]]; then
  echo "Defina RESTORE_DATABASE com o nome de um banco vazio que ainda não existe." >&2
  exit 2
fi

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.production.yml}"
ENV_FILE="${ENV_FILE:-.env.production}"
compose=(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE")
if [[ -n "${COMPOSE_PROJECT_NAME:-}" ]]; then
  compose+=(-p "$COMPOSE_PROJECT_NAME")
fi

"${compose[@]}" exec -T \
  -e "RESTORE_DATABASE=$RESTORE_DATABASE" db \
  sh -ec 'createdb --username="$POSTGRES_USER" "$RESTORE_DATABASE"'

"${compose[@]}" exec -T \
  -e "RESTORE_DATABASE=$RESTORE_DATABASE" db \
  sh -ec 'pg_restore --exit-on-error --no-owner --username="$POSTGRES_USER" --dbname="$RESTORE_DATABASE"' \
  < "$1"

printf 'Restauração concluída no banco %s. Valide-o antes de promover para produção.\n' \
  "$RESTORE_DATABASE"
