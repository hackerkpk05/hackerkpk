import { useLang } from '../lib/i18n.jsx';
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

const TOOLS = ['KALI LINUX', 'NMAP', 'BURP SUITE', 'WIRESHARK', 'METASPLOIT', 'OSINT', 'OWASP TOP 10', 'ACTIVE DIRECTORY', 'CLOUD SECURITY', 'BUG BOUNTY', 'CTF', 'RED TEAM'];

export default function Home() {
  const { t } = useLang();
  const trainings = useLoad(() => getTrainings(), []);
  return (
    <>
      <section className="hero">
        <Rain />
        <div className="container">
          <div className="stage"><img className="hero-logo" src="/logo.png" alt="HACKER KPK winged skull logo, since 2019" /></div>
          <span className="badge">{t('TRAINING HACKERS · TO KHYBER PAKHTUNKHWA · ALWAYS LEGAL')}</span>
          <h1>{t('Become')} <span>Hacker KPK</span></h1>
          <p className="lead">{t('Practical hacking training from Khyber Pakhtunkhwa for Pakistan and the world. Real skills, job-ready labs, and every training under PKR 15,000.')}</p>
          <div className="cta">
            <Link to="/trainings" className="btn">{t('Explore Trainings')}</Link>
            <Link to="/register" className="btn ghost">{t('Create Free Account')}</Link>
          </div>
          <Typing />
          <div className="trust"><div><b>3</b>{t('Levels')}</div><div><b>33</b>{t('Modules')}</div><div><b>99</b>{t('Lessons')}</div><div><b>&lt;15K</b>{t('PKR per training')}</div></div>
        </div>
      </section>

      <div className="marquee"><div className="marquee-track">{[...TOOLS, ...TOOLS].map((t, i) => <span key={i} tabIndex={-1}>{t}</span>)}</div><div className="marquee-track rev">{[...TOOLS].reverse().concat([...TOOLS].reverse()).map((t, i) => <span key={i}>{t}</span>)}</div></div>

      <section className="block">
        <div className="container">
          <span className="kicker">{t('Trainings')}</span>
          <h2 className="title">{t('Three levels. One professional path.')}</h2>
          <p className="sub">{t('Start where you are. Each level earns a professional rank and a verifiable certificate.')}</p>
          <Loadable state={trainings} label="Loading trainings">{(list) => <div className="grid g3">{list.map((t) => <TrainingCard key={t.id} t={t} />)}</div>}</Loadable>
        </div>
      </section>

      <section className="block">
        <div className="container">
          <span className="kicker">{t('How it works')}</span>
          <h2 className="title">{t('From zero to proven experience')}</h2>
          <p className="sub">{t('Clear milestones. Nothing is unlocked or certified until it is actually earned.')}</p>
          <div className="journey">
            {[['01', 'Enroll', 'Create an account and enroll securely.'], ['02', 'Learn', 'Lessons, labs and quizzes for every module, with progress tracking.'], ['03', 'Build', 'Submit projects. Our team reviews and approves them.'], ['04', 'Certify & intern', 'Earn your rank certificate. Level 03 leads to a supervised internship.']].map(([n, ti, d]) => (
              <div key={n} className="step tilt"><b>{n}</b><h4>{t(ti)}</h4><p>{t(d)}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="block">
        <div className="container">
          <span className="kicker">{t('Why HACKER KPK')}</span>
          <h2 className="title">{t('HACKER KPK vs Others')}</h2>
          <p className="sub">{t('Real hacking skills, built for Khyber Pakhtunkhwa and beyond.')}</p>
          <div className="cmp card flat" role="table" aria-label="HACKER KPK compared with other platforms">
            <div className="cmp-row cmp-head" role="row"><span role="columnheader">{t('Feature')}</span><span role="columnheader" className="cmp-us">HACKER KPK</span><span role="columnheader">{t('Other platforms')}</span></div>
            {COMPARE.map(([ti, d, other]) => (
              <div key={ti} className="cmp-row" role="row">
                <span className="cmp-f" role="cell"><b>{t(ti)}</b><small>{t(d)}</small></span>
                <span className="cmp-us" role="cell"><svg viewBox="0 0 24 24" width="22" height="22" aria-label="Yes"><circle cx="12" cy="12" r="11" fill="rgba(34,197,94,.16)" /><path d="M7 12.5l3.2 3.2L17 8.8" fill="none" stroke="#22c55e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                <span className="cmp-no" role="cell"><svg viewBox="0 0 24 24" width="22" height="22" aria-label="No"><circle cx="12" cy="12" r="11" fill="rgba(239,68,68,.14)" /><path d="M8 8l8 8M16 8l-8 8" fill="none" stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" /></svg><em>{t(other)}</em></span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="block">
        <div className="container">
          <div className="card flat" style={{ textAlign: 'center', padding: '44px 24px' }}>
            <h2 className="title">{t('Ready to start?')}</h2>
            <p className="sub" style={{ margin: '0 auto 22px' }}>{t('Create your free account, explore the full syllabus and enroll when you are ready.')}</p>
            <div className="cta"><Link to="/register" className="btn">{t('Get started')}</Link><Link to="/verify" className="btn ghost">{t('Verify a certificate')}</Link></div>
          </div>
        </div>
      </section>
    </>
  );
}
