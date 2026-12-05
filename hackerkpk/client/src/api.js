import { useEffect, useState } from 'react';

const base = '/api';

export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('hkpk_token');
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

export const pkr = (n) => 'PKR ' + Number(n).toLocaleString('en-PK');

// Public settings (Google client id, PayPal client id, rates). Loaded once.
let cfgPromise;
export function useConfig() {
  const [cfg, setCfg] = useState(null);
  useEffect(() => {
    cfgPromise ||= api('/public/config');
    cfgPromise.then(setCfg).catch(() => setCfg({}));
  }, []);
  return cfg;
}

const scripts = {};
export function loadScript(src) {
  scripts[src] ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = true; s.onload = resolve; s.onerror = () => { delete scripts[src]; reject(new Error('Could not load ' + src)); };
    document.head.appendChild(s);
  });
  return scripts[src];
}
