-- Goofy Goobers: core schema and row level security.
-- Clients can read through RLS but cannot write attempts, tokens, points or
-- friendships directly; those only change through the RPCs in the next migration.

create type public.app_role as enum ('user', 'admin');
create type public.attempt_status as enum ('in_progress', 'completed', 'abandoned');
create type public.completion_mode as enum ('web', 'goober', 'together');
create type public.friendship_status as enum ('pending', 'accepted', 'declined');
create type public.objective_pref as enum ('favorite', 'hidden');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar_emoji text not null default '🤪' check (char_length(avatar_emoji) between 1 and 8),
  role public.app_role not null default 'user',
  created_at timestamptz not null default now()
);

create table public.categories (
  slug text primary key check (slug ~ '^[a-z0-9-]{2,32}$'),
  name text not null check (char_length(name) between 1 and 40),
  emoji text not null default '⭐',
  sort_order int not null default 0
);

create table public.objectives (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 80),
  description text not null default '' check (char_length(description) <= 500),
  category text not null references public.categories (slug) on update cascade,
  base_points int not null check (base_points between 1 and 1000),
  is_active boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index objectives_category_idx on public.objectives (category);

-- Single-row table so admins can tune scoring without a migration.
create table public.scoring_config (
  id boolean primary key default true check (id),
  goober_doer_multiplier numeric(4, 2) not null default 1.5 check (goober_doer_multiplier > 1),
  scanner_multiplier numeric(4, 2) not null default 0.5 check (scanner_multiplier > 0),
  together_multiplier numeric(4, 2) not null default 1.5 check (together_multiplier > 1),
  token_ttl_minutes int not null default 30 check (token_ttl_minutes between 1 and 1440),
  pair_cooldown_hours int not null default 20 check (pair_cooldown_hours between 0 and 720)
);
insert into public.scoring_config default values;

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  objective_id uuid not null references public.objectives (id) on delete restrict,
  status public.attempt_status not null default 'in_progress',
  together_requested boolean not null default false,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  abandoned_at timestamptz,
  last_activity_at timestamptz not null default now(),
  scanner_id uuid references public.profiles (id) on delete set null,
  completion_mode public.completion_mode,
  doer_points int,
  scanner_points int,
  check (scanner_id is null or scanner_id <> user_id)
);
create unique index attempts_one_in_progress_idx on public.attempts (user_id) where status = 'in_progress';
create index attempts_feed_idx on public.attempts (user_id, last_activity_at desc);
create index attempts_scanner_idx on public.attempts (scanner_id) where scanner_id is not null;

-- Secret QR tokens live apart from attempts so friends who can read an attempt
-- can never read (and replay) its token. No client role has any grant here.
create table public.attempt_tokens (
  attempt_id uuid primary key references public.attempts (id) on delete cascade,
  token text not null unique,
  expires_at timestamptz not null
);

create table public.point_awards (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  attempt_id uuid not null references public.attempts (id) on delete cascade,
  points int not null check (points > 0),
  kind text not null check (kind in ('doer', 'scanner', 'together')),
  created_at timestamptz not null default now(),
  unique (attempt_id, user_id)
);
create index point_awards_user_idx on public.point_awards (user_id);

create table public.friendships (
  user_low uuid not null references public.profiles (id) on delete cascade,
  user_high uuid not null references public.profiles (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  status public.friendship_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  primary key (user_low, user_high),
  check (user_low < user_high),
  check (requested_by in (user_low, user_high))
);
create index friendships_high_idx on public.friendships (user_high);

create table public.objective_preferences (
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  objective_id uuid not null references public.objectives (id) on delete cascade,
  preference public.objective_pref not null,
  primary key (user_id, objective_id)
);

create table public.category_preferences (
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  category text not null references public.categories (slug) on update cascade on delete cascade,
  primary key (user_id, category)
);

-- ---------------------------------------------------------------------------
-- Helpers used by policies
-- ---------------------------------------------------------------------------

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

create function public.are_friends(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships
    where user_low = least(a, b) and user_high = greatest(a, b) and status = 'accepted'
  );
$$;

create function public.have_connected(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.attempts
    where status = 'completed'
      and ((user_id = a and scanner_id = b) or (user_id = b and scanner_id = a))
  );
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_name text;
  candidate text;
  display text;
begin
  base_name := lower(regexp_replace(
    coalesce(new.raw_user_meta_data ->> 'username', split_part(coalesce(new.email, ''), '@', 1), ''),
    '[^a-zA-Z0-9_]', '', 'g'));
  if char_length(base_name) < 3 then
    base_name := 'goober';
  end if;
  base_name := left(base_name, 18);
  candidate := base_name;
  while exists (select 1 from public.profiles where username = candidate) loop
    candidate := base_name || (floor(random() * 90000) + 10000)::int::text;
  end loop;

  display := left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), candidate), 40);

  insert into public.profiles (id, username, display_name) values (new.id, candidate, display);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger objectives_touch_updated_at
  before update on public.objectives
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges. Start from nothing and grant only what the app needs, so the
-- schema stays safe whether or not the project auto-grants on new tables.
-- ---------------------------------------------------------------------------

revoke all on public.profiles, public.categories, public.objectives, public.scoring_config,
  public.attempts, public.attempt_tokens, public.point_awards, public.friendships,
  public.objective_preferences, public.category_preferences
  from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (username, display_name, avatar_emoji) on public.profiles to authenticated;
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.objectives to authenticated;
grant select on public.scoring_config to authenticated;
grant update (goober_doer_multiplier, scanner_multiplier, together_multiplier, token_ttl_minutes, pair_cooldown_hours)
  on public.scoring_config to authenticated;
grant select on public.attempts to authenticated;
grant select on public.point_awards to authenticated;
grant select on public.friendships to authenticated;
grant select, insert, update, delete on public.objective_preferences to authenticated;
grant select, insert, delete on public.category_preferences to authenticated;

revoke execute on function public.handle_new_user(), public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.is_admin(), public.are_friends(uuid, uuid), public.have_connected(uuid, uuid) from public, anon;
grant execute on function public.is_admin(), public.are_friends(uuid, uuid), public.have_connected(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.objectives enable row level security;
alter table public.scoring_config enable row level security;
alter table public.attempts enable row level security;
alter table public.attempt_tokens enable row level security;
alter table public.point_awards enable row level security;
alter table public.friendships enable row level security;
alter table public.objective_preferences enable row level security;
alter table public.category_preferences enable row level security;

create policy "profiles are visible to signed-in users" on public.profiles
  for select to authenticated using (true);
create policy "users edit their own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "categories are public" on public.categories
  for select to anon, authenticated using (true);
create policy "admins insert categories" on public.categories
  for insert to authenticated with check (public.is_admin());
create policy "admins update categories" on public.categories
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete categories" on public.categories
  for delete to authenticated using (public.is_admin());

create policy "active objectives are visible; admins see all" on public.objectives
  for select to authenticated using (is_active or public.is_admin());
create policy "admins insert objectives" on public.objectives
  for insert to authenticated with check (public.is_admin());
create policy "admins update objectives" on public.objectives
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete objectives" on public.objectives
  for delete to authenticated using (public.is_admin());

create policy "scoring config is readable" on public.scoring_config
  for select to authenticated using (true);
create policy "admins tune scoring" on public.scoring_config
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "attempts visible to doer, scanner and doer's friends" on public.attempts
  for select to authenticated using (
    user_id = auth.uid()
    or scanner_id = auth.uid()
    or public.are_friends(auth.uid(), user_id)
  );

create policy "users see their own point awards" on public.point_awards
  for select to authenticated using (user_id = auth.uid());

create policy "users see their own friendships" on public.friendships
  for select to authenticated using (auth.uid() in (user_low, user_high));

create policy "users manage their objective preferences" on public.objective_preferences
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "users manage their category preferences" on public.category_preferences
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
