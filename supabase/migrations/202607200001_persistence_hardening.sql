-- Upgrade databases that applied the initial Atlas schema before persistence
-- upserts and scoped Engineering Memory were introduced.

alter table public.memories
  add column if not exists scope_key text not null default 'demo:synthetic:v1';

create unique index if not exists patches_incident_id_key
  on public.patches(incident_id);

create unique index if not exists verifications_patch_id_key
  on public.verifications(patch_id);

create unique index if not exists memories_incident_id_memory_type_key
  on public.memories(incident_id, memory_type);

drop index if exists public.memories_fingerprint_idx;

create index if not exists memories_scope_fingerprint_idx
  on public.memories(scope_key, fingerprint)
  where fingerprint is not null;
