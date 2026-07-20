#!/usr/bin/env node

import { randomBytes } from "node:crypto";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  console.error("Supabase URL, browser key, and server-only service-role key are required.");
  process.exit(2);
}

const authAdmin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const dataAdmin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
  global: { headers: { Authorization: `Bearer ${serviceKey}` } },
});
const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
const createdUsers = [];

function userClient() {
  return createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function deleteGeneratedUser(userId) {
  const { data: owned, error: ownedError } = await dataAdmin
    .from("workspaces")
    .select("id")
    .eq("created_by", userId);
  // If the workspace migration is not installed yet there cannot be a
  // provisioned workspace to remove; deleting the generated Auth user is safe.
  if (ownedError && ownedError.code !== "PGRST205") {
    throw new Error(`Could not locate generated workspaces: ${ownedError.message}`);
  }
  const workspaceIds = owned?.map((workspace) => workspace.id) ?? [];
  if (workspaceIds.length > 0) {
    const { error: workspaceError } = await dataAdmin
      .from("workspaces")
      .delete()
      .in("id", workspaceIds);
    if (workspaceError) throw new Error(`Could not delete generated workspaces: ${workspaceError.message}`);
  }
  const { error: userError } = await authAdmin.auth.admin.deleteUser(userId);
  if (userError) throw new Error(`Could not delete generated user: ${userError.message}`);
}

async function cleanupStaleGeneratedUsers() {
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await authAdmin.auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw new Error(`Could not list test users: ${error.message}`);
    const stale = data.users.filter((user) =>
      user.email?.startsWith("atlas-rls-") && user.email.endsWith("@example.test"));
    for (const user of stale) await deleteGeneratedUser(user.id);
    if (data.users.length < 100) break;
  }
}

async function createTestIdentity(label) {
  const email = `atlas-rls-${label}-${suffix}@example.test`;
  const password = `Atlas-${randomBytes(24).toString("base64url")}!`;
  const { data, error } = await authAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: `Atlas RLS ${label.toUpperCase()}` },
  });
  if (error || !data.user) throw new Error(`Could not create test user ${label}: ${error?.message}`);
  createdUsers.push(data.user.id);

  const client = userClient();
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw new Error(`Could not sign in test user ${label}: ${signInError.message}`);
  return { client, userId: data.user.id };
}

async function verifyEmptyAccount(identity, label) {
  const { data: profile, error: profileError } = await identity.client
    .from("profiles")
    .select("id,full_name")
    .single();
  if (profileError || profile?.id !== identity.userId) {
    throw new Error(`Profile trigger/RLS failed for ${label}: ${profileError?.message}`);
  }

  const { data: workspaces, error: workspaceError } = await identity.client
    .from("workspaces")
    .select("id,name");
  if (workspaceError || (workspaces?.length ?? 0) !== 0) {
    throw new Error(`New account ${label} should not have a workspace before repository attachment.`);
  }
}

async function provisionRepositoryWorkspace(identity, label) {
  const workspaceId = crypto.randomUUID();
  const slug = `repo-rls-${label.toLowerCase()}-${suffix}`.replace(/[^a-z0-9-]/g, "-").slice(0, 63);
  const { error: workspaceError } = await dataAdmin.from("workspaces").insert({
    id: workspaceId,
    name: `atlas-owner/repository-${label.toLowerCase()}`,
    slug,
    created_by: identity.userId,
  });
  if (workspaceError) throw new Error(`Could not provision repository workspace ${label}: ${workspaceError.message}`);
  const { error: membershipError } = await dataAdmin.from("workspace_members").insert({
    workspace_id: workspaceId,
    user_id: identity.userId,
    role: "owner",
  });
  if (membershipError) throw new Error(`Could not provision owner membership ${label}: ${membershipError.message}`);
  const { error: projectError } = await dataAdmin.from("projects").insert({
    workspace_id: workspaceId,
    name: `repository-${label.toLowerCase()}`,
    slug: `repository-${label.toLowerCase()}`,
    service_name: `repository-${label.toLowerCase()}`,
    repository_url: `https://github.com/atlas-owner/repository-${label.toLowerCase()}`,
    synthetic: false,
    created_by: identity.userId,
  });
  if (projectError) throw new Error(`Could not provision repository project ${label}: ${projectError.message}`);

  return { id: workspaceId };
}

await cleanupStaleGeneratedUsers();
if (process.argv.includes("--cleanup-only")) {
  console.log("PASS stale Atlas RLS test users removed");
  process.exit(0);
}

try {
  const a = await createTestIdentity("a");
  const b = await createTestIdentity("b");
  await verifyEmptyAccount(a, "A");
  await verifyEmptyAccount(b, "B");
  console.log("✓ two confirmed users received profiles and no fabricated starter workspace");
  const workspaceA = await provisionRepositoryWorkspace(a, "A");
  const workspaceB = await provisionRepositoryWorkspace(b, "B");
  console.log("✓ repository attachment provisioned one owner workspace and real project per repository");

  const { data: crossWorkspace, error: crossWorkspaceError } = await a.client
    .from("workspaces")
    .select("id")
    .eq("id", workspaceB.id);
  if (crossWorkspaceError || (crossWorkspace?.length ?? 0) !== 0) {
    throw new Error("User A could read user B's workspace.");
  }
  console.log("✓ cross-workspace read is hidden by RLS");

  const { data: crossProfiles, error: crossProfilesError } = await a.client
    .from("profiles")
    .select("id")
    .eq("id", b.userId);
  if (crossProfilesError || (crossProfiles?.length ?? 0) !== 0) {
    throw new Error("User A could read user B's profile.");
  }
  console.log("✓ cross-profile read is hidden by RLS");

  const { data: crossUpdate, error: crossUpdateError } = await a.client
    .from("workspaces")
    .update({ name: "RLS SHOULD BLOCK THIS" })
    .eq("id", workspaceB.id)
    .select("id");
  if (crossUpdateError || (crossUpdate?.length ?? 0) !== 0) {
    throw new Error("User A could mutate user B's workspace.");
  }
  console.log("✓ cross-workspace mutation affects zero rows");

  const ownName = "Atlas RLS A verified";
  const { data: ownUpdate, error: ownUpdateError } = await a.client
    .from("workspaces")
    .update({ name: ownName })
    .eq("id", workspaceA.id)
    .select("name")
    .single();
  if (ownUpdateError || ownUpdate?.name !== ownName) {
    throw new Error(`Owner could not update own workspace: ${ownUpdateError?.message}`);
  }
  console.log("✓ owner can update the owned workspace");

  console.log("PASS repository-first Supabase provisioning and two-account RLS isolation");
} finally {
  for (const userId of createdUsers) {
    await deleteGeneratedUser(userId);
  }
}
