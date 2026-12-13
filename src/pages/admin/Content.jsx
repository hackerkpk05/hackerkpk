import { useEffect, useState } from 'react';
import { sb, q, signedUrl } from '../../lib/supabase';
import { clearSettingsCache } from '../../lib/data';
import { useLoad, lvl, pkr, isUrl, safeName, bytes, embedUrl } from '../../lib/util';
import { Loadable, Field, Modal, useToast, Empty, ErrorBox } from '../../components/ui';

const lines = (a) => (a || []).join('\n');
const toArr = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);

function TrainingEditor({ t, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(null);
  useEffect(() => setF({ ...t, requirements: lines(t.requirements), outcomes: lines(t.outcomes), tools: lines(t.tools) }), [t]);
  if (!f) return null;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async () => {
    try {
      await q(sb.from('trainings').update({ title: f.title.trim(), rank_title: f.rank_title.trim(), track_name: f.track_name.trim(), tagline: f.tagline, description: f.description, schedule: f.schedule, audience: f.audience,
        requirements: toArr(f.requirements), outcomes: toArr(f.outcomes), tools: toArr(f.tools), published: f.published }).eq('id', t.id));
      clearSettingsCache(); toast('Training saved'); onSaved();
    } catch (e) { toast(e.message, 'bad'); }
  };
  return (
    <details className="card flat mb"><summary className="row between" style={{ cursor: 'pointer' }}><b>Training details · {lvl(t.level)} · {pkr(t.price_pkr)} (approved price, locked)</b><span className="link">Edit</span></summary>
      <div className="mt">
        <div className="row"><Field label="Main training name" id="t1"><input id="t1" value={f.title} onChange={set('title')} /></Field><Field label="Professional rank" id="t2"><input id="t2" value={f.rank_title} onChange={set('rank_title')} /></Field><Field label="Track name" id="t3"><input id="t3" value={f.track_name} onChange={set('track_name')} /></Field></div>
        <Field label="Tagline" id="t4"><input id="t4" value={f.tagline || ''} onChange={set('tagline')} /></Field>
        <Field label="Description" id="t5"><textarea id="t5" value={f.description || ''} onChange={set('description')} /></Field>
        <div className="row"><Field label="Schedule" id="t6"><textarea id="t6" value={f.schedule || ''} onChange={set('schedule')} /></Field><Field label="Audience" id="t7"><textarea id="t7" value={f.audience || ''} onChange={set('audience')} /></Field></div>
        <div className="row"><Field label="Requirements (one per line)" id="t8"><textarea id="t8" value={f.requirements} onChange={set('requirements')} /></Field><Field label="Outcomes (one per line)" id="t9"><textarea id="t9" value={f.outcomes} onChange={set('outcomes')} /></Field><Field label="Tools (one per line)" id="t10"><textarea id="t10" value={f.tools} onChange={set('tools')} /></Field></div>
        <label className="check mb"><input type="checkbox" checked={f.published} onChange={set('published')} /> Published</label>
        <button className="btn sm" onClick={save}>Save training</button>
      </div>
    </details>
  );
}

function ModuleEditor({ m, trainingId, count, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ title: '', description: '', objectives: '', lab_title: '', lab_instructions: '' });
  useEffect(() => { if (m) setF(m.id ? { ...m, objectives: lines(m.objectives) } : { title: '', description: '', objectives: '', lab_title: '', lab_instructions: '' }); }, [m]);
  const save = async () => {
    if (!f.title.trim()) return toast('Title is required', 'bad');
    const row = { title: f.title.trim(), description: f.description, objectives: toArr(f.objectives), lab_title: f.lab_title, lab_instructions: f.lab_instructions };
    try {
      if (m.id) await q(sb.from('modules').update(row).eq('id', m.id));
      else { const nm = await q(sb.from('modules').insert({ ...row, training_id: trainingId, position: count + 1 }).select().single()); await q(sb.from('quizzes').insert({ module_id: nm.id, title: row.title + ' Quiz' })); }
      toast('Module saved'); onSaved(); onClose();
    } catch (e) { toast(e.message, 'bad'); }
  };
  return (
    <Modal open={!!m} onClose={onClose} title={m?.id ? 'Edit module' : 'New module'} wide>
      <Field label="Module title" id="m1"><input id="m1" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <Field label="Description" id="m2"><textarea id="m2" value={f.description || ''} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      <Field label="Learning objectives (one per line)" id="m3"><textarea id="m3" value={f.objectives} onChange={(e) => setF({ ...f, objectives: e.target.value })} /></Field>
      <Field label="Practical lab title" id="m4"><input id="m4" value={f.lab_title || ''} onChange={(e) => setF({ ...f, lab_title: e.target.value })} /></Field>
      <Field label="Lab instructions" id="m5"><textarea id="m5" value={f.lab_instructions || ''} onChange={(e) => setF({ ...f, lab_instructions: e.target.value })} /></Field>
      <button className="btn sm" onClick={save}>Save module</button>
    </Modal>
  );
}

function LessonEditor({ lesson, moduleId, trainingId, count, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({});
  const [res, setRes] = useState([]), [link, setLink] = useState({ title: '', url: '' }), [up, setUp] = useState(false);
  useEffect(() => { if (lesson) { setF(lesson.id ? { ...lesson } : { title: '', summary: '', content: '', video_url: '', drive_url: '', duration_min: '' }); setRes(lesson.lesson_resources || []); } }, [lesson]);
  const reloadRes = async () => lesson?.id && setRes(await q(sb.from('lesson_resources').select('*').eq('lesson_id', lesson.id).order('created_at')));
  const save = async () => {
    if (!f.title?.trim()) return toast('Title is required', 'bad');
    for (const k of ['video_url', 'drive_url']) if (f[k] && !isUrl(f[k])) return toast(`${k.replace('_', ' ')} must be a valid https link`, 'bad');
    const row = { title: f.title.trim(), summary: f.summary || null, content: f.content || null, video_url: f.video_url?.trim() || null, drive_url: f.drive_url?.trim() || null, duration_min: f.duration_min ? Number(f.duration_min) : null };
    try {
      if (lesson.id) await q(sb.from('lessons').update(row).eq('id', lesson.id));
      else await q(sb.from('lessons').insert({ ...row, module_id: moduleId, position: count + 1 }));
      toast('Lesson saved'); onSaved(); if (!lesson.id) onClose();
    } catch (e) { toast(e.message, 'bad'); }
  };
  const uploadFile = async (file) => {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) return toast('Max 50 MB per file. Put videos on YouTube/Vimeo/Drive instead.', 'bad');
    setUp(true);
    try {
      const path = `${trainingId}/${lesson.id}/${Date.now()}-${safeName(file.name)}`;
      const { error } = await sb.storage.from('course-materials').upload(path, file, { contentType: file.type || 'application/octet-stream' });
      if (error) throw error;
      await q(sb.from('lesson_resources').insert({ lesson_id: lesson.id, kind: 'file', title: file.name, storage_path: path, size_bytes: file.size }));
      toast('File uploaded'); reloadRes(); onSaved();
    } catch (e) { toast(e.message, 'bad'); }
    setUp(false);
  };
  const addLink = async () => {
    if (!link.title.trim() || !isUrl(link.url)) return toast('Enter a title and a valid https link', 'bad');
    try { await q(sb.from('lesson_resources').insert({ lesson_id: lesson.id, kind: /drive\.google/.test(link.url) ? 'drive' : 'link', title: link.title.trim(), url: link.url.trim() })); setLink({ title: '', url: '' }); reloadRes(); onSaved(); }
    catch (e) { toast(e.message, 'bad'); }
  };
  const delRes = async (r) => {
    if (!confirm(`Delete ${r.title}?`)) return;
    try { if (r.storage_path) await sb.storage.from('course-materials').remove([r.storage_path]); await q(sb.from('lesson_resources').delete().eq('id', r.id)); reloadRes(); onSaved(); }
    catch (e) { toast(e.message, 'bad'); }
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal open={!!lesson} onClose={onClose} title={lesson?.id ? 'Edit lesson' : 'New lesson'} wide>
      <Field label="Lesson title" id="l1"><input id="l1" value={f.title || ''} onChange={set('title')} /></Field>
      <Field label="Summary" id="l2"><input id="l2" value={f.summary || ''} onChange={set('summary')} /></Field>
      <div className="row"><Field label="Video link (YouTube, Vimeo or Google Drive)" id="l3" hint={f.video_url ? (embedUrl(f.video_url) ? '✓ Will be embedded in the lesson' : 'Will open as an external link') : ''}><input id="l3" value={f.video_url || ''} onChange={set('video_url')} placeholder="https://" /></Field>
        <Field label="Google Drive folder/document" id="l4"><input id="l4" value={f.drive_url || ''} onChange={set('drive_url')} placeholder="https://drive.google.com/..." /></Field>
        <Field label="Minutes" id="l5"><input id="l5" type="number" min="0" max="600" value={f.duration_min || ''} onChange={set('duration_min')} style={{ maxWidth: 100 }} /></Field></div>
      <Field label="Lesson notes (visible to enrolled students)" id="l6"><textarea id="l6" style={{ minHeight: 180 }} value={f.content || ''} onChange={set('content')} /></Field>
      <button className="btn sm" onClick={save}>Save lesson</button>
      {lesson?.id ? (
        <div className="card flat mt">
          <h4>Downloads & links</h4>
          {res.length === 0 && <p className="mini">No resources yet.</p>}
          {res.map((r) => <div key={r.id} className="row between mt"><span>{r.kind === 'file' ? '📄' : '🔗'} {r.title} {r.size_bytes ? <span className="mini">({bytes(r.size_bytes)})</span> : null}</span>
            <span className="row">{r.storage_path && <button className="btn xs ghost" onClick={async () => window.open(await signedUrl('course-materials', r.storage_path, 120), '_blank', 'noopener')}>Open</button>}<button className="btn xs danger" onClick={() => delRes(r)}>Delete</button></span></div>)}
          <div className="row mt"><label className="btn ghost sm" style={{ cursor: 'pointer' }}>{up ? 'Uploading…' : 'Upload PDF / file'}<input type="file" hidden accept=".pdf,.zip,.png,.jpg,.jpeg,.webp,.txt,.docx,.pptx" onChange={(e) => uploadFile(e.target.files[0])} disabled={up} /></label></div>
          <div className="row mt"><input placeholder="Link title" value={link.title} onChange={(e) => setLink({ ...link, title: e.target.value })} /><input placeholder="https://" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} /><button className="btn sm ghost" onClick={addLink}>Add link</button></div>
        </div>
      ) : <p className="mini mt">Save the lesson first, then you can upload files and add links.</p>}
    </Modal>
  );
}

function QuizEditor({ module: m, onClose }) {
  const toast = useToast();
  const st = useLoad(async () => {
    if (!m) return null;
    let quiz = await q(sb.from('quizzes').select('*').eq('module_id', m.id).maybeSingle());
    if (!quiz) quiz = await q(sb.from('quizzes').insert({ module_id: m.id, title: m.title + ' Quiz' }).select().single());
    const qs = await q(sb.from('quiz_questions').select('*, quiz_answer_keys(correct_index, explanation)').eq('quiz_id', quiz.id).order('position'));
    return { quiz, qs };
  }, [m?.id]);
  const [edit, setEdit] = useState(null), [err, setErr] = useState('');
  const save = async () => {
    setErr('');
    const opts = toArr(edit.options);
    const ci = Number(edit.correct) - 1;
    if (!edit.question.trim() || opts.length < 2 || opts.length > 6) return setErr('Enter a question and 2–6 options (one per line).');
    if (!(ci >= 0 && ci < opts.length)) return setErr('Correct option number is out of range.');
    try {
      let id = edit.id;
      if (id) await q(sb.from('quiz_questions').update({ question: edit.question.trim(), options: opts }).eq('id', id));
      else id = (await q(sb.from('quiz_questions').insert({ quiz_id: st.data.quiz.id, position: (st.data.qs.at(-1)?.position || 0) + 1, question: edit.question.trim(), options: opts }).select('id').single())).id;
      await q(sb.from('quiz_answer_keys').upsert({ question_id: id, correct_index: ci, explanation: edit.explanation || null }));
      setEdit(null); st.reload(); toast('Question saved');
    } catch (e) { setErr(e.message); }
  };
  return (
    <Modal open={!!m} onClose={onClose} title={`Quiz · ${m?.title || ''}`} wide>
      <Loadable state={st}>{(d) => d && (
        <div className="stack">
          <div className="row"><Field label="Pass mark %" id="pm"><input id="pm" type="number" min="1" max="100" defaultValue={d.quiz.pass_score} onBlur={async (e) => { const v = Number(e.target.value); if (v >= 1 && v <= 100) { await q(sb.from('quizzes').update({ pass_score: v }).eq('id', d.quiz.id)); toast('Pass mark saved'); } }} style={{ maxWidth: 120 }} /></Field></div>
          {d.qs.map((x) => { const k = x.quiz_answer_keys?.[0] || x.quiz_answer_keys; return (
            <div key={x.id} className="quiz-q"><b>{x.position}. {x.question}</b>
              <ol style={{ paddingLeft: 20, marginTop: 6 }}>{x.options.map((o, i) => <li key={i} style={{ color: k?.correct_index === i ? 'var(--ok)' : undefined }}>{o}{k?.correct_index === i && ' ✓'}</li>)}</ol>
              {k?.explanation && <p className="mini">{k.explanation}</p>}
              <div className="row mt"><button className="btn xs ghost" onClick={() => setEdit({ id: x.id, question: x.question, options: lines(x.options), correct: (k?.correct_index ?? 0) + 1, explanation: k?.explanation || '' })}>Edit</button>
                <button className="btn xs danger" onClick={async () => { if (confirm('Delete question?')) { await q(sb.from('quiz_questions').delete().eq('id', x.id)); st.reload(); } }}>Delete</button></div>
            </div>); })}
          {edit ? (
            <div className="card flat">
              <Field label="Question" id="qq"><input id="qq" value={edit.question} onChange={(e) => setEdit({ ...edit, question: e.target.value })} /></Field>
              <Field label="Options (one per line, 2–6)" id="qo"><textarea id="qo" value={edit.options} onChange={(e) => setEdit({ ...edit, options: e.target.value })} /></Field>
              <div className="row"><Field label="Correct option number" id="qc"><input id="qc" type="number" min="1" max="6" value={edit.correct} onChange={(e) => setEdit({ ...edit, correct: e.target.value })} style={{ maxWidth: 120 }} /></Field>
                <Field label="Explanation (shown after answering)" id="qe"><input id="qe" value={edit.explanation} onChange={(e) => setEdit({ ...edit, explanation: e.target.value })} /></Field></div>
              <ErrorBox error={err} />
              <div className="row"><button className="btn sm" onClick={save}>Save question</button><button className="btn sm ghost" onClick={() => setEdit(null)}>Cancel</button></div>
            </div>
          ) : <button className="btn sm" onClick={() => setEdit({ question: '', options: '', correct: 1, explanation: '' })}>+ Add question</button>}
        </div>
      )}</Loadable>
    </Modal>
  );
}

export default function Content() {
  const toast = useToast();
  const st = useLoad(async () => {
    const ts = await q(sb.from('trainings').select('*').order('level'));
    const mods = await q(sb.from('modules').select('*, lessons(*, lesson_resources(*)), quizzes(id, quiz_questions(count))').order('position'));
    mods.forEach((m) => m.lessons.sort((a, b) => a.position - b.position));
    return { ts, mods };
  }, []);
  const [tid, setTid] = useState(null);
  const [mEdit, setMEdit] = useState(null), [lEdit, setLEdit] = useState(null), [quizM, setQuizM] = useState(null);
  const move = async (list, i, dir, table) => {
    const a = list[i], b = list[i + dir]; if (!b) return;
    try {
      await q(sb.from(table).update({ position: -1 }).eq('id', a.id));
      await q(sb.from(table).update({ position: a.position }).eq('id', b.id));
      await q(sb.from(table).update({ position: b.position }).eq('id', a.id));
      st.reload();
    } catch (e) { toast(e.message, 'bad'); }
  };
  const del = async (table, row, what) => { if (!confirm(`Delete ${what} "${row.title}"? This cannot be undone and removes student progress for it.`)) return; try { await q(sb.from(table).delete().eq('id', row.id)); st.reload(); toast('Deleted'); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <Loadable state={st} label="Loading content">{(d) => {
      const t = d.ts.find((x) => x.id === tid) || d.ts[0];
      if (!t) return <Empty title="No trainings" />;
      const mods = d.mods.filter((m) => m.training_id === t.id);
      return (
        <div className="stack">
          <div className="ptitle">Trainings & content</div>
          <p className="mini">Everything here updates the live website immediately. No code changes or redeploys needed. Videos: paste YouTube (unlisted), Vimeo or Google Drive links. Files (PDF, notes) upload to secure storage and are visible only to enrolled students.</p>
          <div className="tabs">{d.ts.map((x) => <button key={x.id} className={x.id === t.id ? 'on' : ''} onClick={() => setTid(x.id)}>{lvl(x.level)} · {x.title}</button>)}</div>
          <TrainingEditor t={t} onSaved={st.reload} />
          <div className="row between"><h3>{mods.length} modules</h3><button className="btn sm" onClick={() => setMEdit({})}>+ Add module</button></div>
          {mods.map((m, i) => (
            <details key={m.id} className="mod">
              <summary><span className="num">{String(m.position).padStart(2, '0')}</span><h4>{m.title}</h4><span className="mini">{m.lessons.length} lessons · {m.lessons.filter((l) => l.video_url).length} videos · {m.quizzes?.[0]?.quiz_questions?.[0]?.count ?? 0} quiz Qs</span><span className="plus">+</span></summary>
              <div className="mod-body">
                <div className="row mb">
                  <button className="btn xs ghost" onClick={() => setMEdit(m)}>Edit module & lab</button>
                  <button className="btn xs ghost" onClick={() => setQuizM(m)}>Edit quiz</button>
                  <button className="btn xs ghost" disabled={i === 0} onClick={() => move(mods, i, -1, 'modules')}>↑</button>
                  <button className="btn xs ghost" disabled={i === mods.length - 1} onClick={() => move(mods, i, 1, 'modules')}>↓</button>
                  <button className="btn xs danger" onClick={() => del('modules', m, 'module')}>Delete</button>
                </div>
                <table><tbody>
                  {m.lessons.map((l, j) => <tr key={l.id}><td className="mono mini">{l.position}</td><td>{l.title}<div className="mini">{l.video_url ? '▶ video' : 'no video'} · {l.drive_url ? '📁 drive' : ''} {l.lesson_resources.length ? `· ${l.lesson_resources.length} files/links` : ''} {l.content ? '· notes' : ''}</div></td>
                    <td className="row" style={{ justifyContent: 'flex-end' }}><button className="btn xs" onClick={() => setLEdit({ l, m })}>Edit / upload</button><button className="btn xs ghost" disabled={j === 0} onClick={() => move(m.lessons, j, -1, 'lessons')}>↑</button><button className="btn xs ghost" disabled={j === m.lessons.length - 1} onClick={() => move(m.lessons, j, 1, 'lessons')}>↓</button><button className="btn xs danger" onClick={() => del('lessons', l, 'lesson')}>×</button></td></tr>)}
                </tbody></table>
                <button className="btn xs mt" onClick={() => setLEdit({ l: {}, m })}>+ Add lesson</button>
              </div>
            </details>
          ))}
          <ModuleEditor m={mEdit} trainingId={t.id} count={mods.length} onClose={() => setMEdit(null)} onSaved={st.reload} />
          <LessonEditor lesson={lEdit?.l} moduleId={lEdit?.m.id} trainingId={t.id} count={lEdit?.m.lessons.length || 0} onClose={() => setLEdit(null)} onSaved={st.reload} />
          <QuizEditor module={quizM} onClose={() => { setQuizM(null); st.reload(); }} />
        </div>
      );
    }}</Loadable>
  );
}
