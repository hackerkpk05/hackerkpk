import { createClient } from '@supabase/supabase-js';

// Public values: the URL and anon key are designed to be used in the browser (supabase-js 2.45 needs the JWT-style anon key). Security comes from RLS.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://iikonyvojyoqkefibqlk.supabase.co';
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlpa29ueXZvanlvcWtlZmlicWxrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0MzYzNzQsImV4cCI6MjExMjAxMjM3NH0.1c3rVdYiGaZ1wg3zGqGeFF4yOUfmdz06TdeMSqgs-_w';

export const sb = createClient(SUPABASE_URL, KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
});

// Turns Supabase / Postgres errors into short, friendly messages.
export function friendly(err) {
  const m = (err && (err.message || err.error_description || err.error)) || String(err || '');
  if (/email not confirmed/i.test(m)) return 'Please confirm your email first. Open the link we sent you, then log in.';
  if (/invalid login credentials/i.test(m)) return 'Wrong email or password.';
  if (/already registered|already been registered/i.test(m)) return 'This email already has an account. Please log in.';
  if (/rate limit|too many/i.test(m)) return m.length < 120 && !/rate limit/i.test(m) ? m : 'Too many attempts. Please wait a few minutes and try again.';
  if (/provider is not enabled|unsupported provider/i.test(m)) return 'This sign-in method is not switched on yet. Please use email and password.';
  if (/password should be at least/i.test(m)) return 'Password must be at least 8 characters.';
  if (/JWT|not authenticated|Login required/i.test(m)) return 'Your session expired. Please log in again.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Network problem. Check your internet connection and try again.';
  if (/violates row-level security|permission denied|Admins only/i.test(m)) return 'You do not have permission to do that.';
  return m || 'Something went wrong. Please try again.';
}

// Throws a friendly error when a Supabase call fails, otherwise returns data.
export async function q(promise) {
  const { data, error } = await promise;
  if (error) throw new Error(friendly(error));
  return data;
}

export const rpc = (fn, args) => q(sb.rpc(fn, args));

export async function invoke(name, body) {
  const { data, error } = await sb.functions.invoke(name, { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* ignore */ }
    throw new Error(friendly(msg));
  }
  return data;
}

export async function signedUrl(bucket, path, seconds = 600) {
  const { data, error } = await sb.storage.from(bucket).createSignedUrl(path, seconds);
  if (error) throw new Error(friendly(error));
  return data.signedUrl;
}
