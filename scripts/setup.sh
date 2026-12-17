#!/bin/sh
set -e

fail() { echo "$1"; exit 1; }

[ "$(id -u)" = 0 ] && [ -n "$SUDO_USER" ] && [ "$SUDO_USER" != root ] \
  || fail "Run with sudo from your own user: sudo sh scripts/setup.sh your.domain"

repo=$(cd "$(dirname "$0")/.." && pwd)
cd "$repo"
group=$(id -gn "$SUDO_USER")
[ -f .env ] || install -m 600 -o "$SUDO_USER" -g "$group" .env.example .env

value() { sed -n "s/^$1=//p" .env | tail -n 1; }
default() {
  [ -z "$(value "$1")" ] || return 0
  sed -i "/^$1=/d" .env
  [ -z "$(tail -c 1 .env)" ] || echo >> .env
  echo "$1=$2" >> .env
}
free_port() {
  port=3002
  while ss -ltnH | grep -q ":$port " || grep -qsx "TERMINAL_SIDECAR_PORT=$port" /etc/ownshell/terminal*.env; do
    port=$((port + 1))
  done
  echo "$port"
}

domain=$(value DOMAIN)
[ -z "$1" ] || [ -z "$domain" ] || [ "$1" = "$domain" ] || fail "This copy already uses $domain. Change DOMAIN in .env first."
domain=${domain:-$1}
echo "$domain" | grep -Eqx '[a-z0-9-]+(\.[a-z0-9-]+)+' || fail "Usage: sudo sh scripts/setup.sh your.domain"
instance=$(value OWNSHELL_INSTANCE)
instance=${instance:-$(echo "$domain" | tr . -)}

service=/etc/systemd/system/ownshell-terminal-$instance.service
if [ -f "$service" ] && ! grep -qx "WorkingDirectory=$repo/terminal-sidecar" "$service"; then
  fail "Another copy already uses the name $instance. If .env was copied from it, delete .env and run this again."
fi
for other in /etc/ownshell/terminal*.env; do
  [ "$other" != "/etc/ownshell/terminal-$instance.env" ] && grep -qsx "APP_URL=https://$domain" "$other" || continue
  grep -qsx "WorkingDirectory=$repo/terminal-sidecar" "/etc/systemd/system/ownshell-$(basename "$other" .env).service" \
    || fail "Another copy already uses $domain."
done

default DOMAIN "$domain"
default OWNSHELL_INSTANCE "$instance"
default TERMINAL_SIDECAR_PORT "$(free_port)"
default SERVER_PROJECTS_ROOT "/projects-$instance"
default TERMINAL_SIGNING_SECRET "$(openssl rand -hex 32)"
default HOST_UID "$(id -u "$SUDO_USER")"
default HOST_GID "$(id -g "$SUDO_USER")"

docker network inspect ownshell-proxy >/dev/null 2>&1 || docker network create ownshell-proxy
proxy=/etc/ownshell/proxy
install -d -m 700 /etc/ownshell
install -d "$proxy" "$proxy/certs"
cat docker/proxy/nginx.conf > "$proxy/nginx.conf"
cat docker/proxy/compose.yaml > "$proxy/compose.yaml"
[ -f "$proxy/certs/cert.pem" ] || openssl req -x509 -nodes -newkey rsa:2048 -days 3650 -subj "/CN=ownshell" \
  -keyout "$proxy/certs/key.pem" -out "$proxy/certs/cert.pem" 2>/dev/null

docker compose up -d --build
[ -d public/build ] || docker compose exec -T -u dev app npm run build
sh scripts/install-server-terminal.sh

docker compose -f "$proxy/compose.yaml" up -d
docker compose -f "$proxy/compose.yaml" exec -T nginx nginx -s reload

echo "OwnShell is running at https://$domain"
