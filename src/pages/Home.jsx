import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getTrainings } from '../lib/data';
import { useLoad } from '../lib/util';
import { TrainingCard } from './Trainings';
import { Loadable } from '../components/ui';
import { IconCap, IconShield, IconBolt, IconCert, IconNetwork, IconLock } from '../components/Icons';

const LINES = ['$ whoami', '> future ethical hacker', '$ nmap -sV --script=skills you', '> learning: structured. legal. practical.', '$ ./become --hacker-kpk'];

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
  [<IconCap key="a" />, 'Structured 3-level path', 'Hacker Essentials → Offensive Hacker → Red Team Hacker. 33 modules with lessons, labs and quizzes.'],
  [<IconLock key="b" />, 'Legal & ethical first', 'Every practical activity uses isolated labs, authorized targets or explicitly permitted platforms.'],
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
          <span className="badge">SINCE 2019 · KHYBER PAKHTUNKHWA · WORLDWIDE</span>
          <h1>Become <span>Hacker KPK</span></h1>
          <p className="lead">A professional cybersecurity academy. Learn ethical hacking step by step, from your first Linux command to red-team methodology and a supervised internship.</p>
          <div className="cta">
            <Link to="/trainings" className="btn">Explore Trainings</Link>
            <Link to="/register" className="btn ghost">Create Free Account</Link>
          </div>
          <Typing />
          <div className="trust"><div><b>3</b>Levels</div><div><b>33</b>Modules</div><div><b>99</b>Lessons</div><div><b>&lt;15K</b>PKR per training</div></div>
        </div>
      </section>

      <div className="marquee" aria-hidden="true"><div className="marquee-track">{[...TOOLS, ...TOOLS].map((t, i) => <span key={i}>{t}</span>)}</div></div>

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
          <h2 className="title">Built like a real academy</h2>
          <p className="sub">Serious content, a clean learning experience and a team that reviews your work.</p>
          <div className="grid g3">{FEATURES.map(([i, t, d]) => <div key={t} className="card tilt"><div className="icon-wrap">{i}</div><h3>{t}</h3><p>{d}</p></div>)}</div>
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
