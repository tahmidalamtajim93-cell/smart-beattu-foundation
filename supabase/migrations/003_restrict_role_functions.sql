-- Signed-out visitors do not need to call the role helper functions.
revoke execute on function public.has_role(text[]), public.my_role() from public, anon;
grant execute on function public.has_role(text[]), public.my_role() to authenticated;
