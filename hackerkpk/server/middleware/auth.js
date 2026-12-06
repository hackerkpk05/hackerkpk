import mongoose from 'mongoose';
import { User } from '../models/index.js';

// Login is handled by Supabase Auth (email, password, Google, password reset).
// The browser sends its Supabase access token; we ask Supabase who it belongs to,
// then use (or create) the matching user in MongoDB, which holds roles and learning data.

const SB_URL = () => process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SB_KEY = () => process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const cache = new Map(); // token -> { u, exp }  (kept for 60 seconds to avoid calling Supabase on every request)

async function supabaseUser(token) {
  const hit = cache.get(token);
  if (hit && hit.exp > Date.now()) return hit.u;
  const r = await fetch(`${SB_URL()}/auth/v1/user`, {
    headers: { apikey: SB_KEY(), Authorization: `Bearer ${token}` },
  });
  if (!r.ok) return null;
  const u = await r.json();
  if (!u?.id) return null;
  if (cache.size > 500) cache.clear();
  cache.set(token, { u, exp: Date.now() + 60_000 });
  return u;
}

async function syncUser(su) {
  const email = String(su.email || '').toLowerCase();
  const confirmed = !!su.email_confirmed_at;
  const meta = su.user_metadata || {};
  // Admin = the email in ADMIN_EMAIL, and only once that email is confirmed (so nobody can claim it by signing up first).
  const adminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase();
  const isAdmin = !!adminEmail && confirmed && email === adminEmail;

  const find = async () => (await User.findOne({ supabaseId: su.id })) || (confirmed && email ? await User.findOne({ email }) : null);
  let user = await find();
  if (!user) {
    try {
      user = await User.create({
        supabaseId: su.id, email,
        name: String(meta.full_name || meta.name || email.split('@')[0] || 'Student').slice(0, 80),
        city: typeof meta.city === 'string' ? meta.city.slice(0, 60) : undefined,
        avatar: meta.avatar_url || meta.picture,
        role: isAdmin ? 'admin' : 'student',
        lastLoginAt: new Date(),
      });
    } catch (e) {
      if (e?.code !== 11000) throw e;
      user = await find(); // two first requests at once: the other one created it
      if (!user) throw e;
    }
  }
  let dirty = false;
  if (!user.supabaseId) { user.supabaseId = su.id; dirty = true; }
  if (isAdmin && user.role !== 'admin') { user.role = 'admin'; dirty = true; }
  if (dirty) await user.save();
  return user;
}

export const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, avatar: u.avatar });

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token || token.length > 4000) return res.status(401).json({ error: 'Login required' });
  let su;
  try { su = await supabaseUser(token); }
  catch (e) { console.error('Supabase auth check failed:', e.message); return res.status(503).json({ error: 'Login service is not reachable' }); }
  if (!su) return res.status(401).json({ error: 'Invalid or expired session' });
  req.user = await syncUser(su);
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Admins only' });
  next();
}

// Rejects malformed ids early so they never reach Mongoose as a CastError.
export const validId = (...names) => (req, res, next) => {
  for (const n of names) {
    const v = req.params[n] ?? req.body?.[n];
    if (typeof v !== 'string' || !mongoose.isValidObjectId(v)) return res.status(400).json({ error: 'Invalid id' });
  }
  next();
};

export const pick = (obj = {}, keys) => Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));
