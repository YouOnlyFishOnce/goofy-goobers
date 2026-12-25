-- End-to-end checks for RLS and scoring. Run with db-tests/run.sh.
\set ON_ERROR_STOP on
\set QUIET on

create function pg_temp.as_user(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, false);
  execute 'set role authenticated';
end $$;

create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', false);
  execute 'set role anon';
end $$;

create function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FAILED: %', label; end if;
  raise notice 'ok - %', label;
end $$;

-- Runs sql and asserts it raises.
create function pg_temp.fails(sql text, label text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    raise notice 'ok - % (%)', label, sqlerrm;
    return;
  end;
  raise exception 'FAILED (expected error): %', label;
end $$;

grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.com', '{"display_name":"Alice"}'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.com', '{"display_name":"Bob"}'),
  ('33333333-3333-4333-8333-333333333333', 'carol@example.com', '{}'),
  ('44444444-4444-4444-8444-444444444444', 'admin@example.com', '{"display_name":"Admin"}');
update public.profiles set role = 'admin' where id = '44444444-4444-4444-8444-444444444444';

create temp table t (k text primary key, v text);
grant all on t to anon, authenticated;

select pg_temp.check((select count(*) from public.profiles) = 4, 'profiles created by trigger');
select pg_temp.check((select username from public.profiles where id = '33333333-3333-4333-8333-333333333333') = 'carol', 'username from email');

-- Alice: browse and start ---------------------------------------------------
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select pg_temp.check((select count(*) from public.objectives) = 20, 'user sees 20 seeded objectives');
select pg_temp.fails($$insert into public.objectives (title, category, base_points) values ('hack', 'silly', 999)$$, 'non-admin cannot create objectives');
select pg_temp.fails($$insert into public.attempts (user_id, objective_id) values (auth.uid(), '00000000-0000-4000-8000-000000000001')$$, 'clients cannot insert attempts');
select pg_temp.fails($$update public.profiles set role = 'admin' where id = auth.uid()$$, 'users cannot promote themselves');
select pg_temp.fails($$select * from public.attempt_tokens$$, 'tokens are unreadable');
select pg_temp.fails($$insert into public.point_awards (user_id, attempt_id, points, kind) values (auth.uid(), gen_random_uuid(), 1000, 'doer')$$, 'clients cannot award points');

insert into t select 'a1', (public.start_objective('00000000-0000-4000-8000-000000000001')).id;
select pg_temp.fails($$select public.start_objective('00000000-0000-4000-8000-000000000002')$$, 'only one objective in progress');
insert into t select 'a1_token', token from public.get_attempt_qr((select v::uuid from t where k = 'a1'));
select pg_temp.fails(format('select public.complete_attempt_as_goober(%L)', (select v from t where k = 'a1_token')), 'cannot scan own code');
select pg_temp.fails(format('select public.complete_attempt_as_guest(%L)', (select v from t where k = 'a1_token')), 'cannot guest-confirm own code while signed in');

-- Bob scans Alice (goober mode): base 20 -> Alice 30, Bob 10 ----------------
select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select pg_temp.check((select objective_title from public.get_attempt_public((select v from t where k = 'a1_token'))) = 'Get 10 high fives', 'scanner previews objective');
select pg_temp.check((select count(*) from public.attempts) = 0, 'non-friend cannot see attempt before scan');
select pg_temp.check((public.complete_attempt_as_goober((select v from t where k = 'a1_token'), true) ->> 'mode') = 'goober', 'together ignored when doer did not request it');
select pg_temp.fails(format('select public.complete_attempt_as_goober(%L)', (select v from t where k = 'a1_token')), 'token cannot be reused');
select pg_temp.check((select total_points from public.get_profile_stats(auth.uid())) = 10, 'scanner earned 10');
select pg_temp.check((select count(*) from public.attempts) = 1, 'scanner can see the attempt they scanned');

select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select pg_temp.check((select total_points from public.get_profile_stats(auth.uid())) = 30, 'doer earned 30 (more than base 20)');

-- Friendship needs both sides --------------------------------------------------
select pg_temp.fails($$select public.send_friend_request('33333333-3333-4333-8333-333333333333')$$, 'no friend request without a scan');
select pg_temp.check((public.send_friend_request('22222222-2222-4222-8222-222222222222')).status = 'pending', 'request is pending');
select pg_temp.check(not public.are_friends('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'), 'pending is not a friendship');
select pg_temp.fails($$select public.respond_friend_request('22222222-2222-4222-8222-222222222222', true)$$, 'requester cannot accept their own request');
select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select pg_temp.check((select count(*) from public.get_friends() where status = 'pending' and not requested_by_me) = 1, 'bob sees incoming request');
select pg_temp.check((public.respond_friend_request('11111111-1111-4111-8111-111111111111', true)).status = 'accepted', 'bob accepts');
select pg_temp.check((select total_points from public.get_friends()) = 30, 'friend list shows stats');

-- Together mode: Bob starts, flags together, Alice confirms together ----------
insert into t select 'b1', (public.start_objective('00000000-0000-4000-8000-000000000003')).id;
select public.set_attempt_together((select v::uuid from t where k = 'b1'), true);
insert into t select 'b1_token', token from public.get_attempt_qr((select v::uuid from t where k = 'b1'));
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select pg_temp.check((select count(*) from public.attempts where status = 'in_progress') = 1, 'friend sees in-progress attempt in feed');
select pg_temp.check((select count(*) from public.attempts where id = (select v::uuid from t where k = 'b1')) = 1, 'friend can read attempt');
select pg_temp.check(
  (select (r ->> 'doer_points')::int = 38 and (r ->> 'scanner_points')::int = 38 and r ->> 'mode' = 'together'
   from (select public.complete_attempt_as_goober((select v from t where k = 'b1_token'), true) as r) x),
  'together: both get 38 (base 25 x 1.5)');

-- Guest (no app) confirms Carol: base only ------------------------------------
select pg_temp.as_user('33333333-3333-4333-8333-333333333333');
insert into t select 'c1', (public.start_objective('00000000-0000-4000-8000-000000000004')).id;
insert into t select 'c1_token', token from public.get_attempt_qr((select v::uuid from t where k = 'c1'));
select pg_temp.as_anon();
select pg_temp.fails($$select * from public.profiles$$, 'anon cannot read profiles');
select pg_temp.fails($$select public.start_objective('00000000-0000-4000-8000-000000000004')$$, 'anon cannot start objectives');
select pg_temp.check((select doer_display_name from public.get_attempt_public((select v from t where k = 'c1_token'))) = 'carol', 'guest previews the code');
select pg_temp.check((public.complete_attempt_as_guest((select v from t where k = 'c1_token')) ->> 'doer_points')::int = 10, 'guest confirm gives base 10');
select pg_temp.as_user('33333333-3333-4333-8333-333333333333');
select pg_temp.check((select total_points = 10 and connections_count = 0 and completed_count = 1 from public.get_profile_stats(auth.uid())), 'web completion: points but no connection');
select pg_temp.fails($$select * from public.get_profile_stats('11111111-1111-4111-8111-111111111111')$$, 'strangers cannot see stats');

-- Expired codes and cooldown -----------------------------------------------------
reset role;
update public.scoring_config set token_ttl_minutes = 1;
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
insert into t select 'a2', (public.start_objective('00000000-0000-4000-8000-000000000001')).id;
insert into t select 'a2_token', token from public.get_attempt_qr((select v::uuid from t where k = 'a2'));
reset role;
update public.attempt_tokens set expires_at = now() - interval '1 second' where attempt_id = (select v::uuid from t where k = 'a2');
select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select pg_temp.fails(format('select public.complete_attempt_as_goober(%L)', (select v from t where k = 'a2_token')), 'expired code is rejected');
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
insert into t select 'a2_token2', token from public.get_attempt_qr((select v::uuid from t where k = 'a2'));
select pg_temp.check((select v from t where k = 'a2_token') <> (select v from t where k = 'a2_token2'), 'expired code rotates');
select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select pg_temp.fails(format('select public.complete_attempt_as_goober(%L)', (select v from t where k = 'a2_token2')), 'same pair + objective is on cooldown');

-- Final stats ------------------------------------------------------------------
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select pg_temp.check(
  (select total_points = 68 and completed_count = 2 and connections_count = 1 and friends_count = 1 and top_category = 'social'
   from public.get_profile_stats(auth.uid())),
  'alice stats: 68 points, 2 completed, 1 connection, top category social');
select pg_temp.check((select count(*) from public.abandon_attempt((select v::uuid from t where k = 'a2'))) = 1, 'abandon works');

-- Admin ------------------------------------------------------------------------
select pg_temp.as_user('44444444-4444-4444-8444-444444444444');
insert into public.objectives (title, category, base_points) values ('Admin test objective', 'silly', 5);
update public.objectives set is_active = false where title = 'Admin test objective';
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select pg_temp.check((select count(*) from public.objectives where title = 'Admin test objective') = 0, 'inactive objectives hidden from users');

-- Roles: user management ---------------------------------------------------------
select pg_temp.fails($$select * from public.admin_list_users('')$$, 'users cannot list users');
select pg_temp.fails($$select public.set_user_role('11111111-1111-4111-8111-111111111111', 'taskmaster')$$, 'users cannot give themselves a role');
select pg_temp.as_user('44444444-4444-4444-8444-444444444444');
select pg_temp.check((select count(*) from public.admin_list_users('')) = 4, 'admin lists every user');
select pg_temp.check((select email from public.admin_list_users('carol')) = 'carol@example.com', 'admin searches users and sees their email');
select pg_temp.check((select count(*) from public.admin_list_users('%')) = 0, 'search treats % literally');
select pg_temp.check((public.set_user_role('33333333-3333-4333-8333-333333333333', 'taskmaster')).role = 'taskmaster', 'admin makes carol a taskmaster');
select pg_temp.fails($$select public.set_user_role('44444444-4444-4444-8444-444444444444', 'user')$$, 'admin cannot change their own role');

-- Roles: taskmaster --------------------------------------------------------------
select pg_temp.as_user('33333333-3333-4333-8333-333333333333');
select pg_temp.check((select count(*) from public.objectives where title = 'Admin test objective') = 1, 'taskmaster sees inactive objectives');
insert into public.objectives (title, category, base_points) values ('Taskmaster objective', 'silly', 12);
select pg_temp.check((select created_by from public.objectives where title = 'Taskmaster objective') = auth.uid(), 'taskmaster creates objectives as themselves');
select pg_temp.fails($$insert into public.objectives (title, category, base_points, created_by) values ('Spoofed', 'silly', 5, '44444444-4444-4444-8444-444444444444')$$, 'taskmaster cannot set created_by');
update public.objectives set title = 'Get 12 high fives', base_points = 22 where id = '00000000-0000-4000-8000-000000000001';
select pg_temp.check((select title = 'Get 12 high fives' and base_points = 22 from public.objectives where id = '00000000-0000-4000-8000-000000000001'), 'taskmaster edits any objective');
update public.objectives set is_active = true where title = 'Admin test objective';
select pg_temp.check((select is_active from public.objectives where title = 'Admin test objective'), 'taskmaster reactivates an objective');
delete from public.objectives where title = 'Taskmaster objective';
select pg_temp.check((select count(*) from public.objectives where title = 'Taskmaster objective') = 1, 'taskmaster cannot delete objectives');
select pg_temp.fails($$insert into public.categories (slug, name) values ('tm-cat', 'Nope')$$, 'taskmaster cannot create categories');
update public.scoring_config set scanner_multiplier = 9;
select pg_temp.check((select scanner_multiplier from public.scoring_config) = 0.5, 'taskmaster cannot tune scoring');
select pg_temp.fails($$select * from public.admin_list_users('')$$, 'taskmaster cannot list users');
select pg_temp.fails($$select public.set_user_role('11111111-1111-4111-8111-111111111111', 'admin')$$, 'taskmaster cannot change roles');
select pg_temp.fails($$update public.profiles set role = 'admin' where id = auth.uid()$$, 'taskmaster cannot promote themselves');

-- Roles: admin -------------------------------------------------------------------
select pg_temp.as_user('44444444-4444-4444-8444-444444444444');
insert into public.categories (slug, name, emoji, sort_order) values ('music', 'Music', '🎵', 7);
update public.categories set name = 'Tunes' where slug = 'music';
select pg_temp.check((select name from public.categories where slug = 'music') = 'Tunes', 'admin creates and edits categories');
delete from public.objectives where title = 'Taskmaster objective';
select pg_temp.check((select count(*) from public.objectives where title = 'Taskmaster objective') = 0, 'admin deletes objectives');
select pg_temp.check((public.set_user_role('33333333-3333-4333-8333-333333333333', 'user')).role = 'user', 'admin demotes a taskmaster');
select pg_temp.as_user('33333333-3333-4333-8333-333333333333');
select pg_temp.fails($$insert into public.objectives (title, category, base_points) values ('Too late', 'silly', 5)$$, 'demoted taskmaster cannot create objectives');
select pg_temp.as_user('44444444-4444-4444-8444-444444444444');
delete from public.categories where slug = 'music';
update public.objectives set title = 'Get 10 high fives', base_points = 20 where id = '00000000-0000-4000-8000-000000000001';
update public.objectives set is_active = false where title = 'Admin test objective';


-- Attempt photos -----------------------------------------------------------------
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select pg_temp.check(
  (public.set_attempt_photo((select v::uuid from t where k = 'a1'), '11111111-1111-4111-8111-111111111111/' || (select v from t where k = 'a1') || '.jpg')).photo_path is not null,
  'doer attaches a photo to their attempt');
select pg_temp.fails(format('select public.set_attempt_photo(%L, %L)', (select v from t where k = 'a1'), '22222222-2222-4222-8222-222222222222/x.jpg'), 'photo path must be the doer''s own');
select pg_temp.fails(format('select public.set_attempt_photo(%L, null)', (select v from t where k = 'a2')), 'no photos on abandoned attempts');
insert into storage.objects (bucket_id, name) values ('attempt-photos', '11111111-1111-4111-8111-111111111111/' || (select v from t where k = 'a1') || '.jpg');
select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select pg_temp.fails(format('select public.set_attempt_photo(%L, null)', (select v from t where k = 'a1')), 'others cannot change a doer''s photo');
select pg_temp.fails($$insert into storage.objects (bucket_id, name) values ('attempt-photos', '11111111-1111-4111-8111-111111111111/evil.jpg')$$, 'cannot upload into someone else''s folder');
select pg_temp.check((select count(*) from storage.objects where bucket_id = 'attempt-photos') = 1, 'friends can see a doer''s photo');
select pg_temp.as_user('33333333-3333-4333-8333-333333333333');
select pg_temp.check((select count(*) from storage.objects where bucket_id = 'attempt-photos') = 0, 'strangers cannot see a doer''s photo');

-- Challenges ---------------------------------------------------------------------
select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
insert into t select 'ch1', (public.send_challenge('11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-000000000003')).id;
select pg_temp.check(
  (public.send_challenge('11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-000000000003')).id = (select v::uuid from t where k = 'ch1'),
  'sending the same challenge again reuses the open one');
select pg_temp.fails($$select public.send_challenge('22222222-2222-4222-8222-222222222222', '00000000-0000-4000-8000-000000000003')$$, 'cannot challenge yourself');
select pg_temp.fails($$insert into public.challenges (challenger_id, challengee_id, objective_id) values (auth.uid(), '11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-000000000004')$$, 'clients cannot insert challenges directly');
select pg_temp.fails(format('select public.respond_challenge(%L, true)', (select v from t where k = 'ch1')), 'challenger cannot answer their own challenge');
select pg_temp.as_user('33333333-3333-4333-8333-333333333333');
select pg_temp.fails($$select public.send_challenge('11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-000000000003')$$, 'only friends can challenge');
select pg_temp.check((select count(*) from public.challenges) = 0, 'outsiders cannot see challenges');
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select pg_temp.check((select count(*) from public.challenges where status = 'pending') = 1, 'challengee sees the challenge');
select pg_temp.check((public.respond_challenge((select v::uuid from t where k = 'ch1'), true)).status = 'accepted', 'challengee takes it on');
select pg_temp.fails(format('select public.respond_challenge(%L, true)', (select v from t where k = 'ch1')), 'cannot take on a challenge twice');
select pg_temp.check((public.respond_challenge((select v::uuid from t where k = 'ch1'), false)).status = 'dismissed', 'a taken-on challenge can be waived');

-- Profile photos -----------------------------------------------------------------
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select pg_temp.check(
  (public.set_avatar_photo('11111111-1111-4111-8111-111111111111/abc.jpg')).avatar_path = '11111111-1111-4111-8111-111111111111/abc.jpg',
  'users set their own profile photo');
select pg_temp.fails($$select public.set_avatar_photo('22222222-2222-4222-8222-222222222222/abc.jpg')$$, 'profile photo must be in the user''s own folder');
select pg_temp.fails($$select public.set_avatar_photo('11111111-1111-4111-8111-111111111111/../x.jpg')$$, 'profile photo path cannot climb out of the folder');
select pg_temp.fails($$update public.profiles set avatar_emoji = '😎' where id = auth.uid()$$, 'the emoji avatar can no longer be changed');
select pg_temp.check((public.set_avatar_photo(null)).avatar_path is null, 'users remove their profile photo');
select pg_temp.fails($$insert into storage.objects (bucket_id, name) values ('avatars', '22222222-2222-4222-8222-222222222222/evil.jpg')$$, 'cannot upload a profile photo into someone else''s folder');
