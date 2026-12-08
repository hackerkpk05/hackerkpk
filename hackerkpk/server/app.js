import 'dotenv/config';
import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB } from './lib/db.js';
import authRoutes from './routes/auth.js';
import publicRoutes, { configHandler } from './routes/public.js';
import learnRoutes from './routes/learn.js';
import adminRoutes from './routes/admin.js';
import paymentRoutes, { stripeWebhook } from './routes/payments.js';
import { ensureTrainings } from './lib/trainings.js';

const app = express();
app.set('trust proxy', 1); // behind Vercel / a proxy: needed for correct rate limiting
// Popups (Google / PayPal) need same-origin-allow-popups.
app.use(helmet({ contentSecurityPolicy: false, crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' } }));
app.use(cors({ origin: process.env.CLIENT_URL || true }));

// Config does not need the database, so the site can always load its settings.
app.get('/api/public/config', configHandler);

// Health check: shows which settings exist (never their values) and whether MongoDB answers. Open /api/health to debug.
app.get('/api/health', async (_req, res) => {
  const has = (k) => !!process.env[k];
  const out = {
    ok: true,
    env: {
      MONGODB_URI: has('MONGODB_URI'),
      SUPABASE_URL: has('SUPABASE_URL') || has('NEXT_PUBLIC_SUPABASE_URL'),
      SUPABASE_KEY: has('SUPABASE_ANON_KEY') || has('SUPABASE_PUBLISHABLE_KEY') || has('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
      ADMIN_EMAIL: has('ADMIN_EMAIL'),
      PAYPAL: has('PAYPAL_CLIENT_ID') && has('PAYPAL_CLIENT_SECRET'),
      PAYPAL_LIVE: process.env.PAYPAL_ENV === 'live',
      STRIPE_SECRET_KEY: has('STRIPE_SECRET_KEY'),
      STRIPE_WEBHOOK_SECRET: has('STRIPE_WEBHOOK_SECRET'),
    },
  };
  try { await connectDB(); out.mongo = 'connected'; }
  catch (e) { out.ok = false; out.mongo = 'failed: ' + (e.name || 'error') + (/auth/i.test(e.message) ? ' (wrong username or password)' : /ENOTFOUND|ECONN|timed out|selection/i.test(e.message) ? ' (cannot reach Atlas: allow 0.0.0.0/0 in Atlas Network Access)' : ''); }
  res.status(out.ok ? 200 : 503).json(out);
});

// Make sure MongoDB is connected before any API route runs.
app.use('/api', async (_req, res, next) => {
  try {
    await connectDB();
    await ensureTrainings();
    next();
  } catch (e) {
    console.error('Startup error:', e.message);
    res.status(503).json({ error: 'The database is not reachable yet. Open /api/health to see what is missing.' });
  }
});

// Stripe webhook needs the raw body, so it goes before express.json()
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), stripeWebhook);

app.use(express.json({ limit: '200kb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 60 }), authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/learn', learnRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// Local production mode: serve the built React app (on Vercel the static files are served by Vercel itself).
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err?.name === 'ValidationError') return res.status(400).json({ error: err.message });
  res.status(500).json({ error: 'Server error' });
});

export default app;
