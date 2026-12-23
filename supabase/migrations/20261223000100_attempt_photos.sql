-- Goofy Goobers: optional photo on an attempt, shown to the doer's friends.
-- Files live at attempt-photos/<doer id>/<attempt id>.<ext>, so storage access
-- can be decided from the first folder of the path alone.

alter table public.attempts add column photo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attempt-photos', 'attempt-photos', false, 8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

create policy "doers upload their own attempt photos" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'attempt-photos' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "doers replace their own attempt photos" on storage.objects
  for update to authenticated using (
    bucket_id = 'attempt-photos' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "doers delete their own attempt photos" on storage.objects
  for delete to authenticated using (
    bucket_id = 'attempt-photos' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "attempt photos visible to the doer and their friends" on storage.objects
  for select to authenticated using (
    bucket_id = 'attempt-photos' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.are_friends(auth.uid(), ((storage.foldername(name))[1])::uuid)
    )
  );

create function public.set_attempt_photo(p_attempt_id uuid, p_path text)
returns public.attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
  result public.attempts;
begin
  if p_path is not null and p_path not like uid::text || '/' || p_attempt_id::text || '.%' then
    raise exception 'That photo does not belong to this objective.' using errcode = '42501';
  end if;

  update public.attempts
  set photo_path = p_path
  where id = p_attempt_id and user_id = uid and status <> 'abandoned'
  returning * into result;

  if result.id is null then
    raise exception 'You can only add a photo to your own objective.' using errcode = '42501';
  end if;
  return result;
end;
$$;

revoke execute on function public.set_attempt_photo(uuid, text) from public, anon;
grant execute on function public.set_attempt_photo(uuid, text) to authenticated;
