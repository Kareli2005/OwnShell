# Setup

## Requirements

A Linux server with systemd, such as Ubuntu 24.04, and a user that is not root and can use `sudo`. You need:

- Git, OpenSSL and `curl`
- Docker with the Compose plugin, and your user in the `docker` group
- Node 22.18 or newer and npm, installed on the server itself because the terminal service runs there
- Claude Code installed and signed in, if you want to use the agent (see below)

Check them:

```bash
docker compose version
node --version
id -nG | grep -w docker
```

If your user is not in the `docker` group, run `sudo usermod -aG docker $USER`, then log out and back in.

## Install

Clone the repository as your own user and run the setup script with `sudo`:

```bash
git clone <repository-url> OwnShell
cd OwnShell
sudo sh scripts/setup.sh
```

Do not run it as root without `sudo`, and do not copy `.env` from another copy.

The script, in order:

1. Creates `.env` from `.env.example` and fills in the missing values: a signing secret, ports, the projects folder and the instance name.
2. Creates the shared Nginx proxy and a self-signed certificate.
3. Builds and starts the containers. The first start installs the PHP and Node packages, creates the app key and the SQLite database and runs the migrations, so it can take a few minutes.
4. Builds the frontend if `public/build` is missing.
5. Installs the terminal service (`ownshell-terminal-<name>`), which runs on the server under your user, and starts it.

When it finishes it prints the address, `http://SERVER-IP:8080` or the next free port. Open it and register the owner account.

Check that it is running:

```bash
docker compose ps
systemctl status ownshell-terminal-<name>
```

## Owner account

The first time you open OwnShell it asks you to register. Do it right after starting it: until an account exists, anyone who opens the site can register.

## Claude Code

The agent uses Claude Code from the server, or from a Docker environment if the project is in one. Install it and sign in as the user who ran the setup:

```bash
curl -fsSL https://claude.ai/install.sh | bash
claude
```

Follow the sign-in prompt, then pick the environment's agent in its settings.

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
