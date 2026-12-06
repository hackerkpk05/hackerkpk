import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { getSupabase } from '../supabase';

const RANKS = [[0, 'Script Kiddie'], [100, 'Packet Sniffer'], [300, 'Pentester'], [600, 'Red Teamer'], [1000, 'Elite Hacker']];
const rankOf = (xp) => RANKS.filter(([min]) => xp >= min).pop();
const nextRank = (xp) => RANKS.find(([min]) => min > xp);

function Course({ en, reload }) {
  const c = en.course;
  const [url, setUrl] = useState({});
  const [err, setErr] = useState('');
  const lessons = c.modules.flatMap((m) => m.lessons);
  const done = en.completedLessons.length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const act = async (path, body) => { setErr(''); try { await api(`/learn/${c._id}/${path}`, { method: 'POST', body }); reload(); } catch (e) { setErr(e.message); } };
  const linkFor = (l) => c.resources?.find((r) => r.lesson === l)?.url;

  return (
    <div className="card stack" style={{ marginBottom: 18 }}>
      <div><h3><Link to={`/courses/${c.slug}`}>{c.title}</Link></h3>
        <p className="mini">{lessons.length ? `${done}/${lessons.length} lessons` : 'Lessons are being added'}{en.courseCompleted ? ' · Training complete ✔' : ''}</p></div>
      {lessons.length > 0 && <div className="progress"><i style={{ width: pct + '%' }} /></div>}
      {err && <p className="err">{err}</p>}

      {lessons.length === 0 ? <div className="soon-box">Lessons will appear here.</div> :
        c.modules.map((m, i) => (
          <div className="mod" key={i}><h4>{m.title}</h4>
            {m.summary && <p className="mini" style={{ marginBottom: 6 }}>{m.summary}</p>}
            {m.topics?.length > 0 && <ul className="checks" style={{ marginBottom: 10 }}>{m.topics.map((t) => <li key={t}>{t}</li>)}</ul>}
            <ul>{m.lessons.map((l) => {
              const isDone = en.completedLessons.includes(l), href = linkFor(l);
              return (
                <li key={l} className={isDone ? 'done' : ''}>{isDone ? '✔' : '○'} {l}
                  {href && <a className="btn ghost sm" href={href} target="_blank" rel="noreferrer">Open</a>}
                  {!isDone && <button className="btn sm" onClick={() => act('lesson', { lesson: l })}>Mark done</button>}
                </li>);
            })}</ul>
          </div>
        ))}

      {c.hasProjects && (
        <div className={'mod' + (en.courseCompleted ? '' : ' locked')}>
          <h4>Projects {en.courseCompleted ? '' : '🔒 (unlock after the training)'}</h4>
          {en.courseCompleted && c.projects.map((p) => {
            const sub = en.projectsSubmitted.find((s) => s.title === p.title);
            return (
              <div key={p.title} style={{ marginBottom: 12 }}>
                <b>{p.title}</b> <span className="mini">{p.brief}</span>
                {sub?.approved ? <p className="okmsg">Approved ✔</p> : (
                  <div className="row" style={{ marginTop: 8 }}>
                    <input placeholder="Link to your project (GitHub, Drive…)" value={url[p.title] ?? sub?.url ?? ''} onChange={(e) => setUrl({ ...url, [p.title]: e.target.value })} />
                    <button className="btn sm" onClick={() => act('project', { title: p.title, url: url[p.title] ?? sub?.url })}>{sub ? 'Resubmit' : 'Submit'}</button>
                  </div>)}
                {sub && !sub.approved && <p className="mini">Waiting for review.</p>}
              </div>);
          })}
        </div>
      )}

      {c.hasInternship && (
        <div className={'mod' + (en.internshipStatus === 'locked' ? ' locked' : '')}>
          <h4>Internship {en.internshipStatus === 'locked' ? '🔒 (unlock after projects are approved)' : ''}</h4>
          {en.internshipStatus === 'open' && <button className="btn sm" onClick={() => act('internship/apply')}>Apply for {c.internshipTrack || 'internship'}</button>}
          {en.internshipStatus === 'applied' && <p className="mini">Applied. We will contact you soon.</p>}
          {en.internshipStatus === 'ongoing' && <p className="okmsg">Internship in progress.</p>}
          {en.internshipStatus === 'completed' && <p className="okmsg">Internship completed ✔</p>}
        </div>
      )}
    </div>
  );
}

function AvatarBox() {
  const { user } = useAuth();
  const [url, setUrl] = useState(user.avatar || '');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    (async () => {
      const sb = await getSupabase();
      const { data } = await sb.from('profiles').select('avatar_url').maybeSingle(); // RLS: only your own row
      if (data?.avatar_url) setUrl(data.avatar_url);
    })().catch(() => {});
  }, []);
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return setMsg('Use a PNG, JPG or WebP image.');
    if (file.size > 2 * 1024 * 1024) return setMsg('Image must be under 2 MB.');
    setMsg('Uploading…');
    try {
      const sb = await getSupabase();
      const { data: { session } } = await sb.auth.getSession();
      const uid = session.user.id;
      const path = `${uid}/avatar.${file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'}`;
      const up = await sb.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
      if (up.error) throw up.error;
      const link = `${sb.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
      const { error } = await sb.from('profiles').update({ avatar_url: link }).eq('id', uid);
      if (error) throw error;
      setUrl(link); setMsg('Photo updated ✔');
    } catch (er) { setMsg(er.message); }
  };
  return (
    <div className="rank">
      {url ? <img className="avatar" src={url} alt="" /> : <div className="avatar">{user.name?.[0]?.toUpperCase()}</div>}
      <div><label className="btn ghost sm" style={{ cursor: 'pointer' }}>Change photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={onFile} hidden /></label>
        {msg && <p className="mini" style={{ marginTop: 6 }}>{msg}</p>}</div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [sp] = useSearchParams();
  const [data, setData] = useState(null);
  const load = () => api('/learn/my').then(setData).catch(() => setData({ enrollments: [], certificates: [] }));
  useEffect(() => { load(); }, []);

  if (!data) return <section className="block"><div className="container"><p className="sub">Loading…</p></div></section>;
  const xp = data.enrollments.reduce((s, e) => s + e.completedLessons.length * 10 + (e.courseCompleted ? 100 : 0) + e.projectsSubmitted.filter((p) => p.approved).length * 150 + (e.internshipStatus === 'completed' ? 300 : 0), 0);
  const [, rank] = rankOf(xp), nxt = nextRank(xp);

  return (
    <section className="block">
      <div className="container">
        <h1 className="title">Hi, {user.name.split(' ')[0]} 👋</h1>
        <div className="card" style={{ marginBottom: 18 }}><AvatarBox /></div>
        <div className="card rank" style={{ marginBottom: 24 }}>
          <div><span className="mini">YOUR RANK</span><h3>{rank}</h3></div>
          <div className="xp">{xp} XP</div>
          <p className="mini">{nxt ? `${nxt[0] - xp} XP to ${nxt[1]}` : 'Top rank reached'}</p>
        </div>
        {sp.get('paid') && <p className="okmsg" style={{ marginBottom: 14 }}>Payment received. Your training is unlocked below. If it is not showing yet, refresh in a few seconds.</p>}

        <h2 style={{ marginBottom: 14 }}>My trainings</h2>
        {data.enrollments.length === 0 ? <div className="card"><p>You have not enrolled yet.</p><Link to="/courses" className="btn" style={{ marginTop: 12 }}>Browse trainings</Link></div> :
          data.enrollments.map((en) => <Course key={en._id} en={en} reload={load} />)}

        <h2 style={{ margin: '30px 0 14px' }}>My certificates</h2>
        {data.certificates.length === 0 ? <p className="sub">Complete a training to earn your first certificate.</p> : (
          <div className="card table-wrap"><table><thead><tr><th>Code</th><th>Training</th><th>Type</th><th /></tr></thead><tbody>
            {data.certificates.map((c) => <tr key={c._id}><td style={{ fontFamily: 'var(--mono)' }}>{c.code}</td><td>{c.course.title}</td><td>{c.type}</td><td><Link to={`/verify/${c.code}`} style={{ color: '#fff' }}>Verify ↗</Link></td></tr>)}
          </tbody></table></div>
        )}
      </div>
    </section>
  );
}
