import { useCallback, useEffect, useRef, useState } from 'react';

export const pkr = (n) => 'PKR ' + Number(n || 0).toLocaleString('en-US');
export const lvl = (n) => 'Level ' + String(n).padStart(2, '0');
export const date = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const dateTime = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
export const bytes = (b) => {
  const n = Number(b || 0);
  if (n < 1024) return n + ' B';
  const u = ['KB', 'MB', 'GB', 'TB']; let i = -1, v = n;
  do { v /= 1024; i++; } while (v >= 1024 && i < u.length - 1);
  return v.toFixed(v < 10 ? 2 : 1) + ' ' + u[i];
};
export const pct = (a, b) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);

// Student rank from XP (lesson +10, first quiz pass +50, approved project +100).
export const RANKS = [
  [0, 'Recruit'], [100, 'Script Explorer'], [300, 'Packet Hunter'], [700, 'Exploit Analyst'], [1200, 'Shadow Operator'], [2000, 'Elite Hacker'],
];
export function rankFor(xp = 0) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++;
  const [min, name] = RANKS[i];
  const next = RANKS[i + 1];
  return { name, min, next: next ? { xp: next[0], name: next[1] } : null, progress: next ? pct(xp - min, next[0] - min) : 100 };
}

// Data loading hook: const { data, error, loading, reload } = useLoad(() => fetchSomething(), [deps]).
export function useLoad(fn, deps = []) {
  const [state, set] = useState({ data: null, error: null, loading: true });
  const alive = useRef(true);
  const run = useCallback(() => {
    set((s) => ({ ...s, loading: true, error: null }));
    return Promise.resolve().then(fn)
      .then((data) => alive.current && set({ data, error: null, loading: false }))
      .catch((e) => alive.current && set({ data: null, error: e.message || String(e), loading: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { alive.current = true; run(); return () => { alive.current = false; }; }, [run]);
  return { ...state, reload: run };
}

// Converts YouTube / Vimeo / Google Drive links into embeddable player URLs.
export function embedUrl(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (/youtube\.com$|youtu\.be$/.test(u.hostname.replace(/^www\./, ''))) {
      const id = u.hostname.includes('youtu.be') ? u.pathname.slice(1) : u.searchParams.get('v') || u.pathname.split('/').pop();
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (u.hostname.includes('vimeo.com')) { const id = u.pathname.split('/').filter(Boolean).pop(); return `https://player.vimeo.com/video/${id}`; }
    if (u.hostname === 'drive.google.com') {
      const m = u.pathname.match(/\/file\/d\/([^/]+)/) || [null, u.searchParams.get('id')];
      return m[1] ? `https://drive.google.com/file/d/${m[1]}/preview` : null;
    }
  } catch { /* not a URL */ }
  return null;
}

export const isUrl = (s) => /^https?:\/\/[^\s]+\.[^\s]+/i.test(String(s || '').trim());
export const isEmail = (s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(s || '').trim());
export const safeName = (s) => String(s).replace(/[^a-zA-Z0-9._-]+/g, '-').slice(-80);
