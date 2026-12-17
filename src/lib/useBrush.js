import { useEffect } from 'react';

const TRAIL = 14;

// Brush reveal: `top` (image 2) is painted in under the pointer with a soft, trailing, easing brush.
// `size` is the brush radius as a fraction of the element width.
export function useBrush(wrap, top, size = 0.2) {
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
      const base = r.width * size;
      const layers = pts.map((p, i) => { const rad = (base * (1 - i / (TRAIL * 1.25)) * (0.6 + 0.4 * strength)).toFixed(1); return `radial-gradient(circle ${rad}px at ${p.x.toFixed(1)}px ${p.y.toFixed(1)}px, #000 0%, rgba(0,0,0,.85) 38%, transparent 100%)`; }).join(',');
      img.style.webkitMaskImage = layers; img.style.maskImage = layers;
      if (now - last > 40) { last = now; el.style.setProperty('--bx', `${pts[0].x.toFixed(0)}px`); el.style.setProperty('--by', `${pts[0].y.toFixed(0)}px`); }
    };
    const move = (e) => { const r = el.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top; active = true; };
    const leave = () => { active = false; t0 = performance.now(); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerdown', move); el.addEventListener('pointerleave', leave); el.addEventListener('pointercancel', leave);
    if (!reduce) raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); el.removeEventListener('pointermove', move); el.removeEventListener('pointerdown', move); el.removeEventListener('pointerleave', leave); el.removeEventListener('pointercancel', leave); };
  }, [wrap, top, size]);
}
