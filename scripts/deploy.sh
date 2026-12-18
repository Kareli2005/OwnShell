#!/bin/sh
set -e

deploy() {
  cd "$(dirname "$0")/.."
  git fetch -q origin main
  target=$(git rev-parse origin/main)
  marker=$(git rev-parse --git-path ownshell-deployed)
  previous=$(cat "$marker" 2>/dev/null || true)
  [ "$previous" != "$target" ] || return 0

  echo "$(date -Is) Deploying $target"
  git merge -q --ff-only "$target"

  docker compose up -d --build
  docker compose exec -T -u dev app composer install --no-interaction
  docker compose exec -T -u dev app npm ci
  docker compose exec -T -u dev app php artisan migrate --force
  docker compose exec -T -u dev app npm run build
  docker compose restart app nginx

  if [ -z "$previous" ] || ! git diff --quiet "$previous" "$target" -- terminal-sidecar; then
    (cd terminal-sidecar && npm ci)
    service=ownshell-terminal-$(sed -n 's/^OWNSHELL_INSTANCE=//p' .env | tail -n 1)
    pid=$(systemctl show -p MainPID --value "$service")
    [ "${pid:-0}" = 0 ] || kill "$pid"
    XDG_RUNTIME_DIR=/run/user/$(id -u) systemctl --user try-restart "ownshell-worker-${service#ownshell-terminal-}" 2>/dev/null || true
  fi

  echo "$target" > "$marker"
  echo "$(date -Is) Done"
}

deploy
