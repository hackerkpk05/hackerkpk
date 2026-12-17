import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LEVELS, useEnrolled } from '../lib/useEnrolled';

const LockIcon = () => <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;

function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    if (!('IntersectionObserver' in window)) { el.classList.add('in'); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('in'); io.disconnect(); } }, { threshold: 0.12 });
    io.observe(el); return () => io.disconnect();
  }, []);
  return ref;
}
export function Reveal({ children, className = '', delay = 0 }) {
  const ref = useReveal();
  return <div ref={ref} className={'rv ' + className} style={{ '--rd': `${delay}ms` }}>{children}</div>;
}

export function Hero({ kicker, title, sub, children }) {
  return (
    <section className="cr-hero">
      <div className="container">
        <span className="badge">{kicker}</span>
        <h1>{title}</h1>
        <p className="sub">{sub}</p>
        {children}
      </div>
    </section>
  );
}

// Locked body: shows a lock and what unlocks it. Nothing of the locked content is rendered.
function Locked({ level }) {
  const L = LEVELS[level];
  return (
    <div className="cr-lock">
      <LockIcon /><b>Unlocks with {L.name}</b>
      <span className="mini">Open to students enrolled in this level or higher.</span>
      <Link className="btn sm" to={`/trainings/${L.slug}`}>View {L.name}</Link>
    </div>
  );
}

// Question + tags: which level do you want to look at? Defaults to the student's own level.
function LevelPicker({ value, onChange, mine, label }) {
  return (
    <div className="cr-pick" role="group" aria-label={label}>
      <span className="mono mini">{label}</span>
      <div className="cr-tags">
        {LEVELS.map((l, i) => (
          <button key={l.slug} type="button" className={'cr-tag' + (value === i ? ' on' : '')} aria-pressed={value === i} onClick={() => onChange(i)}>
            {l.name}{mine >= i ? <i title="You are enrolled">✓</i> : <i className="lk" aria-hidden="true">🔒</i>}
          </button>
        ))}
      </div>
    </div>
  );
}

const JOBS = [
  { roles: ['Junior security analyst (entry level)', 'IT support with a security focus', 'Security awareness assistant', 'Beginner on practice and bug bounty platforms'],
    show: 'Show your lab notes, quiz results and your verified Associate Hacker certificate.', next: 'Keep going: the Offensive Hacker level opens the door to hands-on testing roles.' },
  { roles: ['Junior penetration tester', 'Web application security tester', 'Vulnerability assessment analyst', 'Bug bounty hunter on legal programs'],
    show: 'Show your Practical Penetration Test Report, a clean write-up of a lab you assessed end to end.', next: 'Keep going: Red Team Hacker adds authorized assessments, a capstone and the internship path.' },
  { roles: ['Junior red team operator', 'Security consultant', 'Assessment report author', 'Supervised internship with HACKER KPK'],
    show: 'Show your Authorized Assessment Project, your Capstone and your portfolio.', next: 'Keep growing: build a track record, then think about leading assessments or starting your own security business.' },
];

export function Jobs() {
  const { user, top, loading } = useEnrolled();
  const [pick, setPick] = useState(null);
  const view = pick ?? Math.max(top, 0);
  const L = LEVELS[view], open = top >= view;
  return (
    <>
      <Hero kicker="JOBS" title="Work you can aim for after HACKER KPK" sub="Pick your level and see the kind of roles it prepares you for. HACKER KPK does not guarantee any job. Your skills, projects and portfolio do the talking." />
      <section className="block" style={{ paddingTop: 10 }}><div className="container">
        <LevelPicker label="Which level do you want to look at?" value={view} onChange={setPick} mine={top} />
        {!user && !loading && <p className="mini mb">Log in to unlock the levels you are enrolled in. <Link className="link" to="/login?next=/jobs">Log in</Link></p>}
        <Reveal key={view} className="card flat cr-panel">
          <div className="row between"><div><span className="pill">{L.tag} · {L.rank}</span><h2 className="mt">{L.name}</h2></div>
            <span className={'cr-state' + (open ? ' ok' : '')}>{open ? 'Unlocked' : 'Locked'}</span></div>
          {open ? (
            <div className="cr-cols">
              <div><h4>Roles this level prepares you for</h4><ul className="cr-list">{JOBS[view].roles.map((r) => <li key={r}>{r}</li>)}</ul></div>
              <div><h4>What to show an employer</h4><p>{JOBS[view].show}</p><h4 className="mt">What next</h4><p>{JOBS[view].next}</p></div>
            </div>
          ) : <Locked level={view} />}
        </Reveal>
        <Reveal className="card flat cr-panel" delay={80}>
          <div className="row between"><h3>Verified job openings</h3><span className={'cr-state' + (top >= 0 ? ' ok' : '')}>{top >= 0 ? 'Student access' : 'Locked'}</span></div>
          {top >= 0
            ? <p>No openings are posted yet. When HACKER KPK has a verified opening, it will be shared inside your Student Portal and your training group. We never post fake jobs.</p>
            : <Locked level={0} />}
        </Reveal>
        <Reveal className="cr-next" delay={120}>
          <Link className="cr-link" to="/portfolio"><b>Get your free CV, resume and portfolio</b><span>Built by HACKER KPK at no charge →</span></Link>
          <Link className="cr-link" to="/business"><b>Prefer your own business?</b><span>See the business paths →</span></Link>
        </Reveal>
      </div></section>
    </>
  );
}

const BIZ = [
  { items: ['Security awareness talks for local shops, schools and families', 'A simple safety checklist service for small businesses', 'Content that teaches people to stay safe online'],
    rule: 'At this level you teach and advise. You do not test anyone\'s systems.' },
  { items: ['Legal penetration testing for small businesses, only with written permission', 'Website and web app security checks with a clear report', 'Bug bounty work on programs that allow it'],
    rule: 'Always get written permission and agree the scope before touching any system.' },
  { items: ['Independent security consulting for companies', 'Authorized assessments and professional reports for clients', 'Building a small security team of your own'],
    rule: 'Work with contracts, clear scope and written authorization on every job.' },
];

export function Business() {
  const { top } = useEnrolled();
  const [pick, setPick] = useState(null);
  const view = pick ?? Math.max(top, 0);
  const L = LEVELS[view], open = top >= view;
  return (
    <>
      <Hero kicker="BUSINESS" title="Turn your skills into a business" sub="Hack legally, with permission, and get paid for it. See the business paths for each level, or let HACKER KPK help your own business." />
      <section className="block" style={{ paddingTop: 10 }}><div className="container">
        <LevelPicker label="Which level are you at?" value={view} onChange={setPick} mine={top} />
        <Reveal key={view} className="card flat cr-panel">
          <div className="row between"><div><span className="pill">{L.tag} · {L.rank}</span><h2 className="mt">Paths for {L.name}</h2></div><span className={'cr-state' + (open ? ' ok' : '')}>{open ? 'Unlocked' : 'Locked'}</span></div>
          {open ? (
            <>
              <ul className="cr-list">{BIZ[view].items.map((r) => <li key={r}>{r}</li>)}</ul>
              <div className="alert ok mt"><b>Rule:</b> {BIZ[view].rule}</div>
            </>
          ) : <Locked level={view} />}
        </Reveal>
        <Reveal className="card flat cr-panel" delay={80}>
          <h3>Own a business? Work with HACKER KPK</h3>
          <p>Want your website or network tested legally, or your team trained? Tell us what you need and we will reply by email.</p>
          <Link className="btn" to="/contact?subject=Business%20enquiry">Send a business enquiry</Link>
        </Reveal>
        <Reveal className="cr-next" delay={120}>
          <Link className="cr-link" to="/jobs"><b>Prefer a job?</b><span>See the roles each level prepares you for →</span></Link>
          <Link className="cr-link" to="/portfolio"><b>Build your proof first</b><span>Free CV, resume and portfolio →</span></Link>
        </Reveal>
        <p className="mini mt">No income is promised. Results depend on your skills, your work and the market.</p>
      </div></section>
    </>
  );
}

export function Portfolio() {
  const { top } = useEnrolled();
  const inc = [['CV', 'A clean, professional CV that lists your training and certificates.'], ['Resume', 'A one-page resume you can send with job applications.'], ['Portfolio', 'A portfolio page with your projects and write-ups, with your certificate verification link.'], ['Project write-ups', 'Your lab and project reports turned into clear case studies.']];
  const steps = [['01', 'Train', 'Complete your HACKER KPK training and finish your projects in the Student Portal.'], ['02', 'Request', 'Send us a short request. Tell us the role or goal you are aiming for.'], ['03', 'We build', 'The HACKER KPK team builds your CV, resume, portfolio and project write-ups.'], ['04', 'You use it', 'You receive the files and your portfolio link, ready to share.']];
  return (
    <>
      <Hero kicker="PORTFOLIO" title="Your CV, resume and portfolio. Built for you, free." sub="HACKER KPK builds them from your own training work, with no charge for our students." >
        <span className="cr-free">FREE for HACKER KPK students</span>
      </Hero>
      <section className="block" style={{ paddingTop: 10 }}><div className="container">
        <div className="cr-steps">{steps.map(([n, h, d], i) => <Reveal key={n} className="cr-step" delay={i * 90}><b className="mono">{n}</b><h4>{h}</h4><p>{d}</p></Reveal>)}</div>
        <h3 className="mt">What you get</h3>
        <div className="grid g3 mt">{inc.map(([h, d], i) => <Reveal key={h} className="card flat" delay={i * 70}><h4>{h}</h4><p>{d}</p></Reveal>)}</div>
        <Reveal className="card flat cr-panel mt" delay={80}>
          {top >= 0
            ? <><h3>Ready to request yours?</h3><p>You are a HACKER KPK student, so it is free. Send us your request.</p><Link className="btn" to="/contact?subject=Portfolio%20request">Request my portfolio</Link></>
            : <><h3>Free for our students</h3><p>Enroll in a training, do your projects, and we build your CV, resume and portfolio at no charge.</p><Link className="btn" to="/trainings">See trainings</Link></>}
        </Reveal>
        <Reveal className="cr-next" delay={120}>
          <Link className="cr-link" to="/internship"><b>Internship</b><span>Supervised internship progression →</span></Link>
          <Link className="cr-link" to="/jobs"><b>Jobs</b><span>Roles each level prepares you for →</span></Link>
        </Reveal>
      </div></section>
    </>
  );
}

export function Internship() {
  const { top } = useEnrolled();
  const open = top >= 2;
  const steps = [['01', 'Finish Red Team Hacker', 'Complete the training, the Authorized Assessment Project and the Capstone.'], ['02', 'Get your portfolio', 'HACKER KPK builds your CV, resume and portfolio for free.'], ['03', 'Apply', 'Send your application with your portfolio link.'], ['04', 'Supervised work', 'Work on authorized projects under supervision and keep building your record.']];
  return (
    <>
      <Hero kicker="INTERNSHIP" title="Supervised internship progression" sub="The Red Team Hacker track ends with a supervised internship path, so your learning turns into real, authorized work." />
      <section className="block" style={{ paddingTop: 10 }}><div className="container">
        <div className="cr-steps">{steps.map(([n, h, d], i) => <Reveal key={n} className="cr-step" delay={i * 90}><b className="mono">{n}</b><h4>{h}</h4><p>{d}</p></Reveal>)}</div>
        <Reveal className="card flat cr-panel mt" delay={80}>
          <div className="row between"><h3>Apply for the internship</h3><span className={'cr-state' + (open ? ' ok' : '')}>{open ? 'Unlocked' : 'Locked'}</span></div>
          {open
            ? <><p>You are enrolled in Red Team Hacker. Send your application. Selection, duration and terms are confirmed by the HACKER KPK team when you apply.</p><Link className="btn" to="/contact?subject=Internship%20application">Apply now</Link></>
            : <Locked level={2} />}
        </Reveal>
        <Reveal className="cr-next" delay={120}>
          <Link className="cr-link" to="/portfolio"><b>Portfolio</b><span>Free CV, resume and portfolio →</span></Link>
          <Link className="cr-link" to="/projects"><b>Projects</b><span>What you build at each level →</span></Link>
        </Reveal>
      </div></section>
    </>
  );
}
