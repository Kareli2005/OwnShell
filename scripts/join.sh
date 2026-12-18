#!/bin/sh
set -e

fail() { echo "$1"; exit 1; }

[ "$(id -u)" != 0 ] || fail "Run this as your own user, without sudo: sh scripts/join.sh"

repo=$(cd "$(dirname "$0")/.." && pwd)
config=
for file in /usr/local/share/ownshell/*.conf; do
  [ -f "$file" ] && grep -qx "REPO=$repo" "$file" && config=$file
done
[ -n "$config" ] || fail "OwnShell is not installed for this folder. An admin has to run: sudo sh scripts/setup.sh"

value() { sed -n "s/^$1=//p" "$config" | tail -n 1; }
instance=$(value OWNSHELL_INSTANCE)
unit=ownshell-worker-$instance
folder=$HOME/.config/systemd/user

if [ "$1" = "--leave" ]; then
  systemctl --user disable --now "$unit" 2>/dev/null || true
  rm -f "$folder/$unit.service"
  systemctl --user daemon-reload
  echo "Your OwnShell worker is stopped and removed."
  exit 0
fi

command -v setfacl >/dev/null || fail "The acl package is missing. Ask an admin to install it."
systemctl --user show-environment >/dev/null 2>&1 || fail "There is no systemd session for you. Log in over SSH or at the console and run this again."
[ -r "$(value REPO)/terminal-sidecar/src/worker.ts" ] || fail "You can not read the OwnShell folder. Ask an admin."

mkdir -p "$folder"
cat > "$folder/$unit.service" <<EOF
[Unit]
Description=OwnShell worker ($instance)

[Service]
Environment=OWNSHELL_INSTANCE=$instance
Environment=OWNSHELL_RUNTIME_DIR=$(value OWNSHELL_RUNTIME_DIR)
Environment=OWNSHELL_BROKER_USER=$(value OWNSHELL_BROKER_USER)
Environment=SHELL=$(getent passwd "$(id -un)" | cut -d: -f7)
Environment=LANG=C.UTF-8
WorkingDirectory=%h
ExecStart=$(value NODE) $(value REPO)/terminal-sidecar/src/worker.ts
Restart=always
RestartSec=5

[Install]
WantedBy=default.target
EOF

systemctl --user daemon-reload
systemctl --user enable "$unit"
systemctl --user restart "$unit"

socket=$(value OWNSHELL_RUNTIME_DIR)/$(id -un).sock
for _ in 1 2 3 4 5 6 7 8 9 10; do
  [ -S "$socket" ] && break
  sleep 0.5
done
[ -S "$socket" ] || fail "The worker did not start. See: journalctl --user -u $unit"

loginctl enable-linger "$(id -un)" 2>/dev/null \
  || echo "Note: the worker stops when you log out, because lingering could not be turned on. An admin can run: sudo loginctl enable-linger $(id -un)"
echo "Your OwnShell worker is running. An admin can now allow your account on Settings, Users."
