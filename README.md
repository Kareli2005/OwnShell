# OwnShell

A self-hosted web workspace for development: projects, a terminal, a file editor, git and a coding agent, in the browser. You sign in with your own account on the server and work with the permissions that account has.

## Install

On a Linux server with systemd, as a user that is not root and can use `sudo`:

```bash
git clone <repository-url> OwnShell
cd OwnShell
sudo sh scripts/setup.sh
```

Keep the one-time setup code it prints, open the address it shows and sign in with your server account. Every other user then runs `sh scripts/join.sh` as themselves, and an admin allows them under Settings → Users.

Requirements, accounts and permissions, updates and the rest are in [docs/SETUP.md](docs/SETUP.md). How it fits together is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Released under the [MIT license](LICENSE).
