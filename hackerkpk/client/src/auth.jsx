import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api';
import { getSupabase } from './supabase';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

const friendly = (m = '') => {
  if (/email not confirmed/i.test(m)) return 'Please confirm your email first. Open the link we sent you, then login.';
  if (/invalid login/i.test(m)) return 'Wrong email or password.';
  if (/already registered|already been registered/i.test(m)) return 'This email already has an account. Please login.';
  if (/rate limit|too many/i.test(m)) return 'Too many attempts. Please wait a few minutes and try again.';
  if (/provider is not enabled|unsupported provider/i.test(m)) return 'Google login is not switched on yet. Use email and password for now.';
  return m || 'Something went wrong. Please try again.';
};
const fail = (error) => { if (error) throw new Error(friendly(error.message)); };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  // Keep our API token in sync with the Supabase session, then load the app user (role, name) from our server.
  const loadUser = async (session) => {
    if (!session) { localStorage.removeItem('hkpk_token'); setUser(null); return; }
    localStorage.setItem('hkpk_token', session.access_token);
    try { setUser((await api('/auth/me')).user); } catch { setUser(null); }
  };

  useEffect(() => {
    let dead = false, sub;
    getSupabase().then(async (sb) => {
      const { data } = await sb.auth.getSession();
      if (dead) return;
      await loadUser(data.session);
      setReady(true);
      sub = sb.auth.onAuthStateChange((event, session) => {
        if (event === 'INITIAL_SESSION') return;
        setTimeout(() => loadUser(session), 0); // never await Supabase calls inside this callback
      }).data.subscription;
    }).catch(() => setReady(true));
    return () => { dead = true; sub?.unsubscribe(); };
  }, []);

  const signIn = async (email, password) => {
    const sb = await getSupabase();
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    fail(error);
    await loadUser(data.session);
  };
  // Returns { needsConfirm: true } when Supabase wants the email confirmed first.
  const signUp = async ({ name, email, password, city }) => {
    const sb = await getSupabase();
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name, city: city || null }, emailRedirectTo: location.origin + '/dashboard' } });
    fail(error);
    if (!data.session) return { needsConfirm: true };
    await loadUser(data.session);
    return { needsConfirm: false };
  };
  const signInWithGoogle = async () => {
    const sb = await getSupabase();
    fail((await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/dashboard' } })).error);
  };
  const resetPassword = async (email) => {
    const sb = await getSupabase();
    fail((await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/reset' })).error);
  };
  const updatePassword = async (password) => {
    const sb = await getSupabase();
    fail((await sb.auth.updateUser({ password })).error);
  };
  const logout = async () => {
    try { const sb = await getSupabase(); await sb.auth.signOut(); } catch { /* ignore */ }
    localStorage.removeItem('hkpk_token');
    setUser(null);
  };

  return <Ctx.Provider value={{ user, ready, signIn, signUp, signInWithGoogle, resetPassword, updatePassword, logout }}>{children}</Ctx.Provider>;
}
