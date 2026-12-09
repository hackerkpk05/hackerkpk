// HACKER KPK - PayPal Orders API (server side). Actions: status, create, capture.
// Secrets (Supabase > Edge Functions > Secrets): PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV ("sandbox" | "live").
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const env = (k: string) => Deno.env.get(k) ?? '';
const LIVE = () => env('PAYPAL_ENV') === 'live';
const PP = () => (LIVE() ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com');
const ALLOWED_ORIGINS = [/^https:\/\/(www\.)?hackerkpk\.com$/, /^https:\/\/hackerkpk[a-z0-9-]*\.vercel\.app$/, /^http:\/\/localhost:\d+$/];

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

async function ppToken(): Promise<string> {
  const r = await fetch(`${PP()}/v1/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + btoa(`${env('PAYPAL_CLIENT_ID')}:${env('PAYPAL_CLIENT_SECRET')}`), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });
  if (!r.ok) throw new Error('PayPal authentication failed (' + r.status + '). Check PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET / PAYPAL_ENV.');
  return (await r.json()).access_token;
}

async function pp(path: string, init: RequestInit & { requestId?: string } = {}) {
  const token = await ppToken();
  const r = await fetch(`${PP()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=representation',
      ...(init.requestId ? { 'PayPal-Request-Id': init.requestId } : {}) },
  });
  const body = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, body };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  let input: Record<string, unknown> = {};
  try { input = await req.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }
  const configured = !!(env('PAYPAL_CLIENT_ID') && env('PAYPAL_CLIENT_SECRET'));

  if (input.action === 'status') return json({ configured, mode: LIVE() ? 'live' : 'sandbox' });
  if (!configured) return json({ error: 'PayPal is not configured yet. Please try again later or contact us.' }, 503);

  // Who is calling? (verified with Supabase Auth, never trusted from the body)
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const userClient = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user } } = await userClient.auth.getUser(token);
  if (!user) return json({ error: 'Please login first' }, 401);
  const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

  try {
    if (input.action === 'create') {
      const trainingId = String(input.training_id ?? '');
      const origin = String(input.origin ?? '');
      if (!ALLOWED_ORIGINS.some((re) => re.test(origin))) return json({ error: 'Invalid origin' }, 400);
      const { data: t } = await admin.from('trainings').select('id, slug, title, level, price_pkr, published').eq('id', trainingId).maybeSingle();
      if (!t || !t.published) return json({ error: 'Training not found' }, 404);
      const { data: enr } = await admin.from('enrollments').select('status').eq('user_id', user.id).eq('training_id', t.id).maybeSingle();
      if (enr && enr.status !== 'revoked') return json({ error: 'You are already enrolled in this training' }, 409);
      // Rate limit: max 5 new orders per user per hour.
      const since = new Date(Date.now() - 3600_000).toISOString();
      const { count } = await admin.from('payments').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since);
      if ((count ?? 0) >= 5) return json({ error: 'Too many payment attempts. Please wait an hour.' }, 429);

      const { data: rateRow } = await admin.from('website_settings').select('value').eq('key', 'pkr_per_usd').maybeSingle();
      const rate = Number(rateRow?.value);
      if (!(rate > 50 && rate < 2000)) return json({ error: 'Exchange rate is not configured' }, 503);
      const usd = Math.ceil((t.price_pkr / rate) * 100) / 100;

      const { data: pay, error: insErr } = await admin.from('payments').insert({
        user_id: user.id, training_id: t.id, provider: 'paypal', status: 'created', amount_pkr: t.price_pkr,
        amount: usd.toFixed(2), currency: 'USD', exchange_rate: rate, payer_email: user.email,
      }).select('id').single();
      if (insErr) throw insErr;

      const order = await pp('/v2/checkout/orders', {
        method: 'POST', requestId: pay.id,
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [{
            reference_id: t.slug, custom_id: pay.id, invoice_id: `HKPK-${pay.id}`,
            description: `HACKER KPK Level 0${t.level}: ${t.title} (PKR ${t.price_pkr.toLocaleString('en-US')})`,
            amount: { currency_code: 'USD', value: usd.toFixed(2) },
          }],
          payment_source: { paypal: { experience_context: {
            brand_name: 'HACKER KPK', user_action: 'PAY_NOW', shipping_preference: 'NO_SHIPPING', landing_page: 'LOGIN',
            return_url: `${origin}/payment/return`, cancel_url: `${origin}/payment/cancel`,
          } } },
        }),
      });
      if (!order.ok) {
        await admin.from('payments').update({ status: 'failed', failure_reason: `create_order ${order.status}`, raw: order.body }).eq('id', pay.id);
        return json({ error: 'PayPal could not create the order. Please try again.' }, 502);
      }
      await admin.from('payments').update({ provider_order_id: order.body.id, raw: order.body }).eq('id', pay.id);
      const approve = (order.body.links ?? []).find((l: { rel: string }) => l.rel === 'payer-action' || l.rel === 'approve')?.href;
      return json({ order_id: order.body.id, approve_url: approve, amount: usd.toFixed(2), currency: 'USD' });
    }

    if (input.action === 'capture') {
      const orderId = String(input.order_id ?? '');
      if (!/^[A-Z0-9]{8,32}$/.test(orderId)) return json({ error: 'Invalid order' }, 400);
      const { data: pay } = await admin.from('payments').select('*').eq('provider_order_id', orderId).maybeSingle();
      if (!pay || pay.user_id !== user.id) return json({ error: 'Payment not found for this account' }, 404);
      if (pay.status === 'completed') return json({ status: 'completed', duplicate: true });

      let res = await pp(`/v2/checkout/orders/${orderId}/capture`, { method: 'POST', requestId: `cap-${pay.id}`, body: '{}' });
      if (!res.ok && res.body?.details?.[0]?.issue === 'ORDER_ALREADY_CAPTURED') res = await pp(`/v2/checkout/orders/${orderId}`);
      if (!res.ok) {
        const issue = res.body?.details?.[0]?.issue ?? `HTTP ${res.status}`;
        await admin.from('payments').update({ status: issue === 'INSTRUMENT_DECLINED' ? 'created' : 'failed', failure_reason: issue, raw: res.body }).eq('id', pay.id);
        return json({ error: issue === 'INSTRUMENT_DECLINED' ? 'Your payment method was declined. Please try another one.' : 'PayPal could not complete the payment.', issue }, 402);
      }
      const unit = res.body.purchase_units?.[0];
      const cap = unit?.payments?.captures?.[0];
      if (!cap || unit?.custom_id !== pay.id) {
        await admin.from('payments').update({ status: 'failed', failure_reason: 'Order does not match payment', raw: res.body }).eq('id', pay.id);
        return json({ error: 'Payment verification failed' }, 400);
      }
      if (cap.status === 'COMPLETED') {
        const { data: fin, error } = await admin.rpc('finalize_payment', {
          p_payment: pay.id, p_capture_id: cap.id, p_amount: Number(cap.amount.value), p_currency: cap.amount.currency_code,
          p_payer: res.body.payer?.email_address ?? pay.payer_email, p_raw: res.body,
        });
        if (error) throw error;
        return json(fin);
      }
      await admin.from('payments').update({ status: cap.status === 'PENDING' ? 'pending' : 'failed', provider_capture_id: cap.id,
        failure_reason: cap.status_details?.reason ?? cap.status, raw: res.body }).eq('id', pay.id);
      return json({ status: cap.status === 'PENDING' ? 'pending' : 'failed', reason: cap.status_details?.reason });
    }

    if (input.action === 'cancel') {
      const orderId = String(input.order_id ?? '');
      await admin.from('payments').update({ status: 'cancelled' }).eq('provider_order_id', orderId).eq('user_id', user.id).eq('status', 'created');
      return json({ ok: true });
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    console.error('paypal function error', e);
    return json({ error: 'Payment service error. Please try again.' }, 500);
  }
});
