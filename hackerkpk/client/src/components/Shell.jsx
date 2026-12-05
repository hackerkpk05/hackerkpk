import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

// Smooth color shift every 3-7 seconds. Every palette is generated fresh from a random hue of the whole color wheel,
// but kept very dark and dim (lightness stays under 20%), like the grey base. Nothing ever turns white.
// The CSS registers --bg1..3 and --glow as colors, so the browser fades between them smoothly.
const hsl = (h, s, l) => `hsl(${Math.round(((h % 360) + 360) % 360)} ${s}% ${l}%)`;
function makePalette(prevHue) {
  const h = (prevHue + 45 + Math.random() * 130) % 360; // always a clearly different color than last time
  const grey = Math.random() < 0.22; // sometimes a pure dark-grey moment
  const sat = grey ? 0 : 22 + Math.random() * 16;
  const r = (a, b) => a + Math.random() * (b - a);
  return {
    hue: h,
    bg1: hsl(h, sat, r(3, 5.5)),
    bg2: hsl(h + 26, sat + 4, r(9, 13)),
    bg3: hsl(h - 26, sat - 4 < 0 ? 0 : sat - 4, r(14, 19)),
    glow: grey ? hsl(0, 0, 42) : hsl(h, 48, r(34, 44)),
  };
}

export function ColorShiftBackground() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let hue = Math.random() * 360, timer;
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
    return () => { io.disconnect(); mo.disconnect(); removeEventListener('pointermove', move); removeEventListener('pointerout', leave); };
  }, []);
  return null;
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
