import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import CourseCard from '../components/CourseCard';
import { Rain } from '../components/Shell';
import { IconCap, IconShield, IconBolt, IconTerminal, IconUsers, IconWallet } from '../components/Icons';

const LINES = ['> become --hacker kpk', '> nmap -sV your-future', '> learning: affordable. accessible. real.', '> status: ready to hack legally_'];

function Typing() {
  const [i, setI] = useState(0), [n, setN] = useState(0);
  useEffect(() => {
    const full = LINES[i];
    const t = setTimeout(() => {
      if (n < full.length) setN(n + 1);
      else setTimeout(() => { setN(0); setI((i + 1) % LINES.length); }, 1400);
    }, n < full.length ? 55 : 0);
    return () => clearTimeout(t);
  }, [n, i]);
  return <div className="typing">{LINES[i].slice(0, n)}</div>;
}

const FEATURES = [
  [<IconCap />, 'Real learning path', 'Training first. Then projects. Then an internship for real experience.'],
  [<IconShield />, 'Verified certificates', 'Every certificate has a code anyone can check on our Verify page.'],
  [<IconBolt />, 'Rank up like a hacker', 'Earn XP for every lesson and climb from Script Kiddie to Elite Hacker.'],
  [<IconTerminal />, 'Hacker Terminal', 'Warm up in a safe browser terminal with a mini flag challenge.'],
  [<IconUsers />, 'Mentors you can see', 'Hackers who gave permission are featured on the Hackers page.'],
  [<IconWallet />, 'Pay your way', 'PayPal, JazzCash, Easypaisa and bank transfer. Pick what is easy for you.'],
];

const TOOLS = ['KALI LINUX', 'NMAP', 'BURP SUITE', 'WIRESHARK', 'METASPLOIT', 'OSINT', 'OWASP TOP 10', 'CTF', 'BUG BOUNTY', 'LINUX', 'PYTHON', 'RED TEAM'];

export default function Home() {
  const [courses, setCourses] = useState([]);
  useEffect(() => { api('/public/courses').then(setCourses).catch(() => {}); }, []);
  return (
    <>
      <section className="hero">
        <Rain />
        <div className="container">
          <div className="stage"><img className="hero-logo" src="/logo.png" alt="Hacker KPK winged skull logo" /></div>
          <span className="badge">LEARNING PLATFORM · KHYBER PAKHTUNKHWA & WORLDWIDE</span>
          <h1>Become <span>Hacker KPK</span></h1>
          <p>Affordable, accessible hacking training. Every training costs less than PKR 15,000, so the only thing you need is the will to learn.</p>
          <div className="cta">
            <Link to="/courses" className="btn">Choose your training</Link>
            <Link to="/register" className="btn ghost">Create free account</Link>
          </div>
          <Typing />
        </div>
      </section>

      <div className="marquee" aria-hidden="true"><div className="marquee-track">
        {[...TOOLS, ...TOOLS].map((t, i) => <span key={i}>{t}</span>)}
      </div></div>

      <section className="block">
        <div className="container">
          <h1 className="title">Three trainings. One path.</h1>
          <p className="sub">Pick your level. Prices are final and always below PKR 15,000.</p>
          <div className="grid">{courses.map((c, i) => <CourseCard key={c._id} c={c} index={i} />)}</div>
        </div>
      </section>

      <section className="block">
        <div className="container">
          <h1 className="title">How it works</h1>
          <p className="sub">From zero to proven experience.</p>
          <div className="journey">
            {[['01', 'Enroll', 'Choose a training and pay securely.'], ['02', 'Learn', 'Finish all lessons to earn your certificate.'], ['03', 'Build', 'Higher trainings unlock real projects.'], ['04', 'Intern', 'Red Team Hacker includes an official internship.']].map(([n, t, d]) => (
              <div key={n} className="step tilt"><b>{n}</b><h4>{t}</h4><p>{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="block">
        <div className="container">
          <h1 className="title">Built to never feel boring</h1>
          <p className="sub">A platform that feels like the hacker world.</p>
          <div className="grid">{FEATURES.map(([i, t, d]) => <div key={t} className="card tilt"><div className="icon-wrap">{i}</div><h3 style={{ marginTop: 8 }}>{t}</h3><p>{d}</p></div>)}</div>
        </div>
      </section>
    </>
  );
}
