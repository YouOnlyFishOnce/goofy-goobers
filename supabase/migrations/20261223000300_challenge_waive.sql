-- Challenges stay open after they are taken on, so the challengee can still
-- waive one later. Accepting still only applies to a pending challenge.

create or replace function public.respond_challenge(p_challenge_id uuid, p_accept boolean)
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
  where id = p_challenge_id
    and challengee_id = uid
    and (status = 'pending' or (status = 'accepted' and not p_accept))
  returning * into result;

  if result.id is null then
    raise exception 'That challenge is no longer open.' using errcode = 'P0002';
  end if;
  return result;
end;
$$;
