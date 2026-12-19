# Architecture

## Parts

| Part | Where | Role |
| --- | --- | --- |
| Web app | Docker (`app`, `nginx`) | Laravel 13 with Inertia, React and TypeScript. Sign-in, sessions, 2FA, settings, access rules. Keeps its data in SQLite. |
| Broker | `terminal-sidecar/`, systemd service `ownshell-terminal-<name>`, run as the install user | Receives signed RPC calls from Laravel and WebSockets from the browser. Handles server stats and network settings itself and forwards everything else to the right worker. |
| Worker | `terminal-sidecar/`, systemd user service `ownshell-worker-<name>`, one per account | Runs as the account: files, git, projects, shells and the coding agent. Also checks that account's password with PAM. |

No process runs as root while the app runs. See [SETUP.md](SETUP.md#accounts-and-permissions) for how accounts join and what each process may do.

## Sign-in

1. Laravel sends the username and password to the broker (`auth.verify`).
2. The broker passes them to that account's worker (`auth.check`), which checks them with `bin/pam-check.py` and the PAM service `/etc/pam.d/ownshell`, as itself.
3. The broker answers with the account's uid, gid and admin status from its own `getent` lookup. Admin means a live member of `sudo`, `admin` or `wheel`.
4. Laravel signs the user in if the account is allowed in the `users` table, or creates the first admin when the setup code matches.

## Requests

- Laravel signs each RPC call with an HMAC token (60 seconds) that names the account (`user` claim). Browser WebSockets use the same kind of token plus the project folder.
- Broker methods are anonymous (`auth.verify`, `account.get`), user (`system.stats`, `sites.*`) or admin (`network.*`, `users.list`). All other methods go to the worker of the account in the token.
- The broker connects to `/run/ownshell/<name>/<account>.sock` and trusts it only if the socket file belongs to that account's uid. The directory is sticky, so other accounts can not replace the file.
- A missing socket gives `409 NOT_RUNNING`: the account has not joined, or its worker stopped.

## Layout

- `app/`, `routes/`, `database/`: Laravel. `app/Services` holds the server calls (`ServerAgent`), accounts (`Accounts`, `SystemAuthenticator`, `SetupCode`), projects and the agent. Middleware `EnsureAccount`, `EnsureAdmin` and `RequireAdminTwoFactor` guard the routes.
- `resources/js/`: Inertia pages and components.
- `terminal-sidecar/src/`: `index.ts` (broker entry), `server.ts` (broker and worker servers), `worker.ts` (worker entry), `rpc.ts` (user methods), `workers.ts` (broker to worker calls), `users.ts` and `password.ts` (accounts and PAM), `proxy.ts`, `network.ts` and `sites.ts` (the shared Nginx proxy, the OwnShell domain and project domains), `agent*.ts`, `ptyManager.ts`, `uploads.ts`, `folders.ts`, `stats.ts`, `usage.ts`.
- `scripts/`: `setup.sh`, `install-server-terminal.sh`, `join.sh`, `deploy.sh`.
- `docker/`: app image, proxy and init.

## Tests

`php artisan test` (Pest, run with the host PHP) and `npm test` in `terminal-sidecar/` (`node --test`).
