# Atlas — Professional MVP, Authentication, and Workspaces

**Status:** private workspace access is enforced in middleware and protected server pages. Persistent SQLite signup/sign-in makes the full product usable locally without external credentials. Remote Supabase signup remains pending credential rotation and migration application.

## 1. Product decision

Atlas has two entrances because the audiences have different needs:

| Entrance | Audience | Authentication | Purpose |
|---|---|---|---|
| `/demo` | Hackathon judges and first-time visitors | None | Complete, deterministic, zero-setup incident journey |
| `/login` and `/signup` | Real operators and teams | Persistent local identity or Supabase email/password | Account creation and secure session management |
| `/app` | Authenticated operators | Required | Workspace, projects, engineering identity, and control-room entry |
| `/app/control-room` | Authenticated operators | Required | The operational Atlas experience inside a persistent workspace |

The guest path is not the final product and the authenticated path is not allowed to make judging fragile. Both use the same Atlas control-room capability. Removing `/demo` would make judges create and confirm an account before seeing the core innovation; removing `/app` would leave Atlas looking like a scripted prototype. The professional MVP keeps both.

## 2. Implemented experience

### Account lifecycle

- Email/password account creation with name, email, and password validation.
- Optional email confirmation through a PKCE callback at `/auth/callback`.
- Email/password sign-in.
- Password-reset email and authenticated password update.
- Sign-out and server-side route protection.
- Zero-setup local identity when Supabase is not configured: passwords are scrypt-hashed, sessions are token-hashed and HttpOnly, and account/workspace data persists in an ignored SQLite database.
- Fail-closed behavior in every provider mode: private routes redirect to sign-in when no valid server-side session exists.

### Workspace lifecycle

When Supabase creates an `auth.users` row, a database trigger provisions:

1. The user's profile.
2. A personal workspace with the user as owner.
3. An owner membership.
4. A starter synthetic `checkout-service` project for the judge scenario.

The protected `/app` surface reads this metadata through the active provider, shows account identity and project state, and opens `/app/control-room`. Without a valid user it redirects to `/login`. The only public operational surface is `/demo`, which has isolated run state and no workspace membership or durable account data.

The authenticated product includes dedicated Overview, Deployments, Incidents, Repositories, Engineering Memory, Settings, and control-room routes. Repository connections and workspace identity updates are server actions backed by the active provider; they are not decorative controls.

## 3. Architecture and trust boundaries

```text
browser
  ├─ public /demo ────────────────> run-scoped in-memory Atlas event bus
  └─ /login, /signup, /app
       ├─ local mode ─────────────> SQLite identity + workspace records
       ├─ hosted mode ────────────> Supabase Auth + RLS records
       ├─ HttpOnly session cookie <─ selected identity provider
       ├─ middleware ─────────────> fresh server-side user validation
       └─ protected server reads ─> profiles/workspaces/projects under RLS

/app/control-room ────────────────> same Atlas API/SSE workflow as /demo
```

Security rules:

- The browser receives only the Supabase project URL and browser-safe publishable key.
- The service-role key is never imported by client code and is never placed in a `NEXT_PUBLIC_*` variable.
- Middleware validates the user with a fresh server call and refreshes cookie state; application code does not authorize from an unverified local session object.
- Auth responses and callback redirects are private and non-cacheable.
- RLS limits profiles to their owner and workspace/project rows to members with the required role.
- Middleware and both protected server pages independently reject missing configuration or missing users.
- There is no preview cookie, bypass query parameter, or direct workspace link on a public page.
- Operational actions remain approval-gated. Authentication does not grant Atlas permission to deploy a patch automatically.
- The public demo accepts no arbitrary repository or shell input.

Implementation follows Supabase's official Next.js SSR pattern using `@supabase/ssr`, cookie-backed browser/server clients, `signUp`, and `signInWithPassword`: [Supabase SSR client setup](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs&package-manager=npm&queryGroups=framework&queryGroups=package-manager) and [password authentication](https://supabase.com/docs/guides/auth/passwords).

## 4. Local setup

### Local MVP mode

No Supabase or OpenAI key is required to evaluate the professional product shell. With Supabase variables absent, creating an account provisions a persistent SQLite user, personal workspace, starter project, release ledger, incident, and Engineering Memory record. The database is stored under `.atlas/`, which is ignored by Git.

Local mode is a real server-validated identity path, not a preview cookie or direct-workspace bypass. It is intended for local development and judge cloning; Supabase remains the hosted multi-user provider.

### Mandatory security step for Supabase

Credentials previously pasted into chat or another non-secret channel are compromised. Before Atlas connects to the project:

1. Rotate the database password.
2. Rotate the service-role/server key and any related legacy key that Supabase marks as affected.
3. Obtain a fresh publishable key from the Supabase Connect dialog.
4. Store replacements only in `.env.local` and the hosting secret manager.

Do not paste replacements into issues, chat, source files, screenshots, terminal recordings, or the demo video.

### Environment

Copy `.env.example` to untracked `.env.local` and set:

```env
APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_ROTATED_PUBLISHABLE_KEY
```

The service-role key is not required for signup, login, workspace reads, or the guest demo. Add it server-side only if the separate Engineering Memory adapter later requires privileged maintenance.

Set `APP_URL` before building and starting the app. If local Atlas runs on another port, use that exact origin.

### Database migrations

After rotation, apply files in this order using the Supabase SQL Editor or migration tooling:

1. `supabase/migrations/202607190001_atlas_memory.sql`
2. `supabase/migrations/202607190002_auth_workspaces.sql`
3. `supabase/migrations/202607190003_github_app.sql`
4. `supabase/migrations/202607200004_function_privileges.sql`

Then verify:

- RLS is enabled on every public Atlas table.
- A newly confirmed account receives one profile, one workspace, one owner membership, and one starter project.
- An authenticated user cannot read another workspace.
- The anonymous role has no privileged write policy.

### Supabase Auth dashboard

1. Enable the Email provider and allow new user signups.
2. Decide whether email confirmation is mandatory for the hosted demo.
3. Under URL Configuration, set the Site URL to the deployed Atlas origin.
4. Add exact callback origins for every environment, for example:
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3002/auth/callback` only while testing that local port
   - `https://YOUR_ATLAS_HOST/auth/callback`
5. Configure custom SMTP before inviting judges or teammates. Supabase's default email service is intended for light testing and is rate-limited, so it is not a reliable production invitation system.

Use the official [redirect URL guide](https://supabase.com/docs/guides/auth/redirect-urls) as the configuration authority.

## 5. Manual acceptance matrix

### Without Supabase

- [x] `/demo` opens and completes the full replay without authentication.
- [x] Local signup creates a persistent account, workspace, membership, and starter project.
- [x] Local sign-in creates a server-validated HttpOnly session.
- [x] Signed-out `/app` and `/app/control-room` access redirects to `/login`.
- [x] Sign-out invalidates the server-side session.
- [x] Overview, Deployments, Incidents, Repositories, Engineering Memory, Settings, and control room all require authentication and render for a valid local account.
- [x] Repository connection and workspace settings persist in SQLite.
- [x] The login screen exposes account actions and the clearly labelled public incident demo.
- [x] No Supabase secret is present in the client bundle or repository.

### With rotated Supabase configuration

- [ ] Signup with a fresh email validates fields and sends confirmation when enabled.
- [ ] Confirmation callback creates a cookie session and lands on `/app`.
- [ ] The trigger creates the profile, personal workspace, owner membership, and starter project.
- [ ] Sign-in with the confirmed account opens `/app`.
- [ ] Signed-out access to `/app` and `/app/control-room` redirects to `/login` and preserves the safe destination.
- [ ] Password recovery returns to `/update-password` and the new password works.
- [ ] Sign-out invalidates the session and returns to `/login`.
- [ ] Two users cannot read one another's workspace or project rows.
- [ ] Authenticated control room completes the same proof-gated recovery as guest mode.

### Production quality

- [ ] Custom SMTP is configured and deliverability is checked from a non-team inbox.
- [ ] Hosted URL and callback allow list use HTTPS.
- [ ] Rate limiting/abuse controls are enabled for public signup and password recovery.
- [ ] Secret scan passes over the working tree and Git history.
- [ ] Signed-out browser test passes from landing page through guest demo.
- [ ] Fresh-account browser test passes from signup through authenticated control room.

## 6. What is deliberately not in this MVP

- Billing, organization administration, SSO, SCIM, and complex permissions.
- Connecting arbitrary enterprise production environments.
- Automatic deployment or rollback.
- A service-role key in the browser.
- Making Supabase availability a dependency of the no-login judge demo.

Those features add operational risk without improving the three-minute proof. The professional MVP is account → workspace → project → protected control room, backed by a deterministic judge path.

## 7. Final judge presentation

The video should begin from the landing page, mention that Atlas can be tested instantly in Guest Demo, and use that deterministic path for the core incident story. After the recovery proof, briefly show the signed-in workspace to establish that Atlas is a usable multi-operator product rather than a single scripted room. Do not spend video time typing a password or waiting for email.

Recommended line:

> Judges can run the complete incident loop without an account; real teams get isolated Supabase-backed workspaces, projects, and engineering memory around the same control room.

## 8. Current readiness statement

As of 2026-07-20, persistent local authentication, Supabase auth routes and SSR clients, fail-closed middleware, all protected workspace pages, persistent repository/settings actions, the RLS migrations, and the public judge sandbox are implemented. A disposable local production test proved account creation, automatic workspace data, all protected routes, sign-out, and immediate relock. Supabase Auth and the configured browser key respond, but `npm run test:supabase-schema` correctly returns `PGRST205` for every Atlas table: remote migrations remain unapplied. Do not claim hosted workspace or RLS verification until all four migrations, `test:supabase-schema`, and `test:supabase-auth` pass.
