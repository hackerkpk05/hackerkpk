// Diagnostic: which login providers are switched on and whether the OAuth hand-off works.
// Returns booleans and status codes only, never keys or secrets.  https://hackerkpk.com/api/auth-status
export default async function handler(_req, res) {
  const url = process.env.VITE_SUPABASE_URL || 'https://iikonyvojyoqkefibqlk.supabase.co';
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlpa29ueXZvanlvcWtlZmlicWxrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0MzYzNzQsImV4cCI6MjExMjAxMjM3NH0.1c3rVdYiGaZ1wg3zGqGeFF4yOUfmdz06TdeMSqgs-_w';
  const out = { time: new Date().toISOString() };
  try {
    const s = await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })).json();
    const ext = s.external || {};
    out.enabled = Object.fromEntries(['email', 'phone', 'google', 'github', 'x', 'twitter', 'facebook'].map((k) => [k, !!ext[k]]));
    out.mailer_autoconfirm = !!s.mailer_autoconfirm;
  } catch (e) { out.settings_error = e.name; }
  out.providers = {};
  for (const p of ['google', 'github', 'x']) {
    const o = {};
    try {
      const r = await fetch(`${url}/auth/v1/authorize?provider=${p}&redirect_to=${encodeURIComponent('https://hackerkpk.com/auth/callback')}`, { redirect: 'manual', headers: { apikey: key } });
      o.supabase_status = r.status;
      const loc = r.headers.get('location');
      if (loc) {
        o.goes_to = new URL(loc, url).host;
        if (p === 'google') {
          const g = await fetch(loc, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36' } });
          const body = await g.text();
          o.google_status = g.status;
          o.google_flags = ['org_internal', 'redirect_uri_mismatch', 'invalid_client', 'access_blocked', 'deleted_client', 'disallowed_useragent'].filter((f) => body.includes(f));
          o.google_goes_to_signin = (g.headers.get('location') || '').includes('accounts.google.com') || /ServiceLogin|identifier/i.test(body.slice(0, 20000));
        }
      } else { try { o.supabase_message = String((await r.text()).slice(0, 160)); } catch { /* none */ } }
    } catch (e) { o.error = e.name; }
    out.providers[p] = o;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(out);
}
