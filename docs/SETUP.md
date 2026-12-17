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

The projects folder, features, account and appearance are all on the Settings page. If you are locked out, this returns to the default username and password:

```bash
sudo docker compose exec -u dev app php artisan ownshell:reset-account
```

## Projects folder

Settings offers the default `/projects`, which is `src/projects` in OwnShell on the server, or a custom path. A custom path is a path inside the containers, so mount it in `compose.yaml` for both `app` and `terminal`. The default is `src/projects` inside OwnShell. After updating, run:

```bash
sudo docker compose exec -u dev app php artisan migrate --force
```

## Terminal sidecar

Docker runs it as the `terminal` service, reached through Nginx at `/terminal/ws`. Open a project to use its terminal.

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

## Server terminal

By default shells run in a container. To open them on the server itself, as your own user, install the service once (Node 22.18 or newer is needed on the server):

```bash
sudo sh scripts/install-server-terminal.sh
```

Then choose Server in Settings, under Terminal. No terminal opens while the password is still the default.
