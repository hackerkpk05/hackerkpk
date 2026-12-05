import { Router } from 'express';
import { requireAuth, publicUser } from '../middleware/auth.js';

// Sign-up, login, Google and password reset all happen in Supabase Auth (see client/src/auth.jsx).
const r = Router();
r.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));
export default r;
