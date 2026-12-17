#!/bin/sh
set -e
[ -d vendor ] || composer install
[ -d node_modules ] || npm ci
[ -f .env ] || cp .env.example .env
grep -q '^APP_KEY=.' .env || php artisan key:generate --force
touch database/database.sqlite
php artisan migrate --force
