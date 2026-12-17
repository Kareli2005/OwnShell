#!/bin/sh
set -e
[ -d vendor ] || composer install
[ -d node_modules ] || npm ci
[ -f .env ] || cp .env.example .env
grep -q '^APP_KEY=.' .env || php artisan key:generate --force
touch database/database.sqlite
mkdir -p storage/app/projects
php artisan migrate --force
[ -f docker/certs/cert.pem ] || openssl req -x509 -nodes -newkey rsa:2048 -days 825 \
  -subj "/CN=$DOMAIN" -addext "subjectAltName=DNS:$DOMAIN" \
  -keyout docker/certs/key.pem -out docker/certs/cert.pem
