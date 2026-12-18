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
instance=$(value OWNSHELL_INSTANCE)
port=$(value TERMINAL_SIDECAR_PORT)
projects=$(value SERVER_PROJECTS_ROOT)
service=ownshell-terminal-$instance
config=/etc/ownshell/terminal-$instance.env
address=$(ip -4 -o addr show docker0 | awk '{print $4}' | cut -d/ -f1)

for name in "$secret" "$instance" "$port" "$projects"; do
  [ -n "$name" ] || { echo "Run scripts/setup.sh first."; exit 1; }
done
[ -d "$repo/terminal-sidecar/node_modules" ] || su "$SUDO_USER" -c "cd '$repo/terminal-sidecar' && npm ci"

command -v setfacl >/dev/null || { command -v apt-get >/dev/null && apt-get install -y acl; } || {
  echo "Install the acl package: workers need setfacl."
  exit 1
}
command -v python3 >/dev/null || { echo "Install Python 3: it checks passwords with PAM."; exit 1; }

install -d -o "$SUDO_USER" -g "$(id -gn "$SUDO_USER")" -m 2775 "$projects"

install -d -m 700 /etc/ownshell
(
  umask 077
  cat > "$config" <<EOF
TERMINAL_SIGNING_SECRET=$secret
TERMINAL_SIDECAR_HOST=$address
TERMINAL_SIDECAR_PORT=$port
OWNSHELL_INSTANCE=$instance
EOF
)

cat > "/etc/systemd/system/$service.service" <<EOF
[Unit]
Description=OwnShell server terminal ($instance)
After=network.target docker.service

[Service]
User=$SUDO_USER
WorkingDirectory=$repo/terminal-sidecar
EnvironmentFile=$config
ExecStart=$node src/index.ts
Restart=always
RestartSec=5
NoNewPrivileges=yes
PrivateTmp=yes
ProtectKernelModules=yes
ProtectKernelTunables=yes
ProtectControlGroups=yes

[Install]
WantedBy=multi-user.target
EOF

if [ -f /etc/pam.d/common-auth ]; then
  printf '@include common-auth\n@include common-account\n' > /etc/pam.d/ownshell
else
  printf 'auth include system-auth\naccount include system-auth\n' > /etc/pam.d/ownshell
fi

printf 'd /run/ownshell 0755 root root -\nd /run/ownshell/%s 1777 root root -\n' "$instance" > "/etc/tmpfiles.d/ownshell-$instance.conf"
systemd-tmpfiles --create "/etc/tmpfiles.d/ownshell-$instance.conf"

install -d -m 755 /usr/local/share/ownshell
cat > "/usr/local/share/ownshell/$instance.conf" <<EOF
OWNSHELL_INSTANCE=$instance
OWNSHELL_BROKER_USER=$SUDO_USER
OWNSHELL_RUNTIME_DIR=/run/ownshell/$instance
NODE=$node
REPO=$repo
EOF

readable() { [ "$(stat -L -c %A "$1" | cut -c"$2")" = "$3" ]; }
readable "$node" 10 x || echo "Note: other users can not run $node, so only $SUDO_USER can join."
folder=$repo
while [ "$folder" != / ]; do
  readable "$folder" 10 x || echo "Note: other users can not open $folder, so only $SUDO_USER can join. Run: chmod o+x $folder"
  folder=$(dirname "$folder")
done

if command -v ufw >/dev/null; then
  ufw allow from 172.16.0.0/12 to "$address" port "$port" proto tcp
fi

old=/etc/systemd/system/ownshell-terminal.service
if grep -qsx "WorkingDirectory=$repo/terminal-sidecar" "$old"; then
  systemctl disable --now ownshell-terminal
  rm -f "$old" /etc/ownshell/terminal.env
fi

if [ -f "/etc/systemd/system/ownshell-login-$instance.service" ]; then
  systemctl disable --now "ownshell-login-$instance" || true
  rm -f "/etc/systemd/system/ownshell-login-$instance.service" "/etc/systemd/system/ownshell-worker-$instance@.socket" "/etc/systemd/system/ownshell-worker-$instance@.service"
  rm -rf "/usr/local/lib/ownshell/$instance"
fi

systemctl daemon-reload
systemctl enable "$service"
systemctl restart "$service"
