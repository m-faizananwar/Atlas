create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,62}$'),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  slug text not null,
  service_name text,
  repository_url text,
  synthetic boolean not null default true,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, slug)
);

create index workspace_members_user_idx on public.workspace_members(user_id);
create index projects_workspace_idx on public.projects(workspace_id, updated_at desc);

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.projects enable row level security;

grant usage on schema public to authenticated;

create or replace function public.is_workspace_member(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = target_workspace_id and user_id = auth.uid()
  );
$$;

create or replace function public.workspace_role(target_workspace_id uuid)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role from public.workspace_members
  where workspace_id = target_workspace_id and user_id = auth.uid()
  limit 1;
$$;

revoke all on function public.is_workspace_member(uuid) from public;
revoke all on function public.workspace_role(uuid) from public;

create policy "profiles_select_self" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "profiles_update_self" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "workspaces_select_members" on public.workspaces
  for select to authenticated using (public.is_workspace_member(id));
create policy "workspaces_update_owners" on public.workspaces
  for update to authenticated using (public.workspace_role(id) = 'owner')
  with check (public.workspace_role(id) = 'owner');

create policy "members_select_workspace" on public.workspace_members
  for select to authenticated using (public.is_workspace_member(workspace_id));
create policy "members_manage_owners" on public.workspace_members
  for all to authenticated using (public.workspace_role(workspace_id) = 'owner')
  with check (public.workspace_role(workspace_id) = 'owner');

create policy "projects_select_members" on public.projects
  for select to authenticated using (public.is_workspace_member(workspace_id));
create policy "projects_insert_editors" on public.projects
  for insert to authenticated with check (
    created_by = auth.uid() and public.workspace_role(workspace_id) in ('owner', 'editor')
  );
create policy "projects_update_editors" on public.projects
  for update to authenticated using (public.workspace_role(workspace_id) in ('owner', 'editor'))
  with check (public.workspace_role(workspace_id) in ('owner', 'editor'));
create policy "projects_delete_owners" on public.projects
  for delete to authenticated using (public.workspace_role(workspace_id) = 'owner');

grant select, update on public.profiles to authenticated;
grant select, update on public.workspaces to authenticated;
grant select, insert, update, delete on public.workspace_members to authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.workspace_role(uuid) to authenticated;

create or replace function public.handle_new_atlas_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  new_workspace_id uuid := gen_random_uuid();
  display_name text := left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1), 'Atlas'), 60);
  workspace_slug text := 'workspace-' || left(replace(new.id::text, '-', ''), 12);
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), display_name);

  insert into public.workspaces (id, name, slug, created_by)
  values (new_workspace_id, display_name || '''s workspace', workspace_slug, new.id);

  insert into public.workspace_members (workspace_id, user_id, role)
  values (new_workspace_id, new.id, 'owner');

  insert into public.projects (workspace_id, name, slug, service_name, repository_url, synthetic, created_by)
  values (
    new_workspace_id,
    'checkout-service',
    'checkout-service',
    'checkout-service',
    'https://github.com/m-faizananwar/atlas-checkout-service',
    true,
    new.id
  );

  return new;
end;
$$;

revoke all on function public.handle_new_atlas_user() from public;

create trigger on_auth_user_created_atlas
  after insert on auth.users
  for each row execute procedure public.handle_new_atlas_user();
