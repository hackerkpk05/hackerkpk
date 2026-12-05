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
import publicRoutes from './routes/public.js';
import learnRoutes from './routes/learn.js';
import adminRoutes from './routes/admin.js';
import paymentRoutes, { stripeWebhook } from './routes/payments.js';

const app = express();
app.set('trust proxy', 1); // behind Vercel / a proxy: needed for correct rate limiting
// Popups (Google / PayPal) need same-origin-allow-popups.
app.use(helmet({ contentSecurityPolicy: false, crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' } }));
app.use(cors({ origin: process.env.CLIENT_URL || true }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Make sure MongoDB is connected before any API route runs.
app.use('/api', async (_req, res, next) => {
  try {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) throw new Error('SUPABASE_URL / SUPABASE_ANON_KEY are not set');
    await connectDB();
    next();
  } catch (e) {
    console.error('Startup error:', e.message);
    res.status(503).json({ error: 'Service is starting. Please try again in a moment.' });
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
