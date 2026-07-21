-- Engineering notes: uploaded team chats, discussions, and decisions.
--
-- Engineering Memory read commits, PRs, incidents and repairs — the record of
-- what happened. It could not read why: the Slack thread, the meeting, the
-- decision behind a change. These notes are that context, uploaded by the
-- workspace, and they join the same embedding search the memory agent already
-- runs — so a question can be answered from the discussion, not only the diff.
--
-- Workspace-scoped and RLS-guarded like everything else here. Writes go through
-- the server with the service role; a member reads only their own workspace's
-- notes.

create table if not exists public.engineering_notes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null,
  source text not null default 'chat',
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists engineering_notes_ws_idx
  on public.engineering_notes(workspace_id, created_at desc);

alter table public.engineering_notes enable row level security;

drop policy if exists "workspace members read notes" on public.engineering_notes;
create policy "workspace members read notes"
  on public.engineering_notes for select
  using (
    exists (
      select 1 from public.workspace_members m
      where m.workspace_id = engineering_notes.workspace_id
        and m.user_id = auth.uid()
    )
  );

-- No insert policy for authenticated users: notes are written server-side with
-- the service role, so the content that feeds the agent cannot be forged by a
-- raw client bypassing the app's size and scope checks.
