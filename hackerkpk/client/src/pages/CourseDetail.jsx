import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, loadScript, pkr, useConfig } from '../api';
import { useAuth } from '../auth';

function PayPalButtons({ course, onPaid, onError }) {
  const cfg = useConfig();
  const box = useRef(null);
  useEffect(() => {
    if (!cfg?.paypal?.enabled) return;
    let dead = false;
    loadScript(`https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(cfg.paypal.clientId)}&currency=USD&intent=capture`)
      .then(() => {
        if (dead || !box.current || !window.paypal) return;
        box.current.innerHTML = '';
        window.paypal.Buttons({
          style: { layout: 'vertical', shape: 'pill', label: 'pay' },
          createOrder: async () => (await api('/payments/paypal/create-order', { method: 'POST', body: { courseId: course._id } })).id,
          onApprove: async (data) => {
            try { await api('/payments/paypal/capture', { method: 'POST', body: { orderId: data.orderID } }); onPaid(); }
            catch (e) { onError(e.message); }
          },
          onError: () => onError('PayPal had a problem. Please try again.'),
        }).render(box.current);
      })
      .catch(() => onError('Could not load PayPal.'));
    return () => { dead = true; };
  }, [cfg, course._id]); // eslint-disable-line
  if (!cfg) return null;
  if (!cfg.paypal?.enabled) return <div className="sticker"><span>PayPal</span><em>SETTING UP</em></div>;
  return (
    <>
      <div className="paypal-box" ref={box} />
      <p className="mini">≈ ${(course.pricePKR / (cfg.pkrPerUsd || 280)).toFixed(2)} USD. PayPal charges in US dollars.</p>
    </>
  );
}

function ManualPay({ course, cfg, onDone }) {
  const [open, setOpen] = useState('');
  const [f, setF] = useState({ txnId: '', senderNumber: '' });
  const [msg, setMsg] = useState({ ok: '', err: '' });
  const [busy, setBusy] = useState(false);
  const methods = [
    ['jazzcash', 'JazzCash', cfg.manual?.jazzcash, (m) => `${m.number}${m.name ? ' · ' + m.name : ''}`],
    ['easypaisa', 'Easypaisa', cfg.manual?.easypaisa, (m) => `${m.number}${m.name ? ' · ' + m.name : ''}`],
    ['bank', 'Bank transfer', cfg.manual?.bank, (m) => m],
  ];
  const submit = async (method) => {
    setBusy(true); setMsg({ ok: '', err: '' });
    try { await api('/payments/manual', { method: 'POST', body: { courseId: course._id, method, ...f } }); setMsg({ ok: 'Received! We will verify your payment and unlock the training, usually within a few hours.', err: '' }); setF({ txnId: '', senderNumber: '' }); onDone?.(); }
    catch (e) { setMsg({ ok: '', err: e.message }); }
    setBusy(false);
  };
  return methods.map(([id, label, data, show]) => !data
    ? <div className="sticker" key={id}><span>{label}</span><em>SETTING UP</em></div>
    : (
      <div className={'manual' + (open === id ? ' open' : '')} key={id}>
        <button type="button" className="manual-head" onClick={() => setOpen(open === id ? '' : id)}><span>{label}</span><b>{open === id ? '−' : '+'}</b></button>
        {open === id && (
          <div className="manual-body stack">
            <p className="mini">1. Send exactly <b>{pkr(course.pricePKR)}</b> to:</p>
            <p className="manual-num">{show(data)}</p>
            <p className="mini">2. Enter the transaction ID from your receipt:</p>
            <input placeholder="Transaction ID" value={f.txnId} onChange={(e) => setF({ ...f, txnId: e.target.value })} maxLength={60} />
            <input placeholder="Your sender number (optional)" value={f.senderNumber} onChange={(e) => setF({ ...f, senderNumber: e.target.value })} maxLength={30} />
            {msg.err && <p className="err">{msg.err}</p>}{msg.ok && <p className="okmsg">{msg.ok}</p>}
            <button type="button" className="btn sm" disabled={busy || f.txnId.trim().length < 4} onClick={() => submit(id)}>{busy ? 'Sending…' : 'I have paid'}</button>
          </div>)}
      </div>));
}

export default function CourseDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const cfg = useConfig();
  const [c, setC] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api(`/public/courses/${slug}`).then(setC).catch(() => setC(false)); }, [slug]);

  if (c === null) return <section className="block"><div className="container"><p className="sub">Loading…</p></div></section>;
  if (c === false) return <section className="block"><div className="container"><h1 className="title">Training not found</h1><Link to="/courses" className="btn ghost">Back to trainings</Link></div></section>;

  const stripeCheckout = async () => {
    setBusy(true); setErr('');
    try { const d = await api('/payments/checkout', { method: 'POST', body: { courseId: c._id } }); location.href = d.url; }
    catch (e) { setErr(e.message); setBusy(false); }
  };
  const hasSyllabus = c.modules?.some((m) => m.lessons?.length);

  return (
    <section className="block">
      <div className="container two">
        <div>
          <span className="pill">{c.level}</span>
          {c.trackTag && <span className="pill tag">{c.trackTag}</span>}
          {c.hasProjects && <span className="pill">Projects</span>}
          {c.hasInternship && <span className="pill">Internship</span>}
          <h1 className="title" style={{ marginTop: 12 }}>{c.title}</h1>
          {c.rankTitle && <p className="rank-title" style={{ marginTop: -4 }}>Certificate rank: {c.rankTitle}</p>}
          <p className="sub" style={{ marginTop: 12 }}>{c.description}</p>

          <h3 style={{ margin: '24px 0 12px' }}>Schedule</h3>
          {c.schedule ? <div className="mod"><p>{c.schedule}</p></div> : <div className="soon-box">Schedule coming soon.</div>}

          <h3 style={{ margin: '24px 0 12px' }}>Syllabus / index</h3>
          {hasSyllabus ? c.modules.map((m, i) => (
            <div className="mod" key={i}><h4>{m.title}</h4><div className="chips"><span className="pill">Lesson</span><span className="pill">Lab</span><span className="pill">Quiz</span></div></div>
          )) : <div className="soon-box">Syllabus coming soon.</div>}
          {hasSyllabus && <p className="mini" style={{ marginTop: 10 }}>Course content (videos and notes): coming soon.</p>}

          {c.hasProjects && (
            <>
              <h3 style={{ margin: '24px 0 12px' }}>Projects (unlock after the training)</h3>
              {c.projects?.length ? c.projects.map((p) => <div className="mod" key={p.title}><h4>{p.title}</h4><p className="mini">{p.brief}</p></div>) : <div className="soon-box">Projects coming soon.</div>}
            </>
          )}
          {c.hasInternship && <div className="mod" style={{ marginTop: 12 }}><h4>Internship: {c.internshipTrack || 'Red Team Intern'}</h4><p className="mini">Opens after all projects are approved. Includes an internship certificate.</p></div>}
          <h3 style={{ margin: '24px 0 12px' }}>Hackers</h3>
          {c.instructorIds?.length > 0
            ? <div className="grid">{c.instructorIds.map((h) => <div className="card" key={h._id}>{h.photo && <img className="mini-photo" src={h.photo} alt="" />}<h3>{h.name}</h3><p>{h.bio}</p></div>)}</div>
            : <div className="under-work"><b>Hacker profiles are under work</b>Mentors who give permission will be featured here.</div>}
        </div>

        <aside className="card">
          <div className="price" style={{ fontSize: '1.9rem', marginTop: 0 }}>{pkr(c.pricePKR)}</div>
          <p>One-time payment. Certificate included.</p>
          {err && <p className="err">{err}</p>}
          {user ? (
            <div className="pay">
              <PayPalButtons course={c} onPaid={() => nav('/dashboard?paid=1')} onError={setErr} />
              {cfg?.stripe
                ? <button className="btn ghost" onClick={stripeCheckout} disabled={busy}>{busy ? 'Opening…' : 'Pay by card (Stripe)'}</button>
                : <div className="sticker"><span>Card (Stripe)</span><em>SETTING UP</em></div>}
              {cfg && <ManualPay course={c} cfg={cfg} />}
            </div>
          ) : (
            <div className="pay">
              <Link to="/register" className="btn">Create account to enroll</Link>
              <Link to="/login" className="btn ghost">I already have an account</Link>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
