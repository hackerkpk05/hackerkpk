import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { sb, q, rpc, signedUrl } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useLoad, embedUrl, lvl } from '../lib/util';
import { Loadable, Progress, LevelTag, ErrorBox, useToast, BackLink } from '../components/ui';

async function loadCourse(slug, uid) {
  const t = await q(sb.from('trainings').select('*').eq('slug', slug).maybeSingle());
  if (!t) return { notFound: true };
  const enr = await q(sb.from('enrollments').select('*').eq('user_id', uid).eq('training_id', t.id).maybeSingle());
  if (!enr || enr.status === 'revoked') return { t, locked: true };
  const [mods, done, attempts] = await Promise.all([
    q(sb.from('modules').select('*, lessons(*, lesson_resources(*)), quizzes(id, title, pass_score, quiz_questions(id, position, question, options))').eq('training_id', t.id).order('position')),
    q(sb.from('lesson_progress').select('lesson_id').eq('user_id', uid)),
    q(sb.from('quiz_attempts').select('quiz_id, score, passed, created_at').eq('user_id', uid).order('created_at', { ascending: false })),
  ]);
  mods.forEach((m) => { m.lessons.sort((a, b) => a.position - b.position); m.quizzes?.forEach((qz) => qz.quiz_questions.sort((a, b) => a.position - b.position)); });
  return { t, enr, mods, done: new Set(done.map((d) => d.lesson_id)), attempts };
}

function Resource({ r }) {
  const [busy, setBusy] = useState(false);
  if (r.storage_path) return <button className="btn ghost xs" disabled={busy} onClick={async () => { setBusy(true); try { window.open(await signedUrl('course-materials', r.storage_path, 300), '_blank', 'noopener'); } finally { setBusy(false); } }}>⬇ {r.title}</button>;
  return <a className="btn ghost xs" href={r.url} target="_blank" rel="noopener noreferrer">↗ {r.title}</a>;
}

function Quiz({ quiz, attempts, onDone }) {
  const toast = useToast();
  const [ans, setAns] = useState({}), [res, setRes] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const best = attempts.filter((a) => a.quiz_id === quiz.id).reduce((m, a) => Math.max(m, a.score), -1);
  const qs = quiz.quiz_questions;
  useEffect(() => { setAns({}); setRes(null); setErr(''); }, [quiz.id]);
  if (!qs.length) return <div className="empty"><h4>Quiz questions are being prepared</h4></div>;
  const submit = async () => {
    if (Object.keys(ans).length < qs.length) return setErr('Answer every question first.');
    setBusy(true); setErr('');
    try {
      const arr = []; qs.forEach((x) => { arr[x.position - 1] = ans[x.id]; });
      const r = await rpc('submit_quiz', { p_quiz: quiz.id, p_answers: arr });
      setRes(r); toast(r.passed ? `Passed with ${r.score}%${r.xp ? ` · +${r.xp} XP` : ''}` : `Score ${r.score}%. You need ${r.pass_score}%.`, r.passed ? 'ok' : 'bad');
      onDone();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  const byPos = Object.fromEntries((res?.results || []).map((r) => [r.position, r]));
  return (
    <div>
      <div className="kicker">Quiz · pass mark {quiz.pass_score}%</div>
      <h2 className="title" style={{ fontSize: '1.4rem' }}>{quiz.title}</h2>
      {best >= 0 && <p className="mini mb">Your best score: {best}%</p>}
      {qs.map((x) => { const r = byPos[x.position]; return (
        <div key={x.id} className="quiz-q">
          <b>{x.position}. {x.question}</b>
          {x.options.map((o, i) => {
            const cls = ['opt', ans[x.id] === i && 'sel', r && i === r.correct_index && 'right', r && ans[x.id] === i && !r.correct && 'wrong'].filter(Boolean).join(' ');
            return <label key={i} className={cls}><input type="radio" name={x.id} checked={ans[x.id] === i} disabled={!!res} onChange={() => setAns({ ...ans, [x.id]: i })} />{o}</label>;
          })}
          {r?.explanation && <p className="mini mt">{r.correct ? '✓ ' : '✗ '}{r.explanation}</p>}
        </div>
      ); })}
      <ErrorBox error={err} />
      {res ? (
        <div className={'alert ' + (res.passed ? 'ok' : 'warn')}>Score {res.score}% ({res.correct}/{res.total}). {res.passed ? 'Passed!' : `You need ${res.pass_score}% to pass.`} {res.training_completed && ' 🎉 Training completed!'}
          {!res.passed && <button className="link" onClick={() => { setRes(null); setAns({}); }}>Try again</button>}</div>
      ) : <button className="btn" onClick={submit} disabled={busy}>{busy ? 'Grading…' : 'Submit answers'}</button>}
    </div>
  );
}

export default function Learn({ onChange }) {
  const { slug } = useParams();
  const { user, refreshProfile } = useAuth();
  const toast = useToast();
  const st = useLoad(() => loadCourse(slug, user.id), [slug, user.id]);
  const [sel, setSel] = useState(null); // { type: 'lesson'|'lab'|'quiz', id }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = st.data;
    if (!d?.mods || sel) return;
    const first = d.mods.flatMap((m) => m.lessons).find((l) => !d.done.has(l.id)) || d.mods[0]?.lessons[0];
    if (first) setSel({ type: 'lesson', id: first.id });
  }, [st.data, sel]);

  return (
    <Loadable state={st} label="Loading training">{(d) => {
      if (d.notFound) return <div className="empty"><h4>Training not found</h4></div>;
      if (d.locked) return <div className="card flat"><LevelTag t={d.t} small /><h2 className="title">{d.t.title}</h2><p>You are not enrolled in this training yet.</p><Link className="btn mt" to={`/trainings/${d.t.slug}`}>View syllabus & enroll</Link></div>;
      const lessons = d.mods.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m })));
      const total = lessons.length, doneCount = lessons.filter((l) => d.done.has(l.id)).length;
      const passed = new Set(d.attempts.filter((a) => a.passed).map((a) => a.quiz_id));
      const mod = sel && d.mods.find((m) => (sel.type === 'lesson' ? m.lessons.some((l) => l.id === sel.id) : m.id === sel.id));
      const lesson = sel?.type === 'lesson' && lessons.find((l) => l.id === sel.id);
      const idx = lesson ? lessons.findIndex((l) => l.id === lesson.id) : -1;
      const complete = async () => {
        setBusy(true);
        try {
          const r = await rpc('complete_lesson', { p_lesson: lesson.id });
          if (r.new) toast(`Lesson completed · +${r.xp} XP`);
          if (r.training_completed) toast('🎉 Training completed! Your certificate is awaiting approval.');
          await st.reload(); refreshProfile(); onChange?.();
          const next = lessons[idx + 1];
          if (next) setSel({ type: 'lesson', id: next.id }); else setSel({ type: 'quiz', id: lesson.module.id });
        } catch (x) { toast(x.message, 'bad'); }
        setBusy(false);
      };
      const embed = lesson && embedUrl(lesson.video_url);
      return (
        <div>
          <BackLink to="/portal">Portal</BackLink>
          <div className="row between mb"><div><LevelTag t={d.t} small /><div className="ptitle">{d.t.title}</div></div>
            <div style={{ minWidth: 220 }}><Progress value={doneCount} total={total} /><div className="mini">{doneCount}/{total} lessons · {d.enr.status === 'completed' ? 'Completed ✓' : 'In progress'}</div></div></div>
          <div className="learn">
            <aside className="card flat outline" aria-label="Training outline">
              {d.mods.map((m) => {
                const qz = m.quizzes?.[0];
                return (
                  <div key={m.id} className="om">
                    <b>{String(m.position).padStart(2, '0')} · {m.title}</b>
                    {m.lessons.map((l) => <button key={l.id} className={sel?.id === l.id ? 'on' : ''} onClick={() => setSel({ type: 'lesson', id: l.id })}><span className={'dot' + (d.done.has(l.id) ? ' done' : '')}>{d.done.has(l.id) ? '✓' : ''}</span>{l.title}</button>)}
                    <button className={sel?.type === 'lab' && sel.id === m.id ? 'on' : ''} onClick={() => setSel({ type: 'lab', id: m.id })}><span className="dot">⚗</span>Lab: {m.lab_title}</button>
                    {qz && <button className={sel?.type === 'quiz' && sel.id === m.id ? 'on' : ''} onClick={() => setSel({ type: 'quiz', id: m.id })}><span className={'dot' + (passed.has(qz.id) ? ' done' : '')}>{passed.has(qz.id) ? '✓' : '?'}</span>Quiz</button>}
                  </div>
                );
              })}
            </aside>
            <div className="card flat">
              {!sel || !mod ? <p className="muted">Select a lesson to begin.</p> : sel.type === 'lesson' && lesson ? (
                <div className="stack">
                  <div className="kicker">Module {mod.position} · Lesson {lesson.position}</div>
                  <h2 className="title" style={{ fontSize: '1.5rem' }}>{lesson.title}</h2>
                  {lesson.summary && <p className="muted">{lesson.summary}</p>}
                  {embed ? <div className="video"><iframe src={embed} title={lesson.title} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen loading="lazy" /></div>
                    : lesson.video_url ? <a className="btn ghost sm" href={lesson.video_url} target="_blank" rel="noopener noreferrer">▶ Watch video</a>
                      : <div className="alert warn">The video for this lesson will be added by the instructor soon. You can study the notes and objectives now.</div>}
                  {lesson.drive_url && <a className="btn ghost sm" href={lesson.drive_url} target="_blank" rel="noopener noreferrer">📁 Open Google Drive material</a>}
                  {lesson.content ? <div className="notes">{lesson.content}</div> : (
                    <div><b>Module objectives</b><ul className="list-check mt">{mod.objectives.map((o) => <li key={o}>{o}</li>)}</ul></div>
                  )}
                  {lesson.lesson_resources?.length > 0 && <div><b>Downloads & links</b><div className="chips mt">{lesson.lesson_resources.map((r) => <Resource key={r.id} r={r} />)}</div></div>}
                  <div className="row between mt">
                    <button className="btn ghost sm" disabled={idx <= 0} onClick={() => setSel({ type: 'lesson', id: lessons[idx - 1].id })}>← Previous</button>
                    {d.done.has(lesson.id) ? <span className="status s-completed">Completed</span> : <button className="btn" onClick={complete} disabled={busy}>{busy ? 'Saving…' : 'Mark as complete'}</button>}
                    <button className="btn ghost sm" disabled={idx >= lessons.length - 1} onClick={() => setSel({ type: 'lesson', id: lessons[idx + 1].id })}>Next →</button>
                  </div>
                </div>
              ) : sel.type === 'lab' ? (
                <div className="stack">
                  <div className="kicker">Module {mod.position} · Practical lab</div>
                  <h2 className="title" style={{ fontSize: '1.5rem' }}>{mod.lab_title}</h2>
                  <p className="notes">{mod.lab_instructions}</p>
                  <div className="alert warn">Only practice in your own isolated lab or on platforms that explicitly authorize you. Never test real systems without written permission.</div>
                </div>
              ) : sel.type === 'quiz' && mod.quizzes?.[0] ? (
                <Quiz quiz={mod.quizzes[0]} attempts={d.attempts} onDone={async () => { await st.reload(); refreshProfile(); onChange?.(); }} />
              ) : null}
            </div>
          </div>
          <p className="mini mt">{lvl(d.t.level)} · {d.t.track_name} · Rank on completion: {d.t.rank_title}</p>
        </div>
      );
    }}</Loadable>
  );
}
