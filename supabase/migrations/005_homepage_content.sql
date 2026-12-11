-- Content for the home page: gallery/slider photos, leaders (committee and messages), important links.
create table public.gallery (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  image_path text not null,
  video_url text check (video_url ~* '^https?://'),
  in_slider boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.leaders (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  designation text not null,
  message text,
  photo_path text,
  phone text,
  email text,
  facebook_url text check (facebook_url ~* '^https?://'),
  sort_order int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.links (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  url text not null check (url ~* '^https?://'),
  sort_order int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.settings add column reg_no text;

do $$
declare t text;
begin
  foreach t in array array['gallery','leaders','links'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy public_read on public.%I for select to anon, authenticated using (true)', t);
    execute format($p$create policy admin_all on public.%I for all to authenticated
      using (public.has_role(array['super_admin','admin'])) with check (public.has_role(array['super_admin','admin']))$p$, t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
    execute format('create trigger log after insert or update or delete on public.%I for each row execute function public.log_activity()', t);
  end loop;
end $$;

-- Only totals are public, never the member or volunteer records themselves.
create function public.public_stats() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'members', (select count(*) from members where status = 'active'),
    'volunteers', (select count(*) from volunteers where status = 'active'),
    'projects', (select count(*) from projects where is_public),
    'events', (select count(*) from events where is_public))
$$;
revoke execute on function public.public_stats() from public;
grant execute on function public.public_stats() to anon, authenticated;
