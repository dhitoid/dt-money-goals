-- DT COMMAND CENTER: module trial and manual payment verification
-- Trial duration: 1 hour. Admin: nourmaand@gmail.com.
-- Existing accounts are grandfathered with all three modules unlocked.

create table if not exists public.module_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  trial_started_at timestamptz not null default now(),
  trial_ends_at timestamptz not null,
  finance_unlocked boolean not null default false,
  property_crm_unlocked boolean not null default false,
  website_manager_unlocked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.module_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  module_key text not null check (module_key in ('finance', 'property_crm', 'website_manager')),
  amount_idr bigint not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  proof_path text not null,
  scan_data jsonb not null default '{}'::jsonb,
  admin_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists module_orders_user_created_idx
  on public.module_orders(user_id, created_at desc);
create index if not exists module_orders_status_created_idx
  on public.module_orders(status, created_at desc);

alter table public.module_access enable row level security;
alter table public.module_orders enable row level security;

drop policy if exists "Users read own module access" on public.module_access;
create policy "Users read own module access"
  on public.module_access for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Admin reads all module access" on public.module_access;
create policy "Admin reads all module access"
  on public.module_access for select to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'nourmaand@gmail.com');

drop policy if exists "Users read own module orders" on public.module_orders;
create policy "Users read own module orders"
  on public.module_orders for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Admin reads all module orders" on public.module_orders;
create policy "Admin reads all module orders"
  on public.module_orders for select to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'nourmaand@gmail.com');

drop policy if exists "Users create own pending module orders" on public.module_orders;
create policy "Users create own pending module orders"
  on public.module_orders for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
  );

drop policy if exists "Admin reviews module orders" on public.module_orders;
create policy "Admin reviews module orders"
  on public.module_orders for update to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'nourmaand@gmail.com')
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'nourmaand@gmail.com');

create or replace function public.set_module_order_amount()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.amount_idr := case new.module_key
    when 'finance' then 99000
    when 'property_crm' then 555000
    when 'website_manager' then 199000
  end;
  return new;
end;
$$;

drop trigger if exists set_module_order_amount_before_insert on public.module_orders;
create trigger set_module_order_amount_before_insert
before insert on public.module_orders
for each row execute function public.set_module_order_amount();

create or replace function public.apply_approved_module_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status is distinct from 'approved' and new.status = 'approved' then
    update public.module_access
    set
      finance_unlocked = finance_unlocked or (new.module_key = 'finance'),
      property_crm_unlocked = property_crm_unlocked or (new.module_key = 'property_crm'),
      website_manager_unlocked = website_manager_unlocked or (new.module_key = 'website_manager'),
      updated_at = now()
    where user_id = new.user_id;
    new.reviewed_at := coalesce(new.reviewed_at, now());
  end if;

  if old.status is distinct from new.status and new.status in ('approved', 'rejected') then
    new.reviewed_at := coalesce(new.reviewed_at, now());
  end if;

  return new;
end;
$$;

drop trigger if exists apply_approved_module_order_after_review on public.module_orders;
create trigger apply_approved_module_order_after_review
before update of status on public.module_orders
for each row execute function public.apply_approved_module_order();

create or replace function public.create_module_trial_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.module_access (
    user_id, trial_started_at, trial_ends_at,
    finance_unlocked, property_crm_unlocked, website_manager_unlocked
  )
  values (new.id, now(), now() + interval '1 hour', false, false, false)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists create_module_trial_after_signup on auth.users;
create trigger create_module_trial_after_signup
after insert on auth.users
for each row execute function public.create_module_trial_for_new_user();

-- Preserve access for every account that existed before this migration.
insert into public.module_access (
  user_id, trial_started_at, trial_ends_at,
  finance_unlocked, property_crm_unlocked, website_manager_unlocked
)
select id, created_at, created_at, true, true, true
from auth.users
on conflict (user_id) do nothing;

-- Private storage for transfer proofs. Object path must start with the uploader's UUID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'module-payment-proofs',
  'module-payment-proofs',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'application/pdf']
)
on conflict (id) do update
set public = false, file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'application/pdf'];

drop policy if exists "Users upload own module payment proofs" on storage.objects;
create policy "Users upload own module payment proofs"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'module-payment-proofs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users read own module payment proofs" on storage.objects;
create policy "Users read own module payment proofs"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'module-payment-proofs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Admin reads module payment proofs" on storage.objects;
create policy "Admin reads module payment proofs"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'module-payment-proofs'
    and lower(coalesce(auth.jwt() ->> 'email', '')) = 'nourmaand@gmail.com'
  );

grant select, insert on public.module_orders to authenticated;
grant update on public.module_orders to authenticated;
grant select on public.module_access to authenticated;
