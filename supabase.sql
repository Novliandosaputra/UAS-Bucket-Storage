-- Jalankan sekali di Supabase SQL Editor.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('bucket-akademik', 'bucket-akademik', true, 20971520, array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel','image/jpeg']),
  ('bucket-dosen', 'bucket-dosen', true, 20971520, array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel','image/jpeg']),
  ('bucket-materi', 'bucket-materi', true, 20971520, array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel','image/jpeg']),
  ('bucket-administrasi', 'bucket-administrasi', true, 20971520, array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel','image/jpeg']),
  ('bucket-arsip', 'bucket-arsip', true, 20971520, array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel','image/jpeg'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public file read" on storage.objects;
create policy "Public file read"
on storage.objects for select
to anon, authenticated
using (bucket_id in (
  'bucket-akademik',
  'bucket-dosen',
  'bucket-materi',
  'bucket-administrasi',
  'bucket-arsip'
));

drop policy if exists "Admin file insert" on storage.objects;
create policy "Admin file insert"
on storage.objects for insert
to authenticated
with check (
  auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
);

drop policy if exists "Admin file update" on storage.objects;
create policy "Admin file update"
on storage.objects for update
to authenticated
using (
  auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
)
with check (
  auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
);

drop policy if exists "Admin file delete" on storage.objects;
create policy "Admin file delete"
on storage.objects for delete
to authenticated
using (
  auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
);
