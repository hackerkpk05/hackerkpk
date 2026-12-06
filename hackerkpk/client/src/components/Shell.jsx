import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

// Smooth color shift every 3-7 seconds. Every palette is almost black and very dim, so text is always easy to read.
// Hues are limited to calm blues, teals, indigos, violets and a dark warm brown (no red, no green), and there are plain dark greys too.
// The CSS registers --bg1..3 and --glow as colors, so the browser fades between them slowly and smoothly.
const HUES = [205, 218, 232, 246, 260, 274, 188, 36]; // blue, indigo, violet, teal, brown
const hsl = (h, s, l) => `hsl(${Math.round(h)} ${s}% ${l}%)`;
const rnd = (a, b) => a + Math.random() * (b - a);
function makePalette(prev) {
  let h;
  do { h = HUES[Math.floor(Math.random() * HUES.length)] + rnd(-6, 6); } while (Math.abs(h - prev) < 12); // a different color every time
  const grey = Math.random() < 0.3;
  const sat = grey ? 0 : rnd(10, 18);
  return {
    hue: h,
    bg1: hsl(h, sat, rnd(2, 3.5)),
    bg2: hsl(h, sat, rnd(5, 8)),
    bg3: hsl(h, sat, rnd(8, 11)),
    glow: grey ? hsl(0, 0, 26) : hsl(h, 30, rnd(24, 30)),
  };
}

export function ColorShiftBackground() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let hue = 0, timer;
    const apply = () => {
      const p = makePalette(hue);
      hue = p.hue;
      const st = document.documentElement.style;
      st.setProperty('--bg1', p.bg1); st.setProperty('--bg2', p.bg2); st.setProperty('--bg3', p.bg3); st.setProperty('--glow', p.glow);
      timer = setTimeout(apply, 3000 + Math.random() * 4000); // 3-7 seconds
    };
    timer = setTimeout(apply, 1500);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="bg" aria-hidden="true">
      <i className="blob b1" /><i className="blob b2" /><i className="blob b3" />
    </div>
  );
}

// 3D effects: cards tilt towards the pointer, hero logo follows it.
export function PointerEffects() {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const root = document.documentElement;

    // Scroll reveal: cards, steps, titles and modules fade and slide in as they appear.
    const SEL = '.card, .step, .title, .mod, .sticker, .stat, .term';
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.08 });
    let n = 0;
    const watch = (el) => {
      if (el.nodeType !== 1) return;
      const list = el.matches?.(SEL) ? [el, ...el.querySelectorAll(SEL)] : [...el.querySelectorAll(SEL)];
      list.forEach((x) => { if (!x.classList.contains('reveal')) { x.style.setProperty('--d', (n++ % 6) * 70 + 'ms'); x.classList.add('reveal'); io.observe(x); } });
    };
    const mo = new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach(watch)));
    const rootEl = document.getElementById('root');
    watch(rootEl); mo.observe(rootEl, { childList: true, subtree: true });

    const bar = document.getElementById('scrollbar');
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      if (bar) bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
      root.style.setProperty('--sy', String(Math.min(scrollY, 800)));
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const fine = !window.matchMedia('(pointer: coarse)').matches;
    const move = (e) => {
      root.style.setProperty('--mx', ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
      root.style.setProperty('--my', ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
      const card = e.target.closest?.('.card, .step');
      if (card) { // glowing spotlight that follows the pointer inside a card
        const r = card.getBoundingClientRect();
        card.style.setProperty('--px', e.clientX - r.left + 'px');
        card.style.setProperty('--py', e.clientY - r.top + 'px');
      }
      const t = e.target.closest?.('.tilt');
      if (!t) return;
      const r = t.getBoundingClientRect();
      t.style.setProperty('--ry', (((e.clientX - r.left) / r.width - 0.5) * 12).toFixed(2) + 'deg');
      t.style.setProperty('--rx', ((0.5 - (e.clientY - r.top) / r.height) * 12).toFixed(2) + 'deg');
    };
    const leave = (e) => { const t = e.target.closest?.('.tilt'); if (t) { t.style.setProperty('--rx', '0deg'); t.style.setProperty('--ry', '0deg'); } };
    if (fine) { addEventListener('pointermove', move); addEventListener('pointerout', leave); }
    return () => { removeEventListener('scroll', onScroll); io.disconnect(); mo.disconnect(); removeEventListener('pointermove', move); removeEventListener('pointerout', leave); };
  }, []);
  return <div id="scrollbar" className="scrollbar" aria-hidden="true" />;
}

export function Rain() {
  const ref = useRef(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = ref.current, ctx = cv.getContext('2d');
    const chars = '01ABCDEF<>/{}$#';
    let w, h, cols, drops, raf, last = 0;
    const size = () => { w = cv.width = cv.offsetWidth; h = cv.height = cv.offsetHeight; cols = Math.floor(w / 16); drops = Array.from({ length: cols }, () => Math.random() * -40); };
    size(); addEventListener('resize', size);
    const draw = (t) => {
      raf = requestAnimationFrame(draw);
      if (document.hidden || t - last < 70) return;
      last = t;
      ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '14px JetBrains Mono, monospace';
      drops.forEach((y, i) => {
        ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * 16, y * 16);
        drops[i] = y * 16 > h && Math.random() > 0.975 ? 0 : y + 1;
      });
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); };
  }, []);
  return <canvas ref={ref} className="rain" aria-hidden="true" />;
}

// Start animation: the logo fades in with a scan line while a progress bar fills, then the screen lifts away.
export function Preloader() {
  const [state, setState] = useState('show'); // show -> leave -> gone
  useEffect(() => {
    const t1 = setTimeout(() => setState('leave'), 1500);
    const t2 = setTimeout(() => setState('gone'), 2200);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  if (state === 'gone') return null;
  return (
    <div className={'preloader' + (state === 'leave' ? ' leave' : '')} aria-hidden="true">
      <div className="pl-logo"><img src="/logo.png" alt="" /><i className="pl-scan" /></div>
      <div className="pl-bar"><i /></div>
      <p className="pl-text">BECOMING HACKER KPK<span>_</span></p>
    </div>
  );
}

export function Logo({ className = '' }) {
  return <img src="/logo.png" alt="Hacker KPK" className={className} />;
}

const MORE = [
  ['/about', 'About'], ['/mission', 'Mission'], ['/privacy', 'Privacy Policy'],
  ['/disclaimer', 'Disclaimer'], ['/contact', 'Contact'], ['/terminal', 'Hacker Terminal'],
];

export function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  const box = useRef(null);
  useEffect(() => { setOpen(false); setMore(false); }, [loc.pathname]);
  useEffect(() => {
    const off = (e) => { if (box.current && !box.current.contains(e.target)) setMore(false); };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, []);

  return (
    <header className="nav">
      <div className="container">
        <Link to="/" className="logo"><img src="/logo.png" alt="" /><span>HACKER KPK</span></Link>
        <button className="burger" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>☰</button>
        <nav className={'menu' + (open ? ' open' : '')}>
          <NavLink to="/courses">Trainings</NavLink>
          <NavLink to="/hackers">Hackers</NavLink>
          <NavLink to="/verify">Verify Certificate</NavLink>
          <div className="more" ref={box}>
            <button className="link" onClick={() => setMore(!more)} aria-expanded={more}>More ▾</button>
            {more && <div className="dropdown">{MORE.map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}</div>}
          </div>
          {user ? (
            <>
              <NavLink to="/dashboard">Dashboard</NavLink>
              {user.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
              <button className="link" onClick={() => { logout(); nav('/'); }}>Logout</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Login</NavLink>
              <Link to="/register" className="btn sm">Join Now</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer>
      <div className="container">
        <div>
          <Logo className="foot-logo" />
          <p>© {new Date().getFullYear()} Hacker KPK. Learn ethical hacking affordably. Always hack legally and with permission.</p>
        </div>
        <div className="foot-links">
          <Link to="/about">About</Link><Link to="/mission">Mission</Link><Link to="/privacy">Privacy</Link>
          <Link to="/disclaimer">Disclaimer</Link><Link to="/contact">Contact</Link>
        </div>
      </div>
    </footer>
  );
}
