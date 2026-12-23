-- Goofy Goobers: RPCs. Every state change to attempts, tokens, points and
-- friendships happens here, inside security definer functions that derive the
-- caller from auth.uid() and compute points from server-side config.

create function public._new_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
$$;

create function public._require_user()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'You need to be signed in.' using errcode = '28000';
  end if;
  return uid;
end;
$$;

-- ---------------------------------------------------------------------------
-- Starting, refreshing and abandoning objectives (doer side)
-- ---------------------------------------------------------------------------

create function public.start_objective(p_objective_id uuid)
returns public.attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
  cfg public.scoring_config;
  result public.attempts;
begin
  if not exists (select 1 from public.objectives where id = p_objective_id and is_active) then
    raise exception 'That objective is not available.' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.attempts where user_id = uid and status = 'in_progress') then
    raise exception 'Finish or drop your current objective first.' using errcode = 'P0001';
  end if;

  select * into cfg from public.scoring_config;

  insert into public.attempts (user_id, objective_id)
  values (uid, p_objective_id)
  returning * into result;

  insert into public.attempt_tokens (attempt_id, token, expires_at)
  values (result.id, public._new_token(), now() + make_interval(mins => cfg.token_ttl_minutes));

  return result;
end;
$$;

-- Returns the QR token for the caller's own in-progress attempt, rotating it
-- when it is expired or about to expire so screenshots go stale.
create function public.get_attempt_qr(p_attempt_id uuid)
returns table (token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
  cfg public.scoring_config;
begin
  if not exists (
    select 1 from public.attempts a
    where a.id = p_attempt_id and a.user_id = uid and a.status = 'in_progress'
  ) then
    raise exception 'No objective in progress to show.' using errcode = 'P0002';
  end if;

  select * into cfg from public.scoring_config;

  update public.attempt_tokens t
  set token = public._new_token(),
      expires_at = now() + make_interval(mins => cfg.token_ttl_minutes)
  where t.attempt_id = p_attempt_id and t.expires_at < now() + interval '2 minutes';

  return query
    select t.token, t.expires_at from public.attempt_tokens t where t.attempt_id = p_attempt_id;
end;
$$;

create function public.set_attempt_together(p_attempt_id uuid, p_together boolean)
returns public.attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
  result public.attempts;
begin
  update public.attempts
  set together_requested = p_together
  where id = p_attempt_id and user_id = uid and status = 'in_progress'
  returning * into result;
  if result.id is null then
    raise exception 'No objective in progress to update.' using errcode = 'P0002';
  end if;
  return result;
end;
$$;

create function public.abandon_attempt(p_attempt_id uuid)
returns public.attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
  result public.attempts;
begin
  update public.attempts
  set status = 'abandoned', abandoned_at = now(), last_activity_at = now()
  where id = p_attempt_id and user_id = uid and status = 'in_progress'
  returning * into result;
  if result.id is null then
    raise exception 'No objective in progress to drop.' using errcode = 'P0002';
  end if;
  delete from public.attempt_tokens where attempt_id = p_attempt_id;
  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Scanning (scanner side)
-- ---------------------------------------------------------------------------

-- What a scanner (signed in or not) may see about a QR code before confirming.
create function public.get_attempt_public(p_token text)
returns table (
  attempt_id uuid,
  doer_id uuid,
  doer_display_name text,
  doer_avatar_emoji text,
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
  select a.id, a.user_id, p.display_name, p.avatar_emoji, o.title, o.description,
         c.name, c.emoji, o.base_points, a.together_requested, t.expires_at < now()
  from public.attempt_tokens t
  join public.attempts a on a.id = t.attempt_id
  join public.profiles p on p.id = a.user_id
  join public.objectives o on o.id = a.objective_id
  join public.categories c on c.slug = o.category
  where t.token = p_token and a.status = 'in_progress';
$$;

-- Locks the attempt behind a token and checks it can still be completed.
create function public._claim_attempt(p_token text)
returns public.attempts
language plpgsql
set search_path = ''
as $$
declare
  result public.attempts;
  expires timestamptz;
begin
  select t.expires_at into expires from public.attempt_tokens t where t.token = p_token;

  select a.* into result
  from public.attempts a
  where a.id = (select t.attempt_id from public.attempt_tokens t where t.token = p_token)
  for update;

  if result.id is null or result.status <> 'in_progress' then
    raise exception 'That code is not valid anymore.' using errcode = 'P0002';
  end if;
  if expires < now() then
    raise exception 'That code expired. Ask them to refresh it.' using errcode = 'P0001';
  end if;
  return result;
end;
$$;

create function public._finish_attempt(
  p_attempt public.attempts,
  p_scanner uuid,
  p_mode public.completion_mode,
  p_doer_points int,
  p_scanner_points int
)
returns jsonb
language plpgsql
set search_path = ''
as $$
begin
  update public.attempts
  set status = 'completed',
      completed_at = now(),
      last_activity_at = now(),
      scanner_id = p_scanner,
      completion_mode = p_mode,
      doer_points = p_doer_points,
      scanner_points = p_scanner_points
  where id = p_attempt.id;

  delete from public.attempt_tokens where attempt_id = p_attempt.id;

  insert into public.point_awards (user_id, attempt_id, points, kind)
  values (p_attempt.user_id, p_attempt.id, p_doer_points,
          case when p_mode = 'together' then 'together' else 'doer' end);

  if p_scanner is not null and p_scanner_points > 0 then
    insert into public.point_awards (user_id, attempt_id, points, kind)
    values (p_scanner, p_attempt.id, p_scanner_points,
            case when p_mode = 'together' then 'together' else 'scanner' end);
  end if;

  return jsonb_build_object(
    'attempt_id', p_attempt.id,
    'doer_id', p_attempt.user_id,
    'scanner_id', p_scanner,
    'mode', p_mode,
    'doer_points', p_doer_points,
    'scanner_points', p_scanner_points
  );
end;
$$;

-- A signed-in goober scans someone's code. Both earn points; the doer earns a
-- bonus above base. If the doer flagged the attempt as "together" and the
-- scanner confirms it, both earn the same together amount.
create function public.complete_attempt_as_goober(p_token text, p_together boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
  cfg public.scoring_config;
  att public.attempts;
  base int;
  mode public.completion_mode;
  doer_pts int;
  scanner_pts int;
begin
  att := public._claim_attempt(p_token);

  if att.user_id = uid then
    raise exception 'You can''t scan your own code. Someone else has to vouch for you!' using errcode = '42501';
  end if;

  select * into cfg from public.scoring_config;

  if cfg.pair_cooldown_hours > 0 and exists (
    select 1 from public.attempts a
    where a.user_id = att.user_id
      and a.scanner_id = uid
      and a.objective_id = att.objective_id
      and a.status = 'completed'
      and a.completed_at > now() - make_interval(hours => cfg.pair_cooldown_hours)
  ) then
    raise exception 'You already vouched for them on this objective recently.' using errcode = 'P0001';
  end if;

  select o.base_points into base from public.objectives o where o.id = att.objective_id;

  if att.together_requested and p_together then
    mode := 'together';
    doer_pts := greatest(base + 1, round(base * cfg.together_multiplier)::int);
    scanner_pts := doer_pts;
  else
    mode := 'goober';
    doer_pts := greatest(base + 1, round(base * cfg.goober_doer_multiplier)::int);
    scanner_pts := greatest(1, round(base * cfg.scanner_multiplier)::int);
  end if;

  return public._finish_attempt(att, uid, mode, doer_pts, scanner_pts);
end;
$$;

-- Someone without the app confirms from the web landing page. Only the doer
-- earns points, and only the base amount.
create function public.complete_attempt_as_guest(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  att public.attempts;
  base int;
begin
  att := public._claim_attempt(p_token);

  if att.user_id = auth.uid() then
    raise exception 'You can''t confirm your own objective.' using errcode = '42501';
  end if;

  select o.base_points into base from public.objectives o where o.id = att.objective_id;
  return public._finish_attempt(att, null, 'web', base, 0);
end;
$$;

-- ---------------------------------------------------------------------------
-- Friendships. A request needs a completed scan between the two users, and a
-- friendship exists only once the other side accepts.
-- ---------------------------------------------------------------------------

create function public.send_friend_request(p_user uuid)
returns public.friendships
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
  existing public.friendships;
  result public.friendships;
begin
  if p_user = uid then
    raise exception 'You are already your own best friend.' using errcode = 'P0001';
  end if;
  if not public.have_connected(uid, p_user) then
    raise exception 'Scan each other''s objective first, then you can be friends.' using errcode = '42501';
  end if;

  select * into existing from public.friendships
  where user_low = least(uid, p_user) and user_high = greatest(uid, p_user)
  for update;

  if existing.user_low is null then
    insert into public.friendships (user_low, user_high, requested_by)
    values (least(uid, p_user), greatest(uid, p_user), uid)
    returning * into result;
  elsif existing.status = 'accepted' then
    result := existing;
  elsif existing.status = 'pending' and existing.requested_by <> uid then
    -- They already asked us; asking back counts as accepting.
    update public.friendships
    set status = 'accepted', responded_at = now()
    where user_low = existing.user_low and user_high = existing.user_high
    returning * into result;
  else
    update public.friendships
    set status = 'pending', requested_by = uid, created_at = now(), responded_at = null
    where user_low = existing.user_low and user_high = existing.user_high
    returning * into result;
  end if;
  return result;
end;
$$;

create function public.respond_friend_request(p_user uuid, p_accept boolean)
returns public.friendships
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
  result public.friendships;
begin
  update public.friendships
  set status = case when p_accept then 'accepted'::public.friendship_status else 'declined'::public.friendship_status end,
      responded_at = now()
  where user_low = least(uid, p_user) and user_high = greatest(uid, p_user)
    and status = 'pending' and requested_by = p_user
  returning * into result;
  if result.user_low is null then
    raise exception 'No pending request from them.' using errcode = 'P0002';
  end if;
  return result;
end;
$$;

create function public.remove_friend(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
begin
  delete from public.friendships
  where user_low = least(uid, p_user) and user_high = greatest(uid, p_user);
end;
$$;

-- ---------------------------------------------------------------------------
-- Stats
-- ---------------------------------------------------------------------------

create function public._stats_for(p_user uuid)
returns table (
  total_points bigint,
  completed_count bigint,
  scans_count bigint,
  top_category text,
  top_category_name text,
  top_category_emoji text,
  connections_count bigint,
  friends_count bigint
)
language sql
stable
set search_path = ''
as $$
  with done as (
    -- Objectives this user completed: as the doer, or as a "together" partner.
    select a.objective_id from public.attempts a
    where a.status = 'completed'
      and (a.user_id = p_user or (a.scanner_id = p_user and a.completion_mode = 'together'))
  ),
  top as (
    select o.category, count(*) as n
    from done d join public.objectives o on o.id = d.objective_id
    group by o.category
    order by n desc, o.category
    limit 1
  ),
  people as (
    select case when a.user_id = p_user then a.scanner_id else a.user_id end as other
    from public.attempts a
    where a.status = 'completed' and a.scanner_id is not null
      and (a.user_id = p_user or a.scanner_id = p_user)
  )
  select
    coalesce((select sum(points) from public.point_awards where user_id = p_user), 0)::bigint,
    (select count(*) from done),
    (select count(*) from public.attempts a
       where a.scanner_id = p_user and a.status = 'completed' and a.completion_mode = 'goober'),
    (select category from top),
    (select c.name from top join public.categories c on c.slug = top.category),
    (select c.emoji from top join public.categories c on c.slug = top.category),
    (select count(distinct other) from people),
    (select count(*) from public.friendships f
       where f.status = 'accepted' and p_user in (f.user_low, f.user_high));
$$;

-- Stats are visible for yourself, your friends and people you've scanned with.
create function public.get_profile_stats(p_user uuid)
returns table (
  total_points bigint,
  completed_count bigint,
  scans_count bigint,
  top_category text,
  top_category_name text,
  top_category_emoji text,
  connections_count bigint,
  friends_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
begin
  if p_user <> uid and not public.are_friends(uid, p_user) and not public.have_connected(uid, p_user) then
    raise exception 'Become friends to see their stats.' using errcode = '42501';
  end if;
  return query select * from public._stats_for(p_user);
end;
$$;

-- Every friendship row involving the caller, with the other user's profile and,
-- for accepted friends, their stats.
create function public.get_friends()
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_emoji text,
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
  select p.id, p.username, p.display_name, p.avatar_emoji, f.status,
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

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

revoke execute on function
  public._new_token(),
  public._require_user(),
  public._claim_attempt(text),
  public._finish_attempt(public.attempts, uuid, public.completion_mode, int, int),
  public._stats_for(uuid)
from public, anon, authenticated;

revoke execute on function
  public.start_objective(uuid),
  public.get_attempt_qr(uuid),
  public.set_attempt_together(uuid, boolean),
  public.abandon_attempt(uuid),
  public.get_attempt_public(text),
  public.complete_attempt_as_goober(text, boolean),
  public.complete_attempt_as_guest(text),
  public.send_friend_request(uuid),
  public.respond_friend_request(uuid, boolean),
  public.remove_friend(uuid),
  public.get_profile_stats(uuid),
  public.get_friends()
from public, anon;

grant execute on function
  public.start_objective(uuid),
  public.get_attempt_qr(uuid),
  public.set_attempt_together(uuid, boolean),
  public.abandon_attempt(uuid),
  public.get_attempt_public(text),
  public.complete_attempt_as_goober(text, boolean),
  public.complete_attempt_as_guest(text),
  public.send_friend_request(uuid),
  public.respond_friend_request(uuid, boolean),
  public.remove_friend(uuid),
  public.get_profile_stats(uuid),
  public.get_friends()
to authenticated;

grant execute on function
  public.get_attempt_public(text),
  public.complete_attempt_as_guest(text)
to anon;
