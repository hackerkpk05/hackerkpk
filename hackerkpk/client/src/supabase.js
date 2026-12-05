import { createClient } from '@supabase/supabase-js';
import { api } from './api';

// The Supabase URL and publishable key come from the server (/api/public/config), so they are set once in Vercel.
let promise;
export function getSupabase() {
  promise ||= api('/public/config').then((cfg) => {
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) throw new Error('Login is not set up yet');
    return createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  }).catch((e) => { promise = null; throw e; });
  return promise;
}
