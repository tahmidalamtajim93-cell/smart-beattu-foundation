-- Smart BeatTU Foundation: schema, roles, row level security, storage.
-- Run once in Supabase Dashboard > SQL Editor.

create type public.app_role as enum ('super_admin','admin','accountant','member');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role public.app_role not null default 'member',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence public.member_code_seq;

create table public.members (
  id uuid primary key default gen_random_uuid(),
  member_code text not null unique default ('SBF-' || lpad(nextval('public.member_code_seq')::text, 4, '0')),
  full_name text not null check (length(trim(full_name)) > 0),
  phone text,
  email text,
  address text,
  blood_group text,
  joining_date date not null default current_date,
  status text not null default 'active' check (status in ('active','inactive','suspended')),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.donors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  phone text,
  email text,
  address text,
  member_id uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  description text,
  budget numeric(12,2) not null default 0 check (budget >= 0),
  start_date date,
  end_date date,
  status text not null default 'planned' check (status in ('planned','ongoing','completed','cancelled')),
  progress int not null default 0 check (progress between 0 and 100),
  image_path text,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);

create table public.donations (
  id uuid primary key default gen_random_uuid(),
  donor_id uuid not null references public.donors(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  donation_date date not null default current_date,
  payment_method text not null check (payment_method in ('cash','bkash','nagad','bank_transfer')),
  category text not null default 'General',
  reference text,
  project_id uuid references public.projects(id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  expense_date date not null default current_date,
  responsible_person text,
  project_id uuid references public.projects(id) on delete set null,
  receipt_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  description text,
  event_date date not null,
  location text,
  status text not null default 'upcoming' check (status in ('upcoming','ongoing','completed','cancelled')),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.event_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  phone text,
  created_at timestamptz not null default now()
);

create table public.volunteers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  phone text,
  email text,
  address text,
  skills text,
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.volunteer_assignments (
  id uuid primary key default gen_random_uuid(),
  volunteer_id uuid not null references public.volunteers(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (volunteer_id, project_id)
);

create table public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  body text not null,
  notice_date date not null default current_date,
  is_important boolean not null default false,
  is_published boolean not null default true,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.settings (
  id int primary key default 1 check (id = 1),
  about text,
  mission text,
  phone text,
  email text,
  address text,
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (1);

create table public.activity_logs (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity text not null,
  label text,
  created_at timestamptz not null default now()
);

create index on public.members (status);
create index on public.members (joining_date);
create index on public.donors (member_id);
create index on public.donations (donation_date);
create index on public.donations (donor_id);
create index on public.donations (project_id);
create index on public.expenses (expense_date);
create index on public.expenses (project_id);
create index on public.events (event_date);
create index on public.event_participants (event_id);
create index on public.volunteer_assignments (project_id);
create index on public.notices (notice_date);
create index on public.activity_logs (created_at desc);

-- ---------- functions and triggers ----------
create function public.my_role() returns public.app_role
language sql stable security definer set search_path = public as
$$ select role from public.profiles where id = auth.uid() $$;

create function public.has_role(roles text[]) returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce(public.my_role()::text = any(roles), false) $$;

create function public.touch_updated_at() returns trigger language plpgsql as
$$ begin new.updated_at = now(); return new; end $$;

create function public.log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  insert into public.activity_logs (user_id, action, entity, label)
  values (
    (select id from public.profiles where id = auth.uid()),
    lower(tg_op), tg_table_name,
    coalesce(r->>'full_name', r->>'name', r->>'title', r->>'description', r->>'amount')
  );
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','members','donors','donations','expenses','projects','events','volunteers','notices','settings'] loop
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
  foreach t in array array['members','donors','donations','expenses','projects','events','volunteers','notices'] loop
    execute format('create trigger log after insert or update or delete on public.%I for each row execute function public.log_activity()', t);
  end loop;
end $$;

-- Every new account starts as "member". Roles are never taken from sign-up data.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- The last super admin cannot be demoted.
create function public.keep_one_super_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'super_admin' and new.role <> 'super_admin'
     and not exists (select 1 from public.profiles where role = 'super_admin' and id <> old.id) then
    raise exception 'At least one Super Admin is required';
  end if;
  return new;
end $$;
create trigger keep_super_admin before update on public.profiles
for each row execute function public.keep_one_super_admin();

-- Dashboard totals, computed in the database. Respects the caller's RLS.
create function public.dashboard_stats() returns json
language sql stable security invoker set search_path = public as $$
  select json_build_object(
    'total_members',  (select count(*) from members),
    'active_members', (select count(*) from members where status = 'active'),
    'total_donations',(select coalesce(sum(amount),0) from donations),
    'total_expenses', (select coalesce(sum(amount),0) from expenses),
    'balance',        (select coalesce(sum(amount),0) from donations) - (select coalesce(sum(amount),0) from expenses),
    'total_projects', (select count(*) from projects),
    'completed_projects', (select count(*) from projects where status = 'completed'),
    'upcoming_events', (select count(*) from events where status = 'upcoming' and event_date >= current_date)
  )
$$;

-- ---------- row level security ----------
do $$
declare t text;
begin
  foreach t in array array['profiles','members','donors','donations','expenses','projects','events','event_participants','volunteers','volunteer_assignments','notices','settings','activity_logs'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  -- full access for super_admin and admin
  foreach t in array array['members','donors','donations','expenses','projects','events','event_participants','volunteers','volunteer_assignments','notices'] loop
    execute format($p$create policy admin_all on public.%I for all to authenticated
      using (public.has_role(array['super_admin','admin'])) with check (public.has_role(array['super_admin','admin']))$p$, t);
  end loop;
  -- accountant manages money records
  foreach t in array array['donors','donations','expenses'] loop
    execute format($p$create policy accountant_all on public.%I for all to authenticated
      using (public.has_role(array['accountant'])) with check (public.has_role(array['accountant']))$p$, t);
  end loop;
  foreach t in array array['members','projects','events'] loop
    execute format($p$create policy accountant_read on public.%I for select to authenticated
      using (public.has_role(array['accountant']))$p$, t);
  end loop;
end $$;

create policy own_member_record on public.members for select to authenticated
  using (lower(email) = lower(auth.jwt()->>'email'));

create policy public_projects on public.projects for select to anon, authenticated using (is_public);
create policy public_events on public.events for select to anon, authenticated using (is_public);
create policy public_notices on public.notices for select to anon, authenticated using (is_published);
create policy public_settings on public.settings for select to anon, authenticated using (true);
create policy admin_settings on public.settings for update to authenticated
  using (public.has_role(array['super_admin','admin'])) with check (public.has_role(array['super_admin','admin']));

create policy read_profiles on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role(array['super_admin','admin']));
create policy super_admin_roles on public.profiles for update to authenticated
  using (public.has_role(array['super_admin'])) with check (public.has_role(array['super_admin']));

create policy read_logs on public.activity_logs for select to authenticated
  using (public.has_role(array['super_admin','admin']));

grant usage on schema public to anon, authenticated;
grant select on public.projects, public.events, public.notices, public.settings to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;
revoke insert, update, delete on public.activity_logs from authenticated;
revoke insert, delete on public.profiles from authenticated;
revoke all on public.profiles, public.members, public.donors, public.donations, public.expenses,
  public.event_participants, public.volunteers, public.volunteer_assignments, public.activity_logs from anon;
revoke insert, update, delete on public.projects, public.events, public.notices, public.settings from anon;
revoke execute on function public.dashboard_stats() from anon, public;
grant execute on function public.dashboard_stats() to authenticated;

-- Supabase grants broad table privileges by default; remove the ones the app never needs.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
revoke execute on function public.handle_new_user(), public.log_activity(), public.keep_one_super_admin() from public, anon, authenticated;
