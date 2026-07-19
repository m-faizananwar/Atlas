# Atlas GitHub App — Setup, Authorization, and Uninstall Lifecycle

This runbook creates the real GitHub authorization boundary for Atlas. A repository URL is not authorization. Atlas only treats repositories returned by an installed GitHub App as synchronized.

## 1. What is implemented

```text
signed-in Atlas operator
  → GitHub OAuth authorization with state + PKCE
  → official GitHub App installation screen
  → operator selects account and repositories
  → GitHub returns installation_id to Atlas setup URL
  → Atlas proves the GitHub user can access that installation
  → installation + repositories persist under the Atlas workspace
  → GitHub webhooks keep selection and installation state synchronized
```

The OAuth user token is encrypted in a short-lived HttpOnly flow cookie and deleted after setup. It is not retained as the repository credential. Ongoing repository access uses short-lived GitHub App installation tokens. GitHub documents that installation tokens expire after one hour; clients should regenerate them rather than persist them.

## 2. Choose the URL before creating the App

For the hosted MVP, use the final HTTPS Atlas origin, for example `https://atlas.example.com`.

For local callback testing, `http://localhost:3002` works for browser redirects, but GitHub cannot deliver webhooks to localhost. Use a temporary HTTPS tunnel or the hosted Atlas instance when testing uninstall and repository-selection events.

Set the same origin in `.env.local`:

```env
APP_URL=http://localhost:3002
```

Do not mix ports: callback URLs are exact-match security boundaries.

## 3. Register the GitHub App

1. Sign in to GitHub.
2. Open **Settings → Developer settings → GitHub Apps → New GitHub App**, or visit `https://github.com/settings/apps/new`.
3. Use a globally unique name such as `Atlas Build Week <team-name>`.
4. Set **Homepage URL** to the Atlas origin.
5. Set **Callback URL** to `<ATLAS_ORIGIN>/api/github/callback`.
6. Leave **Request user authorization (OAuth) during installation** disabled. Atlas starts an explicit OAuth-first flow so it can send `state` and PKCE before opening installation.
7. Set **Setup URL** to `<ATLAS_ORIGIN>/api/github/setup`.
8. Leave **Redirect on update** disabled. Repository changes arrive through the mandatory `installation_repositories` webhook instead.
9. Enable **Webhooks** and set **Webhook URL** to `<PUBLIC_ATLAS_ORIGIN>/api/github/webhooks`.
10. Generate a strong random webhook secret and save it only in the hosting secret manager or `.env.local`.
11. Select **Any account** if judges or external teams must install the App. Select **Only on this account** only for a private rehearsal.

GitHub registration authority: https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app

## 4. Minimum permissions

Use least privilege. Start with:

| Repository permission | Level | Atlas use |
|---|---:|---|
| Contents | Read & write | Read diffs; create an approved patch branch |
| Pull requests | Read & write | Open/update the approved ProofPatch PR |
| Actions | Read-only | Inspect workflow runs |
| Checks | Read-only | Read test/check conclusions |
| Commit statuses | Read-only | Read release gates |
| Deployments | Read-only | Correlate releases and deployment state |
| Metadata | Read-only | Automatically included by GitHub |

Do not request administration, secrets, members, or organization write access. Atlas must still require explicit in-product approval before using any write permission.

Subscribe to these events:

- `installation`
- `installation_repositories` (GitHub delivers this automatically)
- `push`
- `pull_request`
- `workflow_run`
- `check_run`
- `check_suite`
- `deployment`
- `deployment_status`

Permissions determine which events GitHub lets the App subscribe to: https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app

## 5. Generate credentials

After creating the App:

1. Copy the **App ID**.
2. Copy the **Client ID**.
3. Generate one **Client secret**.
4. Note the URL slug from `github.com/apps/<slug>`.
5. Under **Private keys**, generate and download a `.pem` key.

The private key is the most sensitive GitHub credential. Never commit it. GitHub recommends a key vault in production and supports overlapping keys for rotation: https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps

Convert the PEM to one line for `.env.local`:

```bash
base64 < atlas-app.private-key.pem | tr -d '\n'
```

Then configure:

```env
GITHUB_APP_ID=123456
GITHUB_APP_CLIENT_ID=Iv1.example
GITHUB_APP_CLIENT_SECRET=github_client_secret
GITHUB_APP_SLUG=atlas-build-week-team
GITHUB_APP_PRIVATE_KEY_BASE64=base64_encoded_pem
GITHUB_WEBHOOK_SECRET=strong_random_secret
```

For local development, Atlas can instead read the downloaded PEM directly without copying its contents into an environment variable:

```env
GITHUB_APP_PRIVATE_KEY_PATH=/absolute/path/to/atlas.private-key.pem
```

Use the base64/key-vault form for hosted deployment. The path form is local-only and the PEM must remain outside the repository.

Restart Atlas after changing environment variables.

## 6. Apply database storage

Local SQLite creates its GitHub tables automatically. For Supabase, apply migrations in order, including:

```text
supabase/migrations/202607190003_github_app.sql
```

Hosted webhook processing requires a rotated server-only `SUPABASE_SERVICE_ROLE_KEY` because GitHub deliveries have no Atlas user session. The browser never receives this key. RLS allows workspace members to read synchronized installations/repositories while the webhook delivery ledger has no user-facing grant.

Persisted records:

- Installation ID, account identity, selection mode, permissions, and status.
- Repository ID, full name, visibility, default branch, archive state, and synchronization status.
- Webhook delivery IDs for idempotency.

No installation access token or OAuth user token is stored in these tables.

## 7. Uninstall and repository removal behavior

Atlas verifies every webhook with `X-Hub-Signature-256` using HMAC-SHA256 and constant-time comparison before parsing it. Duplicate delivery IDs are ignored.

| GitHub event | Atlas result |
|---|---|
| `installation.deleted` | Installation becomes `uninstalled`; every repository becomes `uninstalled` |
| `installation.suspend` | Installation becomes `suspended`; Atlas must not fetch repository data |
| `installation.unsuspend` | Installation returns to `active` |
| `installation_repositories.added` | New repository is upserted and marked `active` |
| `installation_repositories.removed` | Repository becomes `removed` |

Atlas deliberately does not erase old incidents, evidence, patches, or postmortems when an App is uninstalled. Those are historical audit records. “Unsync” means Atlas immediately stops representing repository access as active and cannot make new GitHub API calls for that installation.

GitHub requires webhook signature validation: https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries

## 8. Acceptance test

- [ ] `/app/repositories` says the App is configured.
- [ ] **Connect GitHub App** opens GitHub authorization, then installation.
- [ ] Selecting one repository returns to Atlas with a success banner.
- [ ] The repository is loaded from GitHub and marked **AUTHORIZED**.
- [ ] Refreshing Atlas preserves the installation and repository.
- [ ] Adding another repository in GitHub makes it appear after the webhook.
- [ ] Removing repository access marks it removed; it no longer appears as active.
- [ ] Uninstalling the App marks the installation and repositories uninstalled.
- [ ] Existing Atlas incident history remains available after uninstall.
- [ ] A webhook with an invalid signature returns HTTP 401.
- [ ] Replaying the same delivery ID is acknowledged as a duplicate and does not apply twice.
