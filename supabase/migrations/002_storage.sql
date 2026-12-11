-- File storage: "media" is public (project images); "private" holds member photos and receipts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media','media',true,5242880,array['image/jpeg','image/png','image/webp']),
  ('private','private',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

create policy media_admin on storage.objects for all to authenticated
  using (bucket_id = 'media' and public.has_role(array['super_admin','admin']))
  with check (bucket_id = 'media' and public.has_role(array['super_admin','admin']));

create policy private_admin on storage.objects for all to authenticated
  using (bucket_id = 'private' and public.has_role(array['super_admin','admin']))
  with check (bucket_id = 'private' and public.has_role(array['super_admin','admin']));

create policy receipts_accountant on storage.objects for all to authenticated
  using (bucket_id = 'private' and name like 'receipts/%' and public.has_role(array['accountant']))
  with check (bucket_id = 'private' and name like 'receipts/%' and public.has_role(array['accountant']));
