import { useEffect, useMemo, useRef, useState } from 'react';
import { useBrush } from '../lib/useBrush';

// Famous / important places of Khyber Pakhtunkhwa. `id` is the district id in kpk-map.json.
const KEY = [
  { id: 'peshawar', label: 'Peshawar', dx: 0, dy: 38, hub: true },
  { id: 'chitral', label: 'Chitral', dx: 0, dy: -18 },
  { id: 'upper-dir', label: 'Dir', dx: -4, dy: -18 },
  { id: 'swat', label: 'Swat', dx: 0, dy: -16 },
  { id: 'mardan', label: 'Mardan', dx: -18, dy: 34 },
  { id: 'abbottabad', label: 'Abbottabad', dx: 6, dy: 34 },
  { id: 'mansehra', label: 'Mansehra', dx: 12, dy: -16 },
  { id: 'khyber', label: 'Khyber', dx: -4, dy: -16 },
  { id: 'kohat', label: 'Kohat', dx: -6, dy: -16 },
  { id: 'kurram', label: 'Kurram', dx: -22, dy: 30 },
  { id: 'north-waziristan', label: 'N. Waziristan', dx: -30, dy: -16 },
  { id: 'bannu', label: 'Bannu', dx: -14, dy: -16 },
  { id: 'dera-ismail-khan', label: 'D.I. Khan', dx: -8, dy: -16 },
];
// Auto tour: district, famous place, district, ... (places come from kpk-map.json and are all inside KPK)
const TOUR = ['d:peshawar', 'p:khyber-pass', 'd:chitral', 'p:kalash', 'd:swat', 'p:kalam', 'd:mardan', 'p:mingora', 'd:abbottabad', 'p:nathia-gali', 'd:mansehra', 'p:naran',
  'd:khyber', 'p:balakot', 'd:kohat', 'p:tarbela', 'd:kurram', 'p:besham', 'd:north-waziristan', 'p:miranshah', 'd:bannu', 'p:timergara', 'd:dera-ismail-khan', 'p:wana', 'd:upper-dir', 'p:malam-jabba'];
const LINKS = ['chitral', 'swat', 'mardan', 'abbottabad', 'kohat', 'bannu', 'dera-ismail-khan'];

export default function KpkHero() {
  const [map, setMap] = useState(null);
  const [auto, setAuto] = useState(0), [hover, setHover] = useState(null);
  const stage = useRef(null), wrap = useRef(null), top = useRef(null);
  useBrush(wrap, top, 0.4);

  useEffect(() => { let on = true; import('../lib/kpk-map.json').then((m) => on && setMap(m.default || m)); return () => { on = false; }; }, []);

  const byId = useMemo(() => (map ? Object.fromEntries(map.districts.map((d) => [d.id, d])) : {}), [map]);
  const order = useMemo(() => (map ? [...map.districts].sort((a, b) => a.cy - b.cy).map((d) => d.id) : []), [map]);

  // Auto tour through the key places; pauses while the visitor points at a district.
  useEffect(() => {
    if (hover || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const iv = setInterval(() => setAuto((a) => (a + 1) % TOUR.length), 2000);
    return () => clearInterval(iv);
  }, [hover]);

  const [kind, curId] = TOUR[auto].split(':');
  const activeId = hover || (kind === 'd' ? curId : null);     // highlighted district
  const activePlace = hover ? null : (kind === 'p' ? curId : null);
  const keyMap = Object.fromEntries(KEY.map((k) => [k.id, k]));
  const places = map?.places || [];
  const placeName = places.find((x) => x.id === activePlace)?.name;
  const tilt = (e) => {
    const el = stage.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--rx', `${(-y * 5).toFixed(2)}deg`); el.style.setProperty('--ry', `${(x * 7).toFixed(2)}deg`);
  };
  const untilt = () => { const el = stage.current; if (el) { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); } };

  const pesh = byId.peshawar;
  const arc = (a, b) => { const mx = (a.cx + b.cx) / 2, my = (a.cy + b.cy) / 2 - Math.hypot(b.cx - a.cx, b.cy - a.cy) * 0.18; return `M${a.cx} ${a.cy}Q${mx.toFixed(1)} ${my.toFixed(1)} ${b.cx} ${b.cy}`; };
  const act = byId[activeId];
  const tagText = placeName || (act ? act.name : 'Khyber Pakhtunkhwa');

  return (
    <div className="kh" ref={stage} onPointerMove={tilt} onPointerLeave={untilt} style={map ? { aspectRatio: `${map.w} / ${map.h}` } : { aspectRatio: '1000 / 1433' }}>
      <div className="kh-grid" aria-hidden="true" />
      {map && (
        <svg className="kh-svg" viewBox={`0 0 ${map.w} ${map.h}`} role="img" aria-label="Map of Khyber Pakhtunkhwa with its famous regions">
          <defs>
            <filter id="khGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <linearGradient id="khFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#59ffb8" stopOpacity=".20" /><stop offset="1" stopColor="#2fd6a0" stopOpacity=".07" /></linearGradient>
          </defs>
          <path className="kh-outline" d={map.outline} pathLength="1" filter="url(#khGlow)" />
          <g className="kh-districts">
            {map.districts.map((d) => (
              <path key={d.id} d={d.d} className={'kh-d' + (d.id === activeId ? ' on' : '')} style={{ '--i': order.indexOf(d.id) }}
                onPointerEnter={() => setHover(d.id)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(d.id)} onBlur={() => setHover(null)} tabIndex={-1}>
                <title>{d.name}</title>
              </path>
            ))}
          </g>
          {pesh && (
            <g className="kh-links" aria-hidden="true">
              {LINKS.map((id, i) => byId[id] && (
                <g key={id}>
                  <path d={arc(pesh, byId[id])} className="kh-link" style={{ '--i': i }} />
                  <circle r="5" className="kh-dot"><animateMotion dur={`${3.2 + i * 0.5}s`} begin={`${i * 0.6}s`} repeatCount="indefinite" path={arc(pesh, byId[id])} /></circle>
                </g>
              ))}
            </g>
          )}
          <g className="kh-places" aria-hidden="true">
            {places.map((pl) => { const on = pl.id === activePlace; return (
              <g key={pl.id} transform={`translate(${pl.x} ${pl.y})`} className={'kh-place' + (on ? ' on' : '')}>
                <circle className="kh-ring" r="7" /><circle className="kh-pcore" r="4.5" />
                {on && <text y="-16" textAnchor="middle" className="kh-lbl kh-plbl">{pl.name}</text>}
              </g>
            ); })}
          </g>
          <g className="kh-pins">
            {KEY.map((k) => { const d = byId[k.id]; if (!d) return null; const on = k.id === activeId; return (
              <g key={k.id} transform={`translate(${d.cx} ${d.cy})`} className={'kh-pin' + (on ? ' on' : '') + (k.hub ? ' hub' : '')}>
                <circle className="kh-ring" r="9" /><circle className="kh-core" r={k.hub ? 8 : 6} />
                <text x={k.dx} y={k.dy} textAnchor="middle" className="kh-lbl">{k.label}</text>
              </g>
            ); })}
          </g>
        </svg>
      )}
      <div className="kh-logo"><img src="/logo.png" alt="HACKER KPK" width="320" height="192" /></div>
      <div className="kh-tag mono" aria-live="polite">
        <i />{tagText}{!placeName && activeId && keyMap[activeId] && keyMap[activeId].hub ? ' · capital' : ''}
      </div>
      <div className="kh-bust" ref={wrap} tabIndex={0} aria-label="Sayed Mohsin Ali">
        <img className="b1" src="/dev-1-cut.png" alt="Sayed Mohsin Ali" width="600" height="600" />
        <div className="b2wrap"><img ref={top} className="b2" src="/dev-2-aligned.jpg" alt="" width="450" height="450" /></div>
      </div>
    </div>
  );
}
