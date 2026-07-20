-- Attribute incidents to a workspace.
--
-- The original memory schema is run-scoped: runs → incidents → memories, with
-- no link to a workspace. That was correct for the public sandbox, where a run
-- belongs to a browser rather than an account. It also meant an authenticated
-- workspace could never own an incident, which is why /app/incidents and
-- /app/memory had no write path and rendered empty for every user.
--
-- This adds the missing attribution. It is deliberately additive and nullable:
-- sandbox runs keep workspace_id null and behave exactly as before, and no
-- existing row changes meaning.

alter table public.incidents
  add column if not exists workspace_id uuid references public.workspaces(id) on delete cascade;

create index if not exists incidents_workspace_started_idx
  on public.incidents(workspace_id, started_at desc)
  where workspace_id is not null;

-- Memories reach a workspace through their incident. Denormalising the id onto
-- memories would let the two disagree, and a memory attributed to the wrong
-- workspace is a cross-tenant leak rather than a display bug.

-- Row-level security: a member reads only their own workspace's incidents.
-- Membership is checked against workspace_members rather than trusting a
-- client-supplied workspace id.
drop policy if exists "workspace members read incidents" on public.incidents;
create policy "workspace members read incidents"
  on public.incidents for select
  using (
    workspace_id is not null
    and exists (
      select 1 from public.workspace_members m
      where m.workspace_id = incidents.workspace_id
        and m.user_id = auth.uid()
    )
  );

drop policy if exists "workspace members read memories" on public.memories;
create policy "workspace members read memories"
  on public.memories for select
  using (
    exists (
      select 1
      from public.incidents i
      join public.workspace_members m on m.workspace_id = i.workspace_id
      where i.id = memories.incident_id
        and m.user_id = auth.uid()
    )
  );

-- Writes go through the server with the service role, which bypasses RLS.
-- No insert policy is granted to authenticated users: a browser must not be
-- able to author an incident record directly, or the incident log stops being
-- evidence and becomes user input.
