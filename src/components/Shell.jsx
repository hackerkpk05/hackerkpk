import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useLang, LANGS } from '../lib/i18n.jsx';
import Socials from './Socials';
import { rpc } from '../lib/supabase';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';

/* ---------- Theme engine ----------
   Auto mode: a new dark palette is generated every 6-10 s and the browser fades smoothly between them
   (colors are registered with @property in CSS). Every surface (navbar, cards, footer, portals) is drawn from the same
   variables, so the whole site shifts together. Lightness is capped very low and hues avoid bright red/green. */
const FAMILIES = {
  navy: [214, 222], charcoal: [220, 225], graphite: [210, 215], purple: [258, 272], blue: [200, 212], teal: [182, 192], brown: [24, 34],
};
const AUTO_HUES = [[214, 222, 14, 20], [258, 272, 12, 18], [200, 212, 14, 20], [182, 192, 12, 16], [24, 34, 12, 16], [220, 225, 3, 6], [236, 248, 12, 18]];
const rnd = (a, b) => a + Math.random() * (b - a);
const hsl = (h, s, l) => `hsl(${h.toFixed(0)} ${s.toFixed(0)}% ${l.toFixed(1)}%)`;
function palette(h, s) {
  return { bg1: hsl(h, s, rnd(3, 4.5)), bg2: hsl(h + rnd(-8, 8), s, rnd(6, 8.5)), bg3: hsl(h + rnd(-14, 14), s + 4, rnd(9, 12)), glow: hsl(h, s + 18, rnd(28, 36)) };
}
function autoPalette(prevIdx) {
  let i; do { i = Math.floor(Math.random() * AUTO_HUES.length); } while (i === prevIdx);
  const [a, b, s1, s2] = AUTO_HUES[i];
  return [i, palette(rnd(a, b), rnd(s1, s2))];
}
const ThemeCtx = createContext({ mode: 'auto', setMode: () => {} });
export const useTheme = () => useContext(ThemeCtx);
const readMode = () => { try { return localStorage.getItem('hkpk_theme') || 'auto'; } catch { return 'auto'; } };

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState(readMode);
  const setMode = (m) => { setModeState(m); try { localStorage.setItem('hkpk_theme', m); } catch { /* private mode */ } };
  useEffect(() => {
    const st = document.documentElement.style;
    const apply = (p) => { st.setProperty('--bg1', p.bg1); st.setProperty('--bg2', p.bg2); st.setProperty('--bg3', p.bg3); st.setProperty('--glow', p.glow); };
    if (mode !== 'auto') { const [a, b] = FAMILIES[mode] || FAMILIES.navy; apply(palette((a + b) / 2, mode === 'charcoal' || mode === 'graphite' ? 5 : 16)); return; }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let idx = -1, timer;
    const tick = () => { const [i, p] = autoPalette(idx); idx = i; apply(p); if (!reduce) timer = setTimeout(tick, 6000 + Math.random() * 4000); };
    timer = setTimeout(tick, 400);
    return () => clearTimeout(timer);
  }, [mode]);
  return <ThemeCtx.Provider value={{ mode, setMode }}>{children}</ThemeCtx.Provider>;
}
export const THEME_MODES = ['auto', ...Object.keys(FAMILIES)];

export function Background() {
  return <div className="bg" aria-hidden="true"><i className="blob b1" /><i className="blob b2" /><i className="blob b3" /><i className="grid-lines" /></div>;
}

/* ---------- Pointer + scroll effects (tilt, spotlight, reveal, progress bar) ---------- */
export function Effects() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.documentElement;
    const SEL = '.card, .step, .reveal-me, .mod, .stat';
    const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0.06 });
    let n = 0;
    const watch = (el) => {
      if (el.nodeType !== 1) return;
      const list = el.matches?.(SEL) ? [el, ...el.querySelectorAll(SEL)] : [...el.querySelectorAll(SEL)];
      list.forEach((x) => { if (!x.classList.contains('reveal')) { x.style.setProperty('--d', (n++ % 6) * 60 + 'ms'); x.classList.add('reveal'); if (reduce) x.classList.add('in'); else io.observe(x); } });
    };
    const rootEl = document.getElementById('root');
    watch(rootEl);
    const mo = new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach(watch)));
    mo.observe(rootEl, { childList: true, subtree: true });
    const bar = document.getElementById('scrollbar');
    const onScroll = () => { const max = root.scrollHeight - innerHeight; if (bar) bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`; };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const fine = !reduce && !window.matchMedia('(pointer: coarse)').matches;
    let raf = 0, last;
    const move = (e) => {
      last = e; if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0; const ev = last;
        root.style.setProperty('--mx', ((ev.clientX / innerWidth) * 2 - 1).toFixed(3));
        root.style.setProperty('--my', ((ev.clientY / innerHeight) * 2 - 1).toFixed(3));
        const card = ev.target.closest?.('.card, .step');
        if (card) { const r = card.getBoundingClientRect(); card.style.setProperty('--px', ev.clientX - r.left + 'px'); card.style.setProperty('--py', ev.clientY - r.top + 'px'); }
        const t = ev.target.closest?.('.tilt');
        if (t) { const r = t.getBoundingClientRect(); t.style.setProperty('--ry', (((ev.clientX - r.left) / r.width - 0.5) * 9).toFixed(2) + 'deg'); t.style.setProperty('--rx', ((0.5 - (ev.clientY - r.top) / r.height) * 9).toFixed(2) + 'deg'); }
      });
    };
    const leave = (e) => { const t = e.target.closest?.('.tilt'); if (t && !t.contains(e.relatedTarget)) { t.style.setProperty('--rx', '0deg'); t.style.setProperty('--ry', '0deg'); } };
    if (fine) { addEventListener('pointermove', move, { passive: true }); addEventListener('pointerout', leave); }
    return () => { removeEventListener('scroll', onScroll); io.disconnect(); mo.disconnect(); removeEventListener('pointermove', move); removeEventListener('pointerout', leave); };
  }, []);
  return <div id="scrollbar" className="scrollbar" aria-hidden="true" />;
}

/* ---------- Startup animation ---------- */
export function Preloader() {
  const [state, setState] = useState(() => (sessionStorage.getItem('hkpk_seen') ? 'gone' : 'show'));
  useEffect(() => {
    if (state === 'gone') return;
    try { sessionStorage.setItem('hkpk_seen', '1'); } catch { /* ignore */ }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t1 = setTimeout(() => setState('leave'), reduce ? 300 : 1400);
    const t2 = setTimeout(() => setState('gone'), reduce ? 500 : 2000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (state === 'gone') return null;
  return (
    <div className={'preloader' + (state === 'leave' ? ' leave' : '')} aria-hidden="true">
      <div className="pl-logo"><img src="/logo.png" alt="" /><i className="pl-scan" /></div>
      <div className="pl-bar"><i /></div>
      <p className="pl-text">BECOME HACKER KPK<span>_</span></p>
    </div>
  );
}

/* ---------- Navigation ---------- */
const MORE = [['/developer', 'Developer'], ['/internship', 'Internship'], ['/portfolio', 'Portfolio'], ['/business', 'Business'], ['/jobs', 'Jobs'], ['/about', 'About Us'], ['/mission', 'Our Mission'], ['/privacy', 'Privacy Policy'], ['/disclaimer', 'Disclaimer'], ['/contact', 'Contact Us'], ['/verify', 'Verify Certificate']];

function LangToggle() {
  const { lang, setLang, t } = useLang();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const f = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const k = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', f); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k); };
  }, [open]);
  const cur = LANGS.find(([c]) => c === lang) || LANGS[0];
  return (
    <div className="lang-dd" ref={box} dir="ltr">
      <button type="button" className={'lang-btn' + (open ? ' on' : '')} aria-haspopup="listbox" aria-expanded={open} aria-label={t('Language')} title={t('Language')} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M3 12h18M12 3c2.6 2.7 2.6 15.3 0 18M12 3c-2.6 2.7-2.6 15.3 0 18" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        <span lang={cur[0]}>{cur[1]}</span>
        <svg className="lang-chev" viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <ul className="lang-menu" role="listbox">
          {LANGS.map(([c, short, full], i) => (
            <li key={c} role="option" aria-selected={lang === c} style={{ '--d': `${60 + i * 45}ms` }}>
              <button type="button" lang={c} className={lang === c ? 'on' : ''} onClick={() => { setLang(c); setOpen(false); }}><span>{full}</span>{lang === c && <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Navbar() {
  const { t } = useLang();
  const refUser = useAuth().user;
  useEffect(() => {
    try { const r = new URLSearchParams(location.search).get('ref'); if (r && /^[A-Za-z0-9]{4,16}$/.test(r)) localStorage.setItem('hkpk_ref', r.toUpperCase()); } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    if (!refUser) return;
    let r = null; try { r = localStorage.getItem('hkpk_ref'); } catch { /* ignore */ }
    if (!r) return;
    rpc('apply_referral', { p_code: r }).catch(() => {}).finally(() => { try { localStorage.removeItem('hkpk_ref'); } catch { /* ignore */ } });
  }, [refUser]);
  const { user, profile, isAdmin, logout } = useAuth();
  const { mode, setMode } = useTheme();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { const f = () => setScrolled(window.scrollY > 8); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
  const [more, setMore] = useState(false);
  const [acct, setAcct] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  const box = useRef(null), acctBox = useRef(null);
  useEffect(() => { setOpen(false); setMore(false); setAcct(false); }, [loc.pathname]);
  useEffect(() => {
    const off = (e) => { if (!box.current?.contains(e.target)) setMore(false); if (!acctBox.current?.contains(e.target)) setAcct(false); };
    const esc = (e) => { if (e.key === 'Escape') { setMore(false); setAcct(false); setOpen(false); } };
    document.addEventListener('pointerdown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', esc); };
  }, []);
  const initials = (profile?.full_name || user?.email || '?').slice(0, 1).toUpperCase();

  return (
    <header className={'nav' + (scrolled ? ' scrolled' : '')}>
      <div className="container nav-in">
        <Link to="/" className="logo" aria-label="HACKER KPK home" onClick={(e) => { e.preventDefault(); if (location.pathname === '/') location.reload(); else location.assign('/'); }}><img src="/logo-mark.png" alt="" /><span className="logo-txt">{'HACKER KPK'.split('').map((c, i) => <b key={i} style={{ '--i': i }}>{c === ' ' ? '\u00a0' : c}</b>)}</span></Link>
        <button className="burger" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}><i /><i /><i /></button>
        <nav className={'menu' + (open ? ' open' : '')} aria-label="Main">
          <NavLink to="/" end>{t('Home')}</NavLink>
          <NavLink to="/trainings">{t('Trainings')}</NavLink>
          <NavLink to="/projects">{t('Projects')}</NavLink>
          <NavLink to="/hackers">{t('Hackers')}</NavLink>
          <NavLink to="/portal">{t('Student Portal')}</NavLink>
          <div className="more" ref={box}>
            <button className="link" onClick={() => setMore(!more)} aria-expanded={more} aria-haspopup="true">{t('More')} <span className={'chev' + (more ? ' up' : '')}>▾</span></button>
            {more && <div className="dropdown" role="menu">{MORE.map(([to, label]) => <NavLink key={to} to={to} role="menuitem">{t(label)}</NavLink>)}</div>}
          </div>
          <span className="nav-sep" />
          {user ? (
            <div className="more" ref={acctBox}>
              <button className="avatar-btn" onClick={() => setAcct(!acct)} aria-label="Account menu" aria-expanded={acct}>
                {profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : <span>{initials}</span>}
              </button>
              {acct && (
                <div className="dropdown right" role="menu">
                  <div className="dd-head"><b>{profile?.full_name || 'Student'}</b><span>{user.email}</span></div>
                  <NavLink to="/portal">Student Portal</NavLink>
                  <NavLink to="/portal/settings">{t('Account settings')}</NavLink>
                  {isAdmin && <NavLink to="/admin">Hacker Portal (Admin)</NavLink>}
                  <div className="dd-theme">
                    <label htmlFor="theme-sel">Theme</label>
                    <select id="theme-sel" value={mode} onChange={(e) => setMode(e.target.value)}>
                      {THEME_MODES.map((m) => <option key={m} value={m}>{m === 'auto' ? 'Auto (shifting)' : m[0].toUpperCase() + m.slice(1)}</option>)}
                    </select>
                  </div>
                  <button className="link" onClick={async () => { await logout(); nav('/'); }}>{t('Log out')}</button>
                </div>
              )}
            </div>
          ) : (
            <>
              <NavLink to="/login">{t('Login')}</NavLink>
              <Link to="/register" className="btn sm">{t('Register')}</Link>
            </>
          )}
          <span className="nav-sep" />
          <LangToggle />
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  const { mode, setMode } = useTheme();
  const { t } = useLang();
  return (
    <footer className="footer">
      <div className="container foot-in">
        <div>
          <div className="foot-logo-wrap"><img src="/logo.png" alt="HACKER KPK" className="foot-logo" /><i className="foot-shine" aria-hidden="true" /></div>
          <p className="foot-about">{t('The hacker training for anyone across Khyber Pakhtunkhwa, and beyond, ready to learn, build real skills, and never let cost hold them back.')}</p>
        </div>
        <div className="foot-col"><b>{t('Learn')}</b><Link to="/trainings">{t('Trainings')}</Link><Link to="/projects">{t('Projects')}</Link><Link to="/portal">{t('Student Portal')}</Link><Link to="/verify">{t('Verify Certificate')}</Link><Link to="/affiliate">{t('Affiliate')}</Link><Link to="/community">{t('Community')}</Link></div>
        <div className="foot-col"><b>{t('Company')}</b><Link to="/developer">{t('Developer')}</Link><Link to="/internship">{t('Internship')}</Link><Link to="/portfolio">{t('Portfolio')}</Link><Link to="/business">{t('Business')}</Link><Link to="/jobs">{t('Jobs')}</Link><Link to="/about">{t('About Us')}</Link><Link to="/mission">{t('Our Mission')}</Link><Link to="/hackers">{t('Hackers')}</Link><Link to="/contact">{t('Contact Us')}</Link></div>
        <div className="foot-col"><b>{t('Legal')}</b><Link to="/privacy">{t('Privacy Policy')}</Link><Link to="/disclaimer">{t('Disclaimer')}</Link>
          <label className="mini" htmlFor="theme-foot" style={{ marginTop: 10 }}>Background theme</label>
          <select id="theme-foot" className="sm-select" value={mode} onChange={(e) => setMode(e.target.value)}>
            {THEME_MODES.map((m) => <option key={m} value={m}>{m === 'auto' ? 'Auto (shifting)' : m[0].toUpperCase() + m.slice(1)}</option>)}
          </select>
          <Socials />
        </div>
      </div>
      <div className="container foot-bottom mini">© {Math.max(2027, new Date().getFullYear())} HACKER KPK · Khyber Pakhtunkhwa, Pakistan · <a className="foot-link" href="https://hackerkpk.com">hackerkpk.com</a></div>
    </footer>
  );
}
