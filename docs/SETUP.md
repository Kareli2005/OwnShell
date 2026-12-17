# Setup

## Owner account

```bash
sudo docker compose exec -u dev app php artisan ownshell:hash-password
```

Put the printed line and these values in `.env`:

```bash
AUTH_USERNAME=admin
AUTH_PASSWORD_HASH='...'
PROJECTS_ROOT=/var/www/dev   # optional: another folder you can pick in the app
TERMINAL_SIGNING_SECRET=   # openssl rand -hex 32
```

Then apply them:

```bash
sudo docker compose up -d
sudo docker compose restart nginx
```

## Settings

The projects folder, features, account and appearance are all on the Settings page. A username or password saved there replaces the one in `.env`. If you are locked out, this returns to `.env`:

```bash
sudo docker compose exec -u dev app php artisan ownshell:reset-account
```

## Projects folder

Choose a folder in Settings. The default is `src/projects` inside OwnShell. After updating, run:

```bash
sudo docker compose exec -u dev app php artisan migrate --force
```

## Terminal sidecar

Docker runs it as the `terminal` service, reached through Nginx at `/terminal/ws`. There is no terminal page yet.

```bash
sudo docker compose up -d --build
sudo docker compose restart nginx
```

To run its tests:

```bash
cd terminal-sidecar
npm install
npm test
```
