#!/bin/sh
set -e

fail() { echo "$1"; exit 1; }

[ "$(id -u)" = 0 ] && [ -n "$SUDO_USER" ] && [ "$SUDO_USER" != root ] \
  || fail "Run with sudo from your own user: sudo sh scripts/setup.sh [your.domain]"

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
  port=$1
  while ss -ltnH | grep -q ":$port " || grep -qsx "TERMINAL_SIDECAR_PORT=$port" /etc/ownshell/terminal*.env; do
    port=$((port + 1))
  done
  echo "$port"
}

shared=/var/lib/ownshell/proxy
domain=$(value DOMAIN)
[ -z "$1" ] || [ -z "$domain" ] || [ "$1" = "$domain" ] || fail "This copy already uses $domain. Change it on the Settings page."
domain=${domain:-$1}
[ -z "$domain" ] || echo "$domain" | grep -Eqx '[a-z0-9-]+(\.[a-z0-9-]+)+' || fail "Usage: sudo sh scripts/setup.sh [your.domain]"

taken() {
  file=/etc/systemd/system/ownshell-terminal-$1.service
  [ -f "$file" ] && ! grep -qx "WorkingDirectory=$repo/terminal-sidecar" "$file"
}
instance=$(value OWNSHELL_INSTANCE)
if [ -z "$instance" ]; then
  instance=$(echo "${domain:-ownshell}" | tr . -)
  number=2
  while [ -z "$domain" ] && taken "$instance"; do
    instance=ownshell-$number
    number=$((number + 1))
  done
fi
! taken "$instance" || fail "Another copy already uses the name $instance. If .env was copied from it, delete .env and run this again."

if [ -n "$domain" ]; then
  for other in /etc/ownshell/terminal*.env; do
    [ "$other" != "/etc/ownshell/terminal-$instance.env" ] && grep -qsx "APP_URL=https://$domain" "$other" || continue
    grep -qsx "WorkingDirectory=$repo/terminal-sidecar" "/etc/systemd/system/ownshell-$(basename "$other" .env).service" \
      || fail "Another copy already uses $domain."
  done
  for other in "$shared"/sites/*.conf; do
    [ "$other" != "$shared/sites/$instance.conf" ] && grep -qsF "server_name $domain;" "$other" || continue
    fail "Another copy already uses $domain."
  done
fi

default DOMAIN "$domain"
default OWNSHELL_INSTANCE "$instance"
default TERMINAL_SIDECAR_PORT "$(free_port 3002)"
default OWNSHELL_PORT "$(free_port 8080)"
if [ -n "$domain" ]; then
  default OWNSHELL_BIND 127.0.0.1
else
  default OWNSHELL_BIND 0.0.0.0
fi
default SERVER_PROJECTS_ROOT "/projects-$instance"
default TERMINAL_SIGNING_SECRET "$(openssl rand -hex 32)"
default HOST_UID "$(id -u "$SUDO_USER")"
default HOST_GID "$(id -g "$SUDO_USER")"

docker network inspect ownshell-proxy >/dev/null 2>&1 || docker network create ownshell-proxy
if command -v ufw >/dev/null; then
  subnet=$(docker network inspect ownshell-proxy -f '{{range .IPAM.Config}}{{.Subnet}}{{end}}')
  gateway=$(docker network inspect bridge -f '{{range .IPAM.Config}}{{.Gateway}}{{end}}')
  ufw allow from "$subnet" to "$gateway" port 1024:65535 proto tcp comment 'OwnShell project domains' >/dev/null
fi
install -d -m 700 /etc/ownshell
install -d /var/lib/ownshell
for folder in "$shared" "$shared/sites" "$shared/certs" "$shared/acme" "$shared/letsencrypt"; do
  install -d -m 2775 -o "$SUDO_USER" -g docker "$folder"
done
old=/etc/ownshell/proxy/certs
[ -f "$shared/certs/cert.pem" ] || [ ! -f "$old/cert.pem" ] || cp "$old/cert.pem" "$old/key.pem" "$shared/certs/"
[ -f "$shared/certs/cert.pem" ] || openssl req -x509 -nodes -newkey rsa:2048 -days 3650 -subj "/CN=ownshell" \
  -keyout "$shared/certs/key.pem" -out "$shared/certs/cert.pem" 2>/dev/null
cat docker/proxy/nginx.conf > "$shared/nginx.conf"
cat docker/proxy/compose.yaml > "$shared/compose.yaml"
[ -f "$shared/.env" ] || printf 'HTTP_PORT=80\nHTTPS_PORT=443\n' > "$shared/.env"
chown "$SUDO_USER":docker "$shared/nginx.conf" "$shared/compose.yaml" "$shared/.env" "$shared/certs/"*.pem
chmod 664 "$shared/nginx.conf" "$shared/compose.yaml" "$shared/.env"

docker compose up -d --build
[ -d public/build ] || docker compose exec -T -u dev app npm run build
sh scripts/install-server-terminal.sh

runuser -u "$SUDO_USER" -- env XDG_RUNTIME_DIR="/run/user/$(id -u "$SUDO_USER")" sh scripts/join.sh \
  || echo "Start your own worker later, as yourself and without sudo: sh scripts/join.sh"
docker compose exec -T -u dev app php artisan ownshell:setup-code --if-needed

if [ -n "$domain" ]; then
  docker compose -f "$shared/compose.yaml" up -d
  docker compose -f "$shared/compose.yaml" exec -T nginx nginx -s reload
  echo "OwnShell is running at https://$domain"
fi
if [ "$(value OWNSHELL_BIND)" = 0.0.0.0 ]; then
  address=$(ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p')
  echo "OwnShell is running at http://${address:-SERVER-IP}:$(value OWNSHELL_PORT)"
  echo "If the server is behind NAT, use its public IP. Sign in right away to set OwnShell up."
fi
