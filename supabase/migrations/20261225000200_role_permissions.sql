-- Goofy Goobers: what each role can do.
--   user        plays objectives
--   taskmaster  also creates objectives and edits any objective, including retiring it
--   admin       everything a taskmaster can, plus deleting objectives, categories,
--               scoring and other people's roles

create function public.can_manage_objectives()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role in ('taskmaster', 'admin')
  );
$$;

revoke execute on function public.can_manage_objectives() from public, anon;
grant execute on function public.can_manage_objectives() to authenticated;

drop policy "active objectives are visible; admins see all" on public.objectives;
drop policy "admins insert objectives" on public.objectives;
drop policy "admins update objectives" on public.objectives;

create policy "active objectives are visible; taskmasters and admins see all" on public.objectives
  for select to authenticated using (is_active or public.can_manage_objectives());
create policy "taskmasters and admins insert objectives" on public.objectives
  for insert to authenticated with check (public.can_manage_objectives());
create policy "taskmasters and admins update objectives" on public.objectives
  for update to authenticated using (public.can_manage_objectives()) with check (public.can_manage_objectives());

-- Only the editable fields, so nobody can set created_by to someone else.
revoke insert, update on public.objectives from authenticated;
grant insert (title, description, category, base_points, is_active) on public.objectives to authenticated;
grant update (title, description, category, base_points, is_active) on public.objectives to authenticated;

-- ---------------------------------------------------------------------------
-- User management (admins only)
-- ---------------------------------------------------------------------------

create function public.admin_list_users(p_query text default '')
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_path text,
  role public.app_role,
  email text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text := '%' || replace(replace(replace(lower(trim(coalesce(p_query, ''))), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not public.is_admin() then
    raise exception 'Only admins can manage users.' using errcode = '42501';
  end if;

  return query
  select p.id, p.username, p.display_name, p.avatar_path, p.role, u.email::text, p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.username like q or lower(p.display_name) like q or lower(coalesce(u.email, '')) like q
  order by case p.role when 'admin' then 0 when 'taskmaster' then 1 else 2 end, p.username
  limit 200;
end;
$$;

create function public.set_user_role(p_user uuid, p_role public.app_role)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public._require_user();
  result public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change roles.' using errcode = '42501';
  end if;
  -- Keeps the last admin from locking everyone out by demoting themselves.
  if p_user = uid then
    raise exception 'You can''t change your own role.' using errcode = '42501';
  end if;

  update public.profiles set role = p_role where id = p_user returning * into result;
  if not found then
    raise exception 'That goober doesn''t exist.' using errcode = 'P0002';
  end if;
  return result;
end;
$$;

revoke execute on function public.admin_list_users(text), public.set_user_role(uuid, public.app_role) from public, anon;
grant execute on function public.admin_list_users(text), public.set_user_role(uuid, public.app_role) to authenticated;
