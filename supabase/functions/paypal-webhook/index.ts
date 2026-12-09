// HACKER KPK - PayPal webhook (signature verified with PayPal). Idempotent: finalize_payment ignores duplicates.
// Secrets: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV, PAYPAL_WEBHOOK_ID.
// PayPal webhook URL: https://iikonyvojyoqkefibqlk.supabase.co/functions/v1/paypal-webhook
// Events: PAYMENT.CAPTURE.COMPLETED, PAYMENT.CAPTURE.DENIED, PAYMENT.CAPTURE.PENDING, PAYMENT.CAPTURE.REFUNDED, PAYMENT.CAPTURE.REVERSED
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const env = (k: string) => Deno.env.get(k) ?? '';
const PP = () => (env('PAYPAL_ENV') === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com');

async function ppToken(): Promise<string> {
  const r = await fetch(`${PP()}/v1/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + btoa(`${env('PAYPAL_CLIENT_ID')}:${env('PAYPAL_CLIENT_SECRET')}`), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });
  if (!r.ok) throw new Error('PayPal auth failed');
  return (await r.json()).access_token;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!env('PAYPAL_WEBHOOK_ID') || !env('PAYPAL_CLIENT_ID')) return new Response('Not configured', { status: 503 });
  const raw = await req.text();
  let event: any;
  try { event = JSON.parse(raw); } catch { return new Response('Bad request', { status: 400 }); }

  const h = (k: string) => req.headers.get(k) ?? '';
  const token = await ppToken();
  const v = await fetch(`${PP()}/v1/notifications/verify-webhook-signature`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      auth_algo: h('paypal-auth-algo'), cert_url: h('paypal-cert-url'), transmission_id: h('paypal-transmission-id'),
      transmission_sig: h('paypal-transmission-sig'), transmission_time: h('paypal-transmission-time'),
      webhook_id: env('PAYPAL_WEBHOOK_ID'), webhook_event: event,
    }),
  });
  const verdict = await v.json().catch(() => ({}));
  if (verdict.verification_status !== 'SUCCESS') return new Response('Invalid signature', { status: 400 });

  const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const r = event.resource ?? {};
  try {
    switch (event.event_type) {
      case 'PAYMENT.CAPTURE.COMPLETED': {
        if (!r.custom_id) break;
        const { error } = await admin.rpc('finalize_payment', {
          p_payment: r.custom_id, p_capture_id: r.id, p_amount: Number(r.amount?.value), p_currency: r.amount?.currency_code,
          p_payer: null, p_raw: event,
        });
        if (error) throw error;
        break;
      }
      case 'PAYMENT.CAPTURE.PENDING':
        if (r.custom_id) await admin.from('payments').update({ status: 'pending', provider_capture_id: r.id }).eq('id', r.custom_id).neq('status', 'completed');
        break;
      case 'PAYMENT.CAPTURE.DENIED':
      case 'PAYMENT.CAPTURE.DECLINED':
        if (r.custom_id) await admin.from('payments').update({ status: 'failed', failure_reason: event.event_type }).eq('id', r.custom_id).neq('status', 'completed');
        break;
      case 'PAYMENT.CAPTURE.REFUNDED':
      case 'PAYMENT.CAPTURE.REVERSED': {
        const captureId = event.event_type === 'PAYMENT.CAPTURE.REVERSED' ? r.id
          : (r.links ?? []).find((l: { rel: string }) => l.rel === 'up')?.href?.split('/').pop();
        if (!captureId) break;
        const { data: pay } = await admin.from('payments').update({ status: 'refunded', failure_reason: event.event_type })
          .eq('provider_capture_id', captureId).select('id').maybeSingle();
        if (pay) await admin.from('enrollments').update({ status: 'revoked' }).eq('payment_id', pay.id);
        break;
      }
    }
  } catch (e) {
    console.error('webhook error', e);
    return new Response('Error', { status: 500 }); // PayPal retries
  }
  return new Response('ok');
});
