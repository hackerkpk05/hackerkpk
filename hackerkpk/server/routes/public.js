import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { Course, Hacker, Certificate, Message, Setting } from '../models/index.js';
import { connectDB } from '../lib/db.js';

const r = Router();
const PKR_PER_USD = () => Number(process.env.PKR_PER_USD) || 280;

// Everything here is safe to show in the browser (no secrets).
// Payment details come from Admin > Settings (database), with environment variables as a fallback.
async function paymentSettings() {
  let db = {};
  try { await connectDB(); db = (await Setting.findOne({ key: 'payments' }))?.value || {}; } catch { /* database not ready: use env only */ }
  const pick = (k, env) => (db[k] || process.env[env] || '').toString().trim();
  const jn = pick('jazzcashNumber', 'PAY_JAZZCASH_NUMBER'), en = pick('easypaisaNumber', 'PAY_EASYPAISA_NUMBER'), bank = pick('bank', 'PAY_BANK_DETAILS');
  return {
    jazzcash: jn ? { number: jn, name: pick('jazzcashName', 'PAY_JAZZCASH_NAME') } : null,
    easypaisa: en ? { number: en, name: pick('easypaisaName', 'PAY_EASYPAISA_NAME') } : null,
    bank: bank || null,
  };
}

export const configHandler = async (_req, res) => {
  res.json({
    supabaseUrl: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || null,
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || null, // publishable key, safe for browsers
    paypal: { enabled: !!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET), clientId: process.env.PAYPAL_CLIENT_ID || null },
    stripe: !!process.env.STRIPE_SECRET_KEY,
    pkrPerUsd: PKR_PER_USD(),
    contactEmail: process.env.CONTACT_EMAIL || null,
    manual: await paymentSettings(),
  });
};
r.get('/config', configHandler);

// resources (video / drive links) are never public: only enrolled students get them.
r.get('/courses', async (_req, res) => {
  res.json(await Course.find({ published: true }).select('-modules.lessons -resources').sort({ order: 1, pricePKR: 1 }));
});

r.get('/courses/:slug', async (req, res) => {
  const course = await Course.findOne({ slug: String(req.params.slug), published: true })
    .select('-resources')
    .populate({ path: 'instructorIds', match: { permissionGranted: true }, select: 'name handle bio link photo' });
  if (!course) return res.status(404).json({ error: 'Training not found' });
  res.json(course);
});

// Only hackers who gave permission are ever returned.
r.get('/hackers', async (_req, res) => {
  res.json(await Hacker.find({ permissionGranted: true }).select('name handle bio link photo contributedContent'));
});

r.get('/verify/:code', async (req, res) => {
  const code = String(req.params.code).trim().toUpperCase().slice(0, 30);
  const cert = await Certificate.findOne({ code }).populate('user', 'name').populate('course', 'title rankTitle');
  if (!cert || cert.revoked || !cert.user || !cert.course) return res.json({ valid: false });
  res.json({ valid: true, code: cert.code, holder: cert.user.name, course: cert.course.title + (cert.course.rankTitle ? ` (${cert.course.rankTitle})` : ''), type: cert.type, issuedAt: cert.issuedAt });
});

r.post('/contact', rateLimit({ windowMs: 60 * 60 * 1000, max: 5 }), async (req, res) => {
  const { name, email, text } = req.body || {};
  const ok = (v, n) => typeof v === 'string' && v.trim().length > 0 && v.length <= n;
  if (!ok(name, 80) || !ok(email, 120) || !ok(text, 1500)) return res.status(400).json({ error: 'Please fill in name, email and message' });
  await Message.create({ name: name.trim(), email: email.trim(), text: text.trim() });
  res.status(201).json({ ok: true });
});

export default r;
