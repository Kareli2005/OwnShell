# **OwnShell — Self-Hosted Development Workspace**

Product concept, architecture, technical specification, and implementation plan

| Dimension | Specification |
| :---- | :---- |
| Product type | Single-owner or small-team self-hosted web development workspace |
| Primary user | Developer who wants to work with repositories and AI coding agents from a browser |
| Deployment | Developer's own Linux server; browser connects to that installation |
| Frontend / backend | Laravel (React Starter Kit: Inertia.js \+ React \+ TypeScript \+ Tailwind \+ Fortify) |
| Terminal | xterm.js in browser \+ lightweight Node.js sidecar running node-pty over authenticated WebSocket |
| AI agent | Claude Code, driven through the Claude Agent SDK from the sidecar and shown in a browser chat (agent mode) |
| Persistence | Project files on disk; settings, environments and the owner account in SQLite |
| Initial access model | One owner account created on first visit, with optional two-factor login and IP and location rules |
| Planning assumption | 3–4 hours of focused work daily; estimated 14-week build with contingency |
| Document status | Working plan, brought in line with the code on 2026-12-18 (see section 0) |

*Important note: This document describes a product and engineering plan, not a promise that every feature will fit the schedule. PTY lifecycle, reconnect behavior, filesystem security, and production deployment deserve extra testing.*

# **0\. Status (2026-12-18)**

The product has moved beyond the original plan in several ways. Sections 2 to 16 keep the original text; where it differs from the code, the notes in this section win.

## **Changes from the original plan**

| Plan said | What was built |
| :---- | :---- |
| Claude Code runs only as a CLI in a terminal; no custom chat UI (2.4, 7.2) | Agent mode: a chat page with history, model and effort selection, auto mode, permission cards, queued and editable messages, grouped steps and diffs, usage and context panels, and a Files tab. It runs on the Claude Agent SDK in the sidecar (`terminal-sidecar/src/agent*.ts`, `app/Services/CodingAgent.php`) |
| Attachments not planned | Images and files can be attached, pasted or dropped, stored in an uploads folder next to the projects, and previewed (images, CSV, Excel, Word, PDF, text) |
| One owner set in environment variables (5.2) | Sign-in with accounts of the server through PAM. Admins are the members of the sudo group, checked live, and need two-factor login; an admin allows other accounts. The first sign-in needs a one-time setup code. Files, git, terminals and the agent run in a per-user worker started by that user under their own account, so nothing runs as root after the install. IP and location rules, reset commands |
| One projects root (5.2) | Environments: named folders on the server, made by admins; the default is `/projects-<name>`. Docker environments were removed because Docker access equals root |
| Settings in a JSON file (5.1) | SQLite through Laravel; Settings page covers authentication, account, features, appearance and network (domain, ports, certificates) |
| Desktop and tablet only (2.4) | Phone, tablet and desktop layouts, and an installable PWA |
| Docs not planned | A Docs page in the sidebar |
| Systemd plus Caddy or Nginx (4.1) | Docker Compose (Nginx, PHP-FPM, Vite), a shared proxy for several copies on one server, a server service for the sidecar, `scripts/setup.sh` and `scripts/deploy.sh`, main deployed automatically |
| `ClaudeCliService`, `GitService`, `FilesystemService`, `Workspace.tsx` and similar (4.3) | `CodingAgent`, `ServerAgent`, `Environments`, `Projects`, `AccessRules`, `Settings`, `Features`, `OwnerAuthenticator`, `TerminalTokenService`; pages `agent`, `ide`, `projects`, `environments`, `dashboard`, `settings`, `docs`. File and git work runs in the sidecar (`files.ts`, `git.ts`) |
| Terminal as its own workspace pane (8.1) | The terminal mode was removed; a project opens in agent mode or in the IDE (file tree, Monaco, terminal). The terminal lives in the IDE |

## **Module status**

| Module | Status | Notes |
| :---- | :---- | :---- |
| Authentication | Done | Registration, login, two-factor, access rules, rate limits |
| Dashboard | Done | Server usage, project sizes, charts |
| Project Manager | Done | Environments and projects: create, rename, delete with typed confirmation, folder picker |
| File Explorer | Done | Tree, create, rename, delete, upload, binary and media preview |
| Code Editor | Done | Monaco, tabs, quick open, shortcuts, resizable panels |
| Terminal Service | Done | PTY sessions in the sidecar over signed-token WebSocket |
| Claude Code integration | Done, changed | Agent mode through the SDK instead of a CLI in a PTY |
| Git Integration | Mostly done | Status, stage, unstage, commit, branches, checkout, sync, log, changed lines. In the agent: branch menu and changed files |
| Configuration | Mostly done | Settings page exists; no audit log found |
| Context Manager | Not started | No inspector for `CLAUDE.md` or `.claude` found |

## **Roadmap status**

| Weeks | Status |
| :---- | :---- |
| 1 to 2 Foundation, authentication | Done |
| 3 to 5 Projects, files, editor | Done |
| 6 to 7 Sidecar and terminal | Done; reconnect behavior still needs a test |
| 8 Claude Code | Done through agent mode |
| 9 to 10 Git | Mostly done; `CLAUDE.md` surfacing not done |
| 11 UX polish | Partly done: resizable panes, shortcuts, quick open and phone layouts exist; no global command palette or client error boundaries found |
| 12 Security audit | Not done as a formal pass; path guard, signed tokens and access rules exist |
| 13 Operations | Mostly done through Docker, proxy and setup scripts; no backup script found, and the plan's systemd manifests are replaced by the Docker setup |
| 14 Release | Not done: clean Ubuntu validation, documentation for open source, beta |

## **Remaining work**

1. Add a Context Manager: show and edit `CLAUDE.md` and `.claude` for a project, in the IDE and in agent mode.
2. Add tests for the agent flow and the file and git controllers; add the planned Playwright tests (login, edit and save, terminal reconnect). There are only Pest feature tests, sidecar Vitest tests and `tests.yml` today.
3. Test PTY reattach after a dropped connection and after a reload without a duplicate process.
4. Run a security pass: traversal and symlinks on every file endpoint, origin checks on the sidecar sockets, non-root execution, upload limits.
5. Add a backup script and a settings or audit log.
6. Add a command palette and client error boundaries.
7. Validate a clean install on Ubuntu 24.04 with a non-root user and an HTTPS domain.
8. Decide on licensing and write the release documentation; extend the Docs page and `docs/SETUP.md` as features change.

# **1\. Executive Summary**

OwnShell is an open, self-hosted web workspace engineered to integrate project management, code editing, persistent terminal sessions, Git operations, and AI coding-agent workflows into a single interface. Running on a Linux machine directly owned or controlled by the user, all projects, source files, terminal processes, and agent sessions remain locally bounded.

*Product promise:* "Open your projects from anywhere, continue your development sessions, and manage the complete coding workflow from one self-hosted workspace."

## **Primary Product Principles**

* **Self-hosted by default:** The user retains full control over the host server, filesystem, API credentials, and execution runtime.  
* **Project-centric:** Projects serve as the primary organizing unit; terminals, editor instances, and agent sessions strictly belong to projects.  
* **Agent-friendly, not agent-locked:** Claude Code CLI provides the default experience, but underlying terminal session primitives support any CLI agent.  
* **No unnecessary account system:** Deployments start with a single, locally configured owner account managed via system environment variables.  
* **Transparent execution:** Clearly surface active working directories, user contexts, and background processes for every session.  
* **Secure defaults:** Enforce loopback binding by default, require authenticated WebSocket connections, restrict filesystem traversal, and provide explicit reverse-proxy hardening guidance.  
* **Incremental complexity:** Prioritize a resilient single-server experience before implementing multi-node fleets, teams, or managed cloud services.

# **2\. Users, Problems, and Product Positioning**

## **2.1 Target Users**

* **Independent Software Engineers:** Developers maintaining multiple concurrent codebases across disparate environments.  
* **AI-Assisted Developers:** Programmers using terminal-based coding agents (such as Claude Code) who require long-running, persistent agent execution detached from local client battery or connectivity.  
* **Self-Hosters & Homelabbers:** Technical users with always-on Linux machines, NAS appliances, or VPS instances who prefer self-contained browser workspaces.

## **2.2 Problems to Solve**

| Problem Statement | Solution Strategy | Priority |
| :---- | :---- | :---- |
| Projects and tools are scattered across local directories and terminal tabs | Unified dashboard tracking configured project roots, active states, and recent activity | Must |
| Terminal sessions disconnect or lose state when network drops or tabs close | Server-owned persistent PTY sessions with stateful detach/reconnect primitives | Must |
| Agent context and guidelines are fragmented across repos | Context center explicitly exposing workspace instructions (`CLAUDE.md`, `.claude`) | Should |
| Minor file changes require switching to local IDEs or heavy desktop setups | In-browser Monaco editor with multi-tab support, buffer synchronization, and safe writes | Must |
| Git status monitoring requires constant repetitive command-line checks | Integrated Git management panel for status inspection, diff viewing, staging, and commits | Should |
| Project environment setup is repetitive across host machines | Reusable project profiles, configuration recipes, and run-template management | Later |
| Managing multiple remote execution hosts becomes unwieldy | Multi-host management via centralized control plane | Later |

## **2.3 Positioning and Differentiation**

* **Project Context Center:** Explicit surfacing of agent configuration rules (such as `CLAUDE.md` and `.claude` hierarchies) alongside code files.  
* **Session Continuity:** Persistent pseudo-terminals managed by a server daemon survive client reconnects, browser crashes, and machine hops.  
* **Inspectable Setup Recipes:** Standard configuration definitions for project launching, eliminating vendor lock-in.  
* **Zero SaaS Dependencies:** Fully functional without third-party authentication brokers, cloud storage layers, or managed coordination nodes.

## **2.4 Explicit Anti-Scope for MVP**

* Multi-tenant software-as-a-service (SaaS) hosting models.  
* Direct LLM inference proxies. (Superseded: a browser chat for Claude Code is now built; see section 0.)  
* Multi-server orchestration or distributed cluster scheduling.  
* Third-party extension marketplaces or plugin dependency engines.  
* External enterprise relational databases (PostgreSQL/MySQL clustering).  
* Dedicated mobile applications (the web app works on phones and installs as a PWA).

# **3\. Product Scope and Feature Definition**

## **3.1 MVP Modules**

| Module | Scope & Capability Set | Tier |
| :---- | :---- | :---- |
| Authentication | Single-owner login managed via Laravel Fortify; session cookies, CSRF protection, environment configuration | P0 |
| Dashboard | Overview of active projects, long-running terminal sidecar processes, and system runtime health | P1 |
| Project Manager | Directory scanner for allowed roots, project initialization, metadata parsing, and quick-launch links | P0 |
| File Explorer | Virtualized directory tree, safe file system CRUD within project bounds, and file extension previewing | P0 |
| Code Editor | Monaco Editor integration, multi-tab layout, dirty state tracking, keyboard shortcuts, safe save buffers | P0 |
| Terminal Service | Real PTY handling via Node.js sidecar, session persistence, dynamic resizing, graceful process teardown | P0 |
| Claude Code CLI | Environment validation, path discovery, terminal launch profile, and interactive TTY support | P0 |
| Git Integration | Staging, unstaging, atomic commits, unified diff viewer, branch checkout, push/pull actions | P1 |
| Configuration | Project root management, terminal preferences, editor theming, and security audit logs | P1 |
| Context Manager | Dedicated inspectors for workspace agent instructions (`CLAUDE.md`, rules, environment context) | P1 |

## **3.2 Core User Journeys**

* **First Launch & Hardening:** The operator configures `.env`, deploys through systemd/Docker, logs in via the Fortify gate, and sets the root project path.  
* **Project Registration:** The system scans registered roots, identifies repository markers (`.git`), loads metadata, and adds the target to the workspace catalog.  
* **Agent Workflow Execution:** A user selects a project, starts a terminal, initializes Claude Code, inspects contextual guidelines via the side panel, and conducts review passes.  
* **Resilient Session Recovery:** A client experiences network failure during a long-running compile or agent task; upon page reload, the client reattaches to the ongoing PTY stream without duplicate process allocation.  
* **Review and Commit:** Code modifications made by the user or agent appear in the Git panel, where diffs are verified, staged, and committed through parameterized Git calls.

# **4\. Technical Architecture**

## **4.1 High-Level Architecture**

| Layer | Technology | Primary Responsibilities |
| :---- | :---- | :---- |
| Browser UI | Inertia.js \+ React \+ TypeScript \+ Tailwind CSS | State hydration, routing, workspace layouts, Monaco Editor, xterm.js rendering |
| Backend Core | Laravel (PHP) | Auth (Fortify), session lifecycle, path validation, Git service layer, JWT/signed token minting |
| Terminal Daemon | Node.js Sidecar \+ node-pty | OS-level PTY lifecycle, terminal process allocation, buffer management |
| Terminal Client | xterm.js | Terminal emulation, ANSI sequence processing, keyboard events, viewport resizing |
| Transport Layer | WebSocket (ws / Socket.IO) | Bidirectional streaming of raw PTY binary/text chunks with signed token handshakes |
| Editor Engine | Monaco Editor | Client-side syntax highlighting, file modification buffers, diff comparison |
| Source Control | Native Git CLI | Command execution via Symfony Process with strict parameter array sanitization |
| Persistence | Local JSON / SQLite | Workspace configuration, terminal window states, user preferences, Fortify sessions |
| Host Runtime | systemd \+ Caddy / Nginx | Process supervision, automated restarts, SSL termination, reverse proxying |

## **4.2 Service Boundaries and Security Rings**

* **Client Isolation:** The React/Inertia interface communicates exclusively with Laravel endpoints over standard HTTPS and the Node.js sidecar over authenticated WebSockets. Direct system shell invocation is disallowed.  
* **Backend Authority:** Laravel enforces all filesystem security boundaries, resolving canonical realpaths against approved project roots before returning paths to the client.  
* **Sidecar Responsibility:** The Node.js terminal daemon accepts connections only when accompanied by a short-lived signed cryptographic token issued by Laravel. The sidecar owns OS process handles (`node-pty`) and maintains scrollback buffers.

## **4.3 Repository Structure**

```
ownshell/
├── app/
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── Auth/
│   │   │   ├── DashboardController.php
│   │   │   ├── ProjectController.php
│   │   │   ├── FilesystemController.php
│   │   │   ├── GitController.php
│   │   │   ├── SettingsController.php
│   │   │   └── TerminalTokenController.php
│   │   └── Middleware/
│   └── Services/
│       ├── ProjectService.php
│       ├── FilesystemService.php
│       ├── GitService.php
│       ├── ClaudeCliService.php
│       └── TerminalTokenService.php
├── config/
│   └── ownshell.php
├── resources/
│   └── js/
│       ├── components/
│       ├── layouts/
│       ├── pages/
│       │   ├── Dashboard.tsx
│       │   ├── Projects.tsx
│       │   ├── Workspace.tsx
│       │   ├── Git.tsx
│       │   └── Settings.tsx
│       └── features/
│           ├── explorer/
│           ├── editor/
│           ├── terminal/
│           └── git/
├── routes/
│   └── web.php
├── terminal-sidecar/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts
│       ├── ptyManager.ts
│       └── tokenValidator.ts
├── docs/
├── .env.example
├── composer.json
└── package.json
```

# **5\. Data and Configuration Design**

## **5.1 Storage Architecture**

* **Source Files:** Retained directly on the host filesystem under configured project roots.  
* **Application Settings:** Stored within `storage/app/ownshell/settings.json`, structured with strict JSON schemas and atomic file swap writes (`rename()`).  
* **Session Metadata:** Stored in local SQLite or file-backed storage, including active terminal IDs, working directories, and tab layouts.

## **5.2 Core Environment Variables**

```
APP_NAME=OwnShell
APP_ENV=production
APP_KEY=base64:...
APP_URL=https://workspace.local

# Authentication (Single Owner)
AUTH_USERNAME=admin
AUTH_PASSWORD_HASH="$argon2id$v=19$m=65536,t=4,p=1$..."

# Workspace & Security
PROJECTS_ROOT=/home/developer/projects
DATA_DIR=/home/developer/.ownshell/data
ALLOWED_SYMLINKS=false

# Terminal Sidecar Communication
TERMINAL_SIDECAR_HOST=127.0.0.1
TERMINAL_SIDECAR_PORT=3001
TERMINAL_SIGNING_SECRET=generate_a_random_32_byte_secret_here
TERMINAL_SHELL=/bin/bash

# Toolchain Integrations
CLAUDE_CODE_PATH=/home/developer/.npm-global/bin/claude
```

# **6\. API and Realtime Contract**

## **6.1 Laravel REST & Inertia Endpoints**

* `POST /login` — Authenticate single owner via Fortify.  
* `POST /logout` — Invalidate current session.  
* `GET /api/health` — Host health, node-pty sidecar availability, and CLI detection.  
* `GET /api/projects` — List registered projects within allowed root.  
* `POST /api/projects` — Initialize or link a project folder.  
* `GET /api/projects/{id}/tree` — Retrieve virtualized directory tree.  
* `GET /api/projects/{id}/files?path={path}` — Read safe file content.  
* `PUT /api/projects/{id}/files` — Write updated file contents with write locks.  
* `GET /api/projects/{id}/git/status` — Parse repository working tree state.  
* `POST /api/projects/{id}/git/commit` — Create atomic commit.  
* `POST /api/terminal/token` — Mint short-lived, HMAC-signed token for sidecar connection.  
* `GET /api/settings` — Retrieve non-sensitive application settings.

## **6.2 Sidecar WebSocket Protocol**

All messages are exchanged in JSON over authenticated WebSockets. Handshake requires `?token={signed_jwt_or_hmac}`.

| Event Name | Direction | Payload Schema | Action Performed |
| :---- | :---- | :---- | :---- |
| `terminal:attach` | Client \-\> Server | `{ sessionId: string, cols: number, rows: number, cwd: string }` | Connects client to existing session or creates new PTY |
| `terminal:input` | Client \-\> Server | `{ sessionId: string, data: string }` | Sends raw keystroke strings/ANSI sequences into PTY stdin |
| `terminal:resize` | Client \-\> Server | `{ sessionId: string, cols: number, rows: number }` | Triggers OS `TIOCSWINSZ` ioctl resize call |
| `terminal:detach` | Client \-\> Server | `{ sessionId: string }` | Detaches socket without killing underlying PTY process |
| `terminal:output` | Server \-\> Client | `{ sessionId: string, data: string }` | Forwards stdout/stderr chunk from PTY |
| `terminal:state` | Server \-\> Client | `{ sessionId: string, status: "alive"|"exited", exitCode?: number }` | Updates client on process state transitions |
| `terminal:error` | Server \-\> Client | `{ sessionId: string, message: string }` | Transmits error details to client terminal |

# **7\. Terminal and AI-Agent Engineering**

## **7.1 PTY Lifecycle & Session Resilience**

* **Decoupled Process Ownership:** Terminal processes are spawned under the Node.js sidecar supervisor, running completely decoupled from web request lifecycles.  
* **Persistent Scrollback Buffers:** The sidecar maintains a ring buffer (default 5,000 lines) per terminal session to instantly hydrate browser clients reconnecting after network drops.  
* **Safe Eviction:** Idle PTY processes without active WebSockets remain alive for a configurable TTL (e.g., 24 hours) before issuing `SIGHUP` followed by `SIGKILL`.

## **7.2 Agent Integration (Claude Code)**

* **Execution Paradigm:** Rather than routing prompts through custom abstraction layers, Claude Code runs natively inside an authenticated PTY. This preserves full terminal interactivity (progress bars, terminal formatting, approvals, and diff outputs).  
* **Environment Injection:** Terminal sessions inherit a sanitised environment path, ensuring user-scoped tools (nvm, cargo, pyenv) are available.  
* **Agent Launcher Contract:** Future coding agents will implement a lightweight interface requiring only a binary discovery path, default execution flags, and working directory targets.

# **8\. Frontend UX and Screen Specification**

## **8.1 Layout Hierarchy**

```
+-------------------------------------------------------------------------+
| Top Bar: Project Selector | Breadcrumbs | Agent Status | Host Telemetry |
+--------------+-------------------------------------------+--------------+
| File Tree    | Monaco Editor (Tabs, Diffs, Buffers)      | Git Panel /  |
| - src/       |                                           | Context View |
| - app/       |                                           |              |
|              +-------------------------------------------+ (CLAUDE.md)  |
|              | Persistent Terminal Pane (xterm.js tabs)  |              |
|              | $ claude code                             |              |
+--------------+-------------------------------------------+--------------+
| Status Bar: Branch | Cursor Position | Terminal Connection | Memory Info|
+-------------------------------------------------------------------------+
```

## **8.2 Primary Screens**

* **Login Screen:** Clean, zero-distraction interface with rate-limited credential submission.  
* **Dashboard View:** Visualizes running services, sidecar metrics, and recent workspace activity cards.  
* **Unified Workspace View:** Persistent layout hosting the virtualized file tree, Monaco editor instances, collapsible Git panel, and lower docking terminal array.  
* **Context Center:** Split-pane viewer designed specifically for inspecting and updating agent execution prompts, project guidelines, and operational boundaries.

# **9\. Security, Privacy, and Reliability Requirements**

## **9.1 Threat Model and Mitigation**

| Risk Vector | Description | Engineered Mitigation |
| :---- | :---- | :---- |
| Path Traversal | Malicious inputs escaping project boundaries (`../../etc/passwd`) | Canonicalization via `realpath()`; boundary validation against `PROJECTS_ROOT` whitelist |
| Command Injection | Insecure terminal spawning or Git execution | Strict use of parameterized argument vectors in Symfony Process; no shell string evaluation |
| Session Hijacking | Interception of workspace and terminal sessions | SameSite=Lax, Secure, HttpOnly cookie policies; cryptographically signed short-lived WebSocket tokens |
| Privileged Escalation | Subversion of host machine permissions | Enforce running all OwnShell services under an unprivileged user group; prevent root execution |
| Socket Flooding | Denial-of-service via terminal buffer saturation | WebSocket frame size limits, backpressure monitoring, and client-side throttle buffers |

# **10\. Testing Strategy and Quality Gates**

## **10.1 Quality Gates**

* **Unit Testing (Pest PHP):** Validate all path resolution rules, symlink guards, token generation utilities, and Git argument transformers with complete branch coverage.  
* **Integration Testing (Laravel):** Test Fortify authentication boundaries, CSRF token validation, and filesystem API error conditions against temporary virtual file trees.  
* **Sidecar Testing (Vitest / Node.js):** Verify process spawning, WebSocket auth verification, stream chunking, and buffer memory bounds under simulated high-throughput TTY conditions.  
* **End-to-End Testing (Playwright):** Full user journeys: Login, workspace file editing, file saving, terminal command execution, and verification of terminal output preservation across simulated network disconnects.

# **11\. Detailed Implementation Roadmap**

## **14-Week Engineering Plan (Assuming 3–4 Hours/Day)**

| Week | Target Focus | Deliverables & Verification Points |
| :---- | :---- | :---- |
| Week 1 | Foundation & Toolchain | Laravel React Starter Kit baseline, TypeScript setup, Tailwind styles, sidecar skeleton, `.env.example`, CI pipeline |
| Week 2 | Authentication & Layout | Fortify owner authentication, rate-limiting, persistent Inertia shell layout, theme state management |
| Week 3 | Project Workspace Layer | Canonical root resolution, project scanning, dynamic registration, atomic JSON metadata store |
| Week 4 | File Engine & API | Safe filesystem traversal, virtualized tree explorer, secure read/write/delete handlers, MIME-type guards |
| Week 5 | Monaco Editor Core | Editor mounts, tab managers, dirty-state indicators, disk synchronization, race-condition handling |
| Week 6 | PTY Sidecar Daemon | Node.js process supervisor, `node-pty` integration, short-lived signed token handshake validation |
| Week 7 | Terminal Interface | `xterm.js` integration, WebSocket multiplexing, dynamic geometry resizing, clean PTY reconnect without duplicate processes |
| Week 8 | Claude Code Integration | Runtime detection, health reporting, interactive terminal launch sequences, context binding |
| Week 9 | Git Integration: Core | Index inspection, diff rendering engine, staging/unstaging APIs, atomic commit workflows via Symfony Process |
| Week 10 | Git Integration: Advanced | Branch creation, switching, remote fetch/pull/push operations, and `CLAUDE.md` context surfacing |
| Week 11 | UX Polish & Resiliency | Resizable workspace panes, command palette, global key bindings, client error boundaries |
| Week 12 | Security Audit & Hardening | Formal penetration testing for traversal vulnerabilities, origin checks, permission scoping, non-root user verification |
| Week 13 | Operations & Deployment | Production systemd service manifests, Caddy/Nginx reverse proxy configurations, backup script definitions |
| Week 14 | Candidate Testing & Release | Clean Linux VPS provisioning validation, final bug burndown, open-source documentation, private beta onboarding |

# **12\. MVP Acceptance Checklist**

Checked items have matching code; none has been verified by an end-to-end test yet.


- [ ] Clean deployment completes on a bare Ubuntu 24.04 LTS instance with non-root privileges.  
- [ ] All environment variables are validated at boot with informative configuration failures.  
- [x] Owner login protects all API routes and UI views. (Changed: the account is created on first visit, not from environment variables.)  
- [ ] Browsing, reading, and writing files outside the designated `PROJECTS_ROOT` is strictly prevented.  
- [x] Monaco editor successfully loads files, renders accurate syntax trees, tracks edits, and commits changes cleanly to disk.  
- [x] Terminal sidecar reliably spawns shells via `node-pty`, handling ANSI color codes and keyboard inputs without character loss.  
- [ ] Dropping WebSocket connections or reloading the browser reattaches to existing PTY sessions without spawning duplicate processes.  
- [x] Claude Code works on a project from agent mode. (Changed: it no longer runs in the terminal pane.)  
- [x] Git panel accurately surfaces modified files, shows readable diffs, and executes commits using safe argument vectors.  
- [ ] Production setup runs under an unprivileged user supervised by systemd behind an HTTPS reverse proxy.

# **13\. Release, Licensing, and Business Strategy**

* **Development Phase:** Development remains in a private repository throughout the 14-week MVP window until core terminal safety and path traversal constraints pass external review.  
* **Licensing Path:** Open-source distribution under a permissive or source-available license (e.g., AGPLv3 or MIT/Apache 2.0 dual model).  
* **Future Commercial Extensions:**  
  * Multi-server management from a single client interface.  
  * Encrypted backup synchronization and project snapshotting.  
  * Shared collaboration rooms with paired multi-user terminal access.  
  * Turnkey appliance builds and enterprise identity integration (OIDC/SAML).

# **14\. Risks and Mitigations**

| Risk Description | Severity | Impact Surface | Mitigation Strategy |
| :---- | :---- | :---- | :---- |
| Overlapping IDE landscape (VS Code Server / code-server) | Medium | Market adoption | Focus specifically on integrated AI-agent terminal persistence, transparent configuration, and low-overhead Laravel hosting |
| Scope expansion beyond MVP core | High | Delivery timeline | Strictly adhere to the 14-week schedule; defer multi-user capabilities, custom chat LLM interfaces, and plugin architectures |
| Duplicate PTY allocation on client reloads | High | Host resource exhaustion | Centralize PTY lifecycle management in the sidecar daemon using stable session UUIDs; reattach streams without re-spawning processes |
| Host filesystem escapes via symlinks | Critical | Host system security | Enforce strict `realpath()` verification against allowed base roots; resolve and reject out-of-bounds target links by default |
| Uncontrolled daemon crashes terminating work | Medium | Developer data loss | Isolate PTY processes inside a resilient Node.js sidecar supervisor with systemd automatic restart policies |
| Upstream Claude Code CLI breaking changes | Medium | Agent execution | Treat the agent as an unmanaged terminal CLI process running inside a standard TTY, avoiding fragile internal API dependencies |

# **15\. Suggested Development Workflow**

* Adopt a vertical-slice engineering model: implement the backend service, API route, and UI surface together for each functional block.  
* Write automated Pest tests alongside every backend service to prevent regression in path resolving, Git processing, and token verification.  
* Test all sidecar terminal interactions directly across varying latency conditions and terminal sizes using automated mock stream inputs.

# **16\. Immediate Next Actions**

* **Done:** Steps 1 to 3 below are complete. The current next actions are the remaining work in section 0.
* **Step 1:** Initialize the monorepo using the Laravel React Starter Kit with TypeScript, Inertia.js, and Tailwind CSS.  
* **Step 2:** Construct the Node.js terminal sidecar skeleton with `node-pty` and authenticated WebSocket listeners.  
* **Step 3:** Implement the Proof of Concept: Validate that Laravel issues an authenticated signed token that enables an in-browser `xterm.js` instance to attach, send keystrokes, detach on page reload, and cleanly reattach to the identical host PTY session.

