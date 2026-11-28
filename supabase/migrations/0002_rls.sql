-- =====================================================================
-- Row Level Security
-- Principle: anonymous visitors can ONLY read published changelog posts
-- and the public settings. Every write from the public goes through the
-- Edge Functions (service role) after CAPTCHA, validation and rate limits.
-- =====================================================================

alter table public.admin_profiles    enable row level security;
alter table public.changelog_posts   enable row level security;
alter table public.bug_reports       enable row level security;
alter table public.suggestions       enable row level security;
alter table public.attachments       enable row level security;
alter table public.site_settings     enable row level security;
alter table public.reference_counters enable row level security;   -- no policies: service role only
alter table public.rate_limits       enable row level security;   -- no policies: service role only

-- admin_profiles: only admins can see it; rows are managed through SQL.
create policy "Admins read profiles" on public.admin_profiles
  for select to authenticated using (public.is_admin());

-- changelog_posts
create policy "Public reads published posts" on public.changelog_posts
  for select to anon, authenticated
  using (publication_status = 'published' and published_at <= now());

create policy "Admins read all posts" on public.changelog_posts
  for select to authenticated using (public.is_admin());
create policy "Admins create posts" on public.changelog_posts
  for insert to authenticated with check (public.is_admin());
create policy "Admins update posts" on public.changelog_posts
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins delete posts" on public.changelog_posts
  for delete to authenticated using (public.is_admin());

-- bug_reports / suggestions / attachments: admin only. No INSERT policy
-- on purpose: the public can't write here directly.
create policy "Admins read reports"   on public.bug_reports for select to authenticated using (public.is_admin());
create policy "Admins update reports" on public.bug_reports for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins delete reports" on public.bug_reports for delete to authenticated using (public.is_admin());

create policy "Admins read suggestions"   on public.suggestions for select to authenticated using (public.is_admin());
create policy "Admins update suggestions" on public.suggestions for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins delete suggestions" on public.suggestions for delete to authenticated using (public.is_admin());

create policy "Admins read attachments"   on public.attachments for select to authenticated using (public.is_admin());
create policy "Admins delete attachments" on public.attachments for delete to authenticated using (public.is_admin());

-- site_settings: public read (trailer URL is meant to be public), admin write.
create policy "Public reads settings" on public.site_settings
  for select to anon, authenticated using (true);
create policy "Admins write settings" on public.site_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Belt and braces: strip table privileges the public never needs.
revoke all on public.bug_reports, public.suggestions, public.attachments, public.admin_profiles from anon;
revoke insert, update, delete on public.changelog_posts from anon;
revoke insert, update, delete on public.site_settings from anon;
revoke all on public.reference_counters, public.rate_limits from anon, authenticated;
