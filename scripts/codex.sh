#!/usr/bin/env bash
# Drive Codex non-interactively against this repo, accumulating all work in ONE
# session so the `/feedback` session ID submitted to Devpost is representative.
#
#   ./scripts/codex.sh new  "<prompt>"   → start the build session, records the id
#   ./scripts/codex.sh run  "<prompt>"   → resume the recorded session
#   ./scripts/codex.sh id                → print the current session id
#
# The session id is stored in .codex-session (gitignored — it is not a secret,
# but it is machine-local state).
set -euo pipefail

CODEX="${CODEX_BIN:-/Applications/ChatGPT.app/Contents/Resources/codex}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SESSION_FILE="$ROOT/.codex-session"

[ -x "$CODEX" ] || { echo "codex binary not found at $CODEX" >&2; exit 1; }

cmd="${1:-}"; shift || true

case "$cmd" in
  new)
    out="$("$CODEX" exec --sandbox workspace-write --cd "$ROOT" "$@" 2>&1 | tee /dev/stderr)"
    echo "$out" | grep -oE 'session id: [0-9a-f-]+' | head -1 | awk '{print $3}' > "$SESSION_FILE"
    echo "→ session recorded: $(cat "$SESSION_FILE")"
    ;;
  run)
    [ -f "$SESSION_FILE" ] || { echo "no session yet — run: $0 new \"<prompt>\"" >&2; exit 1; }
    "$CODEX" exec resume "$(cat "$SESSION_FILE")" "$@"
    ;;
  id)
    cat "$SESSION_FILE" 2>/dev/null || echo "(none yet)"
    ;;
  *)
    sed -n '2,10p' "$0"; exit 1
    ;;
esac
