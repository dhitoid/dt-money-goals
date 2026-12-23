-- Start a one-hour trial for accounts that predate the trial system.
-- Keep the administrator exempt and preserve any modules with approved payments.
update public.module_access as access
set
  trial_started_at = now(),
  trial_ends_at = now() + interval '1 hour',
  finance_unlocked = exists (
    select 1
    from public.module_orders as orders
    where orders.user_id = access.user_id
      and orders.module_key = 'finance'
      and orders.status = 'approved'
  ),
  property_crm_unlocked = exists (
    select 1
    from public.module_orders as orders
    where orders.user_id = access.user_id
      and orders.module_key = 'property_crm'
      and orders.status = 'approved'
  ),
  website_manager_unlocked = exists (
    select 1
    from public.module_orders as orders
    where orders.user_id = access.user_id
      and orders.module_key = 'website_manager'
      and orders.status = 'approved'
  ),
  updated_at = now()
where not exists (
  select 1
  from auth.users as account
  where account.id = access.user_id
    and lower(coalesce(account.email, '')) = 'nourmaand@gmail.com'
);
