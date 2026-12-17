import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { sb, q, rpc, signedUrl } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { getTrainings } from '../lib/data';
import { useLoad, RANKS, rankFor, pkr, date, dateTime, pct, lvl, isUrl, safeName } from '../lib/util';
import { downloadCertificate } from '../lib/certificate';
import { Loadable, Progress, LevelTag, Status, Empty, ErrorBox, Field, Modal, useToast, Spinner } from '../components/ui';
import { TrainingCard } from './Trainings';
import Learn from './Learn';
import { IconCert, IconCap } from '../components/Icons';
import RankBadge from '../components/RankBadge';
import EarnCalc from '../components/EarnCalc';

// Loads everything the student portal needs in a few queries.
async function loadPortal(uid) {
  const [enr, progress, attempts, subs, certs, notes, ann] = await Promise.all([
    q(sb.from('enrollments').select('*, trainings(*)').eq('user_id', uid)),
    q(sb.from('lesson_progress').select('lesson_id, completed_at').eq('user_id', uid)),
    q(sb.from('quiz_attempts').select('quiz_id, score, passed, created_at').eq('user_id', uid)),
    q(sb.from('project_submissions').select('id, status, project_id').eq('user_id', uid)),
    q(sb.from('certificates').select('*').eq('user_id', uid)),
    q(sb.from('notifications').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(50)),
    q(sb.from('announcements').select('*').eq('published', true).order('created_at', { ascending: false }).limit(5)),
  ]);
  const ids = enr.filter((e) => e.status !== 'revoked').map((e) => e.training_id);
  const mods = ids.length ? await q(sb.from('modules').select('id, training_id, position, title, lessons(id), quizzes(id)').in('training_id', ids).order('position')) : [];
  const done = new Set(progress.map((p) => p.lesson_id));
  const passed = new Set(attempts.filter((a) => a.passed).map((a) => a.quiz_id));
  const per = {};
  for (const m of mods) {
    const t = (per[m.training_id] ||= { lessons: 0, done: 0, modules: 0, modulesDone: 0, next: null });
    const lDone = m.lessons.filter((l) => done.has(l.id)).length;
    const qOk = !m.quizzes?.length || m.quizzes.every((x) => passed.has(x.id));
    t.lessons += m.lessons.length; t.done += lDone; t.modules += 1;
    if (lDone === m.lessons.length && qOk) t.modulesDone += 1; else if (!t.next) t.next = m.title;
  }
  return { enr, per, done, attempts, subs, certs, notes, ann };
}

const BADGES = [
  ['first', 'First Lesson', (d) => d.done.size >= 1],
  ['ten', '10 Lessons', (d) => d.done.size >= 10],
  ['quiz', 'Quiz Passed', (d) => d.attempts.some((a) => a.passed)],
  ['ace', 'Perfect Score', (d) => d.attempts.some((a) => a.score === 100)],
  ['module', 'Module Master', (d) => Object.values(d.per).some((p) => p.modulesDone > 0)],
  ['streak', '7-Day Streak', (d, p) => (p?.best_streak || 0) >= 7],
  ['project', 'Project Approved', (d) => d.subs.some((s) => s.status === 'approved')],
  ['cert', 'Certified', (d) => d.certs.some((c) => !c.revoked)],
];

function GettingStarted({ data, profile }) {
  const steps = [
    ['Enroll in a training', data.enr.some((e) => e.status !== 'revoked'), '/trainings', 'Browse trainings'],
    ['Complete your profile (name and city)', !!(profile?.full_name && profile?.city), '/portal/settings', 'Open settings'],
    ['Join the HACKER KPK community', false, '/community', 'Find your group'],
    ['Choose your affiliate code and earn 25%', false, '/portal/affiliate', 'Get my code'],
  ];
  const done = steps.filter((x) => x[1]).length;
  if (done === steps.length) return null;
  return (
    <div className="card gs">
      <div className="row between"><b>Getting started</b><span className="mini mono">{done}/{steps.length}</span></div>
      <p className="mini">You are logged in to your Student Portal. Do these steps to get going:</p>
      <div className="gs-list">
        {steps.map(([label, ok, to, cta]) => (
          <Link key={label} to={to} className={'gs-item' + (ok ? ' ok' : '')}>
            <i aria-hidden="true">{ok ? '✓' : ''}</i><span>{label}</span><em>{ok ? 'Done' : cta + ' →'}</em>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Overview({ data, reload }) {
  const { profile } = useAuth();
  const r = rankFor(profile?.xp || 0);
  const active = data.enr.filter((e) => e.status !== 'revoked');
  const totals = Object.values(data.per).reduce((a, p) => ({ lessons: a.lessons + p.lessons, done: a.done + p.done, mods: a.mods + p.modulesDone }), { lessons: 0, done: 0, mods: 0 });
  const unread = data.notes.filter((n) => !n.read_at);
  return (
    <div className="stack">
      <div>
        <div className="ptitle">Welcome, {profile?.full_name?.split(' ')[0] || 'Hacker'} 👋</div>
        <p className="mini">{active.length ? `Next up: ${Object.values(data.per).find((p) => p.next)?.next || 'all modules done — great work!'}` : 'Enroll in a training to start learning.'}</p>
      </div>
      <GettingStarted data={data} profile={profile} />
      <div className="card rankbox">
        <RankBadge idx={RANKS.findIndex(([, n]) => n === r.name)} name={r.name} />
        <div style={{ flex: '1 1 220px' }}>
          <div className="kicker">Student rank</div>
          <b style={{ fontSize: '1.2rem' }}>{r.name}</b> <span className="mono mini">· {profile?.xp || 0} XP</span>
          <Progress value={r.progress} label="Rank progress" />
          <div className="mini">{r.next ? `${r.next.xp - (profile?.xp || 0)} XP to ${r.next.name}` : 'Top rank reached'}</div>
        </div>
        <div className="stat"><b>🔥 {profile?.streak_days || 0}</b><span>day streak (best {profile?.best_streak || 0})</span></div>
      </div>
      <div className="stats">
        <div className="card stat"><b>{active.length}</b><span>Enrolled trainings</span></div>
        <div className="card stat"><b>{totals.mods}</b><span>Completed modules</span></div>
        <div className="card stat"><b>{totals.done}</b><span>Lessons completed</span></div>
        <div className="card stat"><b>{Math.max(0, totals.lessons - totals.done)}</b><span>Remaining lessons</span></div>
        <div className="card stat"><b>{data.subs.length}</b><span>Project submissions</span></div>
        <div className="card stat"><b>{data.certs.filter((c) => !c.revoked).length}</b><span>Certificates</span></div>
      </div>
      <h3>My trainings</h3>
      {active.length === 0 ? <Empty icon={<IconCap />} title="No trainings yet"><Link className="btn sm mt" to="/trainings">Browse trainings</Link></Empty> : (
        <div className="grid">{active.map((e) => { const p = data.per[e.training_id] || { lessons: 0, done: 0 }; return (
          <div key={e.id} className="card">
            <LevelTag t={e.trainings} small /><h3>{e.trainings.title}</h3>
            <Progress value={p.done} total={p.lessons} /><div className="row between mini"><span>{p.done}/{p.lessons} lessons · {p.modulesDone || 0}/{p.modules || 0} modules</span><Status s={e.status} /></div>
            <Link className="btn sm mt" to={`/portal/learn/${e.trainings.slug}`}>{p.done ? 'Continue' : 'Start'}</Link>
          </div>); })}</div>
      )}
      <h3>Achievements</h3>
      <div className="badges">{BADGES.map(([k, label, test]) => { const on = test(data, profile); return <span key={k} className={'bdg ' + (on ? 'on' : 'off')}>{on ? '🏅' : '🔒'} {label}</span>; })}</div>
      {data.ann.length > 0 && <><h3>Announcements</h3>{data.ann.map((a) => <div key={a.id} className="card flat"><b>{a.title}</b><p className="mini">{date(a.created_at)}</p><p style={{ whiteSpace: 'pre-wrap' }}>{a.body}</p></div>)}</>}
      <div className="row between"><h3>Latest notifications</h3><Link className="link mini" to="/portal/notifications">See all ({unread.length} unread)</Link></div>
      {data.notes.slice(0, 3).map((n) => <div key={n.id} className="card flat"><b>{n.title}</b><p className="mini">{dateTime(n.created_at)}</p><p>{n.body}</p></div>)}
      <button className="link mini" onClick={reload}>Refresh</button>
    </div>
  );
}

function MyTrainings({ data }) {
  const all = useLoad(() => getTrainings(), []);
  const enrolled = new Map(data.enr.filter((e) => e.status !== 'revoked').map((e) => [e.training_id, e]));
  return (
    <div><div className="ptitle mb">Trainings</div>
      <Loadable state={all}>{(list) => <div className="grid">{list.map((t) => <TrainingCard key={t.id} t={t} enrolled={enrolled.has(t.id)} />)}</div>}</Loadable>
    </div>
  );
}

function Projects({ data, reload }) {
  const { user } = useAuth();
  const toast = useToast();
  const enrolledIds = data.enr.filter((e) => e.status !== 'revoked').map((e) => e.training_id);
  const st = useLoad(async () => {
    const [projects, subs, interns] = await Promise.all([
      enrolledIds.length ? q(sb.from('projects').select('*, trainings(title, level, slug, has_internship)').in('training_id', enrolledIds).eq('published', true).order('position')) : [],
      q(sb.from('project_submissions').select('*').eq('user_id', user.id).order('created_at', { ascending: false })),
      q(sb.from('internships').select('*, trainings(title)').eq('user_id', user.id)),
    ]);
    const prog = {};
    for (const id of enrolledIds) prog[id] = await rpc('my_progress', { p_training: id });
    return { projects, subs, interns, prog };
  }, [user.id, enrolledIds.join()]);
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState({ link: '', desc: '', file: null }), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!form.link && !form.file) return setErr('Add a link or upload a file.');
    if (form.link && !isUrl(form.link)) return setErr('Enter a valid link starting with https://');
    if (form.file && form.file.size > 20 * 1024 * 1024) return setErr('File must be 20 MB or smaller.');
    setBusy(true);
    try {
      let path = null;
      if (form.file) {
        path = `${user.id}/${open.id}/${Date.now()}-${safeName(form.file.name)}`;
        const { error } = await sb.storage.from('submissions').upload(path, form.file, { upsert: false, contentType: form.file.type || 'application/octet-stream' });
        if (error) throw new Error(error.message);
      }
      await rpc('submit_project', { p_project: open.id, p_link: form.link || null, p_file_path: path, p_description: form.desc });
      toast('Project submitted for review'); setOpen(null); setForm({ link: '', desc: '', file: null }); st.reload(); reload();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  const [motivation, setMotivation] = useState('');
  return (
    <div className="stack">
      <div className="ptitle">Projects & Internship</div>
      <p className="mini">Submit your work for review. Use only authorized targets, isolated labs or explicitly permitted environments.</p>
      <Loadable state={st}>{(d) => d.projects.length === 0 ? <Empty title="No projects available yet">Projects are part of Level 02 (Offensive Hacker) and Level 03 (Red Team Hacker). <Link className="link" to="/trainings">See trainings</Link></Empty> : (
        <>
          {d.projects.map((p) => {
            const mine = d.subs.filter((s) => s.project_id === p.id);
            const last = mine[0];
            const pr = d.prog[p.training_id];
            const locked = p.unlock_rule === 'training_completed' && pr && (pr.lessons_done < pr.lessons_total || pr.quizzes_passed < pr.quizzes_total);
            const canSubmit = !locked && (!last || ['rejected', 'needs_changes'].includes(last.status));
            return (
              <div key={p.id} className={'card flat' + (locked ? ' locked' : '')}>
                <div className="row between"><span className="pill">{lvl(p.trainings.level)} · {p.trainings.title}</span>{last ? <Status s={last.status} /> : locked ? <span className="pill">🔒 Locked</span> : <span className="pill">Open</span>}</div>
                <h3 className="mt">{p.title}</h3><p>{p.brief}</p>
                {p.instructions && <details className="mt"><summary className="link">Instructions</summary><p className="notes mt">{p.instructions}</p></details>}
                {locked && <p className="mini mt">Unlocks after you finish all lessons and quizzes ({pr.lessons_done}/{pr.lessons_total} lessons, {pr.quizzes_passed}/{pr.quizzes_total} quizzes).</p>}
                {last?.feedback && <div className="alert warn mt"><b>Feedback:</b> {last.feedback}</div>}
                {mine.length > 0 && <p className="mini mt">{mine.length} submission(s). Last: {dateTime(last.created_at)}{last.link_url && <> · <a className="link" href={last.link_url} target="_blank" rel="noopener noreferrer">link</a></>}</p>}
                {canSubmit && <button className="btn sm mt" onClick={() => { setOpen(p); setErr(''); }}>{last ? 'Resubmit' : 'Submit project'}</button>}
              </div>
            );
          })}
          {data.enr.filter((e) => e.trainings.has_internship && e.status !== 'revoked').map((e) => {
            const i = d.interns.find((x) => x.training_id === e.training_id);
            return (
              <div key={e.id} className="card">
                <div className="kicker">Supervised internship · {e.trainings.title}</div>
                {i ? <><p className="mt">Status: <Status s={i.status} /></p>{i.supervisor_notes && <p className="mini mt">Supervisor notes: {i.supervisor_notes}</p>}</>
                  : e.status === 'completed' ? (
                    <form className="mt" onSubmit={async (ev) => { ev.preventDefault(); try { await rpc('apply_internship', { p_training: e.training_id, p_motivation: motivation }); toast('Internship application sent'); st.reload(); } catch (x) { toast(x.message, 'bad'); } }}>
                      <Field label="Why do you want this internship?" id="mot"><textarea id="mot" value={motivation} onChange={(x) => setMotivation(x.target.value)} maxLength={2000} /></Field>
                      <button className="btn sm">Apply for internship</button>
                    </form>
                  ) : <p className="mini mt">🔒 Unlocks after your Red Team Hacker training and required projects are completed and approved.</p>}
              </div>
            );
          })}
        </>
      )}</Loadable>
      <Modal open={!!open} onClose={() => setOpen(null)} title={`Submit: ${open?.title || ''}`}>
        <form onSubmit={submit}>
          <Field label="Link (GitHub, Google Drive, report URL)" id="sl"><input id="sl" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="https://" /></Field>
          <Field label="Or upload a file (PDF, ZIP, DOCX, image · max 20 MB)" id="sf"><input id="sf" type="file" accept=".pdf,.zip,.docx,.png,.jpg,.jpeg,.txt" onChange={(e) => setForm({ ...form, file: e.target.files[0] || null })} /></Field>
          <Field label="Description" id="sd"><textarea id="sd" value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} maxLength={4000} placeholder="What did you do? What did you find?" /></Field>
          <ErrorBox error={err} />
          <button className="btn" disabled={busy}>{busy ? 'Submitting…' : 'Submit for review'}</button>
        </form>
      </Modal>
    </div>
  );
}

function CodePicker({ current, locked, onSaved }) {
  const toast = useToast();
  const [v, setV] = useState(current || ''), [st, setSt] = useState({ k: 'idle' }), [busy, setBusy] = useState(false);
  useEffect(() => { setV(current || ''); }, [current]);
  useEffect(() => {
    const c = v.trim().toUpperCase();
    if (locked || !c || c === current) { setSt({ k: 'idle' }); return undefined; }
    setSt({ k: 'wait' });
    let live = true;
    const id = setTimeout(async () => {
      try { const r = await rpc('check_affiliate_code', { p_code: c }); if (live) setSt(r.available ? { k: 'ok' } : { k: 'no', msg: r.reason }); }
      catch (x) { if (live) setSt({ k: 'no', msg: x.message }); }
    }, 400);
    return () => { live = false; clearTimeout(id); };
  }, [v, current, locked]);
  const save = async () => {
    setBusy(true);
    try { const r = await rpc('set_my_affiliate_code', { p_code: v.trim() }); toast('Your affiliate code is now ' + r.code); onSaved(); }
    catch (x) { setSt({ k: 'no', msg: x.message }); }
    setBusy(false);
  };
  return (
    <div className="code-pick">
      <label htmlFor="aff-code" className="mini">Choose your own code (your name works great)</label>
      <div className="code-in">
        <input id="aff-code" value={v} maxLength={20} disabled={locked} onChange={(e) => setV(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))} placeholder="YOURNAME" autoComplete="off" spellCheck="false" />
        <button className="btn sm" disabled={busy || locked || st.k !== 'ok'} onClick={save}>{busy ? 'Saving…' : 'Save code'}</button>
      </div>
      <div className={'code-state ' + (st.k === 'ok' ? 'ok' : st.k === 'no' ? 'no' : 'wait')} aria-live="polite">
        {st.k === 'ok' && <><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="rgba(77,255,178,.18)" /><path className="tick" d="M7 12.5l3.2 3.2L17 8.8" fill="none" stroke="#4dffb2" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>Available. Tap Save code.</>}
        {st.k === 'no' && <><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="rgba(239,68,68,.16)" /><path d="M8 8l8 8M16 8l-8 8" fill="none" stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" /></svg>{st.msg || 'Not available'}</>}
        {st.k === 'wait' && 'Checking…'}
        {st.k === 'idle' && (locked ? 'Your code is locked because friends already joined with it.' : '3 to 20 letters, numbers or underscore.')}
      </div>
    </div>
  );
}

function AffiliatePage() {
  const toast = useToast();
  const st = useLoad(() => rpc('get_my_affiliate'), []);
  const copy = async (txt) => { try { await navigator.clipboard.writeText(txt); toast('Copied'); } catch { toast('Copy failed, select the text manually', 'bad'); } };
  return (
    <div className="stack">
      <div className="ptitle">Affiliate</div>
      <p className="mini">Earn <b>25%</b> of the training price when a friend you invite enrolls. <Link className="link" to="/affiliate">How it works</Link></p>
      <Loadable state={st}>{(d) => {
        const link = `${location.origin}/?ref=${d.code}`;
        return (
          <>
            <div className="card flat aff-code"><span className="mini">Your code</span><b className="mono">{d.code}</b><button className="btn sm" onClick={() => copy(d.code)}>Copy code</button></div>
            <div className="card flat"><CodePicker current={d.code} locked={d.referred > 0} onSaved={st.reload} /></div>
            <div className="card flat"><span className="mini">Your link</span><div className="mono aff-link">{link}</div><button className="btn sm ghost" onClick={() => copy(link)}>Copy link</button></div>
            <div className="stats">
              <div className="card flat"><b>{d.referred}</b><span className="mini">Friends joined</span></div>
              <div className="card flat"><b>{pkr(d.pending_pkr)}</b><span className="mini">Pending payout</span></div>
              <div className="card flat"><b>{pkr(d.paid_pkr)}</b><span className="mini">Paid out</span></div>
            </div>
            <EarnCalc />
            <p className="mini">A friend must sign up with your link or add your code before their first purchase. Earnings appear after their payment is verified. Payouts are made manually by our team.</p>
          </>
        );
      }}</Loadable>
    </div>
  );
}

function Payments() {
  const { user, profile } = useAuth();
  const st = useLoad(() => q(sb.from('payments').select('id, provider, status, amount_pkr, amount, currency, exchange_rate, provider_order_id, provider_capture_id, payer_email, created_at, failure_reason, trainings(title, level)').eq('user_id', user.id).order('created_at', { ascending: false })), [user.id]);
  const [rc, setRc] = useState(null);
  return (
    <div><div className="ptitle mb">Payment history</div>
      <Loadable state={st}>{(list) => list.length === 0 ? <Empty title="No payments yet" /> : (
        <div className="table-wrap"><table><thead><tr><th>Date</th><th>Training</th><th>Amount</th><th>Method</th><th>Status</th><th /></tr></thead><tbody>
          {list.map((p) => <tr key={p.id}><td>{dateTime(p.created_at)}</td><td>{p.trainings.title}</td><td className="mono">{pkr(p.amount_pkr)}<div className="mini">{p.currency} {p.amount}</div></td><td>{p.provider}</td><td><Status s={p.status} />{p.failure_reason && p.status !== 'completed' && <div className="mini">{p.failure_reason}</div>}</td><td>{p.status === 'completed' && <button className="btn xs ghost" onClick={() => setRc(p)}>Receipt</button>}</td></tr>)}
        </tbody></table></div>
      )}</Loadable>
      <Modal open={!!rc} onClose={() => setRc(null)} title="Payment receipt">
        {rc && <div className="stack">
          <img src="/logo.png" alt="HACKER KPK" style={{ height: 50 }} />
          <table><tbody>
            <tr><th>Receipt</th><td className="mono">{rc.id.slice(0, 8).toUpperCase()}</td></tr>
            <tr><th>Student</th><td>{profile?.full_name} ({user.email})</td></tr>
            <tr><th>Training</th><td>{lvl(rc.trainings.level)} · {rc.trainings.title}</td></tr>
            <tr><th>Price</th><td>{pkr(rc.amount_pkr)}</td></tr>
            <tr><th>Charged</th><td>{rc.currency} {rc.amount} (rate {rc.exchange_rate})</td></tr>
            <tr><th>Method</th><td>PayPal · {rc.payer_email}</td></tr>
            <tr><th>Transaction ID</th><td className="mono">{rc.provider_capture_id}</td></tr>
            <tr><th>Date</th><td>{dateTime(rc.created_at)}</td></tr>
          </tbody></table>
          <button className="btn sm" onClick={() => window.print()}>Print / Save as PDF</button>
        </div>}
      </Modal>
    </div>
  );
}

function Certificates({ data }) {
  const done = data.enr.filter((e) => e.status === 'completed' && !data.certs.some((c) => c.training_id === e.training_id && c.kind === 'training'));
  const tmap = Object.fromEntries(data.enr.map((e) => [e.training_id, e.trainings]));
  const [busy, setBusy] = useState('');
  return (
    <div className="stack"><div className="ptitle">Certificates</div>
      {done.map((e) => <div key={e.id} className="alert ok">🎉 You completed {e.trainings.title}. Your {e.trainings.rank_title} certificate is awaiting admin approval.</div>)}
      {data.certs.length === 0 ? <Empty icon={<IconCert />} title="No certificates yet">Complete every lesson, quiz and required project of a training to become eligible.</Empty> : (
        <div className="grid">{data.certs.map((c) => (
          <div key={c.id} className="card cert-card">
            <div className="row between"><span className="kicker">{c.kind === 'internship' ? 'Internship' : 'Training'}</span><Status s={c.revoked ? 'revoked' : 'valid'} /></div>
            <h3 className="mt">{c.rank_title}</h3><p>{c.training_title}</p>
            <p className="mini mt mono">{c.code}</p><p className="mini">Issued {date(c.issued_at)}</p>
            {!c.revoked && <div className="row mt"><button className="btn sm" disabled={busy === c.id} onClick={async () => { setBusy(c.id); await downloadCertificate(c, tmap[c.training_id]); setBusy(''); }}>{busy === c.id ? 'Preparing…' : 'Download PDF'}</button><Link className="btn ghost sm" to={`/verify/${c.code}`}>Verify page</Link></div>}
          </div>
        ))}</div>
      )}
    </div>
  );
}

function Notifications({ data, reload }) {
  const unread = data.notes.filter((n) => !n.read_at);
  useEffect(() => { if (unread.length) rpc('mark_notifications_read', { p_ids: null }).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="stack"><div className="row between"><div className="ptitle">Notifications</div><button className="link mini" onClick={reload}>Refresh</button></div>
      {data.notes.length === 0 ? <Empty title="No notifications" /> : data.notes.map((n) => (
        <div key={n.id} className="card flat" style={!n.read_at ? { borderColor: 'var(--line2)' } : undefined}>
          <div className="row between"><b>{!n.read_at && '● '}{n.title}</b><span className="mini">{dateTime(n.created_at)}</span></div>
          {n.body && <p className="mt">{n.body}</p>}{n.link && <Link className="link mini" to={n.link}>Open →</Link>}
        </div>
      ))}
    </div>
  );
}

function Settings() {
  const { user, profile, refreshProfile, updatePassword } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ full_name: '', city: '', phone: '', bio: '' });
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [pw, setPw] = useState('');
  useEffect(() => { if (profile) setF({ full_name: profile.full_name || '', city: profile.city || '', phone: profile.phone || '', bio: profile.bio || '' }); }, [profile]);
  const save = async (e) => {
    e.preventDefault(); setErr('');
    if (f.full_name.trim().length < 2) return setErr('Name is required.');
    if (f.phone && !/^\+?[0-9 -]{7,20}$/.test(f.phone)) return setErr('Enter a valid phone number.');
    setBusy(true);
    try { await q(sb.from('profiles').update({ full_name: f.full_name.trim().slice(0, 80), city: f.city.trim().slice(0, 60) || null, phone: f.phone.trim() || null, bio: f.bio.slice(0, 500) || null }).eq('id', user.id)); await refreshProfile(); toast('Profile saved'); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  };
  const upload = async (file) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return toast('Use a PNG, JPG or WEBP image', 'bad');
    if (file.size > 2 * 1024 * 1024) return toast('Image must be 2 MB or smaller', 'bad');
    try {
      const path = `${user.id}/avatar-${Date.now()}.${file.type.split('/')[1]}`;
      const { error } = await sb.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
      if (error) throw error;
      const url = sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      await q(sb.from('profiles').update({ avatar_url: url }).eq('id', user.id));
      await refreshProfile(); toast('Photo updated');
    } catch (x) { toast(x.message, 'bad'); }
  };
  const isEmailUser = user.app_metadata?.providers?.includes('email');
  return (
    <div className="stack" style={{ maxWidth: 640 }}>
      <div className="ptitle">Account settings</div>
      <div className="card flat row">
        <div className="avatar-btn" style={{ width: 72, height: 72, fontSize: '1.6rem' }}>{profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : (profile?.full_name || '?')[0]}</div>
        <div><label className="btn ghost sm" style={{ cursor: 'pointer' }}>Upload photo<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => upload(e.target.files[0])} /></label><p className="mini mt">PNG/JPG/WEBP, max 2 MB</p></div>
      </div>
      <form className="card flat" onSubmit={save}>
        <Field label="Email" id="s-em"><input id="s-em" value={user.email || ''} disabled /></Field>
        <Field label="Full name (printed on certificates)" id="s-n"><input id="s-n" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} maxLength={80} /></Field>
        <div className="row"><Field label="City" id="s-c"><input id="s-c" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} maxLength={60} /></Field><Field label="Phone" id="s-p"><input id="s-p" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field></div>
        <Field label="Short bio" id="s-b"><textarea id="s-b" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} maxLength={500} /></Field>
        <ErrorBox error={err} /><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
      </form>
      {isEmailUser && <form className="card flat" onSubmit={async (e) => { e.preventDefault(); if (pw.length < 8) return toast('Password must be at least 8 characters', 'bad'); try { await updatePassword(pw); setPw(''); toast('Password changed'); } catch (x) { toast(x.message, 'bad'); } }}>
        <Field label="New password" id="s-pw"><input id="s-pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
        <button className="btn ghost">Change password</button>
      </form>}
      <p className="mini">Signed in with: {(user.app_metadata?.providers || []).join(', ')} · Member since {date(user.created_at)}</p>
    </div>
  );
}

export default function Portal() {
  const { user } = useAuth();
  const st = useLoad(() => loadPortal(user.id), [user.id]);
  const unread = st.data?.notes.filter((n) => !n.read_at).length || 0;
  const links = [['', 'Overview'], ['trainings', 'Trainings'], ['projects', 'Projects'], ['payments', 'Payments'], ['affiliate', 'Affiliate'], ['certificates', 'Certificates'], ['notifications', 'Notifications', unread], ['settings', 'Settings']];
  return (
    <div className="container portal">
      <nav className="side" aria-label="Student portal">
        <div className="side-title">STUDENT PORTAL</div>
        {links.map(([to, label, n]) => <NavLink key={to} to={'/portal' + (to ? '/' + to : '')} end>{label}{n ? <span className="count">{n}</span> : null}</NavLink>)}
      </nav>
      <div>
        <Loadable state={st} label="Loading your portal">{(data) => (
          <Routes>
            <Route index element={<Overview data={data} reload={st.reload} />} />
            <Route path="trainings" element={<MyTrainings data={data} />} />
            <Route path="learn/:slug" element={<Learn onChange={st.reload} />} />
            <Route path="projects" element={<Projects data={data} reload={st.reload} />} />
            <Route path="payments" element={<Payments />} />
            <Route path="affiliate" element={<AffiliatePage />} />
            <Route path="certificates" element={<Certificates data={data} />} />
            <Route path="notifications" element={<Notifications data={data} reload={st.reload} />} />
            <Route path="settings" element={<Settings />} />
          </Routes>
        )}</Loadable>
      </div>
    </div>
  );
}
