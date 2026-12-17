import { useEffect, useRef, useState } from 'react';
import { SOCIALS, VISIBLE_SOCIALS } from '../lib/socials';

function tone(hex) {
  const n = parseInt(hex, 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum < 0.18) return ['#ffffff', '#0a0a0c'];          // near-black brands: white tile on a dark page
  return ['#' + hex, lum > 0.6 ? '#0a0a0c' : '#ffffff'];
}

function Icon({ s }) {
  const [bg, fg] = tone(s.hex);
  const style = { '--c': bg, '--f': fg };
  const inner = s.glyph
    ? <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><text x="12" y="17.5" textAnchor="middle" fontSize="17" fontWeight="800" fontFamily="Inter, Arial, sans-serif" fill="currentColor">{s.glyph}</text></svg>
    : <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d={s.path} /></svg>;
  return s.url
    ? <a className="soc" style={style} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={s.name} title={s.name}>{inner}</a>
    : <span className="soc soc-off" style={style} role="img" aria-label={`${s.name} (link coming soon)`} title={`${s.name} · coming soon`} tabIndex={0}>{inner}</span>;
}

export default function Socials() {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const f = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const k = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', f); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k); };
  }, [open]);
  return (
    <div className="socials" ref={box} dir="ltr">
      <div className="soc-row">
        {SOCIALS.slice(0, VISIBLE_SOCIALS).map((s) => <Icon key={s.key} s={s} />)}
        <button type="button" className={'soc soc-more' + (open ? ' on' : '')} aria-expanded={open} aria-label="More social networks" title="More" onClick={() => setOpen(!open)} style={{ '--c': '#ffffff', '--f': '#0a0a0c' }}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      {open && <div className="soc-pop">{SOCIALS.slice(VISIBLE_SOCIALS).map((s, i) => <span key={s.key} style={{ '--d': `${120 + i * 24}ms` }}><Icon s={s} /></span>)}</div>}
    </div>
  );
}
