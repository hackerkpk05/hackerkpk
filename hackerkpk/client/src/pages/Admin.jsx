import { useCallback, useEffect, useState } from 'react';
import { api, pkr } from '../api';

const PRICES = [9300, 11300, 14300];
const TABS = ['Overview', 'Trainings', 'Students', 'Projects', 'Hackers', 'Payments', 'Settings', 'Messages'];
const fmt = (d) => (d ? new Date(d).toLocaleDateString() : '');

// Syllabus text format:  "# Module title", optional "> summary", "- key point" lines, then lessons one per line.
// "Lesson | https://link" attaches a video / Drive link (only enrolled students see links).
const toText = (c) => c.modules.map((m) => `# ${m.title}\n` + (m.summary ? `> ${m.summary}\n` : '') + (m.topics || []).map((t) => `- ${t}`).join('\n') + ((m.topics || []).length ? '\n' : '') + m.lessons.map((l) => { const r = c.resources?.find((x) => x.lesson === l); return r ? `${l} | ${r.url}` : l; }).join('\n')).join('\n\n');
function parseSyllabus(text) {
  const modules = [], resources = [];
  let cur = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) { cur = { title: line.replace(/^#+\s*/, ''), summary: '', topics: [], lessons: [] }; modules.push(cur); continue; }
    if (!cur) { cur = { title: 'Module 1', summary: '', topics: [], lessons: [] }; modules.push(cur); }
    if (line.startsWith('>')) { cur.summary = line.replace(/^>\s*/, ''); continue; }
    if (line.startsWith('- ')) { cur.topics.push(line.slice(2).trim()); continue; }
    const [title, url] = line.split('|').map((x) => x.trim());
    cur.lessons.push(title);
    if (url) resources.push({ lesson: title, url });
  }
  return { modules, resources };
}
const projToText = (c) => c.projects.map((p) => `${p.title} | ${p.brief || ''}`).join('\n');
const parseProjects = (t) => t.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [title, ...b] = l.split('|'); return { title: title.trim(), brief: b.join('|').trim() }; });

function Overview() {
  const [s, setS] = useState(null);
  useEffect(() => { api('/admin/stats').then(setS).catch(() => setS(false)); }, []);
  if (s === null) return <p className="sub">Loading…</p>;
  if (s === false) return <p className="err">Could not load stats.</p>;
  const db = s.database;
  const items = [['Students', s.students], ['New (7 days)', s.newThisWeek], ['Active enrollments', s.enrollments], ['Paid online', s.paidOnline], ['Certificates', s.certificates], ['Messages', s.messages]];
  return (
    <>
      <div className="stats">{items.map(([l, v]) => <div className="card stat" key={l}><b>{v}</b><span>{l}</span></div>)}</div>
      <div className="card stack">
        <h3>Database (MongoDB Atlas free tier)</h3>
        {db ? <>
          <div className="progress"><i style={{ width: Math.min(100, (db.storageMB / db.freeTierLimitMB) * 100) + '%' }} /></div>
          <p className="mini">Storage {db.storageMB} MB of {db.freeTierLimitMB} MB · data {db.dataMB} MB · indexes {db.indexMB} MB · {db.documents} documents in {db.collections} collections.</p>
          <p className="mini">Free tier allows 512 MB of storage. Upgrade the cluster in Atlas before it fills up.</p>
        </> : <p className="mini">Database size is not available.</p>}
        <p className="mini">Revenue recorded online: {s.revenue.length ? s.revenue.map((r) => `${r._id} ${r.total.toLocaleString()} (${r.count})`).join(' · ') : 'none yet'}</p>
      </div>
    </>
  );
}

function CourseEditor({ c, saved }) {
  const [f, setF] = useState({ ...c, syllabus: toText(c), projectsText: projToText(c), outcomesText: (c.outcomes || []).join('\n'), toolsText: (c.tools || []).join(', '), reqText: (c.requirements || []).join('\n') });
  const [msg, setMsg] = useState('');
  const set = (k, v) => setF({ ...f, [k]: v });
  const save = async () => {
    setMsg('');
    try {
      const { modules, resources } = parseSyllabus(f.syllabus);
      await api(`/admin/courses/${c._id}`, { method: 'PUT', body: { title: f.title, shortName: f.shortName, tagline: f.tagline, description: f.description, level: f.level, pricePKR: Number(f.pricePKR), schedule: f.schedule, audience: f.audience, outcomes: f.outcomesText.split('\n').map((x) => x.trim()).filter(Boolean), tools: f.toolsText.split(',').map((x) => x.trim()).filter(Boolean), requirements: f.reqText.split('\n').map((x) => x.trim()).filter(Boolean), rankTitle: f.rankTitle, trackTag: f.trackTag, hasProjects: f.hasProjects, hasInternship: f.hasInternship, internshipTrack: f.internshipTrack, published: f.published, modules, resources, projects: parseProjects(f.projectsText) } });
      setMsg('Saved ✔'); saved();
    } catch (e) { setMsg(e.message); }
  };
  return (
    <div className="card stack" style={{ marginBottom: 16 }}>
      <div className="row"><input value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="Title" />
        <select value={f.pricePKR} onChange={(e) => set('pricePKR', e.target.value)}>{PRICES.map((p) => <option key={p} value={p}>{pkr(p)}</option>)}</select></div>
      <input value={f.tagline || ''} onChange={(e) => set('tagline', e.target.value)} placeholder="Tagline" />
      <textarea style={{ minHeight: 70 }} value={f.description || ''} onChange={(e) => set('description', e.target.value)} placeholder="Description" />
      <input value={f.schedule || ''} onChange={(e) => set('schedule', e.target.value)} placeholder="Schedule, e.g. Self-paced, or Starts 1 Jan, Sat and Sun 8 PM" />
      <div className="row"><input value={f.rankTitle || ''} onChange={(e) => set('rankTitle', e.target.value)} placeholder="Rank title (certificate)" /><input value={f.trackTag || ''} onChange={(e) => set('trackTag', e.target.value)} placeholder="Track badge" /></div>
      <textarea style={{ minHeight: 70 }} value={f.audience || ''} onChange={(e) => set('audience', e.target.value)} placeholder="Who it is for" />
      <div className="row"><textarea style={{ minHeight: 90 }} value={f.outcomesText} onChange={(e) => set('outcomesText', e.target.value)} placeholder="What you will be able to do (one per line)" /><textarea style={{ minHeight: 90 }} value={f.reqText} onChange={(e) => set('reqText', e.target.value)} placeholder="Requirements (one per line)" /></div>
      <input value={f.toolsText} onChange={(e) => set('toolsText', e.target.value)} placeholder="Tools, comma separated" />
      <div className="row">
        <label><input type="checkbox" checked={!!f.published} onChange={(e) => set('published', e.target.checked)} /> Published</label>
        <label><input type="checkbox" checked={!!f.hasProjects} onChange={(e) => set('hasProjects', e.target.checked)} /> Has projects</label>
        <label><input type="checkbox" checked={!!f.hasInternship} onChange={(e) => set('hasInternship', e.target.checked)} /> Has internship</label>
        <input value={f.internshipTrack || ''} onChange={(e) => set('internshipTrack', e.target.value)} placeholder="Internship name" />
      </div>
      <div><label className="mini">Syllabus: “# Module”, optional “&gt; summary”, “- key point” lines, then lessons one per line. Add “| link” after a lesson for a video or Drive link (only enrolled students see links).</label>
        <textarea value={f.syllabus} onChange={(e) => set('syllabus', e.target.value)} placeholder={'# Module 1\nLesson 1 | https://...\nLesson 2'} /></div>
      <div><label className="mini">Projects, one per line: “Title | brief”</label>
        <textarea style={{ minHeight: 70 }} value={f.projectsText} onChange={(e) => set('projectsText', e.target.value)} /></div>
      <div className="row"><button className="btn sm" onClick={save}>Save training</button><span className="mini">{msg}</span></div>
    </div>
  );
}

function Trainings() {
  const [list, setList] = useState(null);
  const load = useCallback(() => api('/admin/courses').then(setList), []);
  useEffect(() => { load(); }, [load]);
  if (!list) return <p className="sub">Loading…</p>;
  return list.map((c) => <CourseEditor key={c._id + c.updatedAt} c={c} saved={load} />);
}

function Students() {
  const [d, setD] = useState(null), [courses, setCourses] = useState([]);
  const [q, setQ] = useState(''), [page, setPage] = useState(1), [pick, setPick] = useState({});
  const load = useCallback(() => api(`/admin/students?page=${page}&q=${encodeURIComponent(q)}`).then(setD), [page, q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => { api('/admin/courses').then(setCourses); }, []);
  const call = async (path, body) => { await api(path, { method: 'POST', body }); load(); };
  return (
    <>
      <input placeholder="Search by name or email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} style={{ marginBottom: 14 }} />
      {!d ? <p className="sub">Loading…</p> : (
        <div className="card table-wrap"><table><thead><tr><th>Student</th><th>Joined</th><th>Trainings</th><th>Give access</th></tr></thead><tbody>
          {d.students.map((s) => (
            <tr key={s._id}><td><b>{s.name}</b><br /><span className="mini">{s.email}</span></td><td>{fmt(s.createdAt)}</td>
              <td>{s.enrollments.map((e) => <div key={e.id} className="mini">{e.course} ({e.provider || '—'}) <button className="link" style={{ color: 'var(--bad)', background: 'none', border: 0, cursor: 'pointer' }} onClick={() => call(`/admin/students/${s._id}/unenroll`, { courseId: e.courseId })}>remove</button></div>)}</td>
              <td><div className="row"><select value={pick[s._id] || ''} onChange={(e) => setPick({ ...pick, [s._id]: e.target.value })}><option value="">Choose training</option>{courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}</select>
                <button className="btn sm" disabled={!pick[s._id]} onClick={() => call(`/admin/students/${s._id}/enroll`, { courseId: pick[s._id] })}>Enroll</button></div></td></tr>
          ))}
        </tbody></table>
          {d.students.length === 0 && <p className="mini" style={{ padding: 12 }}>No students found.</p>}
          <div className="row" style={{ marginTop: 12 }}><span className="mini">{d.total} students · page {d.page} of {d.pages || 1}</span>
            <button className="btn ghost sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
            <button className="btn ghost sm" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next</button></div>
        </div>)}
    </>
  );
}

function Projects() {
  const [list, setList] = useState(null);
  const load = useCallback(() => api('/admin/projects').then(setList), []);
  useEffect(() => { load(); }, [load]);
  const call = async (path, body) => { await api(path, { method: 'POST', body }); load(); };
  if (!list) return <p className="sub">Loading…</p>;
  if (!list.length) return <p className="sub">No project submissions or internships yet.</p>;
  return list.map((e) => (
    <div className="card stack" key={e._id} style={{ marginBottom: 14 }}>
      <div><b>{e.user.name}</b> <span className="mini">{e.user.email} · {e.course.title}</span></div>
      {e.projectsSubmitted.map((p) => (
        <div className="row" key={p.title}>
          <span>{p.title}: <a href={p.url} target="_blank" rel="noreferrer" style={{ color: '#fff' }}>{p.url}</a></span>
          {p.approved ? <span className="okmsg">Approved ✔</span> : <>
            <button className="btn sm" onClick={() => call(`/admin/enrollments/${e._id}/approve-project`, { title: p.title })}>Approve</button>
            <button className="btn ghost sm" onClick={() => call(`/admin/enrollments/${e._id}/reject-project`, { title: p.title })}>Reject</button></>}
        </div>))}
      {e.course.hasInternship && e.internshipStatus !== 'locked' && (
        <div className="row"><span>Internship: <b>{e.internshipStatus}</b></span>
          {e.internshipStatus !== 'ongoing' && e.internshipStatus !== 'completed' && <button className="btn sm" onClick={() => call(`/admin/enrollments/${e._id}/internship`, { status: 'ongoing' })}>Start internship</button>}
          {e.internshipStatus === 'ongoing' && <button className="btn sm" onClick={() => call(`/admin/enrollments/${e._id}/internship`, { status: 'completed' })}>Complete + issue certificate</button>}
        </div>)}
    </div>
  ));
}

function Hackers() {
  const [list, setList] = useState(null);
  const [f, setF] = useState({ name: '', handle: '', bio: '', link: '', photo: '', displayConsent: false, marketingConsent: false });
  const load = useCallback(() => api('/admin/hackers').then(setList), []);
  useEffect(() => { load(); }, [load]);
  const add = async (e) => { e.preventDefault(); await api('/admin/hackers', { method: 'POST', body: f }); setF({ name: '', handle: '', bio: '', link: '', photo: '', displayConsent: false, marketingConsent: false }); load(); };
  const upd = async (h, patch) => { await api(`/admin/hackers/${h._id}`, { method: 'PUT', body: patch }); load(); };
  return (
    <>
      <form className="card stack" onSubmit={add} style={{ marginBottom: 18 }}>
        <h3>Add a hacker</h3>
        <div className="row"><input placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /><input placeholder="Handle" value={f.handle} onChange={(e) => setF({ ...f, handle: e.target.value })} /></div>
        <div className="row"><input placeholder="Profile link (optional)" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} /><input placeholder="Photo URL (optional)" value={f.photo} onChange={(e) => setF({ ...f, photo: e.target.value })} /></div>
        <textarea style={{ minHeight: 70 }} placeholder="Short bio" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />
        <label className="checkline"><input type="checkbox" checked={f.displayConsent} onChange={(e) => setF({ ...f, displayConsent: e.target.checked })} /> I have explicit permission to publish this profile.</label>
        <label className="checkline"><input type="checkbox" checked={f.marketingConsent} onChange={(e) => setF({ ...f, marketingConsent: e.target.checked })} /> I have permission to use this profile in promotion.</label>
        <p className="mini">Profiles stay private until permission is recorded and you approve publication.</p>
        <button className="btn sm" style={{ alignSelf: 'flex-start' }}>Add</button>
      </form>
      {!list ? <p className="sub">Loading…</p> : <div className="card table-wrap"><table><thead><tr><th>Hacker</th><th>Consent</th><th>Public</th><th>Gave content</th><th /></tr></thead><tbody>
        {list.map((h) => <tr key={h._id}><td><b>{h.name}</b> <span className="mini">{h.handle} · {h.email || 'admin-added'}</span><br /><span className="mini">{h.applicationStatus || 'admin-added'}</span></td>
          <td><input type="checkbox" checked={!!h.displayConsent} onChange={(e) => upd(h, { displayConsent: e.target.checked })} title="Explicit display permission recorded" /></td>
          <td><input type="checkbox" checked={h.permissionGranted} onChange={(e) => upd(h, { permissionGranted: e.target.checked })} /></td>
          <td><input type="checkbox" checked={h.contributedContent} onChange={(e) => upd(h, { contributedContent: e.target.checked })} /></td>
          <td><button className="btn ghost sm" onClick={async () => { if (confirm('Delete this hacker?')) { await api(`/admin/hackers/${h._id}`, { method: 'DELETE' }); load(); } }}>Delete</button></td></tr>)}
      </tbody></table></div>}
    </>
  );
}

function Payments() {
  const [list, setList] = useState(null), [reqs, setReqs] = useState(null);
  const load = useCallback(() => { api('/admin/payments').then(setList); api('/admin/payment-requests').then(setReqs); }, []);
  useEffect(() => { load(); }, [load]);
  const act = async (id, what) => { await api(`/admin/payment-requests/${id}/${what}`, { method: 'POST' }); load(); };
  if (!list || !reqs) return <p className="sub">Loading…</p>;
  return (
    <>
      <h3 style={{ marginBottom: 10 }}>Manual payment requests (JazzCash / Easypaisa / bank)</h3>
      <div className="card table-wrap" style={{ marginBottom: 24 }}><table><thead><tr><th>Date</th><th>Student</th><th>Training</th><th>Method</th><th>Txn ID</th><th>Status</th><th /></tr></thead><tbody>
        {reqs.map((r) => <tr key={r._id}><td>{fmt(r.createdAt)}</td><td>{r.user.name}<br /><span className="mini">{r.user.email}</span></td><td>{r.course.title}<br /><span className="mini">{pkr(r.amountPKR)}</span></td><td>{r.method}</td>
          <td style={{ fontFamily: 'var(--mono)' }}>{r.txnId}<br /><span className="mini">{r.senderNumber}</span></td><td>{r.status}</td>
          <td>{r.status === 'pending' && <div className="row"><button className="btn sm" onClick={() => act(r._id, 'approve')}>Approve</button><button className="btn ghost sm" onClick={() => act(r._id, 'reject')}>Reject</button></div>}</td></tr>)}
      </tbody></table>{reqs.length === 0 && <p className="mini" style={{ padding: 12 }}>No manual payment requests yet. Check the transaction ID in your JazzCash / Easypaisa app before approving.</p>}</div>
      <h3 style={{ marginBottom: 10 }}>Paid enrollments</h3>
      <div className="card table-wrap"><table><thead><tr><th>Date</th><th>Student</th><th>Training</th><th>Method</th><th>Amount</th></tr></thead><tbody>
        {list.map((e) => <tr key={e._id}><td>{fmt(e.paidAt)}</td><td>{e.user.name}<br /><span className="mini">{e.user.email}</span></td><td>{e.course.title}</td><td>{e.provider || '—'}</td><td>{e.paidAmount ? `${e.paidCurrency} ${e.paidAmount}` : '—'}</td></tr>)}
      </tbody></table>{list.length === 0 && <p className="mini" style={{ padding: 12 }}>No payments yet.</p>}</div>
    </>
  );
}

function Messages() {
  const [list, setList] = useState(null);
  const load = useCallback(() => api('/admin/messages').then(setList), []);
  useEffect(() => { load(); }, [load]);
  if (!list) return <p className="sub">Loading…</p>;
  if (!list.length) return <p className="sub">No messages yet.</p>;
  return list.map((m) => (
    <div className="card" key={m._id} style={{ marginBottom: 12 }}>
      <b>{m.name}</b> <span className="mini">{m.email} · {fmt(m.createdAt)}</span>
      <p style={{ margin: '8px 0', whiteSpace: 'pre-wrap' }}>{m.text}</p>
      <button className="btn ghost sm" onClick={async () => { await api(`/admin/messages/${m._id}`, { method: 'DELETE' }); load(); }}>Delete</button>
    </div>));
}

function Settings() {
  const [f, setF] = useState(null), [msg, setMsg] = useState('');
  useEffect(() => { api('/admin/settings').then((d) => setF({ jazzcashNumber: '', jazzcashName: '', easypaisaNumber: '', easypaisaName: '', bank: '', ...d })); }, []);
  if (!f) return <p className="sub">Loading…</p>;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => { try { await api('/admin/settings', { method: 'PUT', body: f }); setMsg('Saved ✔ Students see these on every training page now.'); } catch (e) { setMsg(e.message); } };
  return (
    <div className="card stack" style={{ maxWidth: 640 }}>
      <h3>Payment details students will see</h3>
      <p className="mini">Leave a method empty to hide it. Students send the money, enter the transaction ID, and you approve it in Payments.</p>
      <div className="row"><input placeholder="JazzCash number" value={f.jazzcashNumber} onChange={set('jazzcashNumber')} /><input placeholder="JazzCash account name" value={f.jazzcashName} onChange={set('jazzcashName')} /></div>
      <div className="row"><input placeholder="Easypaisa number" value={f.easypaisaNumber} onChange={set('easypaisaNumber')} /><input placeholder="Easypaisa account name" value={f.easypaisaName} onChange={set('easypaisaName')} /></div>
      <textarea style={{ minHeight: 80 }} placeholder="Bank transfer details (bank, account title, IBAN)" value={f.bank} onChange={set('bank')} />
      <div className="row"><button className="btn sm" onClick={save}>Save</button><span className="mini">{msg}</span></div>
    </div>
  );
}

const VIEWS = { Overview, Trainings, Students, Projects, Hackers, Payments, Settings, Messages };

export default function Admin() {
  const [tab, setTab] = useState('Overview');
  const View = VIEWS[tab];
  return (
    <section className="block"><div className="container">
      <h1 className="title">Admin Portal</h1>
      <p className="sub">Manage trainings, students, projects, hackers and payments in one place.</p>
      <div className="tabs">{TABS.map((t) => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
      <View />
    </div></section>
  );
}
