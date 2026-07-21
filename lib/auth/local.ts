import "server-only";

import { mkdirSync } from "node:fs";
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import path from "node:path";
import Database from "better-sqlite3";
import { cookies } from "next/headers";
import { ACTIVE_WORKSPACE_COOKIE, LOCAL_SESSION_COOKIE } from "@/lib/auth/constants";
import type { GitHubInstallation, GitHubRepository } from "@/lib/github/app";
import {
  repositoryProjectSlug,
  repositoryWorkspaceName,
  repositoryWorkspaceSlug,
} from "@/lib/github/repository-workspace";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const KEY_LENGTH = 64;

type LocalUser = {
  id: string;
  email: string;
  fullName: string;
};

export type LocalWorkspaceContext = {
  user: LocalUser;
  workspace: { id: string; name: string; slug: string };
  role: string;
  projects: Array<{
    id: string;
    name: string;
    service_name: string | null;
    repository_url: string | null;
  }>;
};

export type LocalAccountContext = {
  user: LocalUser;
  workspaces: Array<{ id: string; name: string; slug: string; role: string }>;
};

function databasePath() {
  return process.env.ATLAS_LOCAL_DB_PATH || path.join(process.cwd(), ".atlas", "atlas.sqlite");
}

/**
 * One connection for the process, schema applied once.
 *
 * This previously opened a fresh SQLite connection on every call, re-ran the
 * whole `create table if not exists` block including every index, and closed
 * it again. A single workspace page load does that a dozen-plus times, and the
 * cost showed up as multi-second delays on every navigation — the interface
 * looked frozen because it was waiting on repeated schema work, not on data.
 *
 * better-sqlite3 is synchronous and safe to share within a process, so the
 * handle is cached and the DDL runs on first use. Callers no longer close it;
 * closing a shared handle is what made per-call connections necessary in the
 * first place.
 */
let cachedDb: Database.Database | null = null;

function openDatabase(): Database.Database {
  if (cachedDb) return cachedDb;
  const file = databasePath();
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(`
    create table if not exists local_users (
      id text primary key,
      email text not null unique,
      full_name text not null,
      password_hash text not null,
      password_salt text not null,
      created_at integer not null
    );
    create table if not exists local_workspaces (
      id text primary key,
      name text not null,
      slug text not null unique,
      created_by text not null references local_users(id) on delete cascade,
      created_at integer not null
    );
    create table if not exists local_workspace_members (
      workspace_id text not null references local_workspaces(id) on delete cascade,
      user_id text not null references local_users(id) on delete cascade,
      role text not null check (role in ('owner', 'editor', 'viewer')),
      primary key (workspace_id, user_id)
    );
    create table if not exists local_projects (
      id text primary key,
      workspace_id text not null references local_workspaces(id) on delete cascade,
      name text not null,
      service_name text,
      repository_url text,
      synthetic integer not null default 1,
      created_at integer not null
    );
    create table if not exists local_sessions (
      token_hash text primary key,
      user_id text not null references local_users(id) on delete cascade,
      expires_at integer not null,
      created_at integer not null
    );
    create index if not exists local_sessions_user_idx on local_sessions(user_id);
    create index if not exists local_sessions_expiry_idx on local_sessions(expires_at);
    create table if not exists local_deployments (
      id text primary key,
      workspace_id text not null references local_workspaces(id) on delete cascade,
      version text not null,
      status text not null,
      risk integer not null,
      commit_sha text not null,
      created_at integer not null
    );
    create table if not exists local_incidents (
      id text primary key,
      workspace_id text not null references local_workspaces(id) on delete cascade,
      title text not null,
      status text not null,
      severity text not null,
      root_cause text not null,
      created_at integer not null
    );
    create table if not exists local_memories (
      id text primary key,
      workspace_id text not null references local_workspaces(id) on delete cascade,
      title text not null,
      summary text not null,
      evidence_count integer not null,
      confidence integer not null,
      created_at integer not null
    );
    create table if not exists local_engineering_notes (
      id text primary key,
      workspace_id text not null references local_workspaces(id) on delete cascade,
      title text not null,
      source text not null,
      content text not null,
      created_at integer not null
    );
    create index if not exists local_notes_ws_idx on local_engineering_notes(workspace_id, created_at desc);
    create table if not exists local_github_installations (
      github_installation_id text primary key,
      workspace_id text not null references local_workspaces(id) on delete cascade,
      account_id text not null,
      account_login text not null,
      account_type text not null,
      repository_selection text not null,
      status text not null check (status in ('active', 'suspended', 'uninstalled')),
      permissions_json text not null,
      installed_by text,
      installed_at integer not null,
      updated_at integer not null,
      uninstalled_at integer
    );
    create table if not exists local_github_repositories (
      github_repository_id text primary key,
      github_installation_id text not null references local_github_installations(github_installation_id) on delete cascade,
      workspace_id text not null references local_workspaces(id) on delete cascade,
      name text not null,
      full_name text not null,
      owner_login text not null,
      html_url text not null,
      default_branch text not null,
      private integer not null,
      archived integer not null,
      sync_status text not null check (sync_status in ('active', 'removed', 'uninstalled')),
      last_synced_at integer not null
    );
    create table if not exists local_github_webhook_deliveries (
      delivery_id text primary key,
      event_name text not null,
      received_at integer not null
    );
    create index if not exists local_deployments_workspace_idx on local_deployments(workspace_id, created_at desc);
    create index if not exists local_incidents_workspace_idx on local_incidents(workspace_id, created_at desc);
    create index if not exists local_memories_workspace_idx on local_memories(workspace_id, created_at desc);
    create index if not exists local_github_installations_workspace_idx on local_github_installations(workspace_id, updated_at desc);
    create index if not exists local_github_repositories_workspace_idx on local_github_repositories(workspace_id, last_synced_at desc);
  `);
  db.exec(`
    delete from local_workspaces
    where slug = 'workspace-' || substr(replace(created_by, '-', ''), 1, 12)
      and not exists (
        select 1 from local_github_repositories repository
        where repository.workspace_id = local_workspaces.id
      )
      and not exists (
        select 1 from local_projects project
        where project.workspace_id = local_workspaces.id
          and not (
            project.name = 'checkout-service'
            and project.synthetic = 1
            and project.repository_url = 'https://github.com/m-faizananwar/atlas-checkout-service'
          )
      );
  `);
  cachedDb = db;
  return db;
}

/**
 * Intentionally does nothing.
 *
 * This used to insert a staged v2.8.0 deployment, an open SEV-1, and a
 * "retrievable memory" into every new workspace. A person who had just signed
 * up was shown an active project, a p95 latency, and an incident that were not
 * theirs — presented as their own production system.
 *
 * That is the one kind of dishonesty this product cannot afford, since its
 * entire claim is that it never asserts something it has not verified. A new
 * workspace is empty, and Atlas says so. The seeded scenario still exists at
 * /demo, where it is labelled synthetic.
 */
function ensureOperationalSeed(_db: Database.Database, _workspaceId: string) {
  return;
}


function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function hashPassword(password: string, salt: Buffer) {
  return scryptSync(password, salt, KEY_LENGTH).toString("base64url");
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function cookieIsSecure() {
  return process.env.APP_URL?.startsWith("https://") ?? false;
}

async function issueSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  const db = openDatabase();
  db.prepare("delete from local_sessions where expires_at <= ?").run(now);
  db.prepare(
    "insert into local_sessions (token_hash, user_id, expires_at, created_at) values (?, ?, ?, ?)",
  ).run(tokenHash(token), userId, now + SESSION_TTL_SECONDS * 1000, now);
  // handle is shared for the process lifetime; see openDatabase

  const cookieStore = await cookies();
  cookieStore.set(LOCAL_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieIsSecure(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function registerLocalAccount(input: {
  email: string;
  fullName: string;
  password: string;
}): Promise<{ ok: true } | { ok: false; reason: "exists" | "failed" }> {
  const email = normalizeEmail(input.email);
  const userId = randomUUID();
  const salt = randomBytes(16);
  const now = Date.now();
  const db = openDatabase();

  try {
    db.transaction(() => {
      db.prepare(
        "insert into local_users (id, email, full_name, password_hash, password_salt, created_at) values (?, ?, ?, ?, ?, ?)",
      ).run(userId, email, input.fullName.trim(), hashPassword(input.password, salt), salt.toString("base64url"), now);
      // Repository workspaces are provisioned only after GitHub proves access.
    })();
  } catch (error) {
    // handle is shared for the process lifetime; see openDatabase
    if (error instanceof Error && error.message.includes("UNIQUE constraint failed: local_users.email")) {
      return { ok: false, reason: "exists" };
    }
    return { ok: false, reason: "failed" };
  }
  // handle is shared for the process lifetime; see openDatabase
  await issueSession(userId);
  return { ok: true };
}

export async function signInLocalAccount(input: { email: string; password: string }) {
  const db = openDatabase();
  const row = db.prepare(
    "select id, password_hash, password_salt from local_users where email = ?",
  ).get(normalizeEmail(input.email)) as { id: string; password_hash: string; password_salt: string } | undefined;
  // handle is shared for the process lifetime; see openDatabase
  if (!row) return false;

  const actual = Buffer.from(hashPassword(input.password, Buffer.from(row.password_salt, "base64url")), "base64url");
  const expected = Buffer.from(row.password_hash, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
  await issueSession(row.id);
  return true;
}

async function currentSessionToken() {
  const cookieStore = await cookies();
  return cookieStore.get(LOCAL_SESSION_COOKIE)?.value || null;
}

export async function getLocalWorkspaceContext(): Promise<LocalWorkspaceContext | null> {
  const account = await getLocalAccountContext();
  if (!account || account.workspaces.length === 0) return null;
  const cookieStore = await cookies();
  const requestedWorkspaceId = cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value;
  const selected = account.workspaces.find((workspace) => workspace.id === requestedWorkspaceId)
    ?? account.workspaces[0];
  const db = openDatabase();
  ensureOperationalSeed(db, selected.id);
  const projects = db.prepare(
    "select id, name, service_name, repository_url from local_projects where workspace_id = ? order by created_at asc limit 6",
  ).all(selected.id) as LocalWorkspaceContext["projects"];
  // handle is shared for the process lifetime; see openDatabase
  return {
    user: account.user,
    workspace: { id: selected.id, name: selected.name, slug: selected.slug },
    role: selected.role,
    projects,
  };
}

export async function getLocalAccountContext(): Promise<LocalAccountContext | null> {
  const token = await currentSessionToken();
  if (!token) return null;
  const now = Date.now();
  const db = openDatabase();
  const row = db.prepare(`
    select
      u.id as user_id, u.email, u.full_name,
      s.expires_at
    from local_sessions s
    join local_users u on u.id = s.user_id
    where s.token_hash = ? and s.expires_at > ?
    limit 1
  `).get(tokenHash(token), now) as {
    user_id: string;
    email: string;
    full_name: string;
    expires_at: number;
  } | undefined;
  if (!row) {
    db.prepare("delete from local_sessions where token_hash = ?").run(tokenHash(token));
    // handle is shared for the process lifetime; see openDatabase
    return null;
  }
  const workspaces = db.prepare(`
    select w.id, w.name, w.slug, m.role
    from local_workspace_members m
    join local_workspaces w on w.id = m.workspace_id
    where m.user_id = ?
    order by w.created_at asc
  `).all(row.user_id) as LocalAccountContext["workspaces"];
  // handle is shared for the process lifetime; see openDatabase
  return {
    user: { id: row.user_id, email: row.email, fullName: row.full_name },
    workspaces,
  };
}

export async function setLocalActiveWorkspace(workspaceId: string) {
  const account = await getLocalAccountContext();
  if (!account?.workspaces.some((workspace) => workspace.id === workspaceId)) return false;
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_WORKSPACE_COOKIE, workspaceId, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieIsSecure(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return true;
}

export type LocalOperationalData = {
  deployments: Array<{ id: string; version: string; status: string; risk: number; commitSha: string; createdAt: number }>;
  incidents: Array<{ id: string; title: string; status: string; severity: string; rootCause: string; createdAt: number }>;
  memories: Array<{ id: string; title: string; summary: string; evidenceCount: number; confidence: number; createdAt: number }>;
  githubInstallations: Array<{ id: string; accountLogin: string; accountType: string; repositorySelection: string; status: string; updatedAt: number }>;
  githubRepositories: Array<{ id: string; installationId: string; name: string; fullName: string; ownerLogin: string; htmlUrl: string; defaultBranch: string; private: boolean; archived: boolean; syncStatus: string; lastSyncedAt: number }>;
};

export async function getLocalOperationalData(workspaceId: string): Promise<LocalOperationalData> {
  const db = openDatabase();
  ensureOperationalSeed(db, workspaceId);
  const deployments = db.prepare(
    "select id, version, status, risk, commit_sha as commitSha, created_at as createdAt from local_deployments where workspace_id = ? order by created_at desc",
  ).all(workspaceId) as LocalOperationalData["deployments"];
  const incidents = db.prepare(
    "select id, title, status, severity, root_cause as rootCause, created_at as createdAt from local_incidents where workspace_id = ? order by created_at desc",
  ).all(workspaceId) as LocalOperationalData["incidents"];
  const memories = db.prepare(
    "select id, title, summary, evidence_count as evidenceCount, confidence, created_at as createdAt from local_memories where workspace_id = ? order by created_at desc",
  ).all(workspaceId) as LocalOperationalData["memories"];
  const githubInstallations = db.prepare(`
    select github_installation_id as id, account_login as accountLogin, account_type as accountType,
      repository_selection as repositorySelection, status, updated_at as updatedAt
    from local_github_installations where workspace_id = ? order by updated_at desc
  `).all(workspaceId) as LocalOperationalData["githubInstallations"];
  const repositoryRows = db.prepare(`
    select github_repository_id as id, github_installation_id as installationId, name, full_name as fullName,
      owner_login as ownerLogin, html_url as htmlUrl, default_branch as defaultBranch, private, archived,
      sync_status as syncStatus, last_synced_at as lastSyncedAt
    from local_github_repositories where workspace_id = ? order by full_name asc
  `).all(workspaceId) as Array<Omit<LocalOperationalData["githubRepositories"][number], "private" | "archived"> & { private: number; archived: number }>;
  const githubRepositories = repositoryRows.map((repository) => ({
    ...repository,
    private: Boolean(repository.private),
    archived: Boolean(repository.archived),
  }));
  // handle is shared for the process lifetime; see openDatabase
  return { deployments, incidents, memories, githubInstallations, githubRepositories };
}

/** Uploaded engineering notes (team chats, discussions) for a workspace. */
export function readLocalNotes(workspaceId: string) {
  const db = openDatabase();
  return db
    .prepare(
      "select id, title, source, content, created_at as createdAt from local_engineering_notes where workspace_id = ? order by created_at desc limit 100",
    )
    .all(workspaceId) as Array<{
    id: string;
    title: string;
    source: string;
    content: string;
    createdAt: number;
  }>;
}

/** Store one uploaded engineering note. */
export function addLocalNote(input: {
  id: string;
  workspaceId: string;
  title: string;
  source: string;
  content: string;
  createdAt: number;
}): boolean {
  const db = openDatabase();
  try {
    db.prepare(
      "insert into local_engineering_notes (id, workspace_id, title, source, content, created_at) values (?, ?, ?, ?, ?, ?)",
    ).run(input.id, input.workspaceId, input.title, input.source, input.content, input.createdAt);
    return true;
  } catch {
    return false;
  }
}

/** Incidents and memories for a workspace, newest first. */
export function readLocalActivity(workspaceId: string) {
  const db = openDatabase();
  const incidents = db
    .prepare(
      "select id, title, status, severity, root_cause as rootCause, created_at as createdAt from local_incidents where workspace_id = ? order by created_at desc limit 50",
    )
    .all(workspaceId) as LocalOperationalData["incidents"];
  const memories = db
    .prepare(
      "select id, title, summary, evidence_count as evidenceCount, confidence, created_at as createdAt from local_memories where workspace_id = ? order by created_at desc limit 50",
    )
    .all(workspaceId) as LocalOperationalData["memories"];
  return { incidents, memories };
}

/**
 * Persist one finished run's incident, and its memory when the run reached a
 * verified recovery.
 *
 * Keyed on the run id so a reconnecting browser or a double-posted completion
 * updates the same row rather than producing a second incident for one
 * investigation. Both writes share a transaction: a memory without its incident
 * would be a pattern with nothing to point at.
 */
export function recordLocalIncident(input: {
  workspaceId: string;
  runId: string;
  title: string;
  status: string;
  severity: string;
  rootCause: string;
  createdAt: number;
  memory: { title: string; summary: string; evidenceCount: number; confidence: number } | null;
}): boolean {
  const db = openDatabase();
  const incidentId = `incident-${input.runId}`;
  const write = db.transaction(() => {
    db.prepare(
      `insert into local_incidents (id, workspace_id, title, status, severity, root_cause, created_at)
       values (?, ?, ?, ?, ?, ?, ?)
       on conflict(id) do update set
         title = excluded.title, status = excluded.status,
         severity = excluded.severity, root_cause = excluded.root_cause`,
    ).run(
      incidentId,
      input.workspaceId,
      input.title,
      input.status,
      input.severity,
      input.rootCause,
      input.createdAt,
    );
    if (input.memory) {
      db.prepare(
        `insert into local_memories (id, workspace_id, title, summary, evidence_count, confidence, created_at)
         values (?, ?, ?, ?, ?, ?, ?)
         on conflict(id) do update set
           title = excluded.title, summary = excluded.summary,
           evidence_count = excluded.evidence_count, confidence = excluded.confidence`,
      ).run(
        `memory-${input.runId}`,
        input.workspaceId,
        input.memory.title,
        input.memory.summary,
        input.memory.evidenceCount,
        input.memory.confidence,
        input.createdAt,
      );
    }
  });
  try {
    write();
    return true;
  } catch {
    return false;
  }
}

export function syncLocalGitHubInstallation(input: {
  userId: string;
  installation: GitHubInstallation;
  repositories: GitHubRepository[];
  installedBy?: string;
}) {
  if (input.repositories.length === 0) {
    throw new Error("Select at least one repository so Atlas can create its workspace.");
  }
  const db = openDatabase();
  const now = Date.now();
  const workspaceIds = db.transaction(() => {
    const ids = new Map<string, string>();
    for (const repository of input.repositories) {
      const existing = db.prepare(
        "select workspace_id from local_github_repositories where github_repository_id = ?",
      ).get(repository.id) as { workspace_id: string } | undefined;
      const workspaceId = existing?.workspace_id ?? randomUUID();
      if (!existing) {
        db.prepare(
          "insert into local_workspaces (id, name, slug, created_by, created_at) values (?, ?, ?, ?, ?)",
        ).run(workspaceId, repositoryWorkspaceName(repository.fullName), repositoryWorkspaceSlug(repository.id), input.userId, now);
        db.prepare(
          "insert into local_workspace_members (workspace_id, user_id, role) values (?, ?, 'owner')",
        ).run(workspaceId, input.userId);
        db.prepare(`
          insert into local_projects (id, workspace_id, name, service_name, repository_url, synthetic, created_at)
          values (?, ?, ?, ?, ?, 0, ?)
        `).run(randomUUID(), workspaceId, repository.name, repositoryProjectSlug(repository.name, repository.id), repository.htmlUrl, now);
      }
      db.prepare(
        "insert or ignore into local_workspace_members (workspace_id, user_id, role) values (?, ?, 'owner')",
      ).run(workspaceId, input.userId);
      ids.set(repository.id, workspaceId);
    }
    const anchorWorkspaceId = ids.get(input.repositories[0].id)!;
    db.prepare(`
      insert into local_github_installations (
        github_installation_id, workspace_id, account_id, account_login, account_type,
        repository_selection, status, permissions_json, installed_by, installed_at, updated_at, uninstalled_at
      ) values (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, null)
      on conflict(github_installation_id) do update set
        workspace_id = excluded.workspace_id,
        account_id = excluded.account_id,
        account_login = excluded.account_login,
        account_type = excluded.account_type,
        repository_selection = excluded.repository_selection,
        status = 'active',
        permissions_json = excluded.permissions_json,
        installed_by = excluded.installed_by,
        updated_at = excluded.updated_at,
        uninstalled_at = null
    `).run(
      input.installation.id,
      anchorWorkspaceId,
      input.installation.accountId,
      input.installation.accountLogin,
      input.installation.accountType,
      input.installation.repositorySelection,
      JSON.stringify(input.installation.permissions),
      input.installedBy || null,
      now,
      now,
    );
    const upsertRepository = db.prepare(`
      insert into local_github_repositories (
        github_repository_id, github_installation_id, workspace_id, name, full_name, owner_login,
        html_url, default_branch, private, archived, sync_status, last_synced_at
      ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
      on conflict(github_repository_id) do update set
        github_installation_id = excluded.github_installation_id,
        workspace_id = excluded.workspace_id,
        name = excluded.name,
        full_name = excluded.full_name,
        owner_login = excluded.owner_login,
        html_url = excluded.html_url,
        default_branch = excluded.default_branch,
        private = excluded.private,
        archived = excluded.archived,
        sync_status = 'active',
        last_synced_at = excluded.last_synced_at
    `);
    for (const repository of input.repositories) {
      upsertRepository.run(
        repository.id,
        input.installation.id,
        ids.get(repository.id),
        repository.name,
        repository.fullName,
        repository.ownerLogin,
        repository.htmlUrl,
        repository.defaultBranch,
        Number(repository.private),
        Number(repository.archived),
        now,
      );
    }
    const activeIds = new Set(input.repositories.map((repository) => repository.id));
    const existing = db.prepare("select github_repository_id from local_github_repositories where github_installation_id = ?").all(input.installation.id) as Array<{ github_repository_id: string }>;
    const markRemoved = db.prepare("update local_github_repositories set sync_status = 'removed', last_synced_at = ? where github_repository_id = ?");
    for (const repository of existing) {
      if (!activeIds.has(repository.github_repository_id)) markRemoved.run(now, repository.github_repository_id);
    }
    return [...ids.values()];
  })();
  // handle is shared for the process lifetime; see openDatabase
  return workspaceIds;
}

export function claimLocalGitHubDelivery(deliveryId: string, eventName: string) {
  const db = openDatabase();
  const result = db.prepare(
    "insert or ignore into local_github_webhook_deliveries (delivery_id, event_name, received_at) values (?, ?, ?)",
  ).run(deliveryId, eventName, Date.now());
  // handle is shared for the process lifetime; see openDatabase
  return result.changes === 1;
}

export function releaseLocalGitHubDelivery(deliveryId: string) {
  const db = openDatabase();
  db.prepare("delete from local_github_webhook_deliveries where delivery_id = ?").run(deliveryId);
  // handle is shared for the process lifetime; see openDatabase
}

export function updateLocalGitHubInstallationState(installationId: string, status: "active" | "suspended" | "uninstalled") {
  const db = openDatabase();
  const now = Date.now();
  const result = db.prepare(`
    update local_github_installations set status = ?, updated_at = ?, uninstalled_at = ?
    where github_installation_id = ?
  `).run(status, now, status === "uninstalled" ? now : null, installationId);
  if (status === "uninstalled") {
    db.prepare("update local_github_repositories set sync_status = 'uninstalled', last_synced_at = ? where github_installation_id = ?")
      .run(now, installationId);
  }
  // handle is shared for the process lifetime; see openDatabase
  return result.changes > 0;
}

export function applyLocalGitHubRepositoryChange(input: {
  installationId: string;
  added: GitHubRepository[];
  removedIds: string[];
}) {
  const db = openDatabase();
  const installation = db.prepare(
    "select workspace_id, installed_by from local_github_installations where github_installation_id = ?",
  ).get(input.installationId) as { workspace_id: string; installed_by: string | null } | undefined;
  if (!installation) {
    // handle is shared for the process lifetime; see openDatabase
    return false;
  }
  const now = Date.now();
  db.transaction(() => {
    const upsert = db.prepare(`
      insert into local_github_repositories (
        github_repository_id, github_installation_id, workspace_id, name, full_name, owner_login,
        html_url, default_branch, private, archived, sync_status, last_synced_at
      ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
      on conflict(github_repository_id) do update set sync_status = 'active', last_synced_at = excluded.last_synced_at,
        name = excluded.name, full_name = excluded.full_name, html_url = excluded.html_url,
        default_branch = excluded.default_branch, private = excluded.private, archived = excluded.archived
    `);
    for (const repository of input.added) {
      const existing = db.prepare(
        "select workspace_id from local_github_repositories where github_repository_id = ?",
      ).get(repository.id) as { workspace_id: string } | undefined;
      let workspaceId = existing?.workspace_id;
      if (!workspaceId && installation.installed_by) {
        workspaceId = randomUUID();
        db.prepare(
          "insert into local_workspaces (id, name, slug, created_by, created_at) values (?, ?, ?, ?, ?)",
        ).run(workspaceId, repositoryWorkspaceName(repository.fullName), repositoryWorkspaceSlug(repository.id), installation.installed_by, now);
        db.prepare(
          "insert into local_workspace_members (workspace_id, user_id, role) values (?, ?, 'owner')",
        ).run(workspaceId, installation.installed_by);
        db.prepare(`
          insert into local_projects (id, workspace_id, name, service_name, repository_url, synthetic, created_at)
          values (?, ?, ?, ?, ?, 0, ?)
        `).run(randomUUID(), workspaceId, repository.name, repositoryProjectSlug(repository.name, repository.id), repository.htmlUrl, now);
      }
      if (!workspaceId) continue;
      upsert.run(repository.id, input.installationId, workspaceId, repository.name, repository.fullName,
        repository.ownerLogin, repository.htmlUrl, repository.defaultBranch, Number(repository.private), Number(repository.archived), now);
    }
    const remove = db.prepare("update local_github_repositories set sync_status = 'removed', last_synced_at = ? where github_repository_id = ? and github_installation_id = ?");
    for (const id of input.removedIds) remove.run(now, id, input.installationId);
    db.prepare("update local_github_installations set status = 'active', updated_at = ? where github_installation_id = ?").run(now, input.installationId);
  })();
  // handle is shared for the process lifetime; see openDatabase
  return true;
}

export async function updateLocalWorkspace(input: { fullName: string; workspaceName: string }) {
  const context = await getLocalWorkspaceContext();
  if (!context) return false;
  const db = openDatabase();
  db.transaction(() => {
    db.prepare("update local_users set full_name = ? where id = ?").run(input.fullName, context.user.id);
    db.prepare("update local_workspaces set name = ? where id = ?").run(input.workspaceName, context.workspace.id);
  })();
  // handle is shared for the process lifetime; see openDatabase
  return true;
}

export async function updateLocalAccountPassword(password: string) {
  const token = await currentSessionToken();
  if (!token) return false;
  const db = openDatabase();
  const session = db.prepare(
    "select user_id from local_sessions where token_hash = ? and expires_at > ?",
  ).get(tokenHash(token), Date.now()) as { user_id: string } | undefined;
  if (!session) {
    // handle is shared for the process lifetime; see openDatabase
    return false;
  }
  const salt = randomBytes(16);
  db.prepare("update local_users set password_hash = ?, password_salt = ? where id = ?").run(
    hashPassword(password, salt),
    salt.toString("base64url"),
    session.user_id,
  );
  // handle is shared for the process lifetime; see openDatabase
  return true;
}

export async function signOutLocalAccount() {
  const token = await currentSessionToken();
  if (token) {
    const db = openDatabase();
    db.prepare("delete from local_sessions where token_hash = ?").run(tokenHash(token));
    // handle is shared for the process lifetime; see openDatabase
  }
  const cookieStore = await cookies();
  cookieStore.delete(LOCAL_SESSION_COOKIE);
}
