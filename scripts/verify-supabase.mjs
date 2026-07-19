#!/usr/bin/env node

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

const expectedTables = [
  "runs",
  "incidents",
  "events",
  "evidence",
  "patches",
  "verifications",
  "postmortems",
  "memories",
  "profiles",
  "workspaces",
  "workspace_members",
  "projects",
  "github_installations",
  "github_repositories",
  "github_webhook_deliveries",
];

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

let failed = false;
for (const table of expectedTables) {
  const { error } = await admin
    .from(table)
    .select("*")
    .limit(0);
  if (error) {
    console.error(`✗ ${table}: ${error.code || "query failed"}`);
    failed = true;
  } else {
    console.log(`✓ ${table}`);
  }
}

const anonymous = createClient(url, anonKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const { data: anonymousProfiles, error: anonymousError } = await anonymous
  .from("profiles")
  .select("id")
  .limit(1);

if (!anonymousError && (anonymousProfiles?.length ?? 0) > 0) {
  console.error("✗ anonymous profile read unexpectedly returned data");
  failed = true;
} else {
  console.log("✓ anonymous profile read exposes no rows");
}

if (failed) {
  console.error("Supabase schema verification failed.");
  process.exit(1);
}

console.log("PASS Supabase schema and anonymous-read boundary");
