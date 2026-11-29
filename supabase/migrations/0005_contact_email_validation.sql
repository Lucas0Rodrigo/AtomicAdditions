-- Contact e-mail addresses are optional. Invalid legacy values are cleared before
-- enforcing the same conservative address format used by the frontend and Edge Functions.

alter table public.bug_reports
  drop constraint if exists bug_reports_contact_email_check;

update public.bug_reports
set contact_email = null
where contact_email is not null
  and not (
    char_length(contact_email) between 3 and 254
    and char_length(split_part(contact_email, '@', 1)) between 1 and 64
    and contact_email ~ '^[A-Za-z0-9!#$''*+_-]+(\.[A-Za-z0-9!#$''*+_-]+)*@([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$'
  );

alter table public.bug_reports
  add constraint bug_reports_contact_email_format_check
  check (
    contact_email is null
    or (
      char_length(contact_email) between 3 and 254
      and char_length(split_part(contact_email, '@', 1)) between 1 and 64
      and contact_email ~ '^[A-Za-z0-9!#$''*+_-]+(\.[A-Za-z0-9!#$''*+_-]+)*@([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$'
    )
  );

alter table public.suggestions
  drop constraint if exists suggestions_contact_email_check;

update public.suggestions
set contact_email = null
where contact_email is not null
  and not (
    char_length(contact_email) between 3 and 254
    and char_length(split_part(contact_email, '@', 1)) between 1 and 64
    and contact_email ~ '^[A-Za-z0-9!#$''*+_-]+(\.[A-Za-z0-9!#$''*+_-]+)*@([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$'
  );

alter table public.suggestions
  add constraint suggestions_contact_email_format_check
  check (
    contact_email is null
    or (
      char_length(contact_email) between 3 and 254
      and char_length(split_part(contact_email, '@', 1)) between 1 and 64
      and contact_email ~ '^[A-Za-z0-9!#$''*+_-]+(\.[A-Za-z0-9!#$''*+_-]+)*@([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$'
    )
  );
