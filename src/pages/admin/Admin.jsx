import { useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { sb, q, rpc, signedUrl } from '../../lib/supabase';
import { clearSettingsCache, getTrainings, paypalStatus } from '../../lib/data';
import { useLoad, pkr, bytes, dateTime, date, lvl } from '../../lib/util';
import { Loadable, Status, Empty, ErrorBox, Field, Modal, Pager, useToast, Progress } from '../../components/ui';
import Content from './Content';
import { ProjectsAdmin, Internships, CertificatesAdmin, HackersAdmin } from './Review';

const FREE_DB = 500 * 1024 * 1024, FREE_STORAGE = 1024 * 1024 * 1024;

function Overview() {
  const st = useLoad(() => Promise.all([rpc('admin_stats'), paypalStatus()]), []);
  return (
    <Loadable state={st} label="Loading analytics">{([s, pp]) => (
      <div className="stack">
        <div className="row between"><div className="ptitle">Dashboard</div><button className="btn ghost sm" onClick={st.reload}>Refresh</button></div>
        <div className="stats">
          {[['Registered students', s.students], ['Verified accounts', s.verified], ['Google sign-ins', s.google], ['New (7 days)', s.new_7d], ['Active enrollments', s.active_enrollments], ['Completed trainings', s.completed_enrollments],
            ['Successful payments', s.payments_completed], ['Pending payments', s.payments_pending], ['Failed / cancelled', s.payments_failed], ['Revenue (PKR list price)', pkr(s.revenue_pkr)],
            ['Pending reviews', s.submissions_pending], ['Total submissions', s.submissions_total], ['Certificates issued', s.certificates], ['Open internships', s.internships_open], ['New messages', s.messages_new]]
            .map(([l, v]) => <div key={l} className="card stat"><b>{v}</b><span>{l}</span></div>)}
        </div>
        {Object.keys(s.revenue).length > 0 && <p className="mini">Revenue received: {Object.entries(s.revenue).map(([c, v]) => `${c} ${Number(v).toFixed(2)}`).join(' · ')}</p>}
        <div className="grid">
          <div className="card flat"><h3>Database</h3><p className="mono">{bytes(s.database_bytes)} of {bytes(FREE_DB)}</p><Progress value={s.database_bytes} total={FREE_DB} /><p className="mini">Limit shown is the Supabase Free plan (500 MB). Pro plan includes 8 GB.</p></div>
          <div className="card flat"><h3>File storage</h3><p className="mono">{bytes(s.storage_bytes)} of {bytes(FREE_STORAGE)}</p><Progress value={s.storage_bytes} total={FREE_STORAGE} /><p className="mini">{Object.entries(s.storage_by_bucket).map(([b, v]) => `${b}: ${bytes(v)}`).join(' · ') || 'No files yet'}. Free plan: 1 GB. Keep videos on YouTube (unlisted), Vimeo or Google Drive.</p></div>
          <div className="card flat"><h3>Payments</h3><p>PayPal: {pp.configured ? <Status s="active" /> : <Status s="pending" />} {pp.configured ? `(${pp.mode} mode)` : 'credentials not set'}</p><p className="mini mt">JazzCash and Easypaisa: Coming Soon.</p></div>
        </div>
        <div className="card flat"><h3>Enrollments by training</h3>
          <table><thead><tr><th>Training</th><th>Active</th><th>Completed</th></tr></thead><tbody>{(s.by_training || []).map((t) => <tr key={t.level}><td>{lvl(t.level)} · {t.title}</td><td>{t.active}</td><td>{t.completed}</td></tr>)}</tbody></table>
        </div>
        <div className="card flat"><h3>Recent activity</h3>
          {s.recent.length === 0 ? <p className="mini">No activity yet.</p> : <table><tbody>{s.recent.map((r, i) => <tr key={i}><td className="mini">{dateTime(r.created_at)}</td><td>{r.actor || 'system'}</td><td>{r.action} · {r.entity}</td></tr>)}</tbody></table>}
        </div>
      </div>
    )}</Loadable>
  );
}

function StudentDetail({ id, trainings, onClose, onChanged }) {
  const toast = useToast();
  const st = useLoad(() => (id ? rpc('admin_student_detail', { p_user: id }) : null), [id]);
  const [tid, setTid] = useState(''), [msg, setMsg] = useState({ title: '', body: '' });
  return (
    <Modal open={!!id} onClose={onClose} title="Student" wide>
      <Loadable state={st}>{(d) => d && (
        <div className="stack">
          <div className="row"><b style={{ fontSize: '1.2rem' }}>{d.profile.full_name}</b><span className="mini">{d.profile.email} · {d.profile.city || '—'} · {d.profile.phone || '—'} · XP {d.profile.xp}</span></div>
          <h4>Enrollments & progress</h4>
          {d.progress.length === 0 ? <p className="mini">Not enrolled.</p> : <table><thead><tr><th>Training</th><th>Status</th><th>Lessons</th><th>Quizzes</th><th>Projects</th></tr></thead><tbody>
            {d.progress.map((p) => <tr key={p.training_id}><td>{p.training}</td><td><Status s={p.status} /></td><td>{p.progress.lessons_done}/{p.progress.lessons_total}</td><td>{p.progress.quizzes_passed}/{p.progress.quizzes_total}</td><td>{p.progress.projects_approved}/{p.progress.projects_required}</td></tr>)}</tbody></table>}
          <div className="row">
            <select value={tid} onChange={(e) => setTid(e.target.value)} aria-label="Training"><option value="">Manual enrollment…</option>{trainings.map((t) => <option key={t.id} value={t.id}>{lvl(t.level)} {t.title}</option>)}</select>
            <button className="btn sm" disabled={!tid} onClick={async () => { if (!confirm('Enroll this student without a PayPal payment?')) return; try { await rpc('admin_enroll', { p_user: id, p_training: tid, p_note: 'manual from admin portal' }); toast('Enrolled'); st.reload(); onChanged(); } catch (e) { toast(e.message, 'bad'); } }}>Enroll</button>
          </div>
          <h4>Payments</h4>
          {d.payments.length === 0 ? <p className="mini">None.</p> : <table><tbody>{d.payments.map((p) => <tr key={p.id}><td>{dateTime(p.created_at)}</td><td>{p.currency} {p.amount}</td><td><Status s={p.status} /></td><td className="mono mini">{p.provider_capture_id || p.provider_order_id}</td></tr>)}</tbody></table>}
          <h4>Certificates</h4>
          {d.certificates.length === 0 ? <p className="mini">None.</p> : d.certificates.map((c) => <div key={c.id} className="mono mini">{c.code} · {c.rank_title} {c.revoked && '(revoked)'}</div>)}
          <h4>Send notification</h4>
          <div className="row"><input placeholder="Title" value={msg.title} onChange={(e) => setMsg({ ...msg, title: e.target.value })} /><input placeholder="Message" value={msg.body} onChange={(e) => setMsg({ ...msg, body: e.target.value })} />
            <button className="btn sm" disabled={!msg.title} onClick={async () => { try { await rpc('admin_notify', { p_user: id, p_title: msg.title, p_body: msg.body, p_link: null }); toast('Sent'); setMsg({ title: '', body: '' }); } catch (e) { toast(e.message, 'bad'); } }}>Send</button></div>
        </div>
      )}</Loadable>
    </Modal>
  );
}

function Students() {
  const [search, setSearch] = useState(''), [term, setTerm] = useState(''), [page, setPage] = useState(0), [open, setOpen] = useState(null);
  const size = 25;
  const st = useLoad(() => Promise.all([rpc('admin_students', { p_search: term || null, p_limit: size, p_offset: page * size }), getTrainings()]), [term, page]);
  return (
    <div className="stack">
      <div className="ptitle">Students</div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); setPage(0); setTerm(search.trim()); }}><input placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} /><button className="btn sm">Search</button></form>
      <Loadable state={st}>{([d, trainings]) => (
        <>
          {d.rows.length === 0 ? <Empty title="No students found" /> : (
            <div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Login</th><th>Trainings</th><th>XP</th><th>Joined</th><th /></tr></thead><tbody>
              {d.rows.map((s) => <tr key={s.id}><td>{s.full_name}{s.is_admin && <span className="pill" style={{ marginLeft: 6 }}>admin</span>}</td><td>{s.email}<div className="mini">{s.verified ? 'verified' : 'unverified'}</div></td><td className="mini">{s.providers}</td>
                <td>{s.enrollments.map((e) => <div key={e.id} className="mini">{lvl(e.level)} <Status s={e.status} /></div>)}</td><td className="mono">{s.xp}</td><td className="mini">{date(s.created_at)}</td>
                <td><button className="btn xs ghost" onClick={() => setOpen(s.id)}>Manage</button></td></tr>)}
            </tbody></table></div>
          )}
          <Pager page={page} total={d.total} size={size} onPage={setPage} />
          <StudentDetail id={open} trainings={trainings} onClose={() => setOpen(null)} onChanged={st.reload} />
        </>
      )}</Loadable>
    </div>
  );
}

function WalletActions({ p, onDone }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const proof = async () => { try { window.open(await signedUrl('submissions', p.proof_path, 120), '_blank', 'noopener'); } catch (e) { toast(e.message, 'bad'); } };
  const act = async (approve) => {
    let note = '';
    if (approve) { if (!confirm(`Confirm that PKR ${p.amount_pkr} with TID ${p.txn_ref} arrived in your ${p.provider} account? This unlocks the training.`)) return; }
    else { note = prompt('Reason shown to the student (e.g. amount not received, wrong TID):') || ''; if (!note.trim()) return; }
    setBusy(true);
    try { await rpc('admin_review_wallet_payment', { p_payment: p.id, p_approve: approve, p_note: note }); toast(approve ? 'Approved, training unlocked' : 'Rejected, student notified'); onDone(); } catch (e) { toast(e.message, 'bad'); }
    setBusy(false);
  };
  return <div className="row">{p.proof_path && <button className="btn xs ghost" onClick={proof}>Screenshot</button>}<button className="btn xs" disabled={busy} onClick={() => act(true)}>Approve</button><button className="btn xs danger" disabled={busy} onClick={() => act(false)}>Reject</button></div>;
}

function AffiliatePayouts() {
  const toast = useToast();
  const st = useLoad(async () => rpc('admin_affiliate_overview'), []);
  const pay = async (r) => { if (!confirm(`Mark PKR ${r.pending_pkr} as paid to ${r.email}? Send the money first.`)) return; try { await rpc('admin_mark_affiliate_paid', { p_user: r.user_id }); toast('Marked as paid'); st.reload(); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <div className="stack">
      <div className="ptitle">Affiliate payouts</div>
      <Loadable state={st}>{(rows) => rows.length === 0 ? <Empty title="No affiliates yet" /> : (
        <div className="table-wrap"><table><thead><tr><th>Affiliate</th><th>Code</th><th>Friends</th><th>Pending</th><th>Paid</th><th /></tr></thead><tbody>
          {rows.map((r) => <tr key={r.user_id}><td>{r.name}<div className="mini">{r.email}</div></td><td className="mono">{r.code}</td><td>{r.referred}</td><td>{pkr(r.pending_pkr)}</td><td>{pkr(r.paid_pkr)}</td><td>{Number(r.pending_pkr) > 0 && <button className="btn xs" onClick={() => pay(r)}>Mark paid</button>}</td></tr>)}
        </tbody></table></div>
      )}</Loadable>
    </div>
  );
}

function Payments() {
  const toast = useToast();
  const [status, setStatus] = useState(''), [page, setPage] = useState(0); const size = 30;
  const st = useLoad(async () => {
    let qy = sb.from('payments').select('id, user_id, provider, status, amount_pkr, amount, currency, provider_order_id, provider_capture_id, payer_email, failure_reason, created_at, txn_ref, sender_phone, proof_path, review_note, trainings(title, level)', { count: 'exact' }).order('created_at', { ascending: false }).range(page * size, page * size + size - 1);
    if (status) qy = qy.eq('status', status);
    const { data, count, error } = await qy; if (error) throw error;
    const ids = [...new Set(data.map((p) => p.user_id))];
    const profs = ids.length ? await q(sb.from('profiles').select('id, full_name, email').in('id', ids)) : [];
    return { rows: data, count, who: Object.fromEntries(profs.map((p) => [p.id, p])) };
  }, [status, page]);
  const mark = async (p, s) => { const note = prompt(`Reason for marking ${s}:`); if (note === null) return; try { await rpc('admin_set_payment_status', { p_payment: p.id, p_status: s, p_note: note }); toast('Updated'); st.reload(); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <div className="stack">
      <div className="ptitle">Payments</div>
      <p className="mini">Completed status only comes from a verified PayPal capture. To issue a refund, refund in your PayPal dashboard first, then mark it refunded here (this revokes the enrollment). The PayPal webhook does this automatically when configured.</p>
      <div className="tabs">{['', 'completed', 'pending', 'created', 'failed', 'cancelled', 'refunded'].map((s) => <button key={s} className={status === s ? 'on' : ''} onClick={() => { setStatus(s); setPage(0); }}>{s || 'All'}</button>)}</div>
      <AffiliatePayouts />
      <Loadable state={st}>{(d) => d.rows.length === 0 ? <Empty title="No payments" /> : (
        <>
          <div className="table-wrap"><table><thead><tr><th>Date</th><th>Student</th><th>Training</th><th>Amount</th><th>Status</th><th>Payment IDs</th><th /></tr></thead><tbody>
            {d.rows.map((p) => <tr key={p.id}><td className="mini">{dateTime(p.created_at)}</td><td>{d.who[p.user_id]?.full_name}<div className="mini">{d.who[p.user_id]?.email}</div></td><td>{lvl(p.trainings.level)} {p.trainings.title}</td>
              <td className="mono">{p.currency} {p.amount}<div className="mini">{pkr(p.amount_pkr)}</div></td><td><Status s={p.status} />{p.failure_reason && <div className="mini">{p.failure_reason}</div>}</td>
              <td className="mono mini">{p.provider}<br />{p.txn_ref ? <>TID {p.txn_ref}<br />from {p.sender_phone}</> : <>{p.provider_order_id}<br />{p.provider_capture_id}</>}</td>
              <td>{p.status === 'pending' && p.txn_ref && <WalletActions p={p} onDone={st.reload} />}{p.status === 'completed' && <button className="btn xs danger" onClick={() => mark(p, 'refunded')}>Refunded</button>}{['created', 'pending'].includes(p.status) && <button className="btn xs ghost" onClick={() => mark(p, 'cancelled')}>Cancel</button>}</td></tr>)}
          </tbody></table></div>
          <Pager page={page} total={d.count} size={size} onPage={setPage} />
        </>
      )}</Loadable>
    </div>
  );
}

function Enrollments() {
  const toast = useToast();
  const [page, setPage] = useState(0); const size = 30;
  const st = useLoad(async () => {
    const { data, count, error } = await sb.from('enrollments').select('*, trainings(title, level)', { count: 'exact' }).order('enrolled_at', { ascending: false }).range(page * size, page * size + size - 1);
    if (error) throw error;
    const ids = [...new Set(data.map((e) => e.user_id))];
    const profs = ids.length ? await q(sb.from('profiles').select('id, full_name, email').in('id', ids)) : [];
    return { rows: data, count, who: Object.fromEntries(profs.map((p) => [p.id, p])) };
  }, [page]);
  const set = async (e, s) => { if (!confirm(`Set enrollment to ${s}?`)) return; try { await rpc('admin_set_enrollment_status', { p_enrollment: e.id, p_status: s }); toast('Updated'); st.reload(); } catch (x) { toast(x.message, 'bad'); } };
  return (
    <div className="stack"><div className="ptitle">Enrollments</div>
      <Loadable state={st}>{(d) => d.rows.length === 0 ? <Empty title="No enrollments yet" /> : (
        <>
          <div className="table-wrap"><table><thead><tr><th>Student</th><th>Training</th><th>Source</th><th>Status</th><th>Enrolled</th><th>Completed</th><th /></tr></thead><tbody>
            {d.rows.map((e) => <tr key={e.id}><td>{d.who[e.user_id]?.full_name}<div className="mini">{d.who[e.user_id]?.email}</div></td><td>{lvl(e.trainings.level)} {e.trainings.title}</td><td>{e.source}</td><td><Status s={e.status} /></td><td className="mini">{date(e.enrolled_at)}</td><td className="mini">{date(e.completed_at)}</td>
              <td className="row">{e.status !== 'revoked' ? <button className="btn xs danger" onClick={() => set(e, 'revoked')}>Revoke</button> : <button className="btn xs ghost" onClick={() => set(e, 'active')}>Restore</button>}</td></tr>)}
          </tbody></table></div>
          <Pager page={page} total={d.count} size={size} onPage={setPage} />
        </>
      )}</Loadable>
    </div>
  );
}

function Messages() {
  const toast = useToast();
  const [page, setPage] = useState(0); const size = 20;
  const st = useLoad(async () => { const { data, count, error } = await sb.from('contact_messages').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(page * size, page * size + size - 1); if (error) throw error; return { rows: data, count }; }, [page]);
  const set = async (m, s) => { try { await q(sb.from('contact_messages').update({ status: s }).eq('id', m.id)); st.reload(); } catch (e) { toast(e.message, 'bad'); } };
  return (
    <div className="stack"><div className="ptitle">Contact messages</div>
      <Loadable state={st}>{(d) => d.rows.length === 0 ? <Empty title="No messages yet" /> : (
        <>{d.rows.map((m) => (
          <div key={m.id} className="card flat">
            <div className="row between"><b>{m.subject || '(no subject)'}</b><Status s={m.status} /></div>
            <p className="mini">{m.name} · {m.email} · {dateTime(m.created_at)}</p>
            <p className="notes mt">{m.message}</p>
            <div className="row mt">
              <a className="btn xs" href={`mailto:${m.email}?subject=${encodeURIComponent('Re: ' + (m.subject || 'Your message to HACKER KPK'))}`} onClick={() => set(m, 'replied')}>Reply by email</a>
              {m.status === 'new' && <button className="btn xs ghost" onClick={() => set(m, 'read')}>Mark read</button>}
              <button className="btn xs ghost" onClick={() => set(m, 'archived')}>Archive</button>
            </div>
          </div>
        ))}<Pager page={page} total={d.count} size={size} onPage={setPage} /></>
      )}</Loadable>
    </div>
  );
}

function Announcements() {
  const toast = useToast();
  const st = useLoad(() => q(sb.from('announcements').select('*').order('created_at', { ascending: false })), []);
  const [f, setF] = useState({ title: '', body: '', notify: true });
  const add = async (e) => {
    e.preventDefault();
    if (!f.title.trim() || !f.body.trim()) return;
    try {
      await q(sb.from('announcements').insert({ title: f.title.trim(), body: f.body.trim() }));
      if (f.notify) await rpc('admin_notify', { p_user: null, p_title: f.title.trim(), p_body: f.body.trim().slice(0, 300), p_link: '/portal' });
      toast('Announcement published'); setF({ title: '', body: '', notify: true }); st.reload();
    } catch (x) { toast(x.message, 'bad'); }
  };
  return (
    <div className="stack"><div className="ptitle">Announcements</div>
      <form className="card flat" onSubmit={add}>
        <Field label="Title" id="an-t"><input id="an-t" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={140} /></Field>
        <Field label="Message" id="an-b"><textarea id="an-b" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
        <label className="check mb"><input type="checkbox" checked={f.notify} onChange={(e) => setF({ ...f, notify: e.target.checked })} /> Also send as a notification to every student</label>
        <button className="btn sm">Publish</button>
      </form>
      <Loadable state={st}>{(list) => list.map((a) => (
        <div key={a.id} className="card flat"><div className="row between"><b>{a.title}</b><span className="mini">{dateTime(a.created_at)}</span></div><p className="notes mt">{a.body}</p>
          <div className="row mt"><button className="btn xs ghost" onClick={async () => { await q(sb.from('announcements').update({ published: !a.published }).eq('id', a.id)); st.reload(); }}>{a.published ? 'Unpublish' : 'Publish'}</button>
            <button className="btn xs danger" onClick={async () => { if (confirm('Delete?')) { await q(sb.from('announcements').delete().eq('id', a.id)); st.reload(); } }}>Delete</button></div></div>
      ))}</Loadable>
    </div>
  );
}

function Settings() {
  const toast = useToast();
  const st = useLoad(() => q(sb.from('website_settings').select('*').order('key')), []);
  const [vals, setVals] = useState({});
  const save = async (key, value) => {
    try { await q(sb.from('website_settings').upsert({ key, value, is_public: true, updated_at: new Date().toISOString() })); clearSettingsCache(); toast('Saved'); st.reload(); }
    catch (e) { toast(e.message, 'bad'); }
  };
  return (
    <Loadable state={st}>{(rows) => {
      const get = (k) => rows.find((r) => r.key === k)?.value;
      const v = (k, d) => (vals[k] !== undefined ? vals[k] : d);
      const contact = get('contact') || {}, social = get('social') || {};
      return (
        <div className="stack" style={{ maxWidth: 680 }}>
          <div className="ptitle">Website settings</div>
          <div className="card flat">
            <h3>PayPal exchange rate</h3>
            <p className="mini">PKR prices are converted to USD for PayPal: USD = PKR price ÷ rate (rounded up to the cent). Shown to students before checkout.</p>
            <div className="row mt"><Field label="PKR per 1 USD" id="rate"><input id="rate" type="number" min="100" max="1000" step="0.01" value={v('rate', get('pkr_per_usd') ?? '')} onChange={(e) => setVals({ ...vals, rate: e.target.value })} /></Field>
              <button className="btn sm" onClick={() => { const n = Number(v('rate', get('pkr_per_usd'))); if (!(n > 100 && n < 1000)) return toast('Enter a realistic rate', 'bad'); save('pkr_per_usd', n); }}>Save rate</button></div>
          </div>
          <div className="card flat">
            <h3>Contact details</h3>
            <Field label="Public email" id="ce"><input id="ce" value={v('cemail', contact.email || '')} onChange={(e) => setVals({ ...vals, cemail: e.target.value })} /></Field>
            <Field label="Location" id="cl"><input id="cl" value={v('cloc', contact.location || '')} onChange={(e) => setVals({ ...vals, cloc: e.target.value })} /></Field>
            <button className="btn sm" onClick={() => save('contact', { email: v('cemail', contact.email || '').trim(), location: v('cloc', contact.location || '').trim() })}>Save contact</button>
          </div>
          <div className="card flat">
            <h3>Social links</h3>
            {['facebook', 'instagram', 'youtube', 'linkedin', 'whatsapp'].map((k) => <Field key={k} label={k} id={'so-' + k}><input id={'so-' + k} placeholder="https://" value={v('s_' + k, social[k] || '')} onChange={(e) => setVals({ ...vals, ['s_' + k]: e.target.value })} /></Field>)}
            <button className="btn sm" onClick={() => save('social', Object.fromEntries(['facebook', 'instagram', 'youtube', 'linkedin', 'whatsapp'].map((k) => [k, v('s_' + k, social[k] || '').trim()]).filter(([, x]) => /^https:\/\//.test(x))))}>Save social links</button>
          </div>
          <div className="card flat">
            <h3>JazzCash and Easypaisa accounts</h3>
            <p className="mini">Students send money here and submit the transaction ID; you approve it on the Payments page. Turn a method off to show "Coming soon".</p>
            {['jazzcash', 'easypaisa'].map((id) => { const w = (get('wallets') || {})[id] || {}; const k = (f) => `w_${id}_${f}`; return (
              <div key={id} className="mt"><b>{id === 'jazzcash' ? 'JazzCash' : 'Easypaisa'}</b>
                <div className="row"><Field label="Account title" id={k('n')}><input id={k('n')} value={v(k('n'), w.name || '')} onChange={(e) => setVals({ ...vals, [k('n')]: e.target.value })} /></Field>
                  <Field label="Mobile number" id={k('m')}><input id={k('m')} inputMode="tel" value={v(k('m'), w.number || '')} onChange={(e) => setVals({ ...vals, [k('m')]: e.target.value })} /></Field></div>
                <label className="check"><input type="checkbox" checked={v(k('e'), w.enabled !== false)} onChange={(e) => setVals({ ...vals, [k('e')]: e.target.checked })} /> Accept this method</label>
              </div>); })}
            <button className="btn sm mt" onClick={() => { const cur = get('wallets') || {}; const out = {}; for (const id of ['jazzcash', 'easypaisa']) { const w = cur[id] || {}; const num = String(v(`w_${id}_m`, w.number || '')).replace(/[^0-9]/g, ''); if (num && !/^03\d{9}$/.test(num)) return toast('Enter the number like 03295848605', 'bad'); out[id] = { enabled: !!v(`w_${id}_e`, w.enabled !== false), number: num, name: String(v(`w_${id}_n`, w.name || '')).trim() }; } save('wallets', out); }}>Save accounts</button>
          </div>
          <div className="card flat"><h3>Payment gateways</h3><p>PayPal credentials are stored as Supabase Edge Function secrets (never in the website code). For automatic JazzCash/Easypaisa checkout you need a business merchant account (not yet connected). Until then use the manual accounts above. Notes: merchant accounts are approved.</p></div>
        </div>
      );
    }}</Loadable>
  );
}

function Audit() {
  const [page, setPage] = useState(0); const size = 40;
  const st = useLoad(async () => { const { data, count, error } = await sb.from('audit_logs').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(page * size, page * size + size - 1); if (error) throw error; return { rows: data, count }; }, [page]);
  return (
    <div className="stack"><div className="ptitle">Audit log</div><p className="mini">Every change to roles, trainings, content, enrollments, payments, certificates and settings is recorded here.</p>
      <Loadable state={st}>{(d) => <><div className="table-wrap"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Entity</th><th>ID</th></tr></thead><tbody>
        {d.rows.map((r) => <tr key={r.id}><td className="mini">{dateTime(r.created_at)}</td><td className="mono mini">{r.actor_id ? r.actor_id.slice(0, 8) : 'system'}</td><td>{r.action}</td><td>{r.entity}</td><td className="mono mini">{r.entity_id?.slice(0, 12)}</td></tr>)}
      </tbody></table></div><Pager page={page} total={d.count} size={size} onPage={setPage} /></>}</Loadable>
    </div>
  );
}

const LINKS = [['', 'Dashboard'], ['students', 'Students'], ['content', 'Trainings & content'], ['enrollments', 'Enrollments'], ['payments', 'Payments'], ['projects', 'Projects'], ['internships', 'Internships'], ['certificates', 'Certificates'], ['hackers', 'Hacker profiles'], ['messages', 'Messages'], ['announcements', 'Announcements'], ['settings', 'Settings'], ['audit', 'Audit log']];

export default function Admin() {
  return (
    <div className="container portal">
      <nav className="side" aria-label="Hacker portal">
        <div className="side-title">HACKER PORTAL · ADMIN</div>
        {LINKS.map(([to, label]) => <NavLink key={to} to={'/admin' + (to ? '/' + to : '')} end>{label}</NavLink>)}
      </nav>
      <div>
        <Routes>
          <Route index element={<Overview />} />
          <Route path="students" element={<Students />} />
          <Route path="content/*" element={<Content />} />
          <Route path="enrollments" element={<Enrollments />} />
          <Route path="payments" element={<Payments />} />
          <Route path="projects" element={<ProjectsAdmin />} />
          <Route path="internships" element={<Internships />} />
          <Route path="certificates" element={<CertificatesAdmin />} />
          <Route path="hackers" element={<HackersAdmin />} />
          <Route path="messages" element={<Messages />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="settings" element={<Settings />} />
          <Route path="audit" element={<Audit />} />
        </Routes>
      </div>
    </div>
  );
}

export { ErrorBox };
