# Setup

## Owner account

The first migration creates the account `admin` with the password `12345678`. Change it on the Settings page as soon as you log in, especially on a public server.

## Environment

Put these values in `.env`:

```bash
TERMINAL_SIGNING_SECRET=   # openssl rand -hex 32
```

Then apply them:

```bash
sudo docker compose up -d
sudo docker compose restart nginx
```

## Settings

Features, account and appearance are all on the Settings page. If you are locked out, this returns to the default username and password:

```bash
sudo docker compose exec -u dev app php artisan ownshell:reset-account
```

## Server service

A small service runs on the server as your own user. It opens the terminals, manages the Docker environments and reads the project folders. It needs Node 22.18 or newer, and your user must be in the `docker` group. Install it once:

```bash
sudo sh scripts/install-server-terminal.sh
```

After updating OwnShell, run:

```bash
sudo docker compose exec -u dev app php artisan migrate --force
sudo systemctl restart ownshell-terminal
```

No terminal opens while the password is still the default.

## Environments

A new install has one environment: this server. Docker environments are added on the Environments page. Each one has its own projects folder on the server, shown as `/projects` inside its container. Changing that folder replaces the container, so anything installed inside it is lost; project files are kept.

## Tests

```bash
cd terminal-sidecar
npm install
npm test
```
