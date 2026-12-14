import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../lib/i18n.jsx';

const TRAIL = 14;

export default function Developer() {
  const { t } = useLang();
  const wrap = useRef(null), top = useRef(null), name = useRef(null);

  // Brush reveal: image 2 is painted in under the cursor with a soft, trailing, easing brush.
  useEffect(() => {
    const el = wrap.current, img = top.current; if (!el || !img) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pts = Array.from({ length: TRAIL }, () => ({ x: -999, y: -999 }));
    let tx = -999, ty = -999, active = false, strength = 0, raf = 0, t0 = performance.now(), last = 0;
    const draw = (now) => {
      raf = requestAnimationFrame(draw);
      const r = el.getBoundingClientRect(); if (!r.width) return;
      if (!active) { // idle: a slow ghost brush wanders so touch screens and idle visitors still see the effect
        const k = (now - t0) / 1000;
        tx = r.width * (0.5 + 0.28 * Math.sin(k * 0.8)); ty = r.height * (0.5 + 0.26 * Math.sin(k * 1.1 + 1));
      }
      strength += ((active ? 1 : 0.55) - strength) * 0.08;
      pts[0].x += (tx - pts[0].x) * 0.28; pts[0].y += (ty - pts[0].y) * 0.28;
      for (let i = 1; i < TRAIL; i++) { pts[i].x += (pts[i - 1].x - pts[i].x) * 0.34; pts[i].y += (pts[i - 1].y - pts[i].y) * 0.34; }
      if (pts[0].x < -900) { pts.forEach((p) => { p.x = tx; p.y = ty; }); }
      const base = r.width * 0.2;
      const layers = pts.map((p, i) => { const rad = (base * (1 - i / (TRAIL * 1.25)) * (0.6 + 0.4 * strength)).toFixed(1); return `radial-gradient(circle ${rad}px at ${p.x.toFixed(1)}px ${p.y.toFixed(1)}px, #000 0%, rgba(0,0,0,.85) 38%, transparent 100%)`; }).join(',');
      img.style.webkitMaskImage = layers; img.style.maskImage = layers;
      if (now - last > 40) { last = now; el.style.setProperty('--bx', `${pts[0].x.toFixed(0)}px`); el.style.setProperty('--by', `${pts[0].y.toFixed(0)}px`); }
    };
    const move = (e) => { const r = el.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top; active = true; };
    const leave = () => { active = false; t0 = performance.now(); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerdown', move); el.addEventListener('pointerleave', leave); el.addEventListener('pointercancel', leave);
    if (!reduce) raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); el.removeEventListener('pointermove', move); el.removeEventListener('pointerdown', move); el.removeEventListener('pointerleave', leave); el.removeEventListener('pointercancel', leave); };
  }, []);

  // 3D tilt of the name block with the mouse
  const tilt = (e) => {
    const el = name.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--nx', `${(x * 2).toFixed(3)}`); el.style.setProperty('--ny', `${(y * 2).toFixed(3)}`);
  };
  const untilt = () => { const el = name.current; if (el) { el.style.setProperty('--nx', '0'); el.style.setProperty('--ny', '0'); } };

  const words = ['Sayed', 'Mohsin', 'Ali'];
  let n = 0;
  return (
    <section className="dev">
      <div className="dev-bg" aria-hidden="true"><i /><i /><i /></div>
      <div className="container dev-in">
        <div className="dev-photo-wrap">
          <div ref={wrap} className="dev-photo" tabIndex={0} aria-label="Sayed Mohsin Ali">
            <img className="p1" src="/dev-1.jpg" alt="Sayed Mohsin Ali" width="450" height="450" />
            <img ref={top} className="p2" src="/dev-2.jpg" alt="" width="450" height="450" />
            <i className="dev-scan" aria-hidden="true" />
            <i className="dev-cursor" aria-hidden="true" />
          </div>
          <span className="dev-ring r1" aria-hidden="true" /><span className="dev-ring r2" aria-hidden="true" />
        </div>
        <div className="dev-text">
          <span className="badge">{t('Developer · Founder')}</span>
          <h1 ref={name} className="dev-name3d" onMouseMove={tilt} onMouseLeave={untilt} aria-label="Sayed Mohsin Ali">
            {words.map((w) => (
              <span key={w} className="dw" aria-hidden="true">
                {w.split('').map((c) => <b key={n} style={{ '--i': n++ }}>{c}</b>)}
              </span>
            ))}
          </h1>
          <div className="dev-sub mono">HACKER KPK · {t('Developer behind HACKER KPK')}</div>
          <p className="dev-bio">{t('I am the developer behind the HACKER KPK platform, built to bring quality and affordable hacker training to everyone across Khyber Pakhtunkhwa, Pakistan.')}</p>
          <p className="dev-bio">{t('My goal is simple: to turn passionate learners into confident, professional hackers.')}</p>
          <blockquote className="dev-quote">“Become HACKER KPK”</blockquote>
          <div className="chips"><span className="pill">Since 2019</span><span className="pill">Khyber Pakhtunkhwa</span><span className="pill">Always legal</span></div>
          <div className="cta dev-cta"><Link to="/trainings" className="btn">{t('Explore trainings')}</Link><Link to="/contact" className="btn ghost">{t('Contact')}</Link></div>
        </div>
      </div>
    </section>
  );
}
