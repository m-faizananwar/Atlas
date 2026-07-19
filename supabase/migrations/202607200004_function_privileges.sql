-- Security-definer helpers are policy internals, not anonymous RPC endpoints.
-- This follow-up migration is intentionally separate because earlier projects
-- may already have applied the original workspace migration.
grant usage on schema public to authenticated;

revoke all on function public.is_workspace_member(uuid) from public;
revoke all on function public.workspace_role(uuid) from public;
revoke all on function public.handle_new_atlas_user() from public;

grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.workspace_role(uuid) to authenticated;
