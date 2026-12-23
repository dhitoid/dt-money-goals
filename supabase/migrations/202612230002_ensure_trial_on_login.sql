-- Ensure every authenticated user has a module access row on login.
-- Existing rows are preserved; only missing rows receive a fresh one-hour trial.
create or replace function public.ensure_module_trial_for_user()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  insert into public.module_access (
    user_id,
    trial_started_at,
    trial_ends_at,
    finance_unlocked,
    property_crm_unlocked,
    website_manager_unlocked
  )
  values (
    current_user_id,
    now(),
    now() + interval '1 hour',
    false,
    false,
    false
  )
  on conflict (user_id) do nothing;
end;
$$;

revoke all on function public.ensure_module_trial_for_user() from public;
grant execute on function public.ensure_module_trial_for_user() to authenticated;
