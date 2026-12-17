# Setup

## Owner account

The first time you open OwnShell it asks you to register. Do it right after starting it: until an account exists, anyone who opens the site can register.

## Install

Clone the repository and run this inside it:

```bash
sudo sh scripts/setup.sh
```

It writes the missing values to `.env`, starts the app and installs the server service, then prints the address, `http://SERVER-IP:8080` or the next free port. It needs Docker and Node 22.18 or newer, and your user must be in the `docker` group.

## Domain and ports

Point the domain at the server, then set it on **Settings → Network**. There you can also choose the certificate (self-signed, your own or Let's Encrypt), change the ports and turn off access by port. A change that fails is undone.

Turn access by port off once the domain works: it is plain HTTP. If the domain stops working, set `OWNSHELL_BIND=0.0.0.0` in `.env` and run `docker compose up -d`.

To set the domain during install, run `sudo sh scripts/setup.sh your.domain`.

## Several copies on one server

Clone the repository again and run the same command. Each copy gets its own containers, database, keys, service, port and folders:

| What | Where |
| --- | --- |
| Projects on the server | `/projects-<name>` |
| Docker environments | `~/ownshell/<name>/<environment>` |
| Server service | `ownshell-terminal-<name>` |

The name comes from the domain, or is `ownshell`, `ownshell-2` and so on without one; set `OWNSHELL_INSTANCE` in `.env` before the first run to choose another. Copies share projects only when you pick the same folder in both. Deleting an environment erases its projects for every copy that uses the folder.

One shared Nginx (`/etc/ownshell/proxy`) listens on ports 80 and 443 and sends each domain to its own copy.

## Settings

Authentication (two-factor login, IP and location rules), account, features and appearance are all on the Settings page.

If you are locked out, remove the IP and location rules, or delete the account and register again:

```bash
sudo docker compose exec -u dev app php artisan ownshell:reset-access
sudo docker compose exec -u dev app php artisan ownshell:reset-account
```

Nginx trusts Cloudflare to report the visitor's address. Behind another proxy, change the ranges in `docker/proxy/nginx.conf`.

Some things need HTTPS and do not work over plain HTTP, such as the location rule.

## Updating

```bash
sudo sh scripts/setup.sh
sudo docker compose exec -u dev app npm run build
```

## Automatic updates

`scripts/deploy.sh` updates a copy that is on `main` whenever `origin/main` changes. Run it every minute from the crontab of the user who owns the copy:

```
* * * * * flock -n /tmp/ownshell-deploy.lock sh /path/to/OwnShell/scripts/deploy.sh >> $HOME/ownshell-deploy.log 2>&1
```

Changes to `scripts/install-server-terminal.sh` or `docker/proxy/` still need `sudo sh scripts/setup.sh`.

## Environments

A new install has one environment: this server, with its projects in `/projects-<name>`. Docker environments are added on the Environments page. Each one has its own projects folder on the server, shown as `/projects` inside its container. Changing that folder replaces the container, so anything installed inside it is lost; project files are kept.

## Tests

```bash
cd terminal-sidecar
npm install
npm test
```
