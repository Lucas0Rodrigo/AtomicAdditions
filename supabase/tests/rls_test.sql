-- =====================================================================
-- RLS / security regression tests. Run against a scratch database that has
-- migrations 0001-0004 applied:
--     psql -v ON_ERROR_STOP=1 -d <db> -f supabase/tests/rls_test.sql
-- Exits non-zero if any check fails. Everything runs in a transaction that is
-- rolled back, so no data is left behind.
-- =====================================================================
begin;
create schema t;
create table t.results (name text, ok boolean);

-- Runs `q` as a role (with an optional JWT subject) and returns 'ok' or the SQLSTATE.
create function t.run(r text, sub text, q text) returns text language plpgsql as $$
declare res text := 'ok';
begin
  perform set_config('request.jwt.claim.sub', coalesce(sub, ''), true);
  execute format('set local role %I', r);
  begin execute q; exception when others then res := sqlstate; end;
  reset role;
  return res;
end $$;

-- Number of rows `q` (SELECT, or DML ... RETURNING) touches/returns for that role.
create function t.rows(r text, sub text, q text) returns int language plpgsql as $$
declare n int := 0;
begin
  perform set_config('request.jwt.claim.sub', coalesce(sub, ''), true);
  execute format('set local role %I', r);
  begin execute 'with x as (' || q || ') select count(*) from x' into n; exception when others then n := -1; end;
  reset role;
  return n;
end $$;

create function t.check(name text, cond boolean) returns void language plpgsql as $$
begin insert into t.results values (name, coalesce(cond, false)); end $$;

-- ---------- fixtures ----------
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'admin@example.com'), ('00000000-0000-0000-0000-0000000000b2', 'stranger@example.com');
insert into public.admin_profiles (user_id, display_name) values ('00000000-0000-0000-0000-0000000000a1', 'Admin');

insert into public.changelog_posts (slug, title, publication_status, published_at) values
  ('draft-post', 'Draft', 'draft', null),
  ('archived-post', 'Archived', 'archived', now() - interval '1 day'),
  ('future-post', 'Scheduled', 'published', now() + interval '10 days');

select public.create_bug_report(jsonb_build_object(
  'ticket_id', gen_random_uuid(), 'title', 'Seed bug', 'minecraft_version', '1.21.1', 'mod_version', '1.1.0', 'mod_loader', 'Forge',
  'description', 'Seed description for tests.', 'reproduction_steps', jsonb_build_array('step'),
  'attachments', jsonb_build_array(jsonb_build_object('original_filename','latest.log','storage_path','x/0-latest.log','mime_type','text/plain','file_size',100))));
select public.create_suggestion(jsonb_build_object('ticket_id', gen_random_uuid(), 'title', 'Seed idea', 'category', 'Machine', 'description', 'Seed idea description.'));
insert into storage.objects (bucket_id, name) values ('bug-attachments', 'x/0-latest.log'), ('changelog-media', '2026/a.png');


-- ---------- anonymous visitors ----------
select t.check('anon sees only published, already-live posts (4 seeded)', t.rows('anon', null, 'select 1 from public.changelog_posts') = 4);
select t.check('anon cannot read draft/archived/scheduled by slug', t.rows('anon', null, $q$select 1 from public.changelog_posts where slug in ('draft-post','archived-post','future-post')$q$) = 0);
select t.check('anon cannot read bug_reports', t.run('anon', null, 'select * from public.bug_reports') = '42501');
select t.check('anon cannot read suggestions', t.run('anon', null, 'select * from public.suggestions') = '42501');
select t.check('anon cannot read attachments', t.run('anon', null, 'select * from public.attachments') = '42501');
select t.check('anon cannot read admin_profiles', t.run('anon', null, 'select * from public.admin_profiles') = '42501');
select t.check('anon cannot read rate_limits', t.run('anon', null, 'select * from public.rate_limits') = '42501');
select t.check('anon cannot read reference_counters', t.run('anon', null, 'select * from public.reference_counters') = '42501');
select t.check('anon cannot insert bug report directly', t.run('anon', null, $q$insert into public.bug_reports (public_reference,ticket_id,title,minecraft_version,mod_version,mod_loader,description,reproduction_steps) values ('AA-X',gen_random_uuid(),'t','1','1','Forge','long enough text','["a"]')$q$) = '42501');
select t.check('anon cannot insert suggestion directly', t.run('anon', null, $q$insert into public.suggestions (public_reference,ticket_id,title,category,description) values ('AS-X',gen_random_uuid(),'t','Other','long enough text')$q$) = '42501');
select t.check('anon cannot update/delete bug reports', t.run('anon', null, 'update public.bug_reports set status = ''fixed''') = '42501' and t.run('anon', null, 'delete from public.bug_reports') = '42501');
select t.check('anon cannot create/edit/delete posts', t.run('anon', null, $q$insert into public.changelog_posts (slug,title) values ('hack','Hack')$q$) = '42501'
  and t.run('anon', null, 'update public.changelog_posts set title = ''x''') = '42501' and t.run('anon', null, 'delete from public.changelog_posts') = '42501');
select t.check('anon can read site settings but not change them', t.rows('anon', null, 'select 1 from public.site_settings') = 1 and t.run('anon', null, $q$update public.site_settings set value = 'https://evil.example'$q$) = '42501');
select t.check('anon cannot call privileged functions', t.run('anon', null, 'select public.check_rate_limit(''k'',1,60)') = '42501'
  and t.run('anon', null, 'select public.next_public_reference(''AA'')') = '42501'
  and t.run('anon', null, $q$select public.create_bug_report('{}'::jsonb)$q$) = '42501'
  and t.run('anon', null, $q$select public.create_suggestion('{}'::jsonb)$q$) = '42501');
select t.check('anon cannot list private storage objects', t.rows('anon', null, $q$select 1 from storage.objects where bucket_id in ('bug-attachments','suggestion-attachments')$q$) = 0);
select t.check('anon cannot list or upload changelog-media', t.rows('anon', null, $q$select 1 from storage.objects where bucket_id = 'changelog-media'$q$) = 0
  and t.run('anon', null, $q$insert into storage.objects (bucket_id,name) values ('changelog-media','evil.png')$q$) = '42501');

-- ---------- signed-in user that is NOT an administrator ----------
select t.check('non-admin sees no drafts', t.rows('authenticated', '00000000-0000-0000-0000-0000000000b2', $q$select 1 from public.changelog_posts where publication_status <> 'published'$q$) = 0);
select t.check('non-admin sees no reports/suggestions/attachments/profiles',
  t.rows('authenticated', '00000000-0000-0000-0000-0000000000b2', 'select 1 from public.bug_reports') = 0 and t.rows('authenticated', '00000000-0000-0000-0000-0000000000b2', 'select 1 from public.suggestions') = 0
  and t.rows('authenticated', '00000000-0000-0000-0000-0000000000b2', 'select 1 from public.attachments') = 0 and t.rows('authenticated', '00000000-0000-0000-0000-0000000000b2', 'select 1 from public.admin_profiles') = 0);
select t.check('non-admin cannot change statuses or delete', t.rows('authenticated', '00000000-0000-0000-0000-0000000000b2', 'update public.bug_reports set status = ''fixed'' returning 1') = 0
  and t.rows('authenticated', '00000000-0000-0000-0000-0000000000b2', 'delete from public.bug_reports returning 1') = 0);
select t.check('non-admin cannot create posts or settings', t.run('authenticated', '00000000-0000-0000-0000-0000000000b2', $q$insert into public.changelog_posts (slug,title) values ('hack','Hack')$q$) = '42501'
  and t.rows('authenticated', '00000000-0000-0000-0000-0000000000b2', $q$update public.site_settings set value = 'x' returning 1$q$) = 0);
select t.check('non-admin cannot become admin', t.run('authenticated', '00000000-0000-0000-0000-0000000000b2', $q$insert into public.admin_profiles (user_id,display_name) values ('00000000-0000-0000-0000-0000000000b2','me')$q$) = '42501');
select t.check('non-admin cannot read private files or write media', t.rows('authenticated', '00000000-0000-0000-0000-0000000000b2', $q$select 1 from storage.objects where bucket_id = 'bug-attachments'$q$) = 0
  and t.run('authenticated', '00000000-0000-0000-0000-0000000000b2', $q$insert into storage.objects (bucket_id,name) values ('changelog-media','evil.png')$q$) = '42501');
select t.check('non-admin cannot call privileged functions', t.run('authenticated', '00000000-0000-0000-0000-0000000000b2', $q$select public.create_bug_report('{}'::jsonb)$q$) = '42501');

-- ---------- administrator ----------
select t.check('admin sees every post including drafts', t.rows('authenticated', '00000000-0000-0000-0000-0000000000a1', 'select 1 from public.changelog_posts') = 7);
select t.check('admin reads reports, suggestions, attachments', t.rows('authenticated', '00000000-0000-0000-0000-0000000000a1', 'select 1 from public.bug_reports') = 1
  and t.rows('authenticated', '00000000-0000-0000-0000-0000000000a1', 'select 1 from public.suggestions') = 1 and t.rows('authenticated', '00000000-0000-0000-0000-0000000000a1', 'select 1 from public.attachments') = 1);
do $$ declare n int; begin
  n := t.rows('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$update public.bug_reports set status = 'confirmed', admin_notes = 'private' returning 1$q$);
  perform t.check('admin updates status and private notes', n = 1 and (select status || admin_notes from public.bug_reports where title = 'Seed bug') = 'confirmedprivate');
end $$;
do $$ begin
  update public.bug_reports set updated_at = '2000-01-01';
  perform t.check('updated_at trigger overrides the value on every update', (select updated_at > '2001-01-01' from public.bug_reports where title = 'Seed bug'));
end $$;
do $$ declare n int; begin
  n := t.rows('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$insert into public.changelog_posts (slug,title,publication_status) values ('new-one','New one','published') returning 1$q$);
  perform t.check('admin creates and publishes a post (date is stamped automatically)', n = 1 and (select published_at is not null from public.changelog_posts where slug = 'new-one'));
end $$;
select t.check('published post becomes public immediately', t.rows('anon', null, $q$select 1 from public.changelog_posts where slug = 'new-one'$q$) = 1);
do $$ declare n int; begin
  n := t.rows('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$update public.changelog_posts set publication_status = 'draft' where slug = 'new-one' returning 1$q$);
  perform t.check('unpublishing hides it from anon', n = 1 and t.rows('anon', null, $q$select 1 from public.changelog_posts where slug = 'new-one'$q$) = 0);
end $$;
select t.check('duplicate slug is rejected', t.run('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$insert into public.changelog_posts (slug,title) values ('new-one','Dup')$q$) = '23505');
select t.check('admin changes site settings', t.rows('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$update public.site_settings set value = 'https://youtu.be/abc' returning 1$q$) = 1);
select t.check('admin reads private files and manages media', t.rows('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$select 1 from storage.objects where bucket_id = 'bug-attachments'$q$) = 1
  and t.run('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$insert into storage.objects (bucket_id,name) values ('changelog-media','ok.png')$q$) = 'ok'
  and t.rows('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$delete from storage.objects where bucket_id = 'bug-attachments' returning 1$q$) = 1);
select t.check('admin cannot read internal counters/limits', t.run('authenticated', '00000000-0000-0000-0000-0000000000a1', 'select * from public.rate_limits') = '42501');
select t.check('admin cannot insert reports from the client either', t.run('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$insert into public.bug_reports (public_reference,ticket_id,title,minecraft_version,mod_version,mod_loader,description,reproduction_steps) values ('AA-Y',gen_random_uuid(),'t','1','1','Forge','long enough text','["a"]')$q$) = '42501');

-- ---------- service role (Edge Functions) ----------
create temp table refs (n serial, ref text);
select t.check('unique IDs are generated by the database in the AA-YYYY-NNNN format',
  (select public.create_bug_report(jsonb_build_object('ticket_id', gen_random_uuid(), 'title', 'Second bug', 'minecraft_version', '1.21.1', 'mod_version', '1.1.0', 'mod_loader', 'Other', 'other_loader', 'Quilt',
    'description', 'Second description here.', 'reproduction_steps', jsonb_build_array('a','b')))) ~ ('^AA-' || extract(year from now())::int || '-0002$'));
do $$ declare tk uuid := gen_random_uuid(); a text; b text; begin
  a := public.create_bug_report(jsonb_build_object('ticket_id', tk, 'title', 'Idempotent', 'minecraft_version', '1', 'mod_version', '1', 'mod_loader', 'Forge', 'description', 'Same ticket twice here.', 'reproduction_steps', jsonb_build_array('x')));
  b := public.create_bug_report(jsonb_build_object('ticket_id', tk, 'title', 'Idempotent', 'minecraft_version', '1', 'mod_version', '1', 'mod_loader', 'Forge', 'description', 'Same ticket twice here.', 'reproduction_steps', jsonb_build_array('x')));
  perform t.check('same ticket twice returns the same report (no duplicates)', a = b and (select count(*) from public.bug_reports where ticket_id = tk) = 1);
end $$;
select t.check('suggestions use their own counter (AS-)', (select public.create_suggestion(jsonb_build_object('ticket_id', gen_random_uuid(), 'title', 'Another idea', 'category', 'Reaction', 'description', 'Another description.'))) ~ '^AS-\d{4}-0002$');
select t.check('invalid mod loader is rejected', t.run('service_role', null, $q$select public.create_bug_report('{"ticket_id":"11111111-1111-1111-1111-111111111111","title":"abc","minecraft_version":"1","mod_version":"1","mod_loader":"Evil","description":"long enough text","reproduction_steps":["a"]}'::jsonb)$q$) = '23514');
select t.check('"Other" without a loader name is rejected', t.run('service_role', null, $q$select public.create_bug_report('{"ticket_id":"22222222-2222-2222-2222-222222222222","title":"abc","minecraft_version":"1","mod_version":"1","mod_loader":"Other","description":"long enough text","reproduction_steps":["a"]}'::jsonb)$q$) = '23514');
select t.check('empty reproduction steps are rejected', t.run('service_role', null, $q$select public.create_bug_report('{"ticket_id":"33333333-3333-3333-3333-333333333333","title":"abc","minecraft_version":"1","mod_version":"1","mod_loader":"Forge","description":"long enough text","reproduction_steps":[]}'::jsonb)$q$) = '23514');
select t.check('invalid suggestion category is rejected', t.run('service_role', null, $q$select public.create_suggestion('{"ticket_id":"44444444-4444-4444-4444-444444444444","title":"abc","category":"Evil","description":"long enough text"}'::jsonb)$q$) = '23514');
select t.check('failed creation leaves nothing behind (atomic)', (select count(*) from public.bug_reports where ticket_id in ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333')) = 0);
select t.check('attachment must belong to exactly one submission', t.run('service_role', null, $q$insert into public.attachments (original_filename,storage_path,mime_type,file_size) values ('a','p1','text/plain',1)$q$) = '23514'
  and t.run('service_role', null, $q$insert into public.attachments (bug_report_id,suggestion_id,original_filename,storage_path,mime_type,file_size) select b.id,s.id,'a','p2','text/plain',1 from public.bug_reports b, public.suggestions s limit 1$q$) = '23514');
select t.check('attachment size limit is enforced in the database', t.run('service_role', null, $q$insert into public.attachments (bug_report_id,original_filename,storage_path,mime_type,file_size) select id,'a','p3','text/plain',10485761 from public.bug_reports limit 1$q$) = '23514');
do $$ declare before_n int; n int; begin
  before_n := (select count(*) from public.attachments);
  n := t.rows('authenticated', '00000000-0000-0000-0000-0000000000a1', 'delete from public.bug_reports where title = ''Seed bug'' returning 1');
  perform t.check('deleting a report cascades to its attachments', before_n = 1 and n = 1 and (select count(*) from public.attachments) = 0);
end $$;
select t.check('rate limiter blocks after the limit', (select bool_and(public.check_rate_limit('test-key', 3, 3600)) from generate_series(1,3)) and not public.check_rate_limit('test-key', 3, 3600));
select t.check('rate limiter is per key', public.check_rate_limit('other-key', 3, 3600));

-- ---------- report ----------
select (case when ok then 'PASS' else 'FAIL' end) || '  ' || name as result from t.results order by ok, name;
do $$ declare bad int; begin
  select count(*) into bad from t.results where not ok;
  if bad > 0 then raise exception '% security check(s) FAILED', bad; end if;
  raise notice 'All % security checks passed', (select count(*) from t.results);
end $$;
rollback;
