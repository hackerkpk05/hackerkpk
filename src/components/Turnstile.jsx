import { useEffect, useRef, useState } from 'react';

// Cloudflare Turnstile. The site key is PUBLIC by design; the secret key lives only in Supabase.
export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAGzmIuFMx-njbsmP';

let loader;
function loadScript() {
  if (window.turnstile) return Promise.resolve();
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true; s.defer = true;
      s.onload = resolve;
      s.onerror = () => { loader = null; reject(new Error('load')); };
      document.head.appendChild(s);
    });
  }
  return loader;
}

// Mount with a changing `key` to get a fresh challenge (tokens are single-use).
export default function Turnstile({ onToken }) {
  const box = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let id, dead = false;
    onToken('');
    loadScript().then(() => {
      if (dead || !box.current) return;
      id = window.turnstile.render(box.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'auto',
        callback: (tok) => { setFailed(false); onToken(tok); },
        'expired-callback': () => onToken(''),
        'timeout-callback': () => onToken(''),
        'error-callback': () => { onToken(''); setFailed(true); },
      });
    }).catch(() => setFailed(true));
    return () => { dead = true; try { if (id != null) window.turnstile.remove(id); } catch { /* ignore */ } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="cf-wrap">
      <div ref={box} />
      {failed && <p className="mini" style={{ color: 'var(--bad, #ff6b6b)' }}>Security check could not load. Disable ad-blockers for this site, refresh, and try again.</p>}
    </div>
  );
}
