# Setup

## Owner account

The first time you open OwnShell it asks you to register. Do it right after starting it: until an account exists, anyone who opens the site can register.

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

Authentication (two-factor login, IP and location rules), account, features and appearance are all on the Settings page.

If you are locked out, remove the IP and location rules, or delete the account and register again:

```bash
sudo docker compose exec -u dev app php artisan ownshell:reset-access
sudo docker compose exec -u dev app php artisan ownshell:reset-account
```

Nginx trusts Cloudflare to report the visitor's address. Behind another proxy, change the ranges in `docker/nginx.conf.template`.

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

## A second copy on the same server

Give the second checkout its own values in `.env`:

```bash
DOMAIN=dev.example.com
HTTP_PORT=8080
HTTPS_PORT=8443
APP_IMAGE=ownshell-devel
OWNSHELL_INSTANCE=dev
TERMINAL_SIDECAR_PORT=3003
SERVER_PROJECTS_ROOT=/projects-dev
```

Run `sudo docker compose up -d` and the server service installer from that checkout. Its service is named `ownshell-terminal-dev`. In Cloudflare, add an Origin Rule that sends the second hostname to port 8443.

## Environments

A new install has one environment: this server, with its projects in `/projects` (the installer above creates it). Docker environments are added on the Environments page. Each one has its own projects folder on the server, shown as `/projects` inside its container. Changing that folder replaces the container, so anything installed inside it is lost; project files are kept.

## Tests

```bash
cd terminal-sidecar
npm install
npm test
```
