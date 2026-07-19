# Atlas Deployment Runbook

Atlas is deployed as one long-running Docker web service on Render. This is the
judge-facing profile: deterministic replay is always available, Supabase can
provide professional accounts, and real-repository execution is deliberately
disabled on the public web process.

## Why Render

The product needs a persistent Node process for SSE and the in-process run bus.
Render builds the repository Dockerfile, injects non-secret environment values
as Docker build arguments, serves the process over managed TLS, and uses
`/api/health` to decide when an instance is ready. These are the exact Atlas
requirements without moving the app to serverless functions.

Official references: [Docker services](https://render.com/docs/docker),
[web services](https://render.com/docs/web-services), and
[health checks](https://render.com/docs/health-checks).

## Security profile

- `ATLAS_MODE=replay` makes the public judge path deterministic and keyless.
- `ATLAS_REPO_PROOFPATCH_ENABLED=false` prevents arbitrary connected-repository
  execution on the public web process.
- No Docker socket, host path, database password, or PEM file is baked into the
  image.
- Supabase public values are build arguments because Next.js embeds
  `NEXT_PUBLIC_*` values. Service-role, GitHub, and OpenAI secrets remain runtime
  variables and are never declared as Docker build arguments.
- `/demo` is the only no-login product surface. Every `/app/*` route still
  requires a database-validated account.

Real-repository ProofPatch remains verified for a trusted local development host
with Docker. A public multi-tenant release requires a separate authenticated
worker or micro-VM boundary; mounting a Docker socket into the web service is not
an acceptable shortcut.

## One-time deployment

1. Rotate the Supabase database password, service-role key, and any GitHub
   client/webhook secret that appeared outside a secret manager.
2. Apply all SQL files in `supabase/migrations/` in filename order and complete
   the account/RLS checks in `20_PROFESSIONAL_MVP_AND_AUTH.md`.
3. Push the verified commit to the public or Render-authorized GitHub repository.
4. In Render, create a **Blueprint** from this repository. `render.yaml` selects
   the root Dockerfile, a Starter web service, Ohio region, and `/api/health`.
5. Supply the `sync: false` values in Render. Leave an unused variable blank;
   never insert placeholders that look like real credentials.
6. Set `APP_URL` to the final HTTPS service origin. Set the same origin as the
   Supabase Site URL and allow `<origin>/auth/callback`.
7. Update the GitHub App with:

   - Homepage: `<origin>`
   - Callback: `<origin>/api/github/callback`
   - Setup: `<origin>/api/github/setup`
   - Webhook: `<origin>/api/github/webhooks`

8. Rebuild after changing any `NEXT_PUBLIC_*` value. Runtime-only secret changes
   do not require a browser-bundle change, but a normal deploy is still the
   cleanest verification path.

## Release gate

Replace `<origin>` below with the final service URL:

```bash
curl --fail --silent <origin>/api/health
npm run test:e2e -- <origin>
```

Then verify from a clean browser:

- `/demo` opens without an account and completes the incident loop.
- A second private window receives a different run and no events from the first.
- `/app` redirects to `/login` while signed out.
- Signup, confirmation, login, all workspace routes, sign-out, and password
  recovery pass with the configured Supabase project.
- Cross-origin mutation probes return `403`.
- The public Repositories page explains that its isolated real-repository runner
  is not attached; it must not show a non-working action.

## Local production rehearsal

`docker-compose.yml` mirrors the public safety profile and intentionally does not
mount a Docker socket:

```bash
docker compose --env-file .env.local up --build
```

For a direct-host real-repository rehearsal instead, start Docker and run Atlas
with `npm run build && npm start`, then execute:

```bash
npm run test:proofpatch-security
```

## Current external blockers

The code, image contract, and Blueprint are prepared. A final public URL cannot
exist until an authorized teammate connects the GitHub repository to a Render
account and supplies rotated secrets. Supabase schema verification likewise
requires dashboard/PAT access or a working database password. Do not describe
either item as complete until the release gate above passes against the hosted
origin.
