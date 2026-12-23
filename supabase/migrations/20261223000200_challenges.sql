-- Goofy Goobers: friends challenge each other to objectives. Only the two people
-- involved can see a challenge, and every write goes through the RPCs below.

create type public.challenge_status as enum ('pending', 'accepted', 'dismissed');

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  challenger_id uuid not null references public.profiles (id) on delete cascade,
  challengee_id uuid not null references public.profiles (id) on delete cascade,
  objective_id uuid not null references public.objectives (id) on delete cascade,
  status public.challenge_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (challenger_id <> challengee_id)
);
create unique index challenges_one_pending_idx on public.challenges (challenger_id, challengee_id, objective_id)
  where status = 'pending';
create index challenges_inbox_idx on public.challenges (challengee_id, created_at desc) where status = 'pending';

revoke all on public.challenges from anon, authenticated;
grant select on public.challenges to authenticated;
alter table public.challenges enable row level security;

create policy "challenges visible to the two people involved" on public.challenges
  for select to authenticated using (auth.uid() in (challenger_id, challengee_id));

create function public.send_challenge(p_friend uuid, p_objective_id uuid)
returns public.challenges
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
  result public.challenges;
begin
  if not public.are_friends(uid, p_friend) then
    raise exception 'You can only challenge your friends.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.objectives where id = p_objective_id and is_active) then
    raise exception 'That objective is not available.' using errcode = 'P0002';
  end if;

  select * into result from public.challenges
  where challenger_id = uid and challengee_id = p_friend and objective_id = p_objective_id and status = 'pending';
  if result.id is not null then
    return result;
  end if;

  insert into public.challenges (challenger_id, challengee_id, objective_id)
  values (uid, p_friend, p_objective_id)
  returning * into result;
  return result;
end;
$$;

create function public.respond_challenge(p_challenge_id uuid, p_accept boolean)
returns public.challenges
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
  result public.challenges;
begin
  update public.challenges
  set status = case when p_accept then 'accepted'::public.challenge_status else 'dismissed'::public.challenge_status end,
      responded_at = now()
  where id = p_challenge_id and challengee_id = uid and status = 'pending'
  returning * into result;

  if result.id is null then
    raise exception 'That challenge is no longer open.' using errcode = 'P0002';
  end if;
  return result;
end;
$$;

revoke execute on function public.send_challenge(uuid, uuid), public.respond_challenge(uuid, boolean) from public, anon;
grant execute on function public.send_challenge(uuid, uuid), public.respond_challenge(uuid, boolean) to authenticated;
