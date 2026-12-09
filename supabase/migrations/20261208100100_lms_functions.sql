-- HACKER KPK LMS: business rules as security-definer functions (students cannot bypass them from the browser).

-- ---------- internal helpers ----------
create or replace function public._notify(p_user uuid, p_title text, p_body text, p_link text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, body, link) values (p_user, p_title, p_body, p_link);
$$;

create or replace function public._award_xp(p_user uuid, p_xp int) returns void
language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Karachi')::date; last date;
begin
  select last_active_on into last from public.profiles where id = p_user;
  update public.profiles set
    xp = xp + greatest(p_xp, 0),
    streak_days = case when last = today then streak_days when last = today - 1 then streak_days + 1 else 1 end,
    best_streak = greatest(best_streak, case when last = today then streak_days when last = today - 1 then streak_days + 1 else 1 end),
    last_active_on = today
  where id = p_user;
end; $$;

create or replace function public._audit(p_action text, p_entity text, p_id text, p_details jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_logs (actor_id, action, entity, entity_id, details) values ((select auth.uid()), p_action, p_entity, p_id, p_details);
$$;

create or replace function public._require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
end; $$;

-- Progress summary for one student in one training.
create or replace function public._progress(p_user uuid, p_training uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'lessons_total', (select count(*) from public.lessons l join public.modules m on m.id = l.module_id where m.training_id = p_training),
    'lessons_done', (select count(*) from public.lesson_progress lp join public.lessons l on l.id = lp.lesson_id join public.modules m on m.id = l.module_id
                      where m.training_id = p_training and lp.user_id = p_user),
    'quizzes_total', (select count(*) from public.quizzes q join public.modules m on m.id = q.module_id where m.training_id = p_training
                      and exists (select 1 from public.quiz_questions qq where qq.quiz_id = q.id)),
    'quizzes_passed', (select count(distinct a.quiz_id) from public.quiz_attempts a join public.quizzes q on q.id = a.quiz_id join public.modules m on m.id = q.module_id
                      where m.training_id = p_training and a.user_id = p_user and a.passed),
    'projects_required', (select count(*) from public.projects p where p.training_id = p_training and p.published and p.required_for_completion),
    'projects_approved', (select count(distinct s.project_id) from public.project_submissions s join public.projects p on p.id = s.project_id
                      where p.training_id = p_training and p.published and p.required_for_completion and s.user_id = p_user and s.status = 'approved')
  );
$$;

-- Marks an enrollment completed once every lesson, quiz and required project is done.
create or replace function public._check_completion(p_user uuid, p_training uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare pr jsonb; e record; t record;
begin
  select * into e from public.enrollments where user_id = p_user and training_id = p_training for update;
  if not found or e.status <> 'active' then return coalesce(e.status = 'completed', false); end if;
  pr := public._progress(p_user, p_training);
  if (pr->>'lessons_done')::int >= (pr->>'lessons_total')::int and (pr->>'lessons_total')::int > 0
     and (pr->>'quizzes_passed')::int >= (pr->>'quizzes_total')::int
     and (pr->>'projects_approved')::int >= (pr->>'projects_required')::int then
    update public.enrollments set status = 'completed', completed_at = now() where id = e.id;
    select * into t from public.trainings where id = p_training;
    perform public._notify(p_user, 'Training completed: ' || t.title,
      'Congratulations! You are now eligible for the ' || t.rank_title || ' certificate. It will appear after admin approval.', '/portal/certificates');
    return true;
  end if;
  return false;
end; $$;

revoke execute on function public._notify(uuid, text, text, text), public._award_xp(uuid, int), public._audit(text, text, text, jsonb),
  public._require_admin(), public._progress(uuid, uuid), public._check_completion(uuid, uuid) from public, anon, authenticated;

-- ---------- public ----------
-- Public syllabus: modules, lesson titles, lab and quiz info (no protected lesson content).
create or replace function public.training_outline(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('training', to_jsonb(t), 'modules', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id, 'position', m.position, 'title', m.title, 'description', m.description, 'objectives', m.objectives,
      'lab_title', m.lab_title,
      'lessons', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'position', l.position, 'title', l.title, 'summary', l.summary,
                    'has_video', l.video_url is not null, 'duration_min', l.duration_min) order by l.position), '[]') from public.lessons l where l.module_id = m.id),
      'quiz', (select jsonb_build_object('id', q.id, 'title', q.title, 'questions', (select count(*) from public.quiz_questions qq where qq.quiz_id = q.id))
               from public.quizzes q where q.module_id = m.id)
    ) order by m.position) from public.modules m where m.training_id = t.id), '[]'),
    'projects', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'brief', p.brief, 'unlock_rule', p.unlock_rule) order by p.position)
                 from public.projects p where p.training_id = t.id and p.published), '[]'))
  from public.trainings t where t.slug = p_slug and t.published;
$$;
grant execute on function public.training_outline(text) to anon, authenticated;

create or replace function public.verify_certificate(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', c.code, 'student_name', c.student_name, 'training_title', c.training_title, 'rank_title', c.rank_title,
    'track_name', t.track_name, 'level', t.level, 'kind', c.kind, 'completion_date', c.completion_date, 'issued_at', c.issued_at, 'revoked', c.revoked)
  from public.certificates c join public.trainings t on t.id = c.training_id
  where c.code = upper(trim(p_code));
$$;
grant execute on function public.verify_certificate(text) to anon, authenticated;

create or replace function public.submit_contact(p_name text, p_email text, p_subject text, p_message text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.contact_messages where lower(email) = lower(trim(p_email)) and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from public.contact_messages where created_at > now() - interval '5 minutes') >= 30 then
    raise exception 'Too many messages. Please try again later.' using errcode = 'P0001';
  end if;
  insert into public.contact_messages (name, email, subject, message, user_id)
  values (trim(p_name), lower(trim(p_email)), nullif(trim(p_subject), ''), trim(p_message), auth.uid());
end; $$;
grant execute on function public.submit_contact(text, text, text, text) to anon, authenticated;

-- ---------- students ----------
create or replace function public.my_progress(p_training uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public._progress((select auth.uid()), p_training);
$$;
grant execute on function public.my_progress(uuid) to authenticated;

create or replace function public.complete_lesson(p_lesson uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); tid uuid; n int; done boolean;
begin
  if uid is null then raise exception 'Login required' using errcode = '42501'; end if;
  select m.training_id into tid from public.lessons l join public.modules m on m.id = l.module_id where l.id = p_lesson;
  if tid is null then raise exception 'Lesson not found' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.enrollments where user_id = uid and training_id = tid and status in ('active', 'completed')) then
    raise exception 'You are not enrolled in this training' using errcode = '42501';
  end if;
  insert into public.lesson_progress (user_id, lesson_id) values (uid, p_lesson) on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform public._award_xp(uid, 10); end if;
  done := public._check_completion(uid, tid);
  return jsonb_build_object('new', n > 0, 'xp', case when n > 0 then 10 else 0 end, 'training_completed', done);
end; $$;
grant execute on function public.complete_lesson(uuid) to authenticated;

create or replace function public.submit_quiz(p_quiz uuid, p_answers smallint[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); tid uuid; total int; correct int; score int; pass int; ok boolean; first_pass boolean; results jsonb;
begin
  if uid is null then raise exception 'Login required' using errcode = '42501'; end if;
  select m.training_id, q.pass_score into tid, pass from public.quizzes q join public.modules m on m.id = q.module_id where q.id = p_quiz;
  if tid is null then raise exception 'Quiz not found' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.enrollments where user_id = uid and training_id = tid and status in ('active', 'completed')) then
    raise exception 'You are not enrolled in this training' using errcode = '42501';
  end if;
  if (select count(*) from public.quiz_attempts where user_id = uid and quiz_id = p_quiz and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many attempts. Please review the lessons and try again in an hour.' using errcode = 'P0001';
  end if;
  select count(*), count(*) filter (where p_answers[qq.position] = k.correct_index),
         jsonb_agg(jsonb_build_object('position', qq.position, 'correct', coalesce(p_answers[qq.position] = k.correct_index, false),
                                      'correct_index', k.correct_index, 'explanation', k.explanation) order by qq.position)
    into total, correct, results
  from public.quiz_questions qq join public.quiz_answer_keys k on k.question_id = qq.id where qq.quiz_id = p_quiz;
  if total = 0 then raise exception 'This quiz has no questions yet' using errcode = 'P0001'; end if;
  score := round(100.0 * correct / total);
  ok := score >= pass;
  first_pass := ok and not exists (select 1 from public.quiz_attempts where user_id = uid and quiz_id = p_quiz and passed);
  insert into public.quiz_attempts (quiz_id, user_id, answers, score, passed) values (p_quiz, uid, p_answers, score, ok);
  if first_pass then perform public._award_xp(uid, 50); else perform public._award_xp(uid, 0); end if;
  return jsonb_build_object('score', score, 'passed', ok, 'correct', correct, 'total', total, 'pass_score', pass,
    'xp', case when first_pass then 50 else 0 end, 'results', results, 'training_completed', public._check_completion(uid, tid));
end; $$;
grant execute on function public.submit_quiz(uuid, smallint[]) to authenticated;

create or replace function public.submit_project(p_project uuid, p_link text, p_file_path text, p_description text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); p record; last record; pr jsonb; sid uuid;
begin
  if uid is null then raise exception 'Login required' using errcode = '42501'; end if;
  select * into p from public.projects where id = p_project and published;
  if not found then raise exception 'Project not found' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.enrollments where user_id = uid and training_id = p.training_id and status in ('active', 'completed')) then
    raise exception 'Enroll in this training to submit projects' using errcode = '42501';
  end if;
  if p.unlock_rule = 'training_completed' then
    pr := public._progress(uid, p.training_id);
    if (pr->>'lessons_done')::int < (pr->>'lessons_total')::int or (pr->>'quizzes_passed')::int < (pr->>'quizzes_total')::int then
      raise exception 'This project unlocks after you finish all lessons and quizzes' using errcode = 'P0001';
    end if;
  end if;
  if nullif(trim(p_link), '') is null and nullif(trim(p_file_path), '') is null then
    raise exception 'Add a link or upload a file' using errcode = 'P0001';
  end if;
  if p_file_path is not null and p_file_path <> '' and split_part(p_file_path, '/', 1) <> uid::text then
    raise exception 'Invalid file' using errcode = '42501';
  end if;
  select * into last from public.project_submissions where user_id = uid and project_id = p_project order by created_at desc limit 1;
  if found and last.status in ('submitted', 'approved') then
    raise exception 'You already have a % submission for this project', last.status using errcode = 'P0001';
  end if;
  insert into public.project_submissions (project_id, user_id, link_url, file_path, description, attempt)
  values (p_project, uid, nullif(trim(p_link), ''), nullif(trim(p_file_path), ''), left(p_description, 4000), coalesce(last.attempt, 0) + 1)
  returning id into sid;
  return sid;
end; $$;
grant execute on function public.submit_project(uuid, text, text, text) to authenticated;

create or replace function public.apply_internship(p_training uuid, p_motivation text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); iid uuid;
begin
  if uid is null then raise exception 'Login required' using errcode = '42501'; end if;
  if not exists (select 1 from public.trainings where id = p_training and has_internship) then
    raise exception 'This training has no internship' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.enrollments where user_id = uid and training_id = p_training and status = 'completed') then
    raise exception 'The internship unlocks after your training and required projects are completed and approved' using errcode = 'P0001';
  end if;
  insert into public.internships (user_id, training_id, motivation) values (uid, p_training, left(p_motivation, 2000))
  on conflict (user_id, training_id) do nothing returning id into iid;
  if iid is null then raise exception 'You have already applied' using errcode = 'P0001'; end if;
  return iid;
end; $$;
grant execute on function public.apply_internship(uuid, text) to authenticated;

create or replace function public.mark_notifications_read(p_ids uuid[] default null) returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
  where user_id = (select auth.uid()) and read_at is null and (p_ids is null or id = any (p_ids));
$$;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

-- ---------- payments (called only by the PayPal edge functions with the service role) ----------
create or replace function public.finalize_payment(p_payment uuid, p_capture_id text, p_amount numeric, p_currency text, p_payer text, p_raw jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pay record; t record;
begin
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'Payment not found'; end if;
  if pay.status = 'completed' then return jsonb_build_object('status', 'completed', 'duplicate', true); end if;
  if p_amount <> pay.amount or upper(p_currency) <> upper(pay.currency) then
    update public.payments set status = 'failed', failure_reason = 'Amount or currency mismatch', raw = p_raw where id = pay.id;
    return jsonb_build_object('status', 'failed', 'reason', 'amount_mismatch');
  end if;
  update public.payments set status = 'completed', provider_capture_id = p_capture_id, payer_email = p_payer, raw = p_raw where id = pay.id;
  insert into public.enrollments (user_id, training_id, source, payment_id)
  values (pay.user_id, pay.training_id, pay.provider, pay.id)
  on conflict (user_id, training_id) do update set status = 'active', payment_id = excluded.payment_id, source = excluded.source
    where public.enrollments.status = 'revoked';
  select * into t from public.trainings where id = pay.training_id;
  perform public._notify(pay.user_id, 'Payment received: ' || t.title,
    'Your payment of ' || pay.amount || ' ' || pay.currency || ' was verified. Your training is now unlocked.', '/portal/learn/' || t.slug);
  return jsonb_build_object('status', 'completed', 'duplicate', false);
end; $$;
revoke execute on function public.finalize_payment(uuid, text, numeric, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.finalize_payment(uuid, text, numeric, text, text, jsonb) to service_role;

-- ---------- admin ----------
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._require_admin();
  return jsonb_build_object(
    'students', (select count(*) from auth.users),
    'verified', (select count(*) from auth.users where email_confirmed_at is not null or phone_confirmed_at is not null),
    'google', (select count(distinct user_id) from auth.identities where provider = 'google'),
    'new_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'active_enrollments', (select count(*) from public.enrollments where status = 'active'),
    'completed_enrollments', (select count(*) from public.enrollments where status = 'completed'),
    'payments_total', (select count(*) from public.payments),
    'payments_completed', (select count(*) from public.payments where status = 'completed'),
    'payments_pending', (select count(*) from public.payments where status in ('created', 'pending')),
    'payments_failed', (select count(*) from public.payments where status in ('failed', 'cancelled')),
    'revenue', (select coalesce(jsonb_object_agg(currency, total), '{}') from (select currency, sum(amount) total from public.payments where status = 'completed' group by currency) x),
    'revenue_pkr', (select coalesce(sum(amount_pkr), 0) from public.payments where status = 'completed'),
    'submissions_pending', (select count(*) from public.project_submissions where status = 'submitted'),
    'submissions_total', (select count(*) from public.project_submissions),
    'certificates', (select count(*) from public.certificates where not revoked),
    'internships_open', (select count(*) from public.internships where status in ('applied', 'approved', 'in_progress')),
    'messages_new', (select count(*) from public.contact_messages where status = 'new'),
    'storage_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'storage_by_bucket', (select coalesce(jsonb_object_agg(bucket_id, b), '{}') from (select bucket_id, sum((metadata->>'size')::bigint) b from storage.objects group by bucket_id) s),
    'database_bytes', pg_database_size(current_database()),
    'by_training', (select jsonb_agg(jsonb_build_object('title', t.title, 'level', t.level,
        'active', (select count(*) from public.enrollments e where e.training_id = t.id and e.status = 'active'),
        'completed', (select count(*) from public.enrollments e where e.training_id = t.id and e.status = 'completed')) order by t.level) from public.trainings t),
    'recent', (select coalesce(jsonb_agg(r order by r.created_at desc), '[]') from (
        select a.action, a.entity, a.created_at, p.full_name actor from public.audit_logs a left join public.profiles p on p.id = a.actor_id
        order by a.created_at desc limit 12) r)
  );
end; $$;
grant execute on function public.admin_stats() to authenticated;

create or replace function public.admin_students(p_search text default null, p_limit int default 25, p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q text := nullif(trim(p_search), '');
begin
  perform public._require_admin();
  return jsonb_build_object(
    'total', (select count(*) from public.profiles p where q is null or p.full_name ilike '%' || q || '%' or p.email ilike '%' || q || '%'),
    'rows', coalesce((select jsonb_agg(x) from (
      select p.id, p.full_name, p.email, p.city, p.phone, p.avatar_url, p.xp, p.streak_days, p.created_at,
        u.last_sign_in_at, u.email_confirmed_at is not null verified,
        (select string_agg(distinct i.provider, ', ') from auth.identities i where i.user_id = p.id) providers,
        exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin') is_admin,
        (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'training_id', e.training_id, 'title', t.title, 'level', t.level, 'status', e.status, 'source', e.source)), '[]')
           from public.enrollments e join public.trainings t on t.id = e.training_id where e.user_id = p.id) enrollments
      from public.profiles p join auth.users u on u.id = p.id
      where q is null or p.full_name ilike '%' || q || '%' or p.email ilike '%' || q || '%'
      order by p.created_at desc limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)) x), '[]'));
end; $$;
grant execute on function public.admin_students(text, int, int) to authenticated;

create or replace function public.admin_student_detail(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._require_admin();
  return jsonb_build_object(
    'profile', (select to_jsonb(p) from public.profiles p where p.id = p_user),
    'progress', (select coalesce(jsonb_agg(jsonb_build_object('training', t.title, 'training_id', t.id, 'status', e.status, 'progress', public._progress(p_user, t.id))), '[]')
                 from public.enrollments e join public.trainings t on t.id = e.training_id where e.user_id = p_user),
    'payments', (select coalesce(jsonb_agg(to_jsonb(x) - 'raw' order by x.created_at desc), '[]') from public.payments x where x.user_id = p_user),
    'certificates', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.certificates c where c.user_id = p_user));
end; $$;
grant execute on function public.admin_student_detail(uuid) to authenticated;

create or replace function public.admin_enroll(p_user uuid, p_training uuid, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare eid uuid; t record;
begin
  perform public._require_admin();
  insert into public.enrollments (user_id, training_id, source) values (p_user, p_training, 'manual')
  on conflict (user_id, training_id) do update set status = 'active' returning id into eid;
  select * into t from public.trainings where id = p_training;
  perform public._notify(p_user, 'Enrolled: ' || t.title, 'An admin enrolled you in ' || t.title || '. Start learning now.', '/portal/learn/' || t.slug);
  perform public._audit('manual_enroll', 'enrollments', eid::text, jsonb_build_object('note', p_note));
  return eid;
end; $$;
grant execute on function public.admin_enroll(uuid, uuid, text) to authenticated;

create or replace function public.admin_set_enrollment_status(p_enrollment uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_admin();
  if p_status not in ('active', 'completed', 'revoked') then raise exception 'Invalid status'; end if;
  update public.enrollments set status = p_status, completed_at = case when p_status = 'completed' then coalesce(completed_at, now()) else null end
  where id = p_enrollment;
end; $$;
grant execute on function public.admin_set_enrollment_status(uuid, text) to authenticated;

create or replace function public.admin_review_submission(p_submission uuid, p_status text, p_feedback text) returns void
language plpgsql security definer set search_path = '' as $$
declare s record; p record;
begin
  perform public._require_admin();
  if p_status not in ('approved', 'rejected', 'needs_changes') then raise exception 'Invalid status'; end if;
  update public.project_submissions set status = p_status, feedback = nullif(trim(p_feedback), ''), reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_submission returning * into s;
  if not found then raise exception 'Submission not found'; end if;
  select * into p from public.projects where id = s.project_id;
  perform public._notify(s.user_id, 'Project ' || replace(p_status, '_', ' ') || ': ' || p.title, coalesce(nullif(trim(p_feedback), ''), 'Open the project for details.'), '/portal/projects');
  perform public._audit('review_submission', 'project_submissions', s.id::text, jsonb_build_object('status', p_status));
  if p_status = 'approved' then
    perform public._award_xp(s.user_id, 100);
    perform public._check_completion(s.user_id, p.training_id);
  end if;
end; $$;
grant execute on function public.admin_review_submission(uuid, text, text) to authenticated;

create or replace function public.admin_issue_certificate(p_user uuid, p_training uuid, p_kind text default 'training') returns text
language plpgsql security definer set search_path = '' as $$
declare t record; e record; v_code text; nm text; done_on date;
begin
  perform public._require_admin();
  select * into t from public.trainings where id = p_training;
  select * into e from public.enrollments where user_id = p_user and training_id = p_training;
  if p_kind = 'training' then
    if not found or e.status <> 'completed' then raise exception 'The student has not completed this training yet'; end if;
    done_on := e.completed_at::date;
  elsif p_kind = 'internship' then
    select completed_at::date into done_on from public.internships where user_id = p_user and training_id = p_training and status = 'completed';
    if done_on is null then raise exception 'The internship is not marked completed'; end if;
  else raise exception 'Invalid certificate type'; end if;
  if exists (select 1 from public.certificates where user_id = p_user and training_id = p_training and kind = p_kind) then
    raise exception 'A certificate already exists for this student and training';
  end if;
  select coalesce(nullif(full_name, ''), email) into nm from public.profiles where id = p_user;
  loop
    v_code := 'HKPK-' || to_char(now(), 'YYYY') || '-' || upper(substr(translate(encode(extensions.gen_random_bytes(12), 'base64'), '+/=0O1Il', ''), 1, 8));
    exit when length(v_code) = 18 and not exists (select 1 from public.certificates c where c.code = v_code);
  end loop;
  insert into public.certificates (code, user_id, training_id, kind, student_name, training_title, rank_title, completion_date, issued_by)
  values (v_code, p_user, p_training, p_kind, nm,
    case when p_kind = 'internship' then t.title || ' Internship' else t.title end,
    case when p_kind = 'internship' then t.rank_title || ' Intern' else t.rank_title end, done_on, auth.uid());
  perform public._notify(p_user, 'Certificate issued: ' || t.rank_title, 'Your certificate ' || v_code || ' is ready to download.', '/portal/certificates');
  return v_code;
end; $$;
grant execute on function public.admin_issue_certificate(uuid, uuid, text) to authenticated;

create or replace function public.admin_revoke_certificate(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_admin();
  update public.certificates set revoked = true, revoked_reason = left(p_reason, 300) where id = p_id;
end; $$;
grant execute on function public.admin_revoke_certificate(uuid, text) to authenticated;

create or replace function public.admin_set_internship(p_id uuid, p_status text, p_notes text) returns void
language plpgsql security definer set search_path = '' as $$
declare i record;
begin
  perform public._require_admin();
  if p_status not in ('applied', 'approved', 'in_progress', 'completed', 'rejected') then raise exception 'Invalid status'; end if;
  update public.internships set status = p_status, supervisor_notes = coalesce(nullif(trim(p_notes), ''), supervisor_notes),
    started_at = case when p_status in ('in_progress') then coalesce(started_at, now()) else started_at end,
    completed_at = case when p_status = 'completed' then now() else null end
  where id = p_id returning * into i;
  perform public._notify(i.user_id, 'Internship update: ' || replace(p_status, '_', ' '), coalesce(nullif(trim(p_notes), ''), 'Open your portal for details.'), '/portal/projects');
end; $$;
grant execute on function public.admin_set_internship(uuid, text, text) to authenticated;

create or replace function public.admin_set_payment_status(p_payment uuid, p_status text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare pay record;
begin
  perform public._require_admin();
  if p_status not in ('failed', 'refunded', 'cancelled') then
    raise exception 'Admins can only mark payments failed, refunded or cancelled. Completed status comes only from verified PayPal captures.';
  end if;
  update public.payments set status = p_status, failure_reason = left(p_note, 300) where id = p_payment returning * into pay;
  if p_status = 'refunded' then
    update public.enrollments set status = 'revoked' where payment_id = pay.id;
  end if;
end; $$;
grant execute on function public.admin_set_payment_status(uuid, text, text) to authenticated;

create or replace function public.admin_notify(p_user uuid, p_title text, p_body text, p_link text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform public._require_admin();
  if p_user is null then
    insert into public.notifications (user_id, title, body, link) select id, p_title, p_body, p_link from public.profiles;
  else
    insert into public.notifications (user_id, title, body, link) values (p_user, p_title, p_body, p_link);
  end if;
  get diagnostics n = row_count;
  return n;
end; $$;
grant execute on function public.admin_notify(uuid, text, text, text) to authenticated;
