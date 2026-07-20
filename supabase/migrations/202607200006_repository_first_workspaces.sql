-- Accounts begin without a workspace. A repository workspace is provisioned
-- only after Atlas verifies the user's GitHub App installation and repository
-- selection. Existing workspaces and their history are deliberately preserved.

-- Remove only the exact starter workspaces created by the old signup trigger.
-- Any workspace with a GitHub repository, a non-starter project, or a changed
-- slug is preserved. Cascades remove the matching membership/starter project.
delete from public.workspaces as workspace
where workspace.slug = 'workspace-' || left(replace(workspace.created_by::text, '-', ''), 12)
  and not exists (
    select 1 from public.github_repositories as repository
    where repository.workspace_id = workspace.id
  )
  and not exists (
    select 1 from public.projects as project
    where project.workspace_id = workspace.id
      and not (
        project.slug = 'checkout-service'
        and project.synthetic = true
        and project.repository_url = 'https://github.com/m-faizananwar/atlas-checkout-service'
      )
  );

create or replace function public.handle_new_atlas_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  display_name text := left(
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(new.email, '@', 1),
      'Atlas'
    ),
    60
  );
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), display_name)
  on conflict (id) do update set
    email = excluded.email,
    full_name = excluded.full_name,
    updated_at = now();

  return new;
end;
$$;

revoke all on function public.handle_new_atlas_user() from public;

comment on function public.handle_new_atlas_user() is
  'Creates account profile only. Repository workspaces are provisioned after verified GitHub attachment.';
