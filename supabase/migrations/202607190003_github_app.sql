create table public.github_installations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  github_installation_id bigint not null unique,
  account_id bigint not null,
  account_login text not null,
  account_type text not null,
  repository_selection text not null,
  permissions jsonb not null default '{}'::jsonb,
  status text not null check (status in ('active', 'suspended', 'uninstalled')) default 'active',
  installed_by uuid references auth.users(id) on delete set null,
  installed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  uninstalled_at timestamptz,
  unique (workspace_id, github_installation_id)
);

create table public.github_repositories (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  installation_id uuid not null references public.github_installations(id) on delete cascade,
  github_repository_id bigint not null unique,
  name text not null,
  full_name text not null,
  owner_login text not null,
  html_url text not null,
  default_branch text not null,
  private boolean not null default false,
  archived boolean not null default false,
  sync_status text not null check (sync_status in ('active', 'removed', 'uninstalled')) default 'active',
  last_synced_at timestamptz not null default now(),
  unique (workspace_id, github_repository_id)
);

create table public.github_webhook_deliveries (
  delivery_id uuid primary key,
  event_name text not null,
  received_at timestamptz not null default now()
);

create index github_installations_workspace_idx on public.github_installations(workspace_id, updated_at desc);
create index github_repositories_workspace_idx on public.github_repositories(workspace_id, last_synced_at desc);

alter table public.github_installations enable row level security;
alter table public.github_repositories enable row level security;
alter table public.github_webhook_deliveries enable row level security;

create policy "github_installations_select_members" on public.github_installations
  for select to authenticated using (public.is_workspace_member(workspace_id));
create policy "github_installations_insert_editors" on public.github_installations
  for insert to authenticated with check (
    installed_by = auth.uid() and public.workspace_role(workspace_id) in ('owner', 'editor')
  );
create policy "github_installations_update_editors" on public.github_installations
  for update to authenticated using (public.workspace_role(workspace_id) in ('owner', 'editor'))
  with check (public.workspace_role(workspace_id) in ('owner', 'editor'));

create policy "github_repositories_select_members" on public.github_repositories
  for select to authenticated using (public.is_workspace_member(workspace_id));
create policy "github_repositories_insert_editors" on public.github_repositories
  for insert to authenticated with check (public.workspace_role(workspace_id) in ('owner', 'editor'));
create policy "github_repositories_update_editors" on public.github_repositories
  for update to authenticated using (public.workspace_role(workspace_id) in ('owner', 'editor'))
  with check (public.workspace_role(workspace_id) in ('owner', 'editor'));

grant select, insert, update on public.github_installations to authenticated;
grant select, insert, update on public.github_repositories to authenticated;

-- No authenticated or anonymous grants/policies exist for webhook deliveries.
-- The signed webhook route writes through the server-only service-role client.
