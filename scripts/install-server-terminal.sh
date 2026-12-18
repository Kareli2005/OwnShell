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

id -nG "$SUDO_USER" | grep -qw docker || echo "Note: $SUDO_USER is not in the docker group, so Docker environments will not work."

install -d -o "$SUDO_USER" -g "$(id -gn "$SUDO_USER")" "$projects"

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
After=network.target docker.service ownshell-login-$instance.service
Wants=ownshell-login-$instance.service

[Service]
User=$SUDO_USER
WorkingDirectory=$repo/terminal-sidecar
EnvironmentFile=$config
ExecStart=$node src/index.ts
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

helper=/usr/local/lib/ownshell/$instance
rm -rf "$helper"
install -d -m 755 "$helper/src" "$helper/bin"
install -m 644 "$repo/terminal-sidecar/src/login.ts" "$repo/terminal-sidecar/src/loginHelper.ts" "$repo/terminal-sidecar/src/users.ts" "$helper/src/"
install -m 644 "$repo/terminal-sidecar/bin/pam-check.py" "$helper/bin/"
printf '{ "type": "module" }\n' > "$helper/package.json"

if [ -f /etc/pam.d/common-auth ]; then
  printf '@include common-auth\n@include common-account\n' > /etc/pam.d/ownshell
else
  printf 'auth include system-auth\naccount include system-auth\n' > /etc/pam.d/ownshell
fi

cat > "/etc/systemd/system/ownshell-login-$instance.service" <<EOF
[Unit]
Description=OwnShell login ($instance)

[Service]
User=root
Environment=LOGIN_SOCKET=/run/ownshell/$instance/.login.sock OWNER_UID=$(id -u "$SUDO_USER") OWNSHELL_INSTANCE=$instance
ExecStart=$node $helper/src/login.ts
RuntimeDirectory=ownshell/$instance
RuntimeDirectoryMode=0755
RuntimeDirectoryPreserve=yes
Restart=always
RestartSec=5
PrivateTmp=yes
ProtectHome=read-only
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictAddressFamilies=AF_UNIX
NoNewPrivileges=yes

[Install]
WantedBy=multi-user.target
EOF

cat > "/etc/systemd/system/ownshell-worker-$instance@.socket" <<EOF
[Unit]
Description=OwnShell socket of %i ($instance)

[Socket]
ListenStream=/run/ownshell/$instance/%i.sock
SocketUser=$SUDO_USER
SocketMode=0600
DirectoryMode=0755
EOF

cat > "/etc/systemd/system/ownshell-worker-$instance@.service" <<EOF
[Unit]
Description=OwnShell work of %i ($instance)

[Service]
User=%i
WorkingDirectory=~
Environment=OWNSHELL_INSTANCE=$instance LANG=C.UTF-8
ExecStart=$node $repo/terminal-sidecar/src/worker.ts
ExecStopPost=+/bin/systemctl stop --no-block ownshell-worker-$instance@%i.socket
EOF

chmod 2775 "$projects"
readable() { [ "$(stat -L -c %A "$1" | cut -c"$2")" = "$3" ]; }
readable "$node" 10 x || echo "Note: other users can not run $node, so only $SUDO_USER can sign in."
readable "$repo/terminal-sidecar/src/worker.ts" 8 r || echo "Note: other users can not read $repo/terminal-sidecar, so only $SUDO_USER can sign in."
folder=$repo
while [ "$folder" != / ]; do
  readable "$folder" 10 x || echo "Note: other users can not open $folder, so only $SUDO_USER can sign in. Run: chmod o+x $folder"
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

systemctl daemon-reload
systemctl enable "ownshell-login-$instance" "$service"
systemctl restart "ownshell-login-$instance"
systemctl restart "$service"
