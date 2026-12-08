import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, loadScript, pkr, useConfig } from '../api';
import { useAuth } from '../auth';
import { IconCap, IconShield, IconTerminal, IconBolt, IconBug, IconKey, IconUsers } from '../components/Icons';

function PayPalButtons({ course, cfg, onPaid, onError }) {
  const box = useRef(null);
  useEffect(() => {
    if (!cfg.paypal?.enabled) return;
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
  if (!cfg.paypal?.enabled) return null;
  return (
    <>
      <div className="paypal-box" ref={box} />
      <p className="mini">PayPal and cards, charged in USD (about ${(course.pricePKR / (cfg.pkrPerUsd || 280)).toFixed(2)}).</p>
    </>
  );
}

// JazzCash / Easypaisa / bank transfer: pay, enter the transaction ID, an admin verifies and unlocks the training.
function ManualPay({ course, cfg }) {
  const [open, setOpen] = useState('');
  const [f, setF] = useState({ txnId: '', senderNumber: '' });
  const [msg, setMsg] = useState({ ok: '', err: '' });
  const [busy, setBusy] = useState(false);
  const m = cfg.manual || {};
  const methods = [
    ['jazzcash', 'JazzCash', m.jazzcash, (d) => `${d.number}${d.name ? ' · ' + d.name : ''}`],
    ['easypaisa', 'Easypaisa', m.easypaisa, (d) => `${d.number}${d.name ? ' · ' + d.name : ''}`],
    ['bank', 'Bank transfer', m.bank, (d) => d],
  ].filter((x) => x[2]);

  const submit = async (method) => {
    setBusy(true); setMsg({ ok: '', err: '' });
    try {
      await api('/payments/manual', { method: 'POST', body: { courseId: course._id, method, ...f } });
      setMsg({ ok: 'Received! We verify your payment and unlock the training, usually within a few hours.', err: '' }); setF({ txnId: '', senderNumber: '' });
    } catch (e) { setMsg({ ok: '', err: e.message }); }
    setBusy(false);
  };
  // No payment numbers added yet: the student can still ask for them and the admin sees it in Messages.
  const ask = async () => {
    setBusy(true); setMsg({ ok: '', err: '' });
    try {
      const me = await api('/auth/me');
      await api('/public/contact', { method: 'POST', body: { name: me.user.name, email: me.user.email, text: `I want to enroll in "${course.title}" (${pkr(course.pricePKR)}). Please send me the payment details.` } });
      setMsg({ ok: 'Request sent. We will email you the payment details.', err: '' });
    } catch (e) { setMsg({ ok: '', err: e.message }); }
    setBusy(false);
  };

  if (!methods.length) return (
    <div className="manual-body stack" style={{ padding: 0 }}>
      <p className="mini">Pay by JazzCash, Easypaisa or bank transfer. Request the payment details and we will send them to your email.</p>
      {msg.err && <p className="err">{msg.err}</p>}{msg.ok && <p className="okmsg">{msg.ok}</p>}
      <button className="btn ghost" disabled={busy} onClick={ask}>{busy ? 'Sending…' : 'Request payment details'}</button>
    </div>
  );
  return methods.map(([id, label, data, show]) => (
    <div className={'manual' + (open === id ? ' open' : '')} key={id}>
      <button type="button" className="manual-head" onClick={() => { setOpen(open === id ? '' : id); setMsg({ ok: '', err: '' }); }}><span>Pay with {label}</span><b>{open === id ? '−' : '+'}</b></button>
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

const ICONS = [IconTerminal, IconShield, IconBug, IconKey, IconBolt, IconCap];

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
  const lessons = c.modules?.reduce((n, m) => n + (m.lessons?.length || 0), 0) || 0;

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

          <div className="facts">
            <div><b>{c.modules?.length || 0}</b><span>modules</span></div>
            <div><b>{lessons}</b><span>lessons, labs and quizzes</span></div>
            <div><b>{c.hasProjects ? c.projects?.length || 0 : 0}</b><span>projects</span></div>
            <div><b>{c.hasInternship ? 1 : 0}</b><span>internship</span></div>
          </div>

          {c.outcomes?.length > 0 && (<>
            <h3 className="h3">What you will be able to do</h3>
            <div className="outcomes">{c.outcomes.map((o, i) => { const I = ICONS[i % ICONS.length]; return <div className="card outcome" key={o}><I /><p>{o}</p></div>; })}</div>
          </>)}

          {c.tools?.length > 0 && (<><h3 className="h3">Tools you will use</h3><div className="chips">{c.tools.map((t) => <span className="pill tag" key={t}>{t}</span>)}</div></>)}

          {(c.audience || c.requirements?.length > 0) && (<>
            <h3 className="h3">Who it is for</h3>
            {c.audience && <p className="sub" style={{ marginBottom: 10 }}>{c.audience}</p>}
            {c.requirements?.length > 0 && <ul className="checks">{c.requirements.map((r) => <li key={r}>{r}</li>)}</ul>}
          </>)}

          <h3 className="h3">Schedule</h3>
          <div className="mod"><p>{c.schedule || 'Self-paced. Start the day you enroll.'}</p></div>

          <h3 className="h3">Syllabus / index</h3>
          {c.modules?.map((m, i) => (
            <details className="mod module" key={i}>
              <summary><h4>{m.title}</h4><span className="chips"><span className="pill">Lesson</span><span className="pill">Lab</span><span className="pill">Quiz</span></span></summary>
              {m.summary && <p className="mini" style={{ margin: '10px 0 6px', color: '#d4d4d8' }}>{m.summary}</p>}
              {m.topics?.length > 0 && <ul className="checks">{m.topics.map((t) => <li key={t}>{t}</li>)}</ul>}
            </details>
          ))}

          {c.hasProjects && (<>
            <h3 className="h3">Projects (unlock after the training)</h3>
            {c.projects?.map((p) => <div className="mod" key={p.title}><h4>{p.title}</h4><p className="mini">{p.brief}</p></div>)}
          </>)}
          {c.hasInternship && <div className="mod" style={{ marginTop: 12 }}><h4>Internship: {c.internshipTrack || 'Red Team Intern'}</h4><p className="mini">Opens after all projects are approved. Supervised, with real tasks, and an internship certificate at the end.</p></div>}

          <h3 className="h3">Hackers</h3>
          {c.instructorIds?.length > 0
            ? <div className="grid">{c.instructorIds.map((h) => <div className="card" key={h._id}>{h.photo && <img className="mini-photo" src={h.photo} alt="" />}<h3>{h.name}</h3><p>{h.bio}</p></div>)}</div>
            : <div className="under-work"><IconUsers /><b>Featured Hackers</b>Are you a hacker and want to be featured here with your name and profile? <Link to="/contact" style={{ color: '#fff' }}>Contact us</Link>.</div>}
        </div>

        <aside className="card sticky">
          <div className="price" style={{ fontSize: '1.9rem', marginTop: 0 }}>{pkr(c.pricePKR)}</div>
          <p>One-time payment. Certificate included.</p>
          {err && <p className="err">{err}</p>}
          <div className="pay">
            {!user && <>
              <Link to="/register" className="btn">Create account to enroll</Link>
              <Link to="/login" className="btn ghost">I already have an account</Link>
            </>}
            <div className="mod stack">
              <b>Payment gateways are being prepared</b>
              <div className="row"><span>PayPal</span><span className="pill">COMING SOON</span></div>
              <div className="row"><span>Visa / Mastercard (Stripe)</span><span className="pill">COMING SOON</span></div>
              <div className="row"><span>JazzCash</span><span className="pill">COMING SOON</span></div>
              <div className="row"><span>Easypaisa</span><span className="pill">COMING SOON</span></div>
              <p className="mini">Enrollment and course access will open when secure payment processing is ready. No payment is collected yet.</p>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
