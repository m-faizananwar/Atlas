create extension if not exists pgcrypto;

create table public.runs (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique,
  mode text not null check (mode in ('replay', 'record', 'live', 'hybrid')),
  status text not null default 'ready',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz
);

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.runs(id) on delete cascade,
  external_id text not null,
  synthetic boolean not null default true,
  severity text not null,
  status text not null,
  summary text,
  root_cause jsonb,
  started_at timestamptz not null,
  recovered_at timestamptz,
  created_at timestamptz not null default now(),
  unique (run_id, external_id)
);

create table public.events (
  id bigint generated always as identity primary key,
  run_id uuid not null references public.runs(id) on delete cascade,
  seq bigint not null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (run_id, seq)
);

create table public.evidence (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  evidence_key text not null,
  source text not null check (source in ('commit', 'log', 'metric_window', 'flag_event', 'deploy_event')),
  label text not null,
  locator text not null,
  claim_kind text check (claim_kind in ('observed', 'inferred', 'uncertain')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (incident_id, evidence_key)
);

create table public.patches (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  summary text not null,
  files_changed jsonb not null default '[]'::jsonb,
  diff text not null,
  blast_radius text,
  created_at timestamptz not null default now(),
  unique (incident_id)
);

create table public.verifications (
  id uuid primary key default gen_random_uuid(),
  patch_id uuid not null references public.patches(id) on delete cascade,
  failed_before boolean not null,
  passed_after boolean not null,
  tests jsonb not null default '[]'::jsonb,
  output text,
  verified_at timestamptz not null default now(),
  unique (patch_id)
);

create table public.postmortems (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null unique references public.incidents(id) on delete cascade,
  title text not null,
  markdown text not null,
  created_at timestamptz not null default now()
);

create table public.memories (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  scope_key text not null default 'demo:synthetic:v1',
  memory_type text not null,
  content text not null,
  fingerprint text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (incident_id, memory_type)
);

create index events_run_occurred_idx on public.events(run_id, occurred_at);
create index incidents_status_idx on public.incidents(status, started_at desc);
create index memories_scope_fingerprint_idx on public.memories(scope_key, fingerprint) where fingerprint is not null;

alter table public.runs enable row level security;
alter table public.incidents enable row level security;
alter table public.events enable row level security;
alter table public.evidence enable row level security;
alter table public.patches enable row level security;
alter table public.verifications enable row level security;
alter table public.postmortems enable row level security;
alter table public.memories enable row level security;

-- No anonymous policies by design. Hosted persistence is mediated by Atlas's
-- server-only storage adapter. The service role must never reach the browser.
