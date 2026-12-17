#!/bin/sh
set -e

[ "$(id -u)" = 0 ] && [ -n "$SUDO_USER" ] && [ "$SUDO_USER" != root ] || {
  echo "Run with sudo from your own user: sudo sh scripts/install-server-terminal.sh"
  exit 1
}

repo=$(cd "$(dirname "$0")/.." && pwd)
node=$(command -v node)
value() { sed -n "s/^$1=//p" "$repo/.env" | tail -n 1; }
secret=$(value TERMINAL_SIGNING_SECRET)
domain=$(value DOMAIN)
address=$(ip -4 -o addr show docker0 | awk '{print $4}' | cut -d/ -f1)

[ -n "$secret" ] || { echo "Set TERMINAL_SIGNING_SECRET in .env first."; exit 1; }
[ -d "$repo/terminal-sidecar/node_modules" ] || su "$SUDO_USER" -c "cd '$repo/terminal-sidecar' && npm ci"

id -nG "$SUDO_USER" | grep -qw docker || echo "Note: $SUDO_USER is not in the docker group, so Docker environments will not work."

install -d -o "$SUDO_USER" -g "$(id -gn "$SUDO_USER")" /projects

install -d -m 700 /etc/ownshell
(
  umask 077
  cat > /etc/ownshell/terminal.env <<EOF
TERMINAL_SIGNING_SECRET=$secret
APP_URL=https://${domain:-dev.vendigo.ge}
TERMINAL_SIDECAR_HOST=$address
TERMINAL_SIDECAR_PORT=3002
EOF
)

cat > /etc/systemd/system/ownshell-terminal.service <<EOF
[Unit]
Description=OwnShell server terminal
After=network.target docker.service

[Service]
User=$SUDO_USER
WorkingDirectory=$repo/terminal-sidecar
EnvironmentFile=/etc/ownshell/terminal.env
ExecStart=$node src/index.ts
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

if command -v ufw >/dev/null; then
  ufw allow from 172.16.0.0/12 to "$address" port 3002 proto tcp
fi

systemctl daemon-reload
systemctl enable ownshell-terminal
systemctl restart ownshell-terminal
