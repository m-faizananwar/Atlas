import "server-only";

import { mkdirSync } from "node:fs";
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import path from "node:path";
import Database from "better-sqlite3";
import { cookies } from "next/headers";
import { LOCAL_SESSION_COOKIE } from "@/lib/auth/constants";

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

function databasePath() {
  return process.env.ATLAS_LOCAL_DB_PATH || path.join(process.cwd(), ".atlas", "atlas.sqlite");
}

function openDatabase() {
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
    create index if not exists local_deployments_workspace_idx on local_deployments(workspace_id, created_at desc);
    create index if not exists local_incidents_workspace_idx on local_incidents(workspace_id, created_at desc);
    create index if not exists local_memories_workspace_idx on local_memories(workspace_id, created_at desc);
  `);
  return db;
}

function ensureOperationalSeed(db: Database.Database, workspaceId: string) {
  const now = Date.now();
  db.prepare(`
    insert or ignore into local_deployments (id, workspace_id, version, status, risk, commit_sha, created_at)
    values (?, ?, 'v2.8.0', 'staged', 78, '8d41c2a', ?)
  `).run(`${workspaceId}:deploy:v2.8.0`, workspaceId, now - 4 * 60_000);
  db.prepare(`
    insert or ignore into local_deployments (id, workspace_id, version, status, risk, commit_sha, created_at)
    values (?, ?, 'v2.7.9', 'healthy', 18, '72b19ef', ?)
  `).run(`${workspaceId}:deploy:v2.7.9`, workspaceId, now - 26 * 60 * 60_000);
  db.prepare(`
    insert or ignore into local_incidents (id, workspace_id, title, status, severity, root_cause, created_at)
    values (?, ?, 'Checkout latency after cache migration', 'ready for replay', 'SEV-1', 'cache_v2 reads the new namespace before warm keys exist', ?)
  `).run(`${workspaceId}:incident:0719`, workspaceId, now - 12 * 60_000);
  db.prepare(`
    insert or ignore into local_memories (id, workspace_id, title, summary, evidence_count, confidence, created_at)
    values (?, ?, 'Cold namespace migration pattern', 'Feature-flag activation can expose a cold cache namespace before migration warming completes. Require a legacy-key fallback and red-to-green proof.', 6, 92, ?)
  `).run(`${workspaceId}:memory:cache-v2`, workspaceId, now - 11 * 60_000);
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
  db.close();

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
  const workspaceId = randomUUID();
  const salt = randomBytes(16);
  const now = Date.now();
  const db = openDatabase();

  try {
    db.transaction(() => {
      db.prepare(
        "insert into local_users (id, email, full_name, password_hash, password_salt, created_at) values (?, ?, ?, ?, ?, ?)",
      ).run(userId, email, input.fullName.trim(), hashPassword(input.password, salt), salt.toString("base64url"), now);
      db.prepare(
        "insert into local_workspaces (id, name, slug, created_by, created_at) values (?, ?, ?, ?, ?)",
      ).run(workspaceId, `${input.fullName.trim()}'s workspace`, `workspace-${userId.replaceAll("-", "").slice(0, 12)}`, userId, now);
      db.prepare(
        "insert into local_workspace_members (workspace_id, user_id, role) values (?, ?, 'owner')",
      ).run(workspaceId, userId);
      db.prepare(
        "insert into local_projects (id, workspace_id, name, service_name, repository_url, synthetic, created_at) values (?, ?, ?, ?, ?, 1, ?)",
      ).run(
        randomUUID(),
        workspaceId,
        "checkout-service",
        "checkout-service",
        "https://github.com/m-faizananwar/atlas-checkout-service",
        now,
      );
    })();
  } catch (error) {
    db.close();
    if (error instanceof Error && error.message.includes("UNIQUE constraint failed: local_users.email")) {
      return { ok: false, reason: "exists" };
    }
    return { ok: false, reason: "failed" };
  }
  db.close();
  await issueSession(userId);
  return { ok: true };
}

export async function signInLocalAccount(input: { email: string; password: string }) {
  const db = openDatabase();
  const row = db.prepare(
    "select id, password_hash, password_salt from local_users where email = ?",
  ).get(normalizeEmail(input.email)) as { id: string; password_hash: string; password_salt: string } | undefined;
  db.close();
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
  const token = await currentSessionToken();
  if (!token) return null;
  const now = Date.now();
  const db = openDatabase();
  const row = db.prepare(`
    select
      u.id as user_id, u.email, u.full_name,
      w.id as workspace_id, w.name as workspace_name, w.slug as workspace_slug,
      m.role
    from local_sessions s
    join local_users u on u.id = s.user_id
    join local_workspace_members m on m.user_id = u.id
    join local_workspaces w on w.id = m.workspace_id
    where s.token_hash = ? and s.expires_at > ?
    order by w.created_at asc
    limit 1
  `).get(tokenHash(token), now) as {
    user_id: string;
    email: string;
    full_name: string;
    workspace_id: string;
    workspace_name: string;
    workspace_slug: string;
    role: string;
  } | undefined;
  if (!row) {
    db.prepare("delete from local_sessions where token_hash = ?").run(tokenHash(token));
    db.close();
    return null;
  }
  ensureOperationalSeed(db, row.workspace_id);
  const projects = db.prepare(
    "select id, name, service_name, repository_url from local_projects where workspace_id = ? order by created_at asc limit 6",
  ).all(row.workspace_id) as LocalWorkspaceContext["projects"];
  db.close();
  return {
    user: { id: row.user_id, email: row.email, fullName: row.full_name },
    workspace: { id: row.workspace_id, name: row.workspace_name, slug: row.workspace_slug },
    role: row.role,
    projects,
  };
}

export type LocalOperationalData = {
  deployments: Array<{ id: string; version: string; status: string; risk: number; commitSha: string; createdAt: number }>;
  incidents: Array<{ id: string; title: string; status: string; severity: string; rootCause: string; createdAt: number }>;
  memories: Array<{ id: string; title: string; summary: string; evidenceCount: number; confidence: number; createdAt: number }>;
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
  db.close();
  return { deployments, incidents, memories };
}

export async function connectLocalRepository(input: { name: string; repositoryUrl: string }) {
  const context = await getLocalWorkspaceContext();
  if (!context) return { ok: false as const, reason: "unauthorized" as const };
  const db = openDatabase();
  const existing = db.prepare(
    "select id from local_projects where workspace_id = ? and repository_url = ?",
  ).get(context.workspace.id, input.repositoryUrl) as { id: string } | undefined;
  if (existing) {
    db.close();
    return { ok: false as const, reason: "exists" as const };
  }
  db.prepare(
    "insert into local_projects (id, workspace_id, name, service_name, repository_url, synthetic, created_at) values (?, ?, ?, ?, ?, 0, ?)",
  ).run(randomUUID(), context.workspace.id, input.name, input.name, input.repositoryUrl, Date.now());
  db.close();
  return { ok: true as const };
}

export async function updateLocalWorkspace(input: { fullName: string; workspaceName: string }) {
  const context = await getLocalWorkspaceContext();
  if (!context) return false;
  const db = openDatabase();
  db.transaction(() => {
    db.prepare("update local_users set full_name = ? where id = ?").run(input.fullName, context.user.id);
    db.prepare("update local_workspaces set name = ? where id = ?").run(input.workspaceName, context.workspace.id);
  })();
  db.close();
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
    db.close();
    return false;
  }
  const salt = randomBytes(16);
  db.prepare("update local_users set password_hash = ?, password_salt = ? where id = ?").run(
    hashPassword(password, salt),
    salt.toString("base64url"),
    session.user_id,
  );
  db.close();
  return true;
}

export async function signOutLocalAccount() {
  const token = await currentSessionToken();
  if (token) {
    const db = openDatabase();
    db.prepare("delete from local_sessions where token_hash = ?").run(tokenHash(token));
    db.close();
  }
  const cookieStore = await cookies();
  cookieStore.delete(LOCAL_SESSION_COOKIE);
}
