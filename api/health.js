// Health check: https://hackerkpk.com/api/health  (never returns secret values)
export default async function handler(_req, res) {
  const url = process.env.VITE_SUPABASE_URL || 'https://iikonyvojyoqkefibqlk.supabase.co';
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlpa29ueXZvanlvcWtlZmlicWxrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0MzYzNzQsImV4cCI6MjExMjAxMjM3NH0.1c3rVdYiGaZ1wg3zGqGeFF4yOUfmdz06TdeMSqgs-_w';
  const out = { ok: true, time: new Date().toISOString(), checks: {} };
  const check = async (name, fn) => {
    const t = Date.now();
    try { const r = await fn(); out.checks[name] = { ok: r.ok, status: r.status, ms: Date.now() - t }; if (!r.ok) out.ok = false; }
    catch (e) { out.ok = false; out.checks[name] = { ok: false, error: e.name }; }
  };
  await Promise.all([
    check('supabase_auth', () => fetch(`${url}/auth/v1/health`, { headers: { apikey: key } })),
    check('supabase_db', () => fetch(`${url}/rest/v1/trainings?select=id&limit=1`, { headers: { apikey: key } })),
    check('paypal_function', () => fetch(`${url}/functions/v1/paypal`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: '{"action":"status"}' })
      .then(async (r) => { try { out.paypal = await r.clone().json(); } catch {} return r; })),
  ]);
  res.setHeader('Cache-Control', 'no-store');
  res.status(out.ok ? 200 : 503).json(out);
}
