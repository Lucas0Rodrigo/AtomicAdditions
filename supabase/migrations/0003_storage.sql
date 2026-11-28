-- =====================================================================
-- Storage buckets and policies
--   bug-attachments         private
--   suggestion-attachments  private
--   changelog-media         public (images shown in published posts)
-- Visitors upload through short-lived signed upload URLs issued by the
-- `submission-prepare` Edge Function, so they need no storage policies.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('bug-attachments', 'bug-attachments', false, 10485760,
    array['text/plain','application/json','application/zip','application/x-zip-compressed','image/png','image/jpeg','image/webp']),
  ('suggestion-attachments', 'suggestion-attachments', false, 10485760,
    array['text/plain','application/json','application/zip','application/x-zip-compressed','image/png','image/jpeg','image/webp']),
  ('changelog-media', 'changelog-media', true, 5242880,
    array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Admins can read (and therefore create signed download URLs for) and delete private files.
create policy "Admins read private attachments" on storage.objects
  for select to authenticated
  using (bucket_id in ('bug-attachments','suggestion-attachments') and public.is_admin());

create policy "Admins delete private attachments" on storage.objects
  for delete to authenticated
  using (bucket_id in ('bug-attachments','suggestion-attachments') and public.is_admin());

-- Admins manage changelog media. Public files are served via the public URL
-- (no listing is possible because there is no anonymous SELECT policy).
create policy "Admins manage changelog media" on storage.objects
  for all to authenticated
  using (bucket_id = 'changelog-media' and public.is_admin())
  with check (bucket_id = 'changelog-media' and public.is_admin());
