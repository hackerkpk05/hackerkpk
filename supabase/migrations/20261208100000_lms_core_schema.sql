-- HACKER KPK LMS: relational schema (Supabase is the single source of truth).
-- Replaces the earlier JSON-based tables (all empty except the 3 seeded courses) and the MongoDB data model.

-- ---------- 0. Remove the earlier prototype objects ----------
drop function if exists public.admin_approve_payment cascade;
drop function if exists public.admin_approve_project cascade;
drop function if exists public.admin_complete_course cascade;
drop function if exists public.admin_enroll cascade;
drop function if exists public.admin_list_students cascade;
drop function if exists public.admin_reject_payment cascade;
drop function if exists public.admin_reject_project cascade;
drop function if exists public.admin_set_internship cascade;
drop function if exists public.admin_stats cascade;
drop function if exists public.admin_unenroll cascade;
drop function if exists public.apply_internship cascade;
drop function if exists public.create_payment_request cascade;
drop function if exists public.issue_cert cascade;
drop function if exists public.mark_lesson cascade;
drop function if exists public.submit_project cascade;
drop function if exists public.verify_certificate cascade;
drop table if exists public.site_files, public.lesson_resources, public.payment_requests, public.certificates,
  public.enrollments, public.hackers, public.messages, public.settings, public.courses cascade;

-- ---------- 1. Roles ----------
create table public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('admin')),
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);
alter table public.user_roles enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin');
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Move the old admin email list into server-controlled roles (only confirmed accounts), then drop it.
insert into public.user_roles (user_id, role)
select u.id, 'admin' from auth.users u join public.admin_emails a on lower(a.email) = lower(u.email)
where u.email_confirmed_at is not null
on conflict do nothing;
drop table if exists public.admin_emails cascade;
drop function if exists public.is_admin(text) cascade;

create policy user_roles_select on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
-- No insert/update/delete policies: roles are granted only with SQL by the owner (service role / dashboard).

-- ---------- 2. Profiles (extend existing) ----------
alter table public.profiles
  add column if not exists email text,
  add column if not exists phone text,
  add column if not exists bio text,
  add column if not exists xp integer not null default 0,
  add column if not exists streak_days integer not null default 0,
  add column if not exists best_streak integer not null default 0,
  add column if not exists last_active_on date,
  add column if not exists updated_at timestamptz not null default now();
alter table public.profiles add constraint profiles_name_len check (char_length(full_name) <= 80);
alter table public.profiles add constraint profiles_bio_len check (char_length(bio) <= 500);
update public.profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;
create index if not exists profiles_email_idx on public.profiles (lower(email));

drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;
drop policy if exists profiles_admin_read on public.profiles;
drop policy if exists "profiles_admin_read" on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, city, avatar_url, phone, bio) on public.profiles to authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, city, avatar_url)
  values (new.id, new.email,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)), 80),
    left(new.raw_user_meta_data ->> 'city', 60),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'))
  on conflict (id) do update set email = excluded.email;
  insert into public.notifications (user_id, title, body, link)
  values (new.id, 'Welcome to HACKER KPK', 'Your account is ready. Pick a training to start learning.', '/trainings');
  return new;
end; $$;

create or replace function public.sync_user_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email, updated_at = now() where id = new.id;
  return new;
end; $$;
revoke execute on function public.sync_user_email() from public, anon, authenticated;
drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function public.sync_user_email();

-- ---------- 3. Generic helpers ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;

-- ---------- 4. Trainings, modules, lessons ----------
create table public.trainings (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  level smallint not null unique check (level between 1 and 3),
  title text not null,
  rank_title text not null,
  track_name text not null,
  price_pkr integer not null check (price_pkr in (9300, 11300, 14300)),
  tagline text,
  description text,
  schedule text,
  audience text,
  requirements text[] not null default '{}',
  outcomes text[] not null default '{}',
  tools text[] not null default '{}',
  has_projects boolean not null default false,
  has_internship boolean not null default false,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  training_id uuid not null references public.trainings (id) on delete cascade,
  position smallint not null,
  title text not null,
  description text,
  objectives text[] not null default '{}',
  lab_title text,
  lab_instructions text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (training_id, position)
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules (id) on delete cascade,
  position smallint not null,
  title text not null,
  summary text,
  content text,               -- notes (plain text / markdown), visible to enrolled students
  video_url text,             -- YouTube / Vimeo / Drive preview link
  drive_url text,             -- Google Drive folder or document
  duration_min smallint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (module_id, position)
);
create index lessons_module_idx on public.lessons (module_id);

create table public.lesson_resources (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  kind text not null check (kind in ('file', 'link', 'drive', 'video')),
  title text not null,
  url text,                   -- external link (Drive, video)
  storage_path text,          -- object in the private course-materials bucket
  size_bytes bigint,
  created_at timestamptz not null default now(),
  check (url is not null or storage_path is not null)
);
create index lesson_resources_lesson_idx on public.lesson_resources (lesson_id);

-- ---------- 5. Quizzes (answer keys kept in a separate admin-only table) ----------
create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null unique references public.modules (id) on delete cascade,
  title text not null,
  pass_score smallint not null default 70 check (pass_score between 1 and 100),
  created_at timestamptz not null default now()
);
create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  position smallint not null,
  question text not null,
  options text[] not null check (cardinality(options) between 2 and 6),
  unique (quiz_id, position)
);
create table public.quiz_answer_keys (
  question_id uuid primary key references public.quiz_questions (id) on delete cascade,
  correct_index smallint not null check (correct_index >= 0),
  explanation text
);
create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  answers smallint[] not null,
  score smallint not null,
  passed boolean not null,
  created_at timestamptz not null default now()
);
create index quiz_attempts_user_idx on public.quiz_attempts (user_id, quiz_id);

-- ---------- 6. Payments & enrollments ----------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete restrict,
  training_id uuid not null references public.trainings (id) on delete restrict,
  provider text not null check (provider in ('paypal', 'jazzcash', 'easypaisa', 'manual')),
  status text not null default 'created' check (status in ('created', 'pending', 'completed', 'failed', 'refunded', 'cancelled')),
  amount_pkr integer not null,
  amount numeric(12, 2) not null,
  currency text not null,
  exchange_rate numeric(12, 4),
  provider_order_id text unique,
  provider_capture_id text unique,
  payer_email text,
  failure_reason text,
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_user_idx on public.payments (user_id, created_at desc);
create index payments_status_idx on public.payments (status, created_at desc);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  training_id uuid not null references public.trainings (id) on delete restrict,
  status text not null default 'active' check (status in ('active', 'completed', 'revoked')),
  source text not null check (source in ('paypal', 'jazzcash', 'easypaisa', 'manual')),
  payment_id uuid references public.payments (id) on delete set null,
  enrolled_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (user_id, training_id)
);
create index enrollments_training_idx on public.enrollments (training_id, status);

create table public.lesson_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index lesson_progress_lesson_idx on public.lesson_progress (lesson_id);

-- ---------- 7. Projects, internships ----------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  training_id uuid not null references public.trainings (id) on delete cascade,
  position smallint not null default 1,
  title text not null,
  brief text,
  instructions text,
  unlock_rule text not null default 'enrolled' check (unlock_rule in ('enrolled', 'training_completed')),
  required_for_completion boolean not null default true,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_training_idx on public.projects (training_id);

create table public.project_submissions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  link_url text check (link_url is null or link_url ~* '^https?://'),
  file_path text,
  description text check (char_length(description) <= 4000),
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'rejected', 'needs_changes')),
  feedback text,
  attempt smallint not null default 1,
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (link_url is not null or file_path is not null)
);
create index project_submissions_user_idx on public.project_submissions (user_id, project_id);
create index project_submissions_status_idx on public.project_submissions (status, created_at desc);

create table public.internships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  training_id uuid not null references public.trainings (id) on delete restrict,
  status text not null default 'applied' check (status in ('applied', 'approved', 'in_progress', 'completed', 'rejected')),
  motivation text check (char_length(motivation) <= 2000),
  supervisor_notes text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, training_id)
);

-- ---------- 8. Certificates ----------
create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^HKPK-[0-9]{4}-[A-Z0-9]{8}$'),
  user_id uuid not null references auth.users (id) on delete restrict,
  training_id uuid not null references public.trainings (id) on delete restrict,
  kind text not null default 'training' check (kind in ('training', 'internship')),
  student_name text not null,
  training_title text not null,
  rank_title text not null,
  completion_date date not null,
  issued_at timestamptz not null default now(),
  issued_by uuid references auth.users (id),
  revoked boolean not null default false,
  revoked_reason text,
  unique (user_id, training_id, kind)
);

-- ---------- 9. Public content, communication, settings, audit ----------
create table public.hacker_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  display_name text not null,
  handle text,
  headline text,
  highlights text[] not null default '{}' check (cardinality(highlights) <= 3),
  photo_url text,
  links jsonb not null default '{}',
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  approved boolean not null default false,
  position smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  published boolean not null default true,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 160),
  subject text check (char_length(subject) <= 140),
  message text not null check (char_length(message) between 5 and 4000),
  status text not null default 'new' check (status in ('new', 'read', 'replied', 'archived')),
  user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index contact_messages_created_idx on public.contact_messages (created_at desc);

create table public.website_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- updated_at triggers
do $$ declare t text; begin
  foreach t in array array['profiles','trainings','modules','lessons','payments','enrollments','projects','project_submissions','internships','hacker_profiles'] loop
    execute format('drop trigger if exists touch_%1$s on public.%1$s; create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch_updated_at();', t);
  end loop;
end $$;

-- Audit trigger for sensitive tables (records who changed what).
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare rid text;
begin
  rid := coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id', to_jsonb(new) ->> 'key', to_jsonb(old) ->> 'key', to_jsonb(new) ->> 'user_id', to_jsonb(old) ->> 'user_id');
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values ((select auth.uid()), lower(tg_op), tg_table_name, rid,
    case when tg_op = 'DELETE' then to_jsonb(old) - 'raw' else to_jsonb(new) - 'raw' end);
  return coalesce(new, old);
end; $$;
revoke execute on function public.audit_row() from public, anon, authenticated;
do $$ declare t text; begin
  foreach t in array array['user_roles','trainings','modules','lessons','projects','enrollments','payments','certificates','hacker_profiles','website_settings','internships'] loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s; create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit_row();', t);
  end loop;
end $$;

-- ---------- 10. Row Level Security ----------
alter table public.trainings enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_resources enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_answer_keys enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.payments enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.projects enable row level security;
alter table public.project_submissions enable row level security;
alter table public.internships enable row level security;
alter table public.certificates enable row level security;
alter table public.hacker_profiles enable row level security;
alter table public.notifications enable row level security;
alter table public.announcements enable row level security;
alter table public.contact_messages enable row level security;
alter table public.website_settings enable row level security;
alter table public.audit_logs enable row level security;

create or replace function public.is_enrolled(p_training uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.enrollments
    where user_id = (select auth.uid()) and training_id = p_training and status in ('active', 'completed'));
$$;
revoke execute on function public.is_enrolled(uuid) from public, anon;
grant execute on function public.is_enrolled(uuid) to authenticated;

-- Syllabus is public (titles, descriptions, objectives). Lesson *content* is protected by a column-safe view below.
create policy trainings_read on public.trainings for select using (published or (select public.is_admin()));
create policy trainings_admin on public.trainings for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy modules_read on public.modules for select using (true);
create policy modules_admin on public.modules for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy lessons_admin on public.lessons for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy lessons_enrolled_read on public.lessons for select to authenticated
  using ((select public.is_admin()) or public.is_enrolled((select m.training_id from public.modules m where m.id = module_id)));
create policy lesson_resources_admin on public.lesson_resources for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy lesson_resources_enrolled on public.lesson_resources for select to authenticated
  using ((select public.is_admin()) or public.is_enrolled((select m.training_id from public.lessons l join public.modules m on m.id = l.module_id where l.id = lesson_id)));

create policy quizzes_read on public.quizzes for select using (true);
create policy quizzes_admin on public.quizzes for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy quiz_questions_admin on public.quiz_questions for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy quiz_questions_enrolled on public.quiz_questions for select to authenticated
  using ((select public.is_admin()) or public.is_enrolled((select m.training_id from public.quizzes q join public.modules m on m.id = q.module_id where q.id = quiz_id)));
create policy quiz_keys_admin on public.quiz_answer_keys for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy quiz_attempts_own on public.quiz_attempts for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy payments_own on public.payments for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy enrollments_own on public.enrollments for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy lesson_progress_own on public.lesson_progress for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy projects_read on public.projects for select using (published or (select public.is_admin()));
create policy projects_admin on public.projects for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy submissions_own on public.project_submissions for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy internships_own on public.internships for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy certificates_own on public.certificates for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy hackers_public on public.hacker_profiles for select using ((approved and visibility = 'public') or (select public.is_admin()));
create policy hackers_admin on public.hacker_profiles for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy notifications_own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy announcements_read on public.announcements for select using (published or (select public.is_admin()));
create policy announcements_admin on public.announcements for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy contact_admin_read on public.contact_messages for select to authenticated using ((select public.is_admin()));
create policy contact_admin_update on public.contact_messages for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy contact_admin_delete on public.contact_messages for delete to authenticated using ((select public.is_admin()));

create policy settings_public on public.website_settings for select using (is_public or (select public.is_admin()));
create policy settings_admin on public.website_settings for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy audit_admin on public.audit_logs for select to authenticated using ((select public.is_admin()));

-- Table privileges: least privilege. Writes that need business rules go through security-definer RPCs.
revoke all on public.payments, public.enrollments, public.lesson_progress, public.quiz_attempts, public.project_submissions,
  public.internships, public.certificates, public.notifications, public.audit_logs, public.quiz_answer_keys, public.contact_messages,
  public.user_roles from anon;
revoke insert, update, delete on public.payments, public.enrollments, public.lesson_progress, public.quiz_attempts,
  public.project_submissions, public.internships, public.certificates, public.notifications, public.audit_logs, public.user_roles from authenticated;
grant update on public.contact_messages to authenticated;  -- still limited to admins by RLS
grant delete on public.contact_messages to authenticated;
revoke insert on public.contact_messages from authenticated, anon;  -- inserts only via submit_contact()

-- ---------- 11. Storage buckets ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('course-materials', 'course-materials', false, 52428800, array['application/pdf','image/png','image/jpeg','image/webp','application/zip','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.presentationml.presentation']),
  ('submissions', 'submissions', false, 20971520, array['application/pdf','image/png','image/jpeg','application/zip','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('public-assets', 'public-assets', true, 5242880, array['image/png','image/jpeg','image/webp','image/svg+xml'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- course-materials/<training_id>/<lesson_id>/<file>: admins write; enrolled students read.
create policy cm_admin_all on storage.objects for all to authenticated
  using (bucket_id = 'course-materials' and (select public.is_admin()))
  with check (bucket_id = 'course-materials' and (select public.is_admin()));
create policy cm_enrolled_read on storage.objects for select to authenticated
  using (bucket_id = 'course-materials' and exists (select 1 from public.enrollments e
    where e.user_id = (select auth.uid()) and e.status in ('active', 'completed') and e.training_id::text = (storage.foldername(name))[1]));
-- submissions/<user_id>/<file>: owner writes/reads own; admins read all.
create policy sub_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'submissions' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy sub_read on storage.objects for select to authenticated
  using (bucket_id = 'submissions' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
-- public-assets: anyone reads (public bucket); only admins write.
create policy pa_admin_write on storage.objects for insert to authenticated with check (bucket_id = 'public-assets' and (select public.is_admin()));
create policy pa_admin_update on storage.objects for update to authenticated using (bucket_id = 'public-assets' and (select public.is_admin()));
create policy pa_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'public-assets' and (select public.is_admin()));
