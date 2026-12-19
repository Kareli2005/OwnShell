# Setup

## Requirements

A Linux server with systemd, such as Ubuntu 24.04, and a user that is not root and can use `sudo`. You need:

- Git, OpenSSL and `curl`
- Docker with the Compose plugin, and your user in the `docker` group. Docker runs only OwnShell's own web app and proxy; projects, terminals and the agent run on the server itself
- Node 22.18 or newer and npm, installed on the server itself because the terminal service runs there. Install it system-wide (for example in `/usr/bin`), not with nvm in your home folder, because every user who signs in runs it.
- Python 3 and the `acl` package (`setfacl`): workers check passwords with PAM through Python, and share their socket with the OwnShell service through an ACL
- Claude Code installed and signed in for each user who wants to use the agent (see below)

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
5. Installs the terminal service and the PAM file `/etc/pam.d/ownshell`, starts the service, and starts your own worker (see [Accounts and permissions](#accounts-and-permissions)).
6. Prints a one-time **setup code** while nobody has signed in yet. Keep it: you need it for the first sign-in.

It prints a note if other users can not read the OwnShell folder or run Node; fix that, or only your own account can join.

When it finishes it prints the address, `http://SERVER-IP:8080` or the next free port. Open it and sign in with your account on the server and the setup code. Nothing runs as root after the install.

Check that it is running:

```bash
docker compose ps
systemctl status ownshell-terminal-<name>
systemctl --user status ownshell-worker-<name>
```

## Accounts and permissions

You sign in with an account of the server: its username and password, checked by PAM. There are no separate OwnShell passwords; change yours with `passwd` on the server. There is no "remember me": a session ends after 2 hours without use.

**First sign-in.** The first account to sign in sets OwnShell up, but only with the setup code that `setup.sh` printed, and only if it is in the `sudo`, `admin` or `wheel` group. The code works once. To get a new one:

```bash
sudo docker compose exec -u dev app php artisan ownshell:setup-code
```

**Admins** are exactly the accounts in the `sudo`, `admin` or `wheel` group of the server, checked live: take an account out of the group and it loses its admin rights within seconds. OwnShell has no admin flag of its own. Admins must turn on two-factor login before they can use anything but their settings.

**Other accounts** have to be allowed by an admin on **Settings → Users**, and have to join (below). Root and accounts without a login shell can never sign in. Taking an account's access away ends its sessions.

**Joining.** Each person who wants to use OwnShell runs this once, as themselves and without `sudo`, in an SSH or console session:

```bash
sh /path/to/OwnShell/scripts/join.sh
```

It starts a worker for them, a systemd user service that runs under their own account. `sh scripts/join.sh --leave` removes it. Without a worker nobody can sign in as that account, and nobody, not even an admin, can start one for someone else.

Everything you do runs inside your own worker: files, git, terminals, the agent, and creating or removing project folders. You can only open and change what your account may open and change. To share a projects folder, put the people in a group that owns it. The projects folder made by the installer belongs to the group of the user who installed OwnShell.

| Part | Runs as | Does |
| --- | --- | --- |
| `ownshell-terminal-<name>` | the user who installed OwnShell | Takes requests from the app and the browser, and sends each account's work to that account's worker. Also shows server usage and applies the network settings. |
| `ownshell-worker-<name>` (user service) | each account | Checks that account's password with PAM, and does its files, git, terminals and agent. Listens only on `/run/ownshell/<name>/<account>.sock`, which only that account and the service can open. |

No process runs as root while OwnShell runs; `sudo` is needed only to install. The service trusts a worker only when its socket file belongs to the account it speaks for, so one account can not pose as another. Workers keep running after an update until their user runs `join.sh` again or restarts them with `systemctl --user restart ownshell-worker-<name>`. Turn on lingering (`sudo loginctl enable-linger <account>`) so that a worker survives its owner logging out and after a reboot.

Things to know:

- The user who installed OwnShell is in the `docker` group, which gives root on the server. The service runs as that user, so a break-in there is a break-in as root. Only install OwnShell with an account you would give root to.
- If PAM locks accounts after failed logins (`pam_faillock`), wrong passwords typed into OwnShell count too.
- Passwords travel from the web app to the service over the local Docker network, never outside the server.
- Docker environments are gone: they gave root. Projects live in folders on the server.

## Claude Code

The agent uses Claude Code from the server. Every user installs it and signs in with their own account on the server:

```bash
curl -fsSL https://claude.ai/install.sh | bash
claude
```

Follow the sign-in prompt. An admin picks the agent in the environment's settings.

## Domain and ports

Point the domain at the server, then set it on **Settings → Network**. There you can also choose the certificate (self-signed, your own or Let's Encrypt), change the ports and turn off access by port. A change that fails is undone.

Turn access by port off once the domain works: it is plain HTTP. If the domain stops working, set `OWNSHELL_BIND=0.0.0.0` in `.env` and run `docker compose up -d`.

To set the domain during install, run `sudo sh scripts/setup.sh your.domain`.

## Project domains

The **Domain** tab of the agent sends a domain to a port that the project's app listens on, through the shared proxy, with plain HTTP or a Let's Encrypt certificate. Point the domain at the server first, and make the app listen on `0.0.0.0`: the proxy reaches it from Docker through `host.docker.internal`. Only the account that set a domain, or an admin, can change it.

With UFW, `setup.sh` lets the proxy network reach ports 1024 to 65535 on the Docker host. Other incoming traffic stays blocked, so the app is reachable only through its domain. Installs from before project domains need `sudo sh scripts/setup.sh` once more.

## Several copies on one server

Clone the repository again and run the same command. Each copy gets its own containers, database, keys, service, port and folders:

| What | Where |
| --- | --- |
| Projects on the server | `/projects-<name>` |
| Server service | `ownshell-terminal-<name>` |
| Workers | `ownshell-worker-<name>` for each account |

The name comes from the domain, or is `ownshell`, `ownshell-2` and so on without one; set `OWNSHELL_INSTANCE` in `.env` before the first run to choose another. Copies share projects only when you pick the same folder in both. Deleting an environment erases its projects for every copy that uses the folder.

One shared Nginx (`/etc/ownshell/proxy`) listens on ports 80 and 443 and sends each domain to its own copy.

## Settings

Users, authentication (two-factor login, IP and location rules), network, features, account and appearance are all on the Settings page. Admins see all of it; everyone else sees authentication, account and appearance.

If you are locked out, remove the IP and location rules, or delete all accounts so that the next admin of the server to sign in sets OwnShell up again. It prints a new setup code:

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

Changes to `scripts/install-server-terminal.sh` or `docker/proxy/` still need `sudo sh scripts/setup.sh`. The script also restarts the worker of the user who owns the copy.

## Environments

An environment is a named folder on the server with projects in it; a new install has one, `/projects-<name>`. Admins add more on the Environments page. Anyone who can reach the folder with their own permissions sees its projects; creating, renaming and deleting projects needs write permission on the folder.

## Tests

```bash
cd terminal-sidecar
npm install
npm test
```
