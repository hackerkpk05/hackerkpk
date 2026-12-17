import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { sb, friendly } from './supabase';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
const fail = (error) => { if (error) throw new Error(friendly(error)); };
const origin = () => window.location.origin;

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [ready, setReady] = useState(false);

  const load = useCallback(async (s) => {
    setSession(s);
    if (!s) { setProfile(null); setIsAdmin(false); return; }
    const [{ data: p }, { data: roles }] = await Promise.all([
      sb.from('profiles').select('*').eq('id', s.user.id).maybeSingle(),
      sb.from('user_roles').select('role').eq('user_id', s.user.id),
    ]);
    setProfile(p || null);
    setIsAdmin(!!roles?.some((r) => r.role === 'admin'));
  }, []);

  useEffect(() => {
    let alive = true;
    sb.auth.getSession().then(async ({ data }) => { if (!alive) return; await load(data.session); setReady(true); });
    const { data: sub } = sb.auth.onAuthStateChange((event, s) => {
      if (event === 'INITIAL_SESSION') return;
      setTimeout(() => load(s), 0); // never await Supabase inside this callback
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [load]);

  const value = {
    session, user: session?.user || null, profile, isAdmin, ready,
    refreshProfile: () => load(session),
    signIn: async (email, password, captchaToken) => fail((await sb.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken } })).error),
    signUp: async ({ name, email, password, city, captchaToken }) => {
      const { data, error } = await sb.auth.signUp({
        email: email.trim(), password,
        options: { data: { full_name: name.trim(), city: city?.trim() || null }, emailRedirectTo: origin() + '/auth/callback', captchaToken },
      });
      fail(error);
      // Supabase returns a user with no identities when the email is already registered.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('This email already has an account. Please log in.');
      return { needsConfirm: !data.session };
    },
    signInWithProvider: async (provider) => fail((await sb.auth.signInWithOAuth({ provider, options: { redirectTo: origin() + '/auth/callback' } })).error),
    signInWithGoogle: async () => fail((await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: origin() + '/auth/callback' } })).error),
    sendPhoneOtp: async (phone, captchaToken) => fail((await sb.auth.signInWithOtp({ phone, options: { captchaToken } })).error),
    verifyPhoneOtp: async (phone, token) => fail((await sb.auth.verifyOtp({ phone, token, type: 'sms' })).error),
    resetPassword: async (email, captchaToken) => fail((await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: origin() + '/reset-password', captchaToken })).error),
    updatePassword: async (password) => fail((await sb.auth.updateUser({ password })).error),
    resendConfirmation: async (email, captchaToken) => fail((await sb.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: origin() + '/auth/callback', captchaToken } })).error),
    logout: async () => { await sb.auth.signOut(); await load(null); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
