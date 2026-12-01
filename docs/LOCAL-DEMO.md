# Local course demo setup

Target approved by owner: own computer, English personal Kanban, development
Supabase project only. Owner chose email confirmation OFF for this disposable
project; public settings now report `mailer_autoconfirm: true`, confirming that
choice is saved. Confirmation OFF does not verify email ownership. Password
recovery still needs mail delivery.

**Current checkpoint (2026-11-30):** The owner confirmed the local demo and live password recovery on their machine. Google OAuth is implemented in the app; [development provider setup and live acceptance](<#8-enable-and-verify-google-sign-in-auth-04>) are pending. The core setup steps remain instructions for future checkouts.

## 1. Install tools

- Node 24.22.3 and npm 11.x.
- JDK 21 or later; the application targets Java 21.
- Maven 3.9+ (the implementation host uses 3.10.1).
- Python 3 for the private environment launcher (optional if your terminal/IDE
  injects environment variables by another trusted mechanism).

Clone the repository and check out the reviewed development branch. During
implementation PR #5 uses `feat/application-foundation`; the long-lived
integration target is `develop`, not production `main`.

## 2. Configure Supabase in the browser

In the development project dashboard:

- Email/password provider enabled; Confirm email OFF (owner's development choice).
- Site URL `http://localhost:5173`.
- Allowed redirect URLs:
  - `http://localhost:5173/auth/callback`
  - `http://localhost:5173/reset-password`
- `kanban` must NOT be in Data API Exposed schemas.
- Keep ECC P-256 signing keys; no signing secret is needed in Java.

Use `localhost` consistently. Mixing `127.0.0.1` and `localhost` creates different
browser storage origins and can break PKCE callback/recovery state.

Default Supabase mail delivery may be restricted to team addresses and a low
hourly limit. Disabling confirmation does not bypass recovery mail limits.
If needed, configure SMTP privately in the dashboard; do not put its password here.

## 3. Run reviewed development SQL

Use the Supabase SQL Editor as owner, in order:

1. `database/migrations/001_initial_schema.sql`
2. `database/migrations/002_runtime_role.sql`
3. `database/verify_configuration.sql` (read only)

Stop at the first error. Do not run the local test bootstrap on Supabase. Do not
rerun a committed migration or drop an existing schema/role to make it pass.
The runtime role is NOLOGIN until you provision login/password privately.

Expected checks: browser roles lack schema access; runtime role has limited app
DML, no schema CREATE/auth table reads; RLS is enabled on app tables; both migration
versions exist. Local tests cannot establish dashboard exposure settings.

## 4. Configure secrets only on your computer

Frontend: copy `frontend/.env.example` to `frontend/.env.local`. Set the project
URL and browser-safe publishable key already supplied by the owner. Set API base
to `/api`. All VITE variables are public; never add DB passwords or service-role keys.

Backend: copy `backend/.env.example` to `backend/.env` and restrict permissions:

```bash
chmod 600 backend/.env
```

Use a private local editor to fill the real restricted runtime account, database
endpoint copied from Supabase Connect, database password, and trusted CA path.
The JDBC URL must not contain a password. Use TLS certificate/hostname verification
(`sslmode=verify-full`). Do not use the administrative `postgres` account for the app.
Direct connections require supported networking; session pooler is an option for
IPv4-only networks. Copy the actual endpoint and custom-role pooler username;
do not guess it. Keep migration credentials out of the runtime configuration.

The backend deliberately accepts only this shape (no extra parameters):

```text
JDBC_URL=jdbc:postgresql://HOST:PORT/postgres?sslmode=verify-full
```

Remove `pgbouncer=true`, `connection_limit`, or other options from a copied pooler
string. For a custom role through the shared session pooler, the username is
normally `kanban_runtime.<project-ref>`; confirm it in the dashboard rather than
inferring it. `DB_SSL_ROOT_CERT` is optional: set it to an absolute CA file if the
chosen endpoint is not trusted by the JVM's default trust store. Do not disable TLS.
If `DB_SSL_ROOT_CERT` is present, the file must be readable by the launcher and
must not be committed.

Public backend identity settings use the project Auth issuer and its public JWKS
URL. The expected audience is `authenticated`. Real JWTs are obtained through SDK
sign-in, never pasted manually into code or chat.

Private files are ignored by Git, not encrypted. Do not upload them or echo their
contents. The launcher refuses broad Unix file permissions and never evaluates
shell commands from the file. Validate syntax without printing values:

```bash
python3 scripts/run-backend.py --check
```

## 5. Build and run (after full implementation verification)

```bash
npm ci --prefix frontend
npm test --prefix frontend
npm run build --prefix frontend
mvn -B -ntp -f backend/pom.xml verify
```

Terminal 1 (private environment injected into Tomcat by launcher):

```bash
python3 scripts/run-backend.py
```

Terminal 2:

```bash
npm run dev --prefix frontend
```

Open `http://localhost:5173`. Both servers bind loopback and stop with Ctrl+C.
There is no public deployment. Vite is a development server, not a production host.

## 6. Acceptance/demo checklist — owner report, 2026-11-19

- [x] Register/sign in with a disposable account; confirmation-off returns the right state.
- [x] Create a board; see exactly three columns; reload and reopen the same board.
- [x] Create/edit a card, clear description/due date, move it between columns and up/down.
- [x] Delete a card then append another; positions remain dense.
- [x] Log out, sign in as a second account; first user's boards are absent and direct
  requests for their IDs are denied with generic 404.
- [x] **AUTH-03:** [live password recovery](<#7-verify-live-password-recovery-auth-03>) confirmed by the owner on 2026-11-30.
- [x] Verify keyboard navigation/mobile layout and display of a network failure.
- [x] Stop/restart Java; data still loads from the development database.
- Record any unverified flow honestly; a health check is only liveness, not acceptance.

Production promotion is a separate develop-to-main pull request after owner
acceptance. No deployment or production promotion is implied by this local guide.

## 7. Verify live password recovery (AUTH-03)

Use the development Supabase project already configured in the frontend. No database migrations, Java changes, or service-role key are needed for this check.

1. In [Supabase Auth → URL Configuration](https://supabase.com/dashboard/project/_/auth/url-configuration), verify the development Site URL is `http://localhost:5173` and add the exact redirect `http://localhost:5173/reset-password` if missing. Keep the existing `/auth/callback` entry. If your demo uses another origin, allow its exact `/reset-password` URL and use that origin for the whole test.
2. In [Auth → Email Templates](https://supabase.com/dashboard/project/_/auth/templates), leave the default **Reset password** template in place, or check that the link in a customized template uses `{{ .ConfirmationURL }}`. A bare link to `/reset-password` is not a recovery link. There is no need to change the email-confirmation setting for this test.
3. Choose a disposable email/password account with an inbox you control. With [Supabase's default sender](https://supabase.com/docs/guides/auth/auth-smtp), the inbox address must be on the project's organization team, and sending is currently limited to two Auth emails per hour per project. For a non-team test address, use [custom SMTP](https://supabase.com/dashboard/project/_/auth/smtp); configure the verified sender and SMTP credentials privately in Supabase and disable link tracking at the email provider.
4. Start the app on your machine, sign out, and open `http://localhost:5173/forgot-password`. Submit the test account email once. Check inbox and spam. Open the newest recovery email link on the **same machine, browser profile and app origin** that requested it: the browser holds the PKCE verifier. Do not switch from `localhost` to `127.0.0.1` or use an in-app browser on your phone. Do not refresh the reset page before submitting; if you already consumed the link and lost the form, request a fresh one.
5. On **Choose a new Kanban password**, set a different password. After the success message, return to your boards and sign out. Verify the old password fails and the new one signs in to the same account.

If no email arrives, the app's neutral message does not confirm delivery. Check the project's Auth logs and SMTP delivery logs (if applicable) for recipient restrictions, rate limits, or provider errors before resending. If the link lands on the home page, recheck the exact redirect allowlist. If it expires immediately, check for email link scanning or rewriting and retry with a fresh link. Record only which step passed or failed and a sanitized error code; never share the reset link, credentials, or raw Auth logs.

## 8. Enable and verify Google sign-in (AUTH-04)

Use the existing hosted development Supabase project and the same localhost origin. There are two distinct redirect addresses: **Google returns to Supabase**, then **Supabase returns to Kanban**.

1. In [Supabase Auth → Providers → Google](https://supabase.com/dashboard/project/_/auth/providers?provider=Google), copy the displayed **Callback URL** (`https://<project-ref>.supabase.co/auth/v1/callback` for a standard hosted project).
2. In [Google Auth Platform](https://console.cloud.google.com/auth/overview), configure Branding and Audience. For an external app in Testing, add your Google test account under **Audience → Test users**. In **Data Access**, use only `openid`, `userinfo.email`, and `userinfo.profile`.
3. In **Clients**, create a **Web application** OAuth client. Add `http://localhost:5173` as the authorized JavaScript origin and the **Supabase callback from step 1** as the authorized redirect URI. Do not enter Kanban's `/auth/callback` as Google's redirect URI.
4. Back in Supabase, enable **Google** and save the OAuth **Client ID** and **Client Secret** there. Leave nonce validation enabled. Do not put the secret in a frontend environment variable, Java config, Git, or chat.
5. In [Supabase Auth → URL Configuration](https://supabase.com/dashboard/project/_/auth/url-configuration), confirm `http://localhost:5173/auth/callback` is allowed. Keep the `/reset-password` entry and keep email/password enabled. No SQL migration, new frontend environment variable, or Java change is required.
6. From the signed-out app, try **Sign in with Google**. If the provider offers a cancel option, cancel once and verify you can return to login and retry without being signed in. Complete sign-in, create a synthetic board, and log out. Sign in again with the same Google account and reopen that board. Separately verify email/password with a different disposable account. Supabase can link identities with the same verified email, so use different addresses when checking account isolation.

A Google `redirect_uri_mismatch` points to the callback in step 3. If Supabase returns you to the home page instead of the auth callback, check its redirect allowlist and the app's exact origin. See [Supabase's Google sign-in guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google). Share only a sanitized error code if a step fails.
