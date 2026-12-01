# Implementation progress

## Approved scope — 2026-11-18

Owner approved the personal-board MVP, one-day deadline, solo team, English UI,
and React + Java Servlets + JDBC + Supabase stack (teacher accepted).
Drag-and-drop is optional. No existing data must be preserved. The new clean
repository is the implementation destination; the previous project stays untouched.
Owner approved a straightforward responsive workspace with readable boards,
keyboard-usable controls, and no decorative animation or branding exercise.

## Documentation status review — 2026-11-19

The [task backlog](<TASKS.md#status-review--2026-11-19>) now records done, partial and pending tasks against their acceptance criteria. Core functionality and ordering are implemented and tested with isolated PostgreSQL and synthetic Auth; this is not live Supabase acceptance. Dashboard board search, visual polish and card drag-and-drop have since been added. Drag uses the existing move API and retains non-drag controls. Board card-title, priority and due-date filtering are not recorded as complete.

The latest recorded frontend verification passed 52 unit tests and 20 mocked browser tests; the two real-CRUD browser cases were skipped locally. GitHub Actions [run 44359108555](https://github.com/Bakorz/kanban-java/actions/runs/44359108555) subsequently passed the full real CRUD and schema checks after commit `5ebab88`. These results do not verify real Supabase sign-in, mail, live grants or TLS. The production build has a large-chunk warning; the previously recorded full audit has six high-severity development-tooling advisories, while the shipped-dependency audit passed.

**Owner update (2026-11-19):** The owner accepted the core local demo on their machine, deferring live password recovery.

**Auth update (2026-11-30):** The owner confirmed the live forgot/reset password check (AUTH-03), closing the local demo deferral. Google sign-in (AUTH-04) is implemented using the existing Supabase PKCE client. The frontend build, 56 unit tests and 22 mocked desktop/mobile browser tests passed, including OAuth cancellation, retry, callback, board access and logout. The two real Java/PostgreSQL browser cases were not run in this suite. [Google provider setup and live acceptance](<LOCAL-DEMO.md#8-enable-and-verify-google-sign-in-auth-04>) remain open. No production promotion is implied.

The checkpoints below predate those updates.

## Foundation batch

- T01/T02: decisions recorded above; destination established.
- T05: frontend/backend layout and exclusions implemented; database draft in progress.
- T06: Java release 21, Tomcat 11.0.29 / Servlet 6.1; build JDK 26.0.2 and Maven 3.10.1.
  Node 24.22.3; exact frontend dependencies in the tracked lockfile.
- T07: public React route placeholders and a three-column preview; no fake login or persistence.
- T08: real Servlet WAR, lifecycle listener, public JSON liveness, deny-by-default API boundary.
- T09: unit/component/container/browser tests and credential-free CI added.
  Local verification: 34 frontend tests, 7 backend tests, frontend production build,
  6 mock-network browser checks, and 4 real-Java browser checks passed (2 mock-only
  error cases intentionally skipped in real-Java mode). Desktop/mobile screenshots
  inspected. PR #5 application CI and branch-flow checks passed for foundation
  commit `39d283d`, including JDK 21 execution. Later changes need their own CI run.
- Shipped frontend dependency audit: zero findings. Full tooling audit has six
  high development-only flags from upstream picomatch; no registry patch was
  available at verification time. See frontend README; do not describe this as a clean full audit.
- T11: schema and restricted-runtime-role SQL drafts written; isolated PostgreSQL
  verification passed, including constraints, nullable clearing, role grants,
  browser denial, deferred reorder, rollback, and cascades. Not applied to Supabase.

## Core implementation verification (in progress)

- Supabase SDK-only auth provider, guarded routes, login/registration/recovery,
  same-origin API client, board/card forms and keyboard move controls implemented.
- Java ES256 verifier, bounded JWKS transport/cache, strict JSON/routes, lazy JDBC pool,
  ownership predicates, CRUD, board locking, dense ordering, and rollback implemented.
- Local clean backend package passed 43 tests with zero skips, including actual
  PostgreSQL/HTTP CRUD as the restricted runtime role, two-user isolation,
  concurrency, mid-move rollback, and consistent snapshots.
- Browser-to-real-Java/PostgreSQL CRUD passed on desktop and mobile with synthetic
  Auth only. Reload, nullable clearing, movement and deletion were exercised.
- The test pool now uses `kanban_runtime` with the authoritative grants/RLS;
  migration/bootstrap/trigger DDL use a separate test-only administrator connection.
  The container readiness race was fixed by probing its published loopback JDBC
  endpoint with a bounded deadline. Restricted-role denial assertions pass.
- Paused checkpoint resumed. Synchronous account-switch race fixed by a monotonic
  auth-scope ref updated inside SDK callbacks before React renders; every API request
  captures its starting scope, and stale responses discard without refreshing,
  retrying, or signing out the current account. The saved-but-refresh-failed path
  closes committed editors/confirmations before reload and reports separately.
- Parent-verified after the fix: frontend **48 unit tests**, production build,
  shipped-dependency audit zero, **12 mocked browser tests**, and **2 real
  desktop/mobile browser CRUD runs** against Java + restricted-role PostgreSQL
  (synthetic Auth). Backend remains **43 tests**, zero skips. No temporary listeners
  or containers remained.
- Merged into `develop` through PR #5 (merge `0b5930c`); `main` remains untouched.
  Required remote checks passed: branch flow, isolated schema, and build/verify
  (backend 43 tests, frontend 48 unit tests, 12 browser tests, 2 real CRUD runs).
- **Remaining release gates:** owner saves confirmation-off, runs reviewed migrations,
  configures restricted runtime credentials privately, and verifies live Supabase
  sign-in, two-user privacy, TLS connectivity, persistence, and email recovery.
  See HANDOFF.md and LOCAL-DEMO.md. No deployment or `main` promotion has occurred.

These are local fixture-based results, not a completed live Supabase demo.
A health success checks Java liveness only, never database/auth readiness.

## Supabase development configuration

- Development project reference: `cfvutnxoayzewyqbooml`.
- Browser publishable key supplied by owner; not copied into tracked example files.
- Signing-key type: ECC P-256 (ES256). Public JWKS endpoint returned HTTP 200
  with ES256/P-256 verification keys after development access was authorized.
  This verifies key availability, not sign-in or database connectivity.
- Email confirmation: owner selected OFF for disposable development only.
  Public Auth settings now report `mailer_autoconfirm: true`, confirming the saved
  setting. Email/password provider and public signup are enabled. No live accounts
  were created by the agent.
- Owner authorizes Auth testing with disposable accounts and synthetic boards/cards
  in this development project after owner-run migrations/private runtime setup.
- Demo target: owner's computer; localhost frontend/auth callback URLs, not a public host.
- Agent has not executed live migrations, created roles, or performed live test data operations.
  No migration authority credentials will be placed in the app.
- Old exposed credentials: owner remediation status unconfirmed; never reused here.

## Earlier handoff gates (superseded by owner update)

1. Owner reviews and executes the SQL through the development Supabase SQL Editor.
2. Restricted runtime credentials configured privately, separately from migration authority.
3. Run authorized real-project Auth/data checks, including two-user privacy, persistence,
   TLS connectivity and email recovery. Isolated fixture tests have already passed.
4. Owner runs the local course demo and accepts the release; main promotion remains separate.

All implementation uses work branches → develop; main promotion and deployment
require separate owner approval. A pull request or passing health check is not a release.

## BOARD-04 — Shared boards

- The owner approved sharing with existing users by sharing ID. Editors can read
  the board and create, edit, move, or delete its cards; only the owner can change
  the board or manage access. There is no public link, email lookup, or real-time sync.
- The restricted JDBC integration verifies access and persistence for both roles,
  generic denials for non-members and removed editors, and revocation while card
  writes are queued on the board lock. Isolated schema/grants verification passed.
- Local verification: 45 Java tests, 53 React tests, and the frontend production
  build passed. Desktop and mobile Chromium exercised the sharing flow against
  real Java and disposable PostgreSQL using synthetic Auth identities.
- [Migration 003 and live acceptance](<LOCAL-DEMO.md#7-enable-and-verify-shared-boards-board-04>)
  are still pending on the hosted development project. No live data or settings changed.

## E02 — Card title search and priority filters

- On any board, type a partial title or select a priority. The filters combine and
  run on the already loaded cards. Titles match regardless of case; descriptions
  are not searched. **Clear filters** restores the full board in its saved order.
- Dragging and button-based movement are paused while filters are active. Adding,
  editing, and deleting remain available. There are no API or schema changes.
- Desktop and mobile Chromium fixtures verify that filtering and reset make no
  API calls, preserve column/card order, and distinguish empty results from empty
  columns. Reload starts with no active filters.

## E03 — Due-date filtering and board polish

- Use **Filter by due date** to show cards with a date, cards without a date, or
  cards due on a specific day listed on the board. It combines with title and
  priority; **Clear filters** resets all three without changing saved order.
- Cards display explicit priority text and a labeled date. The labels and date
  options show the saved calendar day, not a timestamp converted to local time.
- Desktop Chromium in Los Angeles and mobile Chromium in Apia verified exact
  matching, a leap day, and the date Apia skipped in 2011. The board was checked
  at desktop, tablet, and phone widths. No API or migration is needed.
