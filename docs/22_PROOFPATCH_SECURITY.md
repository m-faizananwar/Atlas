# ProofPatch Security Boundary

Real-repository ProofPatch executes code from a repository selected through an
authenticated GitHub App installation. Repository code is untrusted even when
the installer owns it, so Atlas never runs its package scripts directly in the
Next.js process.

## Execution boundary

1. Atlas mints a short-lived GitHub installation token and clones the selected
   repository into a fresh temporary directory.
2. Git authentication uses a temporary mode-0700 askpass helper and minimal
   environment. The token never enters a remote URL, command argument, Codex
   environment, test container, database, or browser response. Every Git command
   forces `core.hooksPath=/dev/null`, so checkout-controlled hooks cannot inherit
   the credential environment during push.
3. Dependency installation runs in a disposable Node 22 container with no
   Atlas environment variables. Lifecycle scripts are disabled.
4. The selected test command runs in a disposable container with outbound
   networking disabled, all Linux capabilities dropped, `no-new-privileges`,
   a process limit, CPU/memory limits, and a bounded temporary filesystem.
5. Codex receives a deliberately minimal environment, cannot access the
   network, and may write only the temporary working tree and its empty,
   run-scoped home directory.
6. Atlas rejects patches that touch tests, exceed 24 files, exceed 256 KiB, or
   fail the second execution of the identical test command.
7. A branch and pull request are created only after a genuine failed-before and
   passed-after result and only when the user explicitly enables that option.
8. Containers, dependency volumes, temporary directories, and the GitHub token
   are removed or revoked in `finally` cleanup paths.

## Supported repository shape

The hackathon MVP deliberately supports Node.js repositories only. A repository
must contain `package.json`; Atlas uses `npm ci` when `package-lock.json` exists
and otherwise performs an install without creating a lockfile. Installation
lifecycle scripts remain disabled. Supported proof commands are:

- `npm test`
- `npm run test`
- `node --test`
- `npx vitest run`
- `npx jest`

This narrow contract is intentional. Python, Go, Rust, arbitrary shell input,
Dockerfiles supplied by users, and custom install commands are rejected until
they have dedicated images and equivalent isolation tests.

## Verification

Run:

```bash
npm run test:proofpatch-security
```

The smoke test proves that a parent-process secret canary is absent inside the
container, outbound networking is unavailable during tests, the fixture fails
before repair, and the same test passes afterward.

## Hosting requirement

The default public judge container sets `ATLAS_REPO_PROOFPATCH_ENABLED=false`
and receives no Docker socket. It hosts the complete `/demo` journey, including
the controlled fixture's real red-to-green proof, without accepting arbitrary
repository code.

Real-repository ProofPatch is enabled on a trusted development host where Atlas
runs directly beside Docker. A production multi-tenant release must move this
runner behind a separately authenticated worker service or a managed micro-VM
provider. Mounting the host Docker socket into the public web container would
grant host-equivalent privilege and is intentionally not part of the deployment
profile.
