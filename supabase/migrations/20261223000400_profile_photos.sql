-- Goofy Goobers: profile photos replace the emoji avatar picker. Anyone without a photo
-- shows 🤪. Files live at avatars/<user id>/<random>.<ext>; the bucket is public because
-- the scan page shows the doer's picture to scanners who aren't signed in.

alter table public.profiles add column avatar_path text;

update public.profiles set avatar_emoji = '🤪' where avatar_emoji <> '🤪';
revoke update (avatar_emoji) on public.profiles from authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

create policy "users upload their own profile photos" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users see their own profile photo files" on storage.objects
  for select to authenticated using (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users delete their own profile photos" on storage.objects
  for delete to authenticated using (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );

create function public.set_avatar_photo(p_path text)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
  result public.profiles;
begin
  if p_path is not null and (p_path not like uid::text || '/%' or p_path like '%..%') then
    raise exception 'That photo does not belong to you.' using errcode = '42501';
  end if;

  update public.profiles set avatar_path = p_path where id = uid returning * into result;
  return result;
end;
$$;

revoke execute on function public.set_avatar_photo(text) from public, anon;
grant execute on function public.set_avatar_photo(text) to authenticated;

-- Both RPCs gain the photo path, which changes their result type.
drop function public.get_attempt_public(text);
create function public.get_attempt_public(p_token text)
returns table (
  attempt_id uuid,
  doer_id uuid,
  doer_display_name text,
  doer_avatar_emoji text,
  doer_avatar_path text,
  objective_title text,
  objective_description text,
  category_name text,
  category_emoji text,
  base_points int,
  together_requested boolean,
  is_expired boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.user_id, p.display_name, p.avatar_emoji, p.avatar_path, o.title, o.description,
         c.name, c.emoji, o.base_points, a.together_requested, t.expires_at < now()
  from public.attempt_tokens t
  join public.attempts a on a.id = t.attempt_id
  join public.profiles p on p.id = a.user_id
  join public.objectives o on o.id = a.objective_id
  join public.categories c on c.slug = o.category
  where t.token = p_token and a.status = 'in_progress';
$$;

revoke execute on function public.get_attempt_public(text) from public;
grant execute on function public.get_attempt_public(text) to anon, authenticated;

drop function public.get_friends();
create function public.get_friends()
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_emoji text,
  avatar_path text,
  status public.friendship_status,
  requested_by_me boolean,
  total_points bigint,
  completed_count bigint,
  top_category_name text,
  top_category_emoji text,
  connections_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.avatar_emoji, p.avatar_path, f.status,
         f.requested_by = auth.uid(),
         s.total_points, s.completed_count, s.top_category_name, s.top_category_emoji, s.connections_count
  from public.friendships f
  join public.profiles p
    on p.id = case when f.user_low = auth.uid() then f.user_high else f.user_low end
  left join lateral public._stats_for(p.id) s on f.status = 'accepted'
  where auth.uid() in (f.user_low, f.user_high)
    and f.status <> 'declined'
  order by (f.status = 'pending') desc, s.total_points desc nulls last, p.display_name;
$$;

revoke execute on function public.get_friends() from public, anon;
grant execute on function public.get_friends() to authenticated;
