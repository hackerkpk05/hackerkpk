import { useState } from 'react';
import { sb, q, rpc, signedUrl, SUPABASE_URL } from '../../lib/supabase';
import { getTrainings } from '../../lib/data';
import { useLoad, lvl, date, dateTime, isUrl, safeName } from '../../lib/util';
import { Loadable, Field, Modal, useToast, Empty, Status } from '../../components/ui';
import { downloadCertificate } from '../../lib/certificate';

async function withProfiles(rows, key = 'user_id') {
  const ids = [...new Set(rows.map((r) => r[key]).filter(Boolean))];
  const profs = ids.length ? await q(sb.from('profiles').select('id, full_name, email').in('id', ids)) : [];
  const map = Object.fromEntries(profs.map((p) => [p.id, p]));
  return rows.map((r) => ({ ...r, profile: map[r[key]] || null }));
}
const who = (p) => (p ? <>{p.full_name || '—'}<div className="mini">{p.email}</div></> : <span className="mini">deleted user</span>);

/* ---------------- Projects ---------------- */
function ProjectForm({ p, trainings, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(p);
  if (!p) return null;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async () => {
    if (!f.title?.trim() || !f.training_id) return toast('Title and training are required', 'bad');
    const row = { training_id: f.training_id, title: f.title.trim(), brief: f.brief || null, instructions: f.instructions || null, unlock_rule: f.unlock_rule, required_for_completion: !!f.required_for_completion, published: !!f.published, position: Number(f.position) || 1 };
    try { if (p.id) await q(sb.from('projects').update(row).eq('id', p.id)); else await q(sb.from('projects').insert(row)); toast('Project saved'); onSaved(); onClose(); }
    catch (e) { toast(e.message, 'bad'); }
  };
  return (
    <Modal open onClose={onClose} title={p.id ? 'Edit project' : 'New project'} wide>
      <div className="row"><Field label="Training" id="p1"><select id="p1" value={f.training_id || ''} onChange={set('training_id')}><option value="">Choose…</option>{trainings.map((t) => <option key={t.id} value={t.id}>{lvl(t.level)} · {t.title}</option>)}</select></Field>
        <Field label="Order" id="p2"><input id="p2" type="number" min="1" value={f.position || 1} onChange={set('position')} style={{ maxWidth: 90 }} /></Field></div>
      <Field label="Project title" id="p3"><input id="p3" value={f.title || ''} onChange={set('title')} /></Field>
      <Field label="Short brief (public)" id="p4"><textarea id="p4" value={f.brief || ''} onChange={set('brief')} /></Field>
      <Field label="Full instructions (enrolled students)" id="p5"><textarea id="p5" style={{ minHeight: 160 }} value={f.instructions || ''} onChange={set('instructions')} /></Field>
      <Field label="Unlocks when" id="p6"><select id="p6" value={f.unlock_rule} onChange={set('unlock_rule')}><option value="enrolled">Student is enrolled</option><option value="training_completed">Student completed the training</option></select></Field>
      <label className="check"><input type="checkbox" checked={!!f.required_for_completion} onChange={set('required_for_completion')} /> Required to complete the training</label>
      <label className="check mb"><input type="checkbox" checked={!!f.published} onChange={set('published')} /> Published</label>
      <button className="btn sm" onClick={save}>Save project</button>
    </Modal>
  );
}

function ReviewModal({ s, onClose, onDone }) {
  const toast = useToast();
  const [fb, setFb] = useState(s?.feedback || '');
  if (!s) return null;
  const act = async (status) => {
    if (status !== 'approved' && !fb.trim()) return toast('Write feedback so the student knows what to fix', 'bad');
    try { await rpc('admin_review_submission', { p_submission: s.id, p_status: status, p_feedback: fb.trim() || null }); toast('Review saved, student notified'); onDone(); onClose(); }
    catch (e) { toast(e.message, 'bad'); }
  };
  return (
    <Modal open onClose={onClose} title={`Review · ${s.projects?.title || ''}`} wide>
      <p><b>{s.profile?.full_name || 'Student'}</b> <span className="mini">{s.profile?.email} · attempt {s.attempt} · {dateTime(s.created_at)}</span></p>
      {s.description && <div className="card flat mt" style={{ whiteSpace: 'pre-wrap' }}>{s.description}</div>}
      <div className="row mt">
        {s.link_url && <a className="btn sm ghost" href={s.link_url} target="_blank" rel="noopener noreferrer">Open submitted link</a>}
        {s.file_path && <button className="btn sm ghost" onClick={async () => { try { window.open(await signedUrl('submissions', s.file_path, 120), '_blank', 'noopener'); } catch (e) { toast(e.message, 'bad'); } }}>Download file</button>}
      </div>
      <Field label="Feedback to student" id="fb"><textarea id="fb" value={fb} onChange={(e) => setFb(e.target.value)} /></Field>
      <div className="row"><button className="btn sm" onClick={() => act('approved')}>Approve (+100 XP)</button><button className="btn sm ghost" onClick={() => act('needs_changes')}>Needs changes</button><button className="btn sm danger" onClick={() => act('rejected')}>Reject</button></div>
    </Modal>
  );
}

export function ProjectsAdmin() {
  const toast = useToast();
  const [filter, setFilter] = useState('submitted');
  const st = useLoad(async () => {
    const [ts, ps] = await Promise.all([getTrainings(true), q(sb.from('projects').select('*').order('position'))]);
    let sq = sb.from('project_submissions').select('*, projects(title, training_id)').order('created_at', { ascending: false }).limit(100);
    if (filter) sq = sq.eq('status', filter);
    const subs = await withProfiles(await q(sq));
    return { ts, ps, subs };
  }, [filter]);
  const [edit, setEdit] = useState(null), [rev, setRev] = useState(null);
  return (
    <Loadable state={st}>{(d) => (
      <div className="stack">
        <div className="ptitle">Projects</div>
        <div className="row between"><h3>Submissions to review</h3>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ maxWidth: 200 }}><option value="submitted">Waiting for review</option><option value="needs_changes">Needs changes</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="">All</option></select></div>
        {d.subs.length === 0 ? <Empty title="Nothing here">No submissions with this status.</Empty> : (
          <div className="table-wrap"><table><thead><tr><th>Student</th><th>Project</th><th>Submitted</th><th>Status</th><th /></tr></thead><tbody>
            {d.subs.map((s) => <tr key={s.id}><td>{who(s.profile)}</td><td>{s.projects?.title}<div className="mini">attempt {s.attempt}</div></td><td>{dateTime(s.created_at)}</td><td><Status s={s.status} /></td><td><button className="btn xs" onClick={() => setRev(s)}>Review</button></td></tr>)}
          </tbody></table></div>)}
        <div className="row between mt"><h3>All projects ({d.ps.length})</h3><button className="btn sm" onClick={() => setEdit({ unlock_rule: 'enrolled', required_for_completion: true, published: true, position: 1, training_id: d.ts[0]?.id })}>+ New project</button></div>
        {d.ts.map((t) => { const list = d.ps.filter((p) => p.training_id === t.id); return (
          <div key={t.id} className="card flat"><h4>{lvl(t.level)} · {t.title}</h4>
            {list.length === 0 ? <p className="mini">No projects yet.</p> : list.map((p) => (
              <div key={p.id} className="row between mt"><span>{p.position}. {p.title} {!p.published && <Status s="draft" />} {p.required_for_completion && <span className="mini">· required</span>} <span className="mini">· unlocks: {p.unlock_rule === 'enrolled' ? 'on enrollment' : 'after completion'}</span></span>
                <span className="row"><button className="btn xs ghost" onClick={() => setEdit(p)}>Edit</button><button className="btn xs danger" onClick={async () => { if (!confirm(`Delete "${p.title}" and all its submissions?`)) return; try { await q(sb.from('projects').delete().eq('id', p.id)); st.reload(); } catch (e) { toast(e.message, 'bad'); } }}>Delete</button></span></div>))}
          </div>); })}
        {edit && <ProjectForm p={edit} trainings={d.ts} onClose={() => setEdit(null)} onSaved={st.reload} />}
        {rev && <ReviewModal s={rev} onClose={() => setRev(null)} onDone={st.reload} />}
      </div>
    )}</Loadable>
  );
}

/* ---------------- Internships ---------------- */
export function Internships() {
  const toast = useToast();
  const st = useLoad(async () => withProfiles(await q(sb.from('internships').select('*, trainings(title, level)').order('created_at', { ascending: false }))), []);
  const set = async (i, s) => {
    const note = prompt(`Notes for ${s} (visible to the student):`, i.supervisor_notes || ''); if (note === null) return;
    try { await rpc('admin_set_internship', { p_id: i.id, p_status: s, p_notes: note || null }); toast('Updated, student notified'); st.reload(); } catch (e) { toast(e.message, 'bad'); }
  };
  return (
    <Loadable state={st}>{(rows) => (
      <div className="stack">
        <div className="ptitle">Internships</div>
        <p className="mini">Students who completed a training can apply. Approve, track and complete them here. Completed internships can receive an internship certificate on the Certificates page.</p>
        {rows.length === 0 ? <Empty title="No internship applications yet" /> : (
          <div className="table-wrap"><table><thead><tr><th>Student</th><th>Training</th><th>Motivation</th><th>Status</th><th>Actions</th></tr></thead><tbody>
            {rows.map((i) => <tr key={i.id}><td>{who(i.profile)}</td><td>{lvl(i.trainings?.level)} · {i.trainings?.title}<div className="mini">{date(i.created_at)}</div></td><td className="mini" style={{ maxWidth: 280 }}>{i.motivation}</td><td><Status s={i.status} /></td>
              <td className="row">{i.status === 'applied' && <><button className="btn xs" onClick={() => set(i, 'approved')}>Approve</button><button className="btn xs danger" onClick={() => set(i, 'rejected')}>Reject</button></>}
                {i.status === 'approved' && <button className="btn xs" onClick={() => set(i, 'in_progress')}>Start</button>}
                {i.status === 'in_progress' && <button className="btn xs" onClick={() => set(i, 'completed')}>Complete</button>}</td></tr>)}
          </tbody></table></div>)}
      </div>
    )}</Loadable>
  );
}

/* ---------------- Certificates ---------------- */
export function CertificatesAdmin() {
  const toast = useToast();
  const st = useLoad(async () => {
    const [certs, done, interns] = await Promise.all([
      q(sb.from('certificates').select('*').order('issued_at', { ascending: false })),
      q(sb.from('enrollments').select('id, user_id, training_id, completed_at, trainings(title, level)').eq('status', 'completed')),
      q(sb.from('internships').select('id, user_id, training_id, completed_at, trainings(title, level)').eq('status', 'completed')),
    ]);
    const has = new Set(certs.map((c) => `${c.user_id}:${c.training_id}:${c.kind}`));
    const eligible = await withProfiles([
      ...done.filter((e) => !has.has(`${e.user_id}:${e.training_id}:training`)).map((e) => ({ ...e, kind: 'training' })),
      ...interns.filter((e) => !has.has(`${e.user_id}:${e.training_id}:internship`)).map((e) => ({ ...e, kind: 'internship' })),
    ]);
    return { certs, eligible };
  }, []);
  const [term, setTerm] = useState('');
  const issue = async (e) => {
    if (!confirm(`Issue a ${e.kind} certificate for ${e.trainings?.title} to ${e.profile?.full_name || e.profile?.email}?`)) return;
    try { const code = await rpc('admin_issue_certificate', { p_user: e.user_id, p_training: e.training_id, p_kind: e.kind }); toast(`Issued ${code}`); st.reload(); } catch (x) { toast(x.message, 'bad'); }
  };
  const revoke = async (c) => {
    const r = prompt(`Reason for revoking ${c.code}:`); if (!r) return;
    try { await rpc('admin_revoke_certificate', { p_id: c.id, p_reason: r }); toast('Revoked'); st.reload(); } catch (x) { toast(x.message, 'bad'); }
  };
  return (
    <Loadable state={st}>{(d) => {
      const list = d.certs.filter((c) => !term || (c.code + c.student_name + c.training_title).toLowerCase().includes(term.toLowerCase()));
      return (
        <div className="stack">
          <div className="ptitle">Certificates</div>
          <h3>Ready to issue ({d.eligible.length})</h3>
          <p className="mini">A training is marked completed automatically when every lesson is done, every quiz is passed and every required project is approved. You then issue the certificate here.</p>
          {d.eligible.length === 0 ? <Empty title="No one is waiting for a certificate" /> : (
            <div className="table-wrap"><table><thead><tr><th>Student</th><th>Training</th><th>Type</th><th>Completed</th><th /></tr></thead><tbody>
              {d.eligible.map((e) => <tr key={e.kind + e.id}><td>{who(e.profile)}</td><td>{lvl(e.trainings?.level)} · {e.trainings?.title}</td><td>{e.kind}</td><td>{date(e.completed_at)}</td><td><button className="btn xs" onClick={() => issue(e)}>Issue</button></td></tr>)}
            </tbody></table></div>)}
          <div className="row between mt"><h3>Issued ({d.certs.length})</h3><input placeholder="Search code or name" value={term} onChange={(e) => setTerm(e.target.value)} style={{ maxWidth: 260 }} /></div>
          {list.length === 0 ? <Empty title="No certificates" /> : (
            <div className="table-wrap"><table><thead><tr><th>Code</th><th>Student</th><th>Training</th><th>Issued</th><th>Status</th><th /></tr></thead><tbody>
              {list.map((c) => <tr key={c.id}><td className="mono">{c.code}</td><td>{c.student_name}</td><td>{c.training_title}<div className="mini">{c.rank_title} · {c.kind}</div></td><td>{date(c.issued_at)}</td><td>{c.revoked ? <Status s="revoked" /> : <Status s="valid" />}</td>
                <td className="row"><button className="btn xs ghost" onClick={() => downloadCertificate(c)}>PDF</button><a className="btn xs ghost" href={`/verify/${c.code}`} target="_blank" rel="noreferrer">Verify</a>{!c.revoked && <button className="btn xs danger" onClick={() => revoke(c)}>Revoke</button>}</td></tr>)}
            </tbody></table></div>)}
        </div>
      );
    }}</Loadable>
  );
}

/* ---------------- Hacker profiles ---------------- */
const LINK_KEYS = ['website', 'github', 'linkedin', 'twitter', 'hackerone', 'tryhackme'];
function HackerForm({ h, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ ...h, highlights: [...(h.highlights || []), '', '', ''].slice(0, 3), links: { ...(h.links || {}) } });
  const [up, setUp] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const upload = async (file) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type) || file.size > 3 * 1024 * 1024) return toast('Use a PNG, JPG or WebP image under 3 MB', 'bad');
    setUp(true);
    try {
      const path = `hackers/${Date.now()}-${safeName(file.name)}`;
      const { error } = await sb.storage.from('public-assets').upload(path, file, { contentType: file.type });
      if (error) throw error;
      setF((x) => ({ ...x, photo_url: `${SUPABASE_URL}/storage/v1/object/public/public-assets/${path}` }));
    } catch (e) { toast(e.message, 'bad'); }
    setUp(false);
  };
  const save = async () => {
    if (!f.display_name?.trim()) return toast('Name is required', 'bad');
    const links = {};
    for (const k of LINK_KEYS) { const v = (f.links[k] || '').trim(); if (v) { if (!isUrl(v)) return toast(`${k} must be a full https link`, 'bad'); links[k] = v; } }
    const row = { display_name: f.display_name.trim(), handle: f.handle?.trim() || null, headline: f.headline?.trim() || null, highlights: f.highlights.map((x) => x.trim()).filter(Boolean).slice(0, 3), photo_url: f.photo_url || null, links, visibility: f.visibility, approved: !!f.approved, position: Number(f.position) || 0 };
    try { if (h.id) await q(sb.from('hacker_profiles').update(row).eq('id', h.id)); else await q(sb.from('hacker_profiles').insert(row)); toast('Saved'); onSaved(); onClose(); }
    catch (e) { toast(e.message, 'bad'); }
  };
  return (
    <Modal open onClose={onClose} title={h.id ? 'Edit hacker profile' : 'New hacker profile'} wide>
      <p className="mini">Only add real people who agreed to be listed. A profile appears on the public Hackers page only when it is both <b>approved</b> and <b>public</b>.</p>
      <div className="row"><Field label="Display name" id="h1"><input id="h1" value={f.display_name || ''} onChange={set('display_name')} /></Field><Field label="Handle" id="h2"><input id="h2" value={f.handle || ''} onChange={set('handle')} placeholder="@handle" /></Field><Field label="Order" id="h3"><input id="h3" type="number" value={f.position || 0} onChange={set('position')} style={{ maxWidth: 90 }} /></Field></div>
      <Field label="Headline" id="h4"><input id="h4" value={f.headline || ''} onChange={set('headline')} placeholder="e.g. Web security researcher" /></Field>
      <Field label="Highlights (up to 3)" id="h5">{f.highlights.map((x, i) => <input key={i} id={i === 0 ? 'h5' : undefined} className="mb" value={x} placeholder={`Highlight ${i + 1}`} onChange={(e) => { const hl = [...f.highlights]; hl[i] = e.target.value; setF({ ...f, highlights: hl }); }} />)}</Field>
      <div className="row">{f.photo_url && <img src={f.photo_url} alt="" style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover' }} />}<label className="btn ghost sm" style={{ cursor: 'pointer' }}>{up ? 'Uploading…' : 'Upload photo'}<input type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => upload(e.target.files[0])} /></label>{f.photo_url && <button className="btn xs ghost" onClick={() => setF({ ...f, photo_url: null })}>Remove photo</button>}</div>
      <div className="row mt">{LINK_KEYS.map((k) => <Field key={k} label={k} id={'lk' + k}><input id={'lk' + k} value={f.links[k] || ''} onChange={(e) => setF({ ...f, links: { ...f.links, [k]: e.target.value } })} placeholder="https://" /></Field>)}</div>
      <div className="row"><Field label="Visibility" id="h6"><select id="h6" value={f.visibility} onChange={set('visibility')}><option value="private">Private</option><option value="public">Public</option></select></Field>
        <label className="check"><input type="checkbox" checked={!!f.approved} onChange={set('approved')} /> Approved by admin</label></div>
      <button className="btn sm" onClick={save}>Save profile</button>
    </Modal>
  );
}

export function HackersAdmin() {
  const toast = useToast();
  const st = useLoad(() => q(sb.from('hacker_profiles').select('*').order('position').order('created_at')), []);
  const [edit, setEdit] = useState(null);
  const toggle = async (h, patch) => { try { await q(sb.from('hacker_profiles').update(patch).eq('id', h.id)); st.reload(); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <Loadable state={st}>{(rows) => (
      <div className="stack">
        <div className="row between"><div className="ptitle">Hacker profiles</div><button className="btn sm" onClick={() => setEdit({ visibility: 'private', approved: false, highlights: [], links: {} })}>+ Add profile</button></div>
        {rows.length === 0 ? <Empty title="No profiles yet">The public Hackers page shows an empty state until you add and approve real profiles.</Empty> : (
          <div className="table-wrap"><table><thead><tr><th>Name</th><th>Headline</th><th>Approved</th><th>Visibility</th><th>Live?</th><th /></tr></thead><tbody>
            {rows.map((h) => <tr key={h.id}><td>{h.display_name}<div className="mini">{h.handle}</div></td><td className="mini">{h.headline}</td>
              <td><button className="btn xs ghost" onClick={() => toggle(h, { approved: !h.approved })}>{h.approved ? 'Yes · revoke' : 'No · approve'}</button></td>
              <td><button className="btn xs ghost" onClick={() => toggle(h, { visibility: h.visibility === 'public' ? 'private' : 'public' })}>{h.visibility}</button></td>
              <td>{h.approved && h.visibility === 'public' ? <Status s="live" /> : <Status s="hidden" />}</td>
              <td className="row"><button className="btn xs" onClick={() => setEdit(h)}>Edit</button><button className="btn xs danger" onClick={async () => { if (!confirm(`Delete ${h.display_name}?`)) return; try { await q(sb.from('hacker_profiles').delete().eq('id', h.id)); st.reload(); } catch (e) { toast(e.message, 'bad'); } }}>Delete</button></td></tr>)}
          </tbody></table></div>)}
        {edit && <HackerForm h={edit} onClose={() => setEdit(null)} onSaved={st.reload} />}
      </div>
    )}</Loadable>
  );
}
