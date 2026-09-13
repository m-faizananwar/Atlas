# Hosting Depot alongside Atlas on the Oracle VPS

Written for the Depot session. **Nothing here has been applied** — the live box is untouched.

---

## ⚠️ CORRECTION: the box is HALF the size you think

Measured directly on the host today, not assumed:

| | You assumed | **Actual (measured)** |
|---|---|---|
| CPU | 4 OCPU | **2 cores** (ARM Neoverse-N1, aarch64) |
| RAM | 24 GB | **11 GB total / 8.0 GB available** |
| Disk | — | **45 GB total / 13 GB free (73% used)** |

`nproc` = 2, `free -h` total = 11Gi, `df -h /` = 45G with 13G avail. Plan against **2 cores and 8 GB**, and note the platform is **ARM64** — every image you pull must have an `arm64` variant (postgres, python, node all do; check anything exotic).

## Reclaim disk BEFORE deploying (~10 GB available, currently only 13 GB free)

```bash
sudo journalctl --vacuum-size=200M     # ~3.5 GB — logs ballooned to 3.7 GB
docker system prune -a                 # ~1.4 GB
sudo apt clean                         # ~287 MB
# then decide on ~/company-hunter (8.3 GB) — biggest single item, not Atlas
```
Also worth knowing: the journal is huge because the box takes **~14,000 failed SSH logins/week** from bots (key-only auth, so they cannot get in, but nothing is banning them — no fail2ban). Real web traffic is ~18 requests/day.

---

## Current layout (what you must not break)

- **`atlas.service`** — systemd, `npm run start`, listens **127.0.0.1:3000**. Working dir `/home/ubuntu/atlas`.
- **`caddy.service`** — systemd (NOT docker), config at **`/etc/caddy/Caddyfile`**, binds :80/:443, admin on 127.0.0.1:2019.

Current Caddyfile is exactly:
```caddy
147-224-166-107.nip.io, atlas.m-faizananwar.com {
	encode zstd gzip
	reverse_proxy 127.0.0.1:3000
}
```
- **Docker** is installed and running (used by Atlas ProofPatch/Terraform sandboxes). 5 images, ~2 GB.
- Ports in use: 3000 (Atlas), 80/443 (Caddy), 22, 2019, 9050 (tor), 631 (cupsd — junk), 111 (rpcbind — junk).

---

## Port allocation for Depot (avoid 3000)

| Service | Host port | Notes |
|---|---|---|
| Depot frontend (Next) | **3100** | Caddy proxies here |
| Depot backend (FastAPI) | **8100** | Caddy proxies `/api/*` here |
| Postgres | **none** | internal to the compose network only — do NOT publish |
| Worker (Procrastinate) | none | no listener |

In `docker-compose.yml`, bind to loopback so nothing is publicly exposed except through Caddy:
```yaml
ports:
  - "127.0.0.1:3100:3000"   # frontend
  - "127.0.0.1:8100:8000"   # backend
```

---

## Caddy block to add

Append a **separate site block** (do not merge into Atlas's). Subdomain works on nip.io with the dashes form:

```caddy
depot.147-224-166-107.nip.io {
	encode zstd gzip

	# Depot streams provisioning progress. Without flush_interval -1 Caddy
	# buffers the stream and the UI looks frozen until the run ends — the
	# single most common way SSE "breaks" behind a proxy.
	@stream path /api/*/stream* /api/events* /api/provision*
	handle @stream {
		reverse_proxy 127.0.0.1:8100 {
			flush_interval -1
			transport http {
				response_header_timeout 24h
				read_timeout 24h
			}
		}
	}

	# Terraform plan/apply and AI calls run long; the default 30s would cut them off.
	@api path /api/*
	handle @api {
		reverse_proxy 127.0.0.1:8100 {
			transport http {
				response_header_timeout 15m
				read_timeout 15m
			}
		}
	}

	handle {
		reverse_proxy 127.0.0.1:3100
	}
}
```

Apply with:
```bash
sudo cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak
sudo nano /etc/caddy/Caddyfile          # append the block
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy             # zero downtime; cert auto-issues on first hit
```
nip.io resolves `depot.147-224-166-107.nip.io` → 147.224.166.107 automatically, so **no DNS change is needed** and Caddy will get a Let's Encrypt cert on the first request. (A custom `depot.m-faizananwar.com` also works — that domain's A record is already pointed at this box; add it to the same block.)

---

## Resource budget — it fits, but not with room to spare

- **RAM:** 8.0 GB available. Postgres (~256 MB) + FastAPI (~300 MB) + worker (~250 MB) + Next (~400 MB) ≈ **1.5 GB steady**. Comfortable.
- **CPU: this is the risk.** Only **2 cores**, already serving Atlas. Atlas's ProofPatch grabs `--cpus 2` and 3 GB per run, and the Terraform validate container takes more. **If someone demos Atlas ProofPatch while Depot is building, both crawl.** For tomorrow: do not run a ProofPatch demo during the Depot demo.
- **Disk:** Depot's images (postgres + python + node) will land around **2–3 GB**. Do the cleanup first or you will hit the 13 GB wall mid-build.
- **Build on the box is slow on 2 ARM cores.** Prefer `docker compose build` well before the demo, or build images elsewhere and pull.

## Deployment order
1. Reclaim disk (above). 2. `git clone` Depot to `/home/ubuntu/depot`. 3. Copy `.env` **by hand** (never via git — it holds `AWS_SECRET_ACCESS_KEY`, `GITHUB_APP_PRIVATE_KEY`, `GROQ_API_KEY`, `GEMINI_API_KEY`). 4. `docker compose up -d --build`. 5. Verify `curl -I 127.0.0.1:3100` and `127.0.0.1:8100` locally. 6. Add the Caddy block, validate, reload. 7. Hit `https://depot.147-224-166-107.nip.io`.

**Fallback if the full stack fights you tonight:** Depot's frontend runs the entire product on MSW mocks with `NEXT_PUBLIC_API_MOCK=1` — no backend, no Postgres, no AWS. That is a one-container deploy and a guaranteed clickable demo. Keep it as the safety net.
