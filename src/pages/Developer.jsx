import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../lib/i18n.jsx';

export default function Developer() {
  const { t } = useLang();
  const [alt, setAlt] = useState(false);
  const [hover, setHover] = useState(false);
  const card = useRef(null);
  useEffect(() => {
    if (hover || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const id = setInterval(() => setAlt((v) => !v), 3600);
    return () => clearInterval(id);
  }, [hover]);
  const move = (e) => {
    const el = card.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--rx', `${(-y * 12).toFixed(2)}deg`); el.style.setProperty('--ry', `${(x * 14).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`); el.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`);
  };
  const leave = () => { setHover(false); const el = card.current; if (el) { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); } };
  const show2 = hover ? true : alt;

  return (
    <section className="dev">
      <div className="dev-bg" aria-hidden="true"><i /><i /><i /></div>
      <div className="container dev-in">
        <div className="dev-photo-wrap">
          <div ref={card} className={'dev-photo' + (show2 ? ' flip' : '')} onMouseMove={move} onMouseEnter={() => setHover(true)} onMouseLeave={leave} onFocus={() => setHover(true)} onBlur={leave} tabIndex={0} aria-label="Sayed Mohsin Ali">
            <img className="p1" src="/dev-1.jpg" alt="Sayed Mohsin Ali" width="450" height="450" />
            <img className="p2" src="/dev-2.jpg" alt="Sayed Mohsin Ali, hacker mode" width="450" height="450" />
            <i className="dev-scan" aria-hidden="true" />
            <i className="dev-glare" aria-hidden="true" />
            <span className="dev-tag mono">{show2 ? '> hacker mode' : '> developer'}</span>
          </div>
          <span className="dev-ring r1" aria-hidden="true" /><span className="dev-ring r2" aria-hidden="true" />
        </div>
        <div className="dev-text">
          <span className="badge">{t('Developer · Founder')}</span>
          <h1 className="dev-name"><span>Sayed</span> <span>Mohsin</span> <span>Ali</span></h1>
          <div className="dev-sub mono">HACKER KPK · {t('Developer behind HACKER KPK')}</div>
          <p className="dev-bio">{t('I am the developer behind the HACKER KPK platform, built to bring quality and affordable hacker training to everyone across Khyber Pakhtunkhwa, Pakistan.')}</p>
          <p className="dev-bio">{t('My goal is simple: to turn passionate learners into confident, professional hackers.')}</p>
          <blockquote className="dev-quote">“Become HACKER KPK”</blockquote>
          <div className="chips">
            <span className="pill">Since 2019</span><span className="pill">Khyber Pakhtunkhwa</span><span className="pill">Always legal</span>
          </div>
          <div className="cta dev-cta">
            <Link to="/trainings" className="btn">{t('Explore trainings')}</Link>
            <Link to="/contact" className="btn ghost">{t('Contact')}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
