-- =====================================================================
-- Atomic Additions portal: schema
-- Apply with `supabase db push` or paste into the SQL editor, in order.
-- =====================================================================

-- ---------- helpers ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- admin_profiles ----------
-- One row per administrator. Accounts are created manually in
-- Supabase Auth, then linked here (see docs/SITE.md, section 5).
create table public.admin_profiles (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null unique references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  created_at   timestamptz not null default now()
);

-- Used by every RLS policy. SECURITY DEFINER so it can read admin_profiles
-- regardless of the caller's own permissions.
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_profiles where user_id = auth.uid());
$$;

-- ---------- changelog_posts ----------
create table public.changelog_posts (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  title              text not null check (char_length(title) between 3 and 160),
  excerpt            text not null default '' check (char_length(excerpt) <= 600),
  content            text not null default '',
  category           text not null default 'release'
                     check (category in ('release','development','maintenance','compatibility','announcement')),
  mod_version        text check (mod_version is null or char_length(mod_version) <= 40),
  minecraft_version  text check (minecraft_version is null or char_length(minecraft_version) <= 80),
  mod_loader         text check (mod_loader is null or char_length(mod_loader) <= 80),
  cover_image        text check (cover_image is null or char_length(cover_image) <= 600),
  cover_caption      text check (cover_caption is null or char_length(cover_caption) <= 200),
  video_url          text check (video_url is null or char_length(video_url) <= 600),
  technical_note     text check (technical_note is null or char_length(technical_note) <= 1000),
  -- [{ "id": "...", "type": "added|changed|fixed|removed|known_issues|custom",
  --    "label": "optional custom label", "items": ["...", "..."] }]
  structured_changes jsonb not null default '[]'::jsonb check (jsonb_typeof(structured_changes) = 'array'),
  publication_status text not null default 'draft'
                     check (publication_status in ('draft','published','archived')),
  published_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index changelog_posts_public_idx on public.changelog_posts (publication_status, published_at desc);

create trigger changelog_posts_updated_at before update on public.changelog_posts
  for each row execute function public.set_updated_at();

-- Publishing without an explicit date stamps the moment of publication.
create or replace function public.changelog_set_published_at()
returns trigger language plpgsql as $$
begin
  if new.publication_status = 'published' and new.published_at is null then
    new.published_at = now();
  end if;
  return new;
end $$;

create trigger changelog_posts_published_at before insert or update on public.changelog_posts
  for each row execute function public.changelog_set_published_at();

-- ---------- bug_reports ----------
create table public.bug_reports (
  id                uuid primary key default gen_random_uuid(),
  public_reference  text not null unique,
  ticket_id         uuid not null unique,           -- idempotency key (one ticket = one report)
  title             text not null check (char_length(title) between 3 and 140),
  minecraft_version text not null check (char_length(minecraft_version) between 1 and 40),
  mod_version       text not null check (char_length(mod_version) between 1 and 40),
  mod_loader        text not null check (mod_loader in ('Forge','NeoForge','Fabric','Other')),
  other_loader      text check (other_loader is null or char_length(other_loader) <= 60),
  description       text not null check (char_length(description) between 10 and 5000),
  reproduction_steps jsonb not null check (jsonb_typeof(reproduction_steps) = 'array' and jsonb_array_length(reproduction_steps) between 1 and 20),
  contact_email     text check (contact_email is null or char_length(contact_email) <= 254),
  github_username   text check (github_username is null or github_username ~ '^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$'),
  status            text not null default 'received'
                    check (status in ('received','under_review','confirmed','fixed','rejected')),
  admin_notes       text not null default '' check (char_length(admin_notes) <= 10000),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (mod_loader <> 'Other' or other_loader is not null)
);

create index bug_reports_status_idx  on public.bug_reports (status, created_at desc);
create index bug_reports_created_idx on public.bug_reports (created_at desc);

create trigger bug_reports_updated_at before update on public.bug_reports
  for each row execute function public.set_updated_at();

-- ---------- suggestions ----------
create table public.suggestions (
  id               uuid primary key default gen_random_uuid(),
  public_reference text not null unique,
  ticket_id        uuid not null unique,
  title            text not null check (char_length(title) between 3 and 140),
  category         text not null check (category in ('Material','Reaction','Machine','Gameplay','Balancing','Quality of life','Other')),
  description      text not null check (char_length(description) between 10 and 5000),
  contact_email    text check (contact_email is null or char_length(contact_email) <= 254),
  github_username  text check (github_username is null or github_username ~ '^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$'),
  status           text not null default 'received'
                   check (status in ('received','under_review','planned','in_development','implemented','declined')),
  admin_notes      text not null default '' check (char_length(admin_notes) <= 10000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index suggestions_status_idx  on public.suggestions (status, created_at desc);
create index suggestions_created_idx on public.suggestions (created_at desc);

create trigger suggestions_updated_at before update on public.suggestions
  for each row execute function public.set_updated_at();

-- ---------- attachments ----------
-- Each file belongs to exactly one submission. Files themselves live in the
-- private buckets `bug-attachments` / `suggestion-attachments`.
create table public.attachments (
  id                uuid primary key default gen_random_uuid(),
  bug_report_id     uuid references public.bug_reports (id) on delete cascade,
  suggestion_id     uuid references public.suggestions (id) on delete cascade,
  original_filename text not null check (char_length(original_filename) between 1 and 200),
  storage_path      text not null unique,
  mime_type         text not null,
  file_size         bigint not null check (file_size > 0 and file_size <= 10485760),
  created_at        timestamptz not null default now(),
  constraint attachments_exactly_one_parent check (num_nonnulls(bug_report_id, suggestion_id) = 1)
);

create index attachments_bug_idx        on public.attachments (bug_report_id)  where bug_report_id is not null;
create index attachments_suggestion_idx on public.attachments (suggestion_id)  where suggestion_id is not null;

-- ---------- site_settings ----------
-- Small public key/value store (currently only the trailer URL).
create table public.site_settings (
  key        text primary key check (key in ('trailer_url')),
  value      text not null default '' check (char_length(value) <= 600),
  updated_at timestamptz not null default now()
);

create trigger site_settings_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();

insert into public.site_settings (key, value) values ('trailer_url', '') on conflict do nothing;

-- ---------- internal bookkeeping (service role only) ----------
create table public.reference_counters (
  prefix     text not null,
  year       int  not null,
  last_value int  not null default 0,
  primary key (prefix, year)
);

create table public.rate_limits (
  key          text        not null,
  bucket_start timestamptz not null,
  hits         int         not null default 0,
  primary key (key, bucket_start)
);

-- ---------- functions used by the Edge Functions ----------
-- Unique, human-friendly IDs generated by the database: AA-2026-0001
create or replace function public.next_public_reference(p_prefix text)
returns text
language plpgsql security definer
set search_path = public
as $$
declare
  v_year int := extract(year from (now() at time zone 'UTC'))::int;
  v_n    int;
begin
  insert into public.reference_counters as c (prefix, year, last_value)
  values (p_prefix, v_year, 1)
  on conflict (prefix, year) do update set last_value = c.last_value + 1
  returning c.last_value into v_n;
  return format('%s-%s-%s', p_prefix, v_year, lpad(v_n::text, 4, '0'));
end $$;

-- Fixed-window rate limiter. Returns true while the caller is under the limit.
create or replace function public.check_rate_limit(p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql security definer
set search_path = public
as $$
declare
  v_bucket timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits   int;
begin
  insert into public.rate_limits as r (key, bucket_start, hits)
  values (p_key, v_bucket, 1)
  on conflict (key, bucket_start) do update set hits = r.hits + 1
  returning r.hits into v_hits;

  -- opportunistic cleanup keeps the table tiny
  if random() < 0.02 then
    delete from public.rate_limits where bucket_start < now() - interval '2 days';
  end if;
  return v_hits <= p_limit;
end $$;

-- Atomic creation of a report + its attachments. Idempotent per ticket.
create or replace function public.create_bug_report(p jsonb)
returns text
language plpgsql security definer
set search_path = public
as $$
declare
  v_ticket uuid := (p->>'ticket_id')::uuid;
  v_ref    text;
  v_id     uuid;
  a        jsonb;
begin
  select public_reference into v_ref from public.bug_reports where ticket_id = v_ticket;
  if found then return v_ref; end if;

  v_ref := public.next_public_reference('AA');
  insert into public.bug_reports (
    public_reference, ticket_id, title, minecraft_version, mod_version, mod_loader, other_loader,
    description, reproduction_steps, contact_email, github_username
  ) values (
    v_ref, v_ticket, p->>'title', p->>'minecraft_version', p->>'mod_version', p->>'mod_loader',
    nullif(p->>'other_loader',''), p->>'description', p->'reproduction_steps',
    nullif(p->>'contact_email',''), nullif(p->>'github_username','')
  ) returning id into v_id;

  for a in select * from jsonb_array_elements(coalesce(p->'attachments', '[]'::jsonb)) loop
    insert into public.attachments (bug_report_id, original_filename, storage_path, mime_type, file_size)
    values (v_id, a->>'original_filename', a->>'storage_path', a->>'mime_type', (a->>'file_size')::bigint);
  end loop;
  return v_ref;
exception when unique_violation then
  -- two simultaneous requests with the same ticket: return the winner
  select public_reference into v_ref from public.bug_reports where ticket_id = v_ticket;
  if v_ref is null then raise; end if;
  return v_ref;
end $$;

create or replace function public.create_suggestion(p jsonb)
returns text
language plpgsql security definer
set search_path = public
as $$
declare
  v_ticket uuid := (p->>'ticket_id')::uuid;
  v_ref    text;
  v_id     uuid;
  a        jsonb;
begin
  select public_reference into v_ref from public.suggestions where ticket_id = v_ticket;
  if found then return v_ref; end if;

  v_ref := public.next_public_reference('AS');
  insert into public.suggestions (
    public_reference, ticket_id, title, category, description, contact_email, github_username
  ) values (
    v_ref, v_ticket, p->>'title', p->>'category', p->>'description',
    nullif(p->>'contact_email',''), nullif(p->>'github_username','')
  ) returning id into v_id;

  for a in select * from jsonb_array_elements(coalesce(p->'attachments', '[]'::jsonb)) loop
    insert into public.attachments (suggestion_id, original_filename, storage_path, mime_type, file_size)
    values (v_id, a->>'original_filename', a->>'storage_path', a->>'mime_type', (a->>'file_size')::bigint);
  end loop;
  return v_ref;
exception when unique_violation then
  select public_reference into v_ref from public.suggestions where ticket_id = v_ticket;
  if v_ref is null then raise; end if;
  return v_ref;
end $$;

-- These helpers must only be callable by the service role (Edge Functions).
revoke all on function public.next_public_reference(text)            from public, anon, authenticated;
revoke all on function public.check_rate_limit(text, int, int)       from public, anon, authenticated;
revoke all on function public.create_bug_report(jsonb)               from public, anon, authenticated;
revoke all on function public.create_suggestion(jsonb)               from public, anon, authenticated;
grant execute on function public.next_public_reference(text)         to service_role;
grant execute on function public.check_rate_limit(text, int, int)    to service_role;
grant execute on function public.create_bug_report(jsonb)            to service_role;
grant execute on function public.create_suggestion(jsonb)            to service_role;
