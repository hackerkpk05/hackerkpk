import { Router } from 'express';
import Stripe from 'stripe';
import { Course, Enrollment, PaymentRequest, Setting } from '../models/index.js';
import { requireAuth, validId } from '../middleware/auth.js';

const r = Router();
const livePaymentsEnabled = (_req, res, next) => {
  if (process.env.PAYMENTS_LIVE_ENABLED !== 'true') {
    return res.status(503).json({ error: 'Payments are coming soon. Please check back after merchant onboarding is complete.' });
  }
  next();
};

// ---------- helpers ----------
const stripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error('STRIPE_SECRET_KEY is not set');
  return new Stripe(process.env.STRIPE_SECRET_KEY);
};
const PKR_PER_USD = () => {
  const rate = Number(process.env.PKR_PER_USD);
  if (!Number.isFinite(rate) || rate <= 0) throw new Error('Set a valid PKR_PER_USD exchange rate before enabling PayPal');
  return rate;
};
// PayPal does not support PKR, so the PKR price is converted to USD on the server.
export const usd = (pkr) => (Math.round((pkr / PKR_PER_USD()) * 100) / 100).toFixed(2);
const ppBase = () => (process.env.PAYPAL_ENV === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com');

async function ppToken() {
  const id = process.env.PAYPAL_CLIENT_ID, secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!id || !secret) throw new Error('PayPal keys are not set');
  const resp = await fetch(ppBase() + '/v1/oauth2/token', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });
  const d = await resp.json();
  if (!resp.ok) throw new Error('PayPal auth failed: ' + (d.error_description || resp.status));
  return d.access_token;
}

async function loadCourseForUser(req, res) {
  const course = await Course.findById(req.body.courseId);
  if (!course || !course.published) { res.status(404).json({ error: 'Training not found' }); return null; }
  const already = await Enrollment.findOne({ user: req.user._id, course: course._id, status: 'active' });
  if (already) { res.status(409).json({ error: 'You are already enrolled' }); return null; }
  return course;
}

// ---------- PayPal ----------
// Price is always read from the database, never from the browser.
r.post('/paypal/create-order', livePaymentsEnabled, requireAuth, validId('courseId'), async (req, res) => {
  try {
    const course = await loadCourseForUser(req, res);
    if (!course) return;
    const token = await ppToken();
    const resp = await fetch(ppBase() + '/v2/checkout/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [{
          reference_id: String(course._id),
          custom_id: `${req.user._id}:${course._id}`,
          description: `Hacker KPK: ${course.title}`.slice(0, 120),
          amount: { currency_code: 'USD', value: usd(course.pricePKR) },
        }],
      }),
    });
    const d = await resp.json();
    if (!resp.ok) { console.error('PayPal create error', JSON.stringify(d)); return res.status(502).json({ error: 'PayPal could not start the payment' }); }
    res.json({ id: d.id });
  } catch (e) {
    console.error(e.message);
    res.status(500).json({ error: 'PayPal is not available right now' });
  }
});

r.post('/paypal/capture', livePaymentsEnabled, requireAuth, async (req, res) => {
  try {
    const orderId = req.body?.orderId;
    if (typeof orderId !== 'string' || !/^[A-Za-z0-9_-]{8,40}$/.test(orderId)) return res.status(400).json({ error: 'Bad order' });
    const used = await Enrollment.findOne({ paypalOrderId: orderId });
    if (used) {
      if (String(used.user) !== String(req.user._id)) return res.status(409).json({ error: 'Order already used' });
      return res.json({ ok: true });
    }
    const token = await ppToken();
    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    let resp = await fetch(`${ppBase()}/v2/checkout/orders/${orderId}/capture`, { method: 'POST', headers });
    let d = await resp.json();
    // If the browser retried, the order may already be captured: read it instead.
    if (!resp.ok && d?.details?.some((x) => x.issue === 'ORDER_ALREADY_CAPTURED')) {
      resp = await fetch(`${ppBase()}/v2/checkout/orders/${orderId}`, { headers });
      d = await resp.json();
    }
    const pu = d?.purchase_units?.[0];
    const cap = pu?.payments?.captures?.[0];
    if (!resp.ok || d.status !== 'COMPLETED' || cap?.status !== 'COMPLETED') return res.status(402).json({ error: 'Payment was not completed' });

    const [uid, cid] = String(cap.custom_id || pu.custom_id || '').split(':');
    if (uid !== String(req.user._id)) return res.status(403).json({ error: 'This payment belongs to another account' });
    const course = await Course.findById(cid);
    if (!course) return res.status(404).json({ error: 'Training not found' });
    if (cap.amount?.currency_code !== 'USD' || Number(cap.amount.value).toFixed(2) !== Number(usd(course.pricePKR)).toFixed(2))
      return res.status(402).json({ error: 'Paid amount does not match the price' });

    await Enrollment.findOneAndUpdate(
      { user: req.user._id, course: course._id },
      { status: 'active', provider: 'paypal', paypalOrderId: orderId, paidAmount: Number(cap.amount.value), paidCurrency: 'USD', paidAt: new Date() },
      { upsert: true, setDefaultsOnInsert: true }
    );
    res.json({ ok: true });
  } catch (e) {
    console.error(e.message);
    res.status(500).json({ error: 'Could not confirm the payment. If money was taken, contact us with your PayPal receipt.' });
  }
});

// ---------- Manual payments: JazzCash / Easypaisa / bank transfer ----------
// The student sends the exact amount to the number shown on the site, then submits the transaction id here.
// An admin checks it in the admin portal (Payments tab) and approves, which unlocks the training.
const MANUAL_KEY = { jazzcash: ['jazzcashNumber', 'PAY_JAZZCASH_NUMBER'], easypaisa: ['easypaisaNumber', 'PAY_EASYPAISA_NUMBER'], bank: ['bank', 'PAY_BANK_DETAILS'] };

r.post('/manual', livePaymentsEnabled, requireAuth, validId('courseId'), async (req, res) => {
  const { method, txnId, senderNumber } = req.body || {};
  const keys = MANUAL_KEY[method];
  const saved = (await Setting.findOne({ key: 'payments' }))?.value || {};
  if (!keys || !(saved[keys[0]] || process.env[keys[1]])) return res.status(400).json({ error: 'This payment method is not available' });
  const txn = String(txnId || '').trim();
  if (!/^[A-Za-z0-9._-]{4,60}$/.test(txn)) return res.status(400).json({ error: 'Enter the transaction ID from your payment receipt' });
  const course = await loadCourseForUser(req, res);
  if (!course) return;
  if (await PaymentRequest.exists({ user: req.user._id, course: course._id, status: 'pending' }))
    return res.status(409).json({ error: 'Your payment for this training is already waiting for review' });
  try {
    await PaymentRequest.create({ user: req.user._id, course: course._id, method, txnId: txn, senderNumber: String(senderNumber || '').slice(0, 30), amountPKR: course.pricePKR });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: 'This transaction ID was already submitted' });
    throw e;
  }
  res.status(201).json({ ok: true });
});

r.get('/manual/mine', requireAuth, async (req, res) => {
  res.json(await PaymentRequest.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(20).select('course method status createdAt'));
});

// ---------- Stripe ----------
r.post('/checkout', livePaymentsEnabled, requireAuth, validId('courseId'), async (req, res) => {
  try {
    const course = await loadCourseForUser(req, res);
    if (!course) return;
    const base = process.env.CLIENT_URL || `https://${req.headers.host}`;
    const session = await stripe().checkout.sessions.create({
      mode: 'payment',
      customer_email: req.user.email,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'pkr',
          unit_amount: course.pricePKR * 100, // PKR is a 2-decimal currency in Stripe
          product_data: { name: `Hacker KPK: ${course.title}` },
        },
      }],
      metadata: { userId: String(req.user._id), courseId: String(course._id) },
      success_url: `${base}/dashboard?paid=1`,
      cancel_url: `${base}/courses/${course.slug}?cancelled=1`,
    });
    await Enrollment.findOneAndUpdate(
      { user: req.user._id, course: course._id },
      { stripeSessionId: session.id },
      { upsert: true, setDefaultsOnInsert: true }
    );
    res.json({ url: session.url });
  } catch (e) {
    console.error(e.message);
    res.status(500).json({ error: 'Card payment is not available right now' });
  }
});

// Mounted with express.raw() in app.js so the signature can be verified.
export async function stripeWebhook(req, res) {
  let event;
  try {
    if (!process.env.STRIPE_WEBHOOK_SECRET) return res.status(503).send('Stripe webhook is not configured');
    event = stripe().webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    return res.status(400).send(`Webhook error: ${e.message}`);
  }

  // Fulfil only paid Checkout Sessions. The browser redirect is never proof of payment.
  // Include async success for any eligible delayed payment method enabled in Stripe.
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const session = event.data.object;
    if (session.payment_status === 'paid' && session.mode === 'payment') {
      const userId = session.metadata?.userId;
      const courseId = session.metadata?.courseId;
      if (!userId || !courseId || !validObjectId(userId) || !validObjectId(courseId)) {
        return res.status(400).json({ error: 'Missing or invalid payment metadata' });
      }

      const course = await Course.findById(courseId).select('_id pricePKR published');
      if (!course || !course.published) return res.status(404).json({ error: 'Course not found' });

      // Never unlock a course unless the amount and currency match the server-side course price.
      const expectedMinor = Math.round(Number(course.pricePKR) * 100);
      if (String(session.currency).toLowerCase() !== 'pkr' || Number(session.amount_total) !== expectedMinor) {
        console.error('Stripe amount mismatch', { sessionId: session.id, currency: session.currency, amountTotal: session.amount_total });
        return res.status(400).json({ error: 'Payment amount or currency mismatch' });
      }

      await Enrollment.findOneAndUpdate(
        { user: userId, course: courseId },
        {
          $set: {
            status: 'active',
            provider: 'stripe',
            paidAt: new Date(),
            stripeSessionId: session.id,
            paidAmount: Number(session.amount_total) / 100,
            paidCurrency: 'PKR',
          },
        },
        { upsert: true, setDefaultsOnInsert: true }
      );
    }
  }
  res.json({ received: true });
}

// Keep webhook metadata validation consistent with the MongoDB ObjectId schema.
function validObjectId(value) {
  return /^[a-f\\d]{24}$/i.test(String(value || ''));
}

export default r;
