import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getTrainings } from '../lib/data';
import { useLoad } from '../lib/util';
import { TrainingCard } from './Trainings';
import { Loadable } from '../components/ui';
import { IconCap, IconShield, IconBolt, IconCert, IconNetwork, IconLock } from '../components/Icons';

const COMPARE = [
  ['Under PKR 15,000', 'Real skills, no heavy fees', 'PKR 50,000+ costly trainings'],
  ['33 hands-on modules', 'Labs, quizzes, XP & ranks', 'Mostly passive theory videos'],
  ['Reviewed real projects', 'Built & checked by mentors', 'No real project review'],
  ['Supervised internship', 'Level 03 practical progression', 'No internship path'],
  ['Verifiable certificates', 'Unique code on /verify', 'Unverified PDFs or extra fees'],
];
const LINES = ['$ whoami', '> BECOME HACKER KPK', '$ nmap -sV --script=skills you', '> learning: structured. legal. practical.', '$ ./become --hacker-kpk'];

function Typing() {
  const [i, setI] = useState(0), [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(LINES[i].length); return; }
    const full = LINES[i];
    const t = setTimeout(() => { if (n < full.length) setN(n + 1); else { setN(0); setI((i + 1) % LINES.length); } }, n < full.length ? 50 : 1500);
    return () => clearTimeout(t);
  }, [n, i]);
  return <div className="typing" aria-hidden="true">{LINES[i].slice(0, n)}</div>;
}

function Rain() {
  const ref = useRef(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = ref.current, ctx = cv.getContext('2d');
    const chars = '01ABCDEF<>/{}$#';
    let w, h, drops, raf, last = 0;
    const size = () => { w = cv.width = cv.offsetWidth; h = cv.height = cv.offsetHeight; drops = Array.from({ length: Math.floor(w / 18) }, () => Math.random() * -40); };
    size(); addEventListener('resize', size);
    const draw = (t) => {
      raf = requestAnimationFrame(draw);
      if (document.hidden || t - last < 80) return; last = t;
      ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(210,220,255,.5)'; ctx.font = '13px JetBrains Mono, monospace';
      drops.forEach((y, i) => { ctx.fillText(chars[(Math.random() * chars.length) | 0], i * 18, y * 18); drops[i] = y * 18 > h && Math.random() > 0.975 ? 0 : y + 1; });
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); };
  }, []);
  return <canvas ref={ref} className="rain" aria-hidden="true" />;
}

const FEATURES = [
  [<IconCap key="a" />, 'Structured 3-level path', 'HACKER 101 → Offensive Hacker → Red Team Hacker. 33 modules with lessons, labs and quizzes.'],
  [<IconLock key="b" />, 'Always legal', 'Every practical activity uses isolated labs, authorized targets or explicitly permitted platforms.'],
  [<IconBolt key="c" />, 'Learn by doing', 'Practical labs, graded quizzes, XP, streaks and ranks keep you moving every week.'],
  [<IconNetwork key="d" />, 'Real projects', 'Level 02 and 03 include reviewed projects. Level 03 progresses to a supervised internship.'],
  [<IconCert key="e" />, 'Verifiable certificates', 'Each certificate has a unique code that anyone can check on the Verify page.'],
  [<IconShield key="f" />, 'Affordable for everyone', 'Every training is under PKR 15,000, so skill, not money, decides who becomes a hacker.'],
];
const TOOLS = ['KALI LINUX', 'NMAP', 'BURP SUITE', 'WIRESHARK', 'METASPLOIT', 'OSINT', 'OWASP TOP 10', 'ACTIVE DIRECTORY', 'CLOUD SECURITY', 'BUG BOUNTY', 'CTF', 'RED TEAM'];

export default function Home() {
  const trainings = useLoad(() => getTrainings(), []);
  return (
    <>
      <section className="hero">
        <Rain />
        <div className="container">
          <div className="stage"><img className="hero-logo" src="/logo.png" alt="HACKER KPK winged skull logo, since 2019" /></div>
          <span className="badge">TRAINING HACKERS · TO KHYBER PAKHTUNKHWA · ALWAYS LEGAL</span>
          <h1>Become <span>Hacker KPK</span></h1>
          <p className="lead">Practical hacking training from Khyber Pakhtunkhwa for Pakistan and the world. Real skills, job-ready labs, and every training under PKR 15,000.</p>
          <div className="cta">
            <Link to="/trainings" className="btn">Explore Trainings</Link>
            <Link to="/register" className="btn ghost">Create Free Account</Link>
          </div>
          <Typing />
          <div className="trust"><div><b>3</b>Levels</div><div><b>33</b>Modules</div><div><b>99</b>Lessons</div><div><b>&lt;15K</b>PKR per training</div></div>
        </div>
      </section>

      <div className="marquee"><div className="marquee-track">{[...TOOLS, ...TOOLS].map((t, i) => <span key={i} tabIndex={-1}>{t}</span>)}</div><div className="marquee-track rev">{[...TOOLS].reverse().concat([...TOOLS].reverse()).map((t, i) => <span key={i}>{t}</span>)}</div></div>

      <section className="block">
        <div className="container">
          <span className="kicker">Trainings</span>
          <h2 className="title">Three levels. One professional path.</h2>
          <p className="sub">Start where you are. Each level earns a professional rank and a verifiable certificate.</p>
          <Loadable state={trainings} label="Loading trainings">{(list) => <div className="grid g3">{list.map((t) => <TrainingCard key={t.id} t={t} />)}</div>}</Loadable>
        </div>
      </section>

      <section className="block">
        <div className="container">
          <span className="kicker">How it works</span>
          <h2 className="title">From zero to proven experience</h2>
          <p className="sub">Clear milestones. Nothing is unlocked or certified until it is actually earned.</p>
          <div className="journey">
            {[['01', 'Enroll', 'Create an account and enroll securely with PayPal.'], ['02', 'Learn', 'Lessons, labs and quizzes for every module, with progress tracking.'], ['03', 'Build', 'Submit projects. Our team reviews and approves them.'], ['04', 'Certify & intern', 'Earn your rank certificate. Level 03 leads to a supervised internship.']].map(([n, t, d]) => (
              <div key={n} className="step tilt"><b>{n}</b><h4>{t}</h4><p>{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="block">
        <div className="container">
          <span className="kicker">Why HACKER KPK</span>
          <h2 className="title">HACKER KPK vs Others</h2>
          <p className="sub">Real hacking skills, built for Khyber Pakhtunkhwa and beyond.</p>
          <div className="cmp card flat" role="table" aria-label="HACKER KPK compared with other platforms">
            <div className="cmp-row cmp-head" role="row"><span role="columnheader">Feature</span><span role="columnheader" className="cmp-us">HACKER KPK</span><span role="columnheader">Other platforms</span></div>
            {COMPARE.map(([t, d, other]) => (
              <div key={t} className="cmp-row" role="row">
                <span className="cmp-f" role="cell"><b>{t}</b><small>{d}</small></span>
                <span className="cmp-us" role="cell"><svg viewBox="0 0 24 24" width="22" height="22" aria-label="Yes"><circle cx="12" cy="12" r="11" fill="rgba(34,197,94,.16)" /><path d="M7 12.5l3.2 3.2L17 8.8" fill="none" stroke="#22c55e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                <span className="cmp-no" role="cell"><svg viewBox="0 0 24 24" width="22" height="22" aria-label="No"><circle cx="12" cy="12" r="11" fill="rgba(239,68,68,.14)" /><path d="M8 8l8 8M16 8l-8 8" fill="none" stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" /></svg><em>{other}</em></span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="block">
        <div className="container">
          <div className="card flat" style={{ textAlign: 'center', padding: '44px 24px' }}>
            <h2 className="title">Ready to start?</h2>
            <p className="sub" style={{ margin: '0 auto 22px' }}>Create your free account, explore the full syllabus and enroll when you are ready.</p>
            <div className="cta"><Link to="/register" className="btn">Get started</Link><Link to="/verify" className="btn ghost">Verify a certificate</Link></div>
          </div>
        </div>
      </section>
    </>
  );
}
