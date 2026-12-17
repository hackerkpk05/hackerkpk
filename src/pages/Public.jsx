import { useLang } from '../lib/i18n.jsx';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { sb, q, rpc } from '../lib/supabase';
import { getSettings } from '../lib/data';
import { useAuth } from '../lib/auth';
import { useLoad, date, isEmail, lvl } from '../lib/util';
import { Loadable, PageHead, ErrorBox, Empty, Field } from '../components/ui';
import { IconUsers, IconCert } from '../components/Icons';

export function ProjectsPublic() {
  const { user } = useAuth();
  const st = useLoad(() => q(sb.from('projects').select('id, title, brief, unlock_rule, trainings(title, level, track_name)').eq('published', true).order('position')), []);
  return (
    <>
      <PageHead kicker="PROJECTS" title="Real work, reviewed by real people" sub="Projects turn knowledge into experience. Every submission is reviewed by HACKER KPK and approval unlocks your next stage." />
      <section className="block" style={{ paddingTop: 20 }}>
        <div className="container">
          <div className="journey mb">
            {[['01', 'Unlock', 'Projects unlock with your Level 02 or Level 03 enrollment and milestones.'], ['02', 'Build', 'Work only on the assigned lab or authorized target in your scope.'], ['03', 'Submit', 'Upload your report or share a link from the Projects portal.'], ['04', 'Review', 'Admins approve, reject or request changes with feedback.']].map(([n, t, d]) => <div key={n} className="step"><b>{n}</b><h4>{t}</h4><p>{d}</p></div>)}
          </div>
          <Loadable state={st}>{(list) => (
            <div className="grid g3">{list.map((p) => (
              <div key={p.id} className="card tilt">
                <span className="pill">{lvl(p.trainings.level)} · {p.trainings.title}</span>
                <h3 className="mt">{p.title}</h3><p>{p.brief}</p>
                <p className="mini mt">{p.unlock_rule === 'training_completed' ? 'Unlocks after all lessons and quizzes.' : 'Available after enrollment.'}</p>
              </div>
            ))}</div>
          )}</Loadable>
          <div className="cta mt"><Link className="btn" to={user ? '/portal/projects' : '/login?next=/portal/projects'}>Open Projects Portal</Link></div>
          <p className="mini mt" style={{ textAlign: 'center' }}>All practical work must use authorized targets, isolated labs or explicitly permitted environments.</p>
        </div>
      </section>
    </>
  );
}

export function Hackers() {
  const st = useLoad(() => q(sb.from('hacker_profiles').select('id, display_name, handle, headline, highlights, photo_url, links').order('position')), []);
  return (
    <>
      <PageHead kicker="HACKERS" title="Featured Hackers" sub="Real people from the HACKER KPK community. Profiles appear only with their permission and after admin approval." />
      <section className="block" style={{ paddingTop: 20 }}>
        <div className="container">
          <Loadable state={st}>{(list) => list.length === 0 ? (
            <Empty icon={<IconUsers />} title="Featured profiles are coming soon">We only publish real, approved profiles. Check back soon.</Empty>
          ) : (
            <div className="grid g3">{list.map((h) => (
              <div key={h.id} className="card tilt hacker">
                {h.photo_url ? <img src={h.photo_url} alt={h.display_name} loading="lazy" /> : <div className="ph">{h.display_name[0]}</div>}
                <h3>{h.display_name}</h3>
                {h.handle && <div className="mono mini">@{h.handle}</div>}
                {h.headline && <p className="mt">{h.headline}</p>}
                {h.highlights?.length > 0 && <ul>{h.highlights.slice(0, 3).map((x) => <li key={x}>{x}</li>)}</ul>}
                <div className="chips mt" style={{ justifyContent: 'center' }}>
                  {Object.entries(h.links || {}).filter(([, v]) => /^https:\/\//.test(v)).map(([k, v]) => <a key={k} className="pill" href={v} target="_blank" rel="noopener noreferrer">{k}</a>)}
                </div>
              </div>
            ))}</div>
          )}</Loadable>
        </div>
      </section>
    </>
  );
}

export function Verify() {
  const { code: param } = useParams();
  const nav = useNavigate();
  const [code, setCode] = useState(param || '');
  const [res, setRes] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const check = async (c) => {
    const v = (c || '').trim().toUpperCase();
    if (!/^HKPK-\d{4}-[A-Z0-9]{8}$/.test(v)) { setErr('Enter a code like HKPK-2026-AB12CD34.'); setRes(null); return; }
    setBusy(true); setErr('');
    try { const r = await rpc('verify_certificate', { p_code: v }); setRes(r || 'none'); if (param !== v) nav('/verify/' + v, { replace: true }); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };
  useEffect(() => { if (param) check(param); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <PageHead kicker="VERIFY" title="Certificate Verification" sub="Enter the code printed on a HACKER KPK certificate to confirm it is authentic." />
      <section className="block" style={{ paddingTop: 10 }}>
        <div className="container" style={{ maxWidth: 680 }}>
          <form className="row" onSubmit={(e) => { e.preventDefault(); check(code); }}>
            <input aria-label="Certificate code" placeholder="HKPK-2026-XXXXXXXX" value={code} onChange={(e) => setCode(e.target.value)} className="mono" style={{ flex: '1 1 260px' }} />
            <button className="btn" disabled={busy}>{busy ? 'Checking…' : 'Verify'}</button>
          </form>
          <ErrorBox error={err} />
          {res === 'none' && <div className="alert bad mt">No certificate was found with this code. It may be mistyped or not genuine.</div>}
          {res && res !== 'none' && (
            <div className="cert-card mt">
              <div className="row between"><span className="kicker">HACKER KPK CERTIFICATE</span><span className={'status ' + (res.revoked ? 's-revoked' : 's-valid')}>{res.revoked ? 'Revoked' : 'Valid'}</span></div>
              <h2 className="title mt" style={{ fontSize: '1.6rem' }}>{res.student_name}</h2>
              <p className="muted">has been awarded the rank of</p>
              <h3 style={{ fontSize: '1.3rem' }}>{res.rank_title}</h3>
              <p className="muted">for completing <b>{res.training_title}</b> ({lvl(res.level)} · {res.track_name})</p>
              <div className="row mt mini"><span>Completed: {date(res.completion_date)}</span><span>Issued: {date(res.issued_at)}</span><span className="mono">{res.code}</span></div>
              {res.revoked && <div className="alert bad mt">This certificate has been revoked and is no longer valid.</div>}
            </div>
          )}
          {!res && !err && <div className="empty mt"><IconCert /><p className="mini">Codes look like HKPK-2026-AB12CD34 and are printed on every certificate.</p></div>}
        </div>
      </section>
    </>
  );
}

const Info = ({ kicker, title, children }) => (
  <>
    <PageHead kicker={kicker} title={title} />
    <section className="block" style={{ paddingTop: 10 }}><div className="container prose">{children}</div></section>
  </>
);

export const About = () => {
  const { t } = useLang();
  return (
  <Info kicker="ABOUT US" title="About HACKER KPK">
    <p>{t('HACKER KPK is a practical hacking training platform founded in 2019 in Khyber Pakhtunkhwa, Pakistan. We teach real, hands-on hacking skills to learners across KPK and Pakistan.')}</p>
    <p>{t('Our three trainings (HACKER 101, Offensive Hacker and Red Team Hacker) take students from their first command to advanced red-team practice through labs, quizzes, reviewed projects and an internship path.')}</p>
    <p>{t('Every certificate we issue is earned through real work, recorded in our system, and publicly verifiable.')}</p>
  </Info>
);
};
export const Mission = () => {
  const { t } = useLang();
  return (
  <Info kicker="OUR MISSION" title="Our Mission">
    <p>{t('Our mission is to make practical hacking training open to everyone across Khyber Pakhtunkhwa and beyond, so passion and talent, not money or location, decide who becomes a real hacker.')}</p>
    <p>{t('We make HACKERs KPK who understand real-world attacks deeply and use their skills responsibly, always in scope and with written permission, to strengthen digital systems across Pakistan and worldwide.')}</p>
    <p>{t('Every training stays under PKR 15,000 and focuses strictly on the hands-on skills the industry actually needs.')}</p>
  </Info>
);
};
export const Privacy = () => (
  <Info kicker="PRIVACY POLICY" title="Privacy Policy">
    <p>We collect only what we need to run your account and training: your name, email, optional city, phone and profile photo, your learning progress, project submissions and payment records. Passwords are handled by our authentication provider (Supabase) and are never visible to us. Card and PayPal account details are processed by PayPal, not stored by us.</p>
    <p>Your data is used to provide lessons, track progress, issue certificates and contact you about your account. We do not sell your data. Certificate verification only shows the name, training, rank and dates printed on the certificate. Featured hacker profiles are published only with permission.</p>
    <p>You can update your profile at any time in account settings, or contact us to request a copy or deletion of your data, subject to records we must keep for payments and issued certificates.</p>
  </Info>
);
export const Disclaimer = () => (
  <Info kicker="TERMS & DISCLAIMER" title="Terms and Disclaimer">
    <p>All HACKER KPK training is for education and lawful, authorized security work only. Never test any system, network, website or account without explicit written permission from its owner. Unauthorized access is a crime under Pakistan's Prevention of Electronic Crimes Act (PECA) 2016 and similar laws worldwide.</p>
    <p>Students are personally responsible for how they use what they learn. HACKER KPK is not responsible for misuse. We may suspend access and revoke certificates for illegal or irresponsible conduct. Course access is personal and may not be shared.</p>
    <p>Prices are shown in PKR. PayPal charges in USD at the conversion shown before checkout. For payment problems or refund requests, contact us with your transaction ID.</p>
  </Info>
);

export function Contact() {
  const { user, profile } = useAuth();
  const [sp] = useSearchParams();
  const [f, setF] = useState({ name: '', email: '', subject: (sp.get('subject') || '').slice(0, 140), message: '' });
  const [state, setState] = useState({ busy: false, err: '', ok: false });
  const settings = useLoad(() => getSettings(), []);
  useEffect(() => { if (user) setF((x) => ({ ...x, name: x.name || profile?.full_name || '', email: x.email || user.email })); }, [user, profile]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    if (!f.name.trim() || !isEmail(f.email) || f.message.trim().length < 5) { setState({ err: 'Please enter your name, a valid email and a message.' }); return; }
    setState({ busy: true });
    try { await rpc('submit_contact', { p_name: f.name.slice(0, 80), p_email: f.email, p_subject: f.subject.slice(0, 140), p_message: f.message.slice(0, 4000) }); setState({ ok: true }); }
    catch (e2) { setState({ err: e2.message }); }
  };
  const contact = settings.data?.contact || {};
  return (
    <>
      <PageHead kicker="CONTACT US" title="Contact Us" sub="Questions about trainings, payments or certificates? Send us a message and we will reply by email." />
      <section className="block" style={{ paddingTop: 10 }}>
        <div className="container two">
          <form className="card flat" onSubmit={submit} noValidate>
            {state.ok ? <div className="alert ok">Thank you! Your message was sent. We will reply to {f.email}.</div> : (
              <>
                <div className="row"><Field label="Name" id="c-name"><input id="c-name" value={f.name} onChange={set('name')} maxLength={80} required /></Field>
                  <Field label="Email" id="c-email"><input id="c-email" type="email" value={f.email} onChange={set('email')} maxLength={160} required /></Field></div>
                <Field label="Subject" id="c-sub"><input id="c-sub" value={f.subject} onChange={set('subject')} maxLength={140} /></Field>
                <Field label="Message" id="c-msg"><textarea id="c-msg" value={f.message} onChange={set('message')} maxLength={4000} required /></Field>
                <ErrorBox error={state.err} />
                <button className="btn" disabled={state.busy}>{state.busy ? 'Sending…' : 'Send message'}</button>
              </>
            )}
          </form>
          <div className="card flat">
            <h3>Reach us</h3>
            {contact.email && <p className="mt">Email: <a className="link" href={`mailto:${contact.email}`}>{contact.email}</a></p>}
            {contact.location && <p>{contact.location}</p>}
            <p className="mini mt">For payment questions include your PayPal transaction ID. Never send passwords.</p>
          </div>
        </div>
      </section>
    </>
  );
}

export const NotFound = () => (
  <section className="block"><div className="container" style={{ textAlign: 'center' }}>
    <div className="term" style={{ maxWidth: 460, margin: '0 auto 24px', textAlign: 'left' }}><div className="term-bar"><i /><i /><i /> bash</div><div className="term-body"><span className="c">$</span> cd this-page{'\n'}bash: cd: this-page: No such file or directory</div></div>
    <h1 className="title">404 · Page not found</h1>
    <Link className="btn mt" to="/">Back home</Link>
  </div></section>
);
