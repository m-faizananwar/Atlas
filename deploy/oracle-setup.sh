#!/usr/bin/env bash
# Bootstrap an Oracle Cloud Always Free VM to run Atlas.
#
#   ssh ubuntu@<your-ip>
#   curl -fsSL https://raw.githubusercontent.com/m-faizananwar/Atlas/main/deploy/oracle-setup.sh | bash
#
# Recommended shape: VM.Standard.A1.Flex (Ampere, arm64) with 4 OCPU / 24 GB —
# free, and large enough to build images and run test containers. The AMD micro
# shape has 1 GB RAM and will OOM during `next build`.
set -euo pipefail

log() { printf '\n\033[36m▸ %s\033[0m\n' "$1"; }

log "Docker"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
  echo "  added $USER to the docker group — log out and back in for it to apply"
fi

# ── The Oracle-specific trap ────────────────────────────────────────────────
# Opening 80/443 in the VCN Security List is NOT sufficient. Oracle's Ubuntu
# images ship an iptables INPUT policy that rejects everything except SSH, and
# those rules are persisted. Every "my security list is open but the site is
# unreachable" report on OCI is this.
log "Opening 80/443 in the host firewall (Oracle images block them by default)"
sudo iptables -I INPUT 5 -p tcp --dport 80  -j ACCEPT
sudo iptables -I INPUT 6 -p tcp --dport 443 -j ACCEPT
if command -v netfilter-persistent >/dev/null 2>&1; then
  sudo netfilter-persistent save
else
  sudo apt-get update -qq && sudo apt-get install -y -qq iptables-persistent
fi
echo "  done — also confirm the VCN Security List has ingress on 80 and 443"

log "Pre-pulling runner images"
# Pull the common ones now so a judge's first ProofPatch run is not also
# downloading a language toolchain. Failures are non-fatal: an image that has
# no arm64 build simply is not cached, and that stack is unavailable on ARM.
for image in node:22-bookworm-slim python:3.12-slim golang:1.23-bookworm alpine:3.20; do
  echo "  $image"
  docker pull -q "$image" 2>/dev/null || echo "    (skipped — no arm64 build)"
done

log "Next steps"
cat <<'EOF'
  1. git clone https://github.com/m-faizananwar/Atlas.git && cd Atlas
  2. Create .env.local (never commit it):

       ATLAS_MODE=hybrid
       OPENAI_API_KEY=...
       GEMINI_API_KEY=... # optional provider fallback
       GEMINI_MODEL=gemini-3.1-pro-preview
       APP_URL=https://<your-domain>

       # Real-repository ProofPatch needs the Docker socket mounted. Leave it
       # false on a public instance unless you have read the note in
       # deploy/docker-compose.yml.
       ATLAS_REPO_PROOFPATCH_ENABLED=false

  3. export ATLAS_DOMAIN=<your-ip>.nip.io      # or a real domain
  4. docker compose -f deploy/docker-compose.yml up -d --build
  5. Verify:  curl https://$ATLAS_DOMAIN/api/runtime
  6. Update the GitHub App's callback / setup / webhook URLs to https://$ATLAS_DOMAIN/...

  nip.io resolves <anything>.<ip>.nip.io to that IP, so Let's Encrypt can issue
  a certificate without you owning a domain.
EOF
