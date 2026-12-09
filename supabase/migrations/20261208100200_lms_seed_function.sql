-- Seeds the 3 trainings + full syllabus from supabase/seed/syllabus.json. Service role only; skips if trainings exist.
create or replace function public.seed_syllabus(d jsonb) returns text
language plpgsql security definer set search_path = '' as $do$
declare t jsonb; m jsonb; l jsonb; q jsonb; p jsonb; tid uuid; mid uuid; qid uuid; qqid uuid;
begin
  if exists (select 1 from public.trainings) then return 'already seeded'; end if;
  for t in select * from jsonb_array_elements(d) loop
    insert into public.trainings (slug, level, title, rank_title, track_name, price_pkr, tagline, description, schedule, audience, requirements, outcomes, tools, has_projects, has_internship)
    values (t->>'slug', (t->>'level')::smallint, t->>'title', t->>'rank_title', t->>'track_name', (t->>'price_pkr')::int, t->>'tagline', t->>'description', t->>'schedule', t->>'audience',
      array(select jsonb_array_elements_text(t->'requirements')), array(select jsonb_array_elements_text(t->'outcomes')), array(select jsonb_array_elements_text(t->'tools')),
      (t->>'has_projects')::boolean, (t->>'has_internship')::boolean)
    returning id into tid;
    for m in select * from jsonb_array_elements(t->'modules') loop
      insert into public.modules (training_id, position, title, description, objectives, lab_title, lab_instructions)
      values (tid, (m->>'pos')::smallint, m->>'title', m->>'description', array(select jsonb_array_elements_text(m->'objectives')), m->>'lab_title', m->>'lab_instructions')
      returning id into mid;
      for l in select * from jsonb_array_elements(m->'lessons') loop
        insert into public.lessons (module_id, position, title, summary) values (mid, (l->>'pos')::smallint, l->>'title', l->>'summary');
      end loop;
      insert into public.quizzes (module_id, title) values (mid, (m->>'title') || ' Quiz') returning id into qid;
      for q in select * from jsonb_array_elements(m->'quiz') loop
        insert into public.quiz_questions (quiz_id, position, question, options)
        values (qid, (q->>'pos')::smallint, q->>'q', array(select jsonb_array_elements_text(q->'options'))) returning id into qqid;
        insert into public.quiz_answer_keys (question_id, correct_index, explanation) values (qqid, (q->>'correct')::smallint, q->>'explanation');
      end loop;
    end loop;
    for p in select * from jsonb_array_elements(t->'projects') loop
      insert into public.projects (training_id, position, title, brief, instructions, unlock_rule)
      values (tid, (p->>'pos')::smallint, p->>'title', p->>'brief', p->>'instructions', p->>'unlock');
    end loop;
  end loop;
  return 'seeded';
end $do$;
revoke execute on function public.seed_syllabus(jsonb) from public, anon, authenticated;

insert into public.website_settings (key, value, is_public) values
  ('pkr_per_usd', '280', true),
  ('paypal', '{"enabled": true, "mode": "sandbox"}', true),
  ('gateways', '{"jazzcash": "coming_soon", "easypaisa": "coming_soon"}', true),
  ('contact', '{"email": "hackerkpk05@gmail.com", "location": "Khyber Pakhtunkhwa, Pakistan"}', true),
  ('social', '{}', true)
on conflict (key) do nothing;
