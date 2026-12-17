import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../lib/i18n.jsx';
import { useBrush } from '../lib/useBrush';

export default function Developer() {
  const { t } = useLang();
  const wrap = useRef(null), top = useRef(null), name = useRef(null);

  // Brush reveal (bigger brush: 0.36 of the photo width)
  useBrush(wrap, top, 0.36);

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
            <img ref={top} className="p2" src="/dev-2-aligned.jpg" alt="" width="450" height="450" />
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
