-- One-time opening ceremony. The first press stores the date; later presses change nothing.
-- To show the ceremony again: update public.settings set launched_at = null;
alter table public.settings add column launched_at timestamptz;
create function public.inaugurate() returns timestamptz
language sql security definer set search_path = public as $$
  update settings set launched_at = coalesce(launched_at, now()) where id = 1 returning launched_at
$$;
revoke execute on function public.inaugurate() from public;
grant execute on function public.inaugurate() to anon, authenticated;
