# Atlas runs as a long-lived Node process, NOT serverless.
#
# The proof gate spawns `git` and `node --test` inside a temp sandbox, and the
# SSE stream is a persistent connection. Both break on Vercel/Lambda-style
# functions. Deploy this image to a container host (Railway, Render, Fly.io).

FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM docker:29-cli AS docker-cli

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

# git is required: the ProofPatch sandbox inits a repo and diffs the result.
RUN apt-get update \
 && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# ProofPatch launches disposable, locked-down sibling containers. The host must
# mount its Docker socket explicitly; no user-controlled container receives it.
COPY --from=docker-cli /usr/local/bin/docker /usr/local/bin/docker

COPY --from=build /app/.next ./.next
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/public ./public
COPY package.json ./
# The fixture repo is not a build artifact — the verifier reads it at runtime.
COPY fixtures ./fixtures
COPY sample-data ./sample-data

EXPOSE 3000
CMD ["npm", "run", "start"]
