-- After creating your user in Authentication > Users, put your email below and run this.
update public.profiles set role = 'super_admin' where email = 'YOUR_EMAIL@example.com';
