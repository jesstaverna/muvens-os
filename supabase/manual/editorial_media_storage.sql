-- Run in Supabase only after approving the editorial media deployment.
-- Private bucket. No authenticated/anon policy: uploads and reads use scoped signed URLs issued by server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('editorial-media','editorial-media',false,52428800,array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime'])
on conflict (id) do nothing;
-- Verify the bucket is private and has the intended constraints before enabling UI.
select id,public,file_size_limit,allowed_mime_types from storage.buckets where id='editorial-media';
