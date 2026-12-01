# Kanban Java

A personal Kanban application planned for a university Java web project.

**Stack:** React + Java Servlets + JDBC + Supabase PostgreSQL + Supabase Auth.

**Status:** Core implementation is under verification: Supabase SDK auth screens, Java JWT/JDBC infrastructure, board/card CRUD, and transactional movement. Local PostgreSQL and synthetic-token tests pass; real-project database/Auth/email acceptance is still pending. No deployment or production promotion has been performed. See [progress and approved scope](<docs/PROGRESS.md>).

## Documentation

- [Product requirements and architecture](<docs/PRD.md>) — MVP scope, flowcharts, ERD, API contract, and acceptance criteria.
- [Implementation backlog](<docs/TASKS.md>) — 37 core tasks and 3 optional enhancements with dependencies and completion checks.
- [Setup and credential handling](<docs/SETUP.md>) — public configuration, private environment settings, and access gates.
- [Local course demo guide](<docs/LOCAL-DEMO.md>) — owner-approved localhost setup, SQL steps, private launcher, and remaining acceptance checks.
- [Java API reference](<docs/API.md>) — routes, response envelopes, validation, ordering, and errors.
- [Course demo script](<docs/DEMO-SCRIPT.md>) — core walkthrough and Java concepts to explain.
- [Contribution and Git workflow](<CONTRIBUTING.md>) — branching, commits, and secret safety.

## Architecture

```text
React ── authentication ──> Supabase Auth
React ── JSON + access token ──> Java API on Tomcat
Java  ── token verification, board access checks, business rules
Java  ── JDBC ──> Supabase PostgreSQL
```

All board and card operations go through Java. Supabase Auth handles accounts and sessions; the application does not implement a second password system.

## Planned MVP

- Email/password registration, login, logout, and recovery.
- Personal boards with To Do, In Progress, and Done columns.
- Card creation, editing, deletion, priority, due dates, and movement.
- Persistent data, server-side ownership checks, and transactional ordering.
- Accessible non-drag controls; drag-and-drop is optional after core correctness.

## Board sharing

Owners can add existing users as editors by sharing ID. Editors can manage cards,
not board settings or access. Boards start private; saved card changes appear to
other authorized users after reload. See the [development setup and acceptance steps](<docs/LOCAL-DEMO.md#7-enable-and-verify-shared-boards-board-04>).

## Repository layout

```text
kanban-java/
├── frontend/             React + Vite, component and browser tests
├── backend/              Maven WAR, Jakarta Servlets, embedded Tomcat tests
├── database/             Reviewed SQL and isolated database-test tooling
├── scripts/              Temporary real frontend-to-Java verification
├── docs/                 Requirements, setup, tasks, and progress
└── .github/workflows/    Branch policy and application CI
```

## Build and run the foundation

Prerequisites: Node **24.22.3**, npm **11**, JDK **21+**, Maven **3.9+**.
This host has JDK 26.0.2 and Maven 3.10.1; the WAR targets Java 21.

```bash
npm ci --prefix frontend
npm test --prefix frontend
npm run build --prefix frontend
mvn -B -ntp -f backend/pom.xml verify
```

Run the Java API and frontend in separate terminals:

```bash
mvn -f backend/pom.xml -Pdev package exec:exec
npm run dev --prefix frontend
```

Open <http://localhost:5173/> on the machine running these commands. The public landing page is at `/`; `/preview` redirects to it.
Click **Check connection** to call the real Java health endpoint through Vite's
`/api` proxy. The dashboard/board routes require a real Supabase SDK session;
follow the local demo guide to configure Auth and the restricted runtime database. Both servers bind loopback only; stop them with Ctrl+C.
This does not deploy the app or change the agent GUI.

Browser and real-integration verification (ports 8080 and 5173 must be free):

```bash
cd frontend && npx playwright install chromium && cd ..
npm run test:e2e --prefix frontend
node scripts/verify-foundation.mjs
node scripts/verify-foundation.mjs --crud
```

The CRUD mode uses synthetic Auth only; board/card requests reach real Java and
an isolated PostgreSQL container. It verifies persistence after reload and
clearing/moving/deleting through the actual UI, not mocked application APIs.
Docker is required for the backend integration suite and CRUD browser mode.

On this sandboxed host, use `NPM_CONFIG_CACHE=/tmp/kanban-npm-cache`,
`PLAYWRIGHT_BROWSERS_PATH="$PWD/.tools/playwright"`, and
`MVN=/home/bakorz/.local/bin/mvn` for the integration script. Maven can use
`MAVEN_REPO_LOCAL="$PWD/backend/.m2"` for the integration script if its home cache is unavailable.
For direct Maven commands, add `-Dmaven.repo.local="$PWD/backend/.m2"` as a command argument.
See the [frontend guide](<frontend/README.md>) and [backend guide](<backend/README.md>).
The health endpoint is public liveness only. All other API routes require verified
Supabase JWTs and configured runtime data services; missing configuration stays
closed, and an unverified token never authorizes application access.

## Security

- Do not commit real environment files, database passwords, tokens, private keys, or database dumps.
- Only Supabase browser-safe publishable configuration belongs in the React build.
- Runtime DB credentials and migration credentials must be separate and configured privately.
- Existing credentials exposed by a previous project must be rotated before reuse.
- This repository starts with clean history; no source, binaries, or history from the previous Spring Boot checkout is imported.

## Version control

Remote: <https://github.com/Bakorz/kanban-java>

Branch flow: **`feat/*` (or `fix/*`, `docs/*`, `chore/*`) → `develop` → `main`**.

- `develop` is the default integration branch and the source for development/staging deployments.
- `main` contains production-ready releases; only `develop` may be merged into it through a release pull request.
- Create work branches from an up-to-date `develop` and target `develop` in feature pull requests.
- Both long-lived branches require pull requests and the branch-flow check; direct/force pushes are blocked, including for administrators.
- Use merge commits for releases and preserve `develop` after promotion.

See the [contribution guide](<CONTRIBUTING.md>) for commands and policy details. Deployment automation and hosting are not configured yet.

Do not run deployment commands or apply remote database migrations simply because a change has been committed. Those actions require separate environment-specific approval.
