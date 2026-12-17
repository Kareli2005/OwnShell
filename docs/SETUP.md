# Setup

## Owner account

```bash
sudo docker compose exec -u dev app php artisan ownshell:hash-password
```

Put the printed line and these values in `.env`:

```bash
AUTH_USERNAME=admin
AUTH_PASSWORD_HASH='...'
PROJECTS_ROOT=/var/www/dev
TERMINAL_SIGNING_SECRET=   # openssl rand -hex 32
```

Then apply them:

```bash
sudo docker compose up -d
sudo docker compose restart nginx
```

## Terminal sidecar

Not connected to the web app yet.

```bash
cd terminal-sidecar
npm install
npm test
```
