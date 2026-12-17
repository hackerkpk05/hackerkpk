import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { sb, friendly } from '../lib/supabase';
import { isEmail } from '../lib/util';
import { ErrorBox, Field, Spinner, useToast } from '../components/ui';
import { useLang } from '../lib/i18n.jsx';
import Turnstile from '../components/Turnstile.jsx';

const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/portal');
const GoogleIcon = () => <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>;

const XIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.4l-5.8-7.58-6.64 7.58H.47l8.6-9.83L0 1.15h7.59l5.24 6.93zm-1.29 19.5h2.04L6.48 3.24H4.3z" /></svg>;
const GitHubIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1.1-.8.1-.8.1-.8 1.2.1 1.9 1.3 1.9 1.3 1.1 1.9 2.9 1.3 3.6 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.4 11.4 0 0 1 6 0C17 4.9 18 5.2 18 5.2c.7 1.7.3 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5z"/></svg>;
const PROVIDERS = [['google', 'Google', <GoogleIcon key="g" />], ['github', 'GitHub', <GitHubIcon key="h" />], ['x', 'X (Twitter)', <XIcon key="x" />]];

function SocialButtons({ verb }) {
  const { signInWithProvider } = useAuth();
  const [err, setErr] = useState(''), [busy, setBusy] = useState('');
  return (
    <div className="social">
      {PROVIDERS.map(([id, name, icon]) => (
        <button key={id} type="button" className="btn ghost social-btn" disabled={!!busy} onClick={async () => { setBusy(id); setErr(''); try { await signInWithProvider(id); } catch (e) { setErr(e.message); setBusy(''); } }}>
          {icon}<span>{busy === id ? `Opening ${name}…` : `${verb} with ${name}`}</span>
        </button>
      ))}
      <ErrorBox error={err} />
    </div>
  );
}

function PhoneLogin() {
  const { sendPhoneOtp, verifyPhoneOtp } = useAuth();
  const [phone, setPhone] = useState(''), [code, setCode] = useState(''), [sent, setSent] = useState(false);
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [cap, setCap] = useState(''), [n, setN] = useState(0);
  const run = (fn) => async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { await fn(); } catch (x) { setErr(x.message); } setCap(''); setN((v) => v + 1); setBusy(false); };
  return (
    <form onSubmit={sent ? run(() => verifyPhoneOtp(phone, code.trim())) : run(async () => {
      if (!/^\+\d{10,15}$/.test(phone.trim())) throw new Error('Enter your number in international format, e.g. +923001234567');
      if (!cap) throw new Error('Please complete the security check.');
      await sendPhoneOtp(phone.trim(), cap); setSent(true);
    })}>
      <Field label="Phone number" id="ph"><input id="ph" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+923001234567" disabled={sent} autoComplete="tel" /></Field>
      {sent && <Field label="6-digit code" id="otp"><input id="otp" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={6} autoComplete="one-time-code" /></Field>}
      {!sent && <Turnstile key={n} onToken={setCap} />}
      <ErrorBox error={err} />
      <button className="btn ghost block" disabled={busy || (!sent && !cap)}>{busy ? 'Please wait…' : sent ? 'Verify code' : 'Send code by SMS'}</button>
    </form>
  );
}

export function Login() {
  const { t } = useLang();
  const { user, ready, signIn, resendConfirmation } = useAuth();
  const toast = useToast();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [tab, setTab] = useState('email'), [note, setNote] = useState(''), [cap, setCap] = useState(''), [n, setN] = useState(0);
  if (ready && user) return <Navigate to={safeNext(sp.get('next'))} replace />;
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setNote('');
    if (!isEmail(f.email) || !f.password) { setErr('Enter your email and password.'); return; }
    if (!cap) { setErr('Please complete the security check.'); return; }
    setBusy(true);
    try { await signIn(f.email, f.password, cap); toast('Welcome back! You are logged in.'); nav(safeNext(sp.get('next')), { replace: true }); } catch (x) { setErr(x.message); setCap(''); setN((v) => v + 1); }
    setBusy(false);
  };
  return (
    <section className="block"><div className="container">
      <div className="card flat form-card">
        <h1 className="title" style={{ fontSize: '1.8rem' }}>{t('Welcome back')}</h1>
        <p className="mini mb">{t('Log in to your Student Portal.')}</p>
        <SocialButtons verb="Continue" />
        <div className="or">{t('OR')}</div>
        <div className="tabs"><button className={tab === 'email' ? 'on' : ''} onClick={() => setTab('email')}>{t('Email')}</button><button className={tab === 'phone' ? 'on' : ''} onClick={() => setTab('phone')}>{t('Phone OTP')}</button></div>
        {tab === 'email' ? (
          <form onSubmit={submit} noValidate>
            <Field label="Email" id="em"><input id="em" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
            <Field label="Password" id="pw"><input id="pw" type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
            <Turnstile key={n} onToken={setCap} />
            <ErrorBox error={err} />
            {/confirm your email/i.test(err) && <button type="button" className="link mini" onClick={async () => { if (!cap) return setErr('Please complete the security check, then tap resend.'); try { await resendConfirmation(f.email, cap); setNote('Confirmation email sent again.'); } catch (x) { setErr(x.message); } setCap(''); setN((v) => v + 1); }}>Resend confirmation email</button>}
            {note && <div className="alert ok">{note}</div>}
            <button className="btn block" disabled={busy || !cap}>{busy ? 'Logging in…' : t('Log in')}</button>
            <div className="row between mt mini"><Link className="link" to="/forgot-password">{t('Forgot password?')}</Link><Link className="link" to="/register">{t('Create an account')}</Link></div>
          </form>
        ) : <><PhoneLogin /><p className="mini mt">Phone login works only when SMS sending is enabled by HACKER KPK.</p></>}
      </div>
    </div></section>
  );
}

export function Register() {
  const { t } = useLang();
  const { user, ready, signUp } = useAuth();
  const [f, setF] = useState({ name: '', email: '', password: '', password2: '', city: '', agree: false });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(false), [tab, setTab] = useState('email'), [cap, setCap] = useState(''), [n, setN] = useState(0);
  const nav = useNavigate();
  if (ready && user && !done) return <Navigate to="/portal" replace />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (f.name.trim().length < 2) return setErr('Please enter your full name.');
    if (!isEmail(f.email)) return setErr('Please enter a valid email.');
    if (f.password.length < 8) return setErr('Password must be at least 8 characters.');
    if (f.password !== f.password2) return setErr('Passwords do not match.');
    if (!f.agree) return setErr('Please accept the Terms and Disclaimer.');
    if (!cap) return setErr('Please complete the security check.');
    setBusy(true);
    try { const r = await signUp({ ...f, captchaToken: cap }); if (r.needsConfirm) setDone(true); else nav('/portal'); } catch (x) { setErr(x.message); setCap(''); setN((v) => v + 1); }
    setBusy(false);
  };
  if (done) return (
    <section className="block"><div className="container"><div className="card flat form-card" style={{ textAlign: 'center' }}>
      <h1 className="title" style={{ fontSize: '1.7rem' }}>Check your email</h1>
      <p className="muted">We sent a confirmation link to <b>{f.email}</b>. Open it to activate your account, then log in.</p>
      <p className="mini mt">Not there? Check spam, or wait a minute and use “Resend confirmation” on the login page.</p>
      <Link className="btn mt" to="/login">Go to login</Link>
    </div></div></section>
  );
  return (
    <section className="block"><div className="container">
      <div className="card flat form-card">
        <h1 className="title" style={{ fontSize: '1.8rem' }}>{t('Create your account')}</h1>
        <p className="mini mb">{t('Free account. Explore the syllabus and enroll when you are ready.')}</p>
        <SocialButtons verb="Sign up" />
        <div className="or">OR</div>
        <div className="tabs"><button type="button" className={tab === 'email' ? 'on' : ''} onClick={() => setTab('email')}>Email</button><button type="button" className={tab === 'phone' ? 'on' : ''} onClick={() => setTab('phone')}>Phone OTP</button></div>
        {tab === 'phone' ? <><PhoneLogin /><p className="mini mt">A new account is created automatically the first time you verify your number.</p></> : <form onSubmit={submit} noValidate>
          <Field label="Full name (as on your certificate)" id="rn"><input id="rn" value={f.name} onChange={set('name')} maxLength={80} autoComplete="name" /></Field>
          <Field label="Email" id="re"><input id="re" type="email" value={f.email} onChange={set('email')} autoComplete="email" /></Field>
          <Field label="City (optional)" id="rc"><input id="rc" value={f.city} onChange={set('city')} maxLength={60} /></Field>
          <div className="row">
            <Field label="Password (8+ characters)" id="rp"><input id="rp" type="password" value={f.password} onChange={set('password')} autoComplete="new-password" /></Field>
            <Field label="Repeat password" id="rp2"><input id="rp2" type="password" value={f.password2} onChange={set('password2')} autoComplete="new-password" /></Field>
          </div>
          <label className="check mb"><input type="checkbox" checked={f.agree} onChange={set('agree')} /> <span>{t('I agree to the')} <Link className="link" to="/disclaimer" target="_blank">{t('Terms & Disclaimer')}</Link> {t('and')} <Link className="link" to="/privacy" target="_blank">{t('Privacy Policy')}</Link>.</span></label>
          <Turnstile key={n} onToken={setCap} />
          <ErrorBox error={err} />
          <button className="btn block" disabled={busy || !cap}>{busy ? 'Creating account…' : t('Create account')}</button>
          <p className="mini mt">{t('Already have an account?')} <Link className="link" to="/login">{t('Log in')}</Link></p>
        </form>}
      </div>
    </div></section>
  );
}

export function Forgot() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState(''), [err, setErr] = useState(''), [sent, setSent] = useState(false), [busy, setBusy] = useState(false), [cap, setCap] = useState(''), [n, setN] = useState(0);
  return (
    <section className="block"><div className="container"><div className="card flat form-card">
      <h1 className="title" style={{ fontSize: '1.7rem' }}>Forgot password</h1>
      {sent ? <div className="alert ok">If an account exists for {email}, a reset link has been sent. Open it on this device.</div> : (
        <form onSubmit={async (e) => { e.preventDefault(); setErr(''); if (!isEmail(email)) return setErr('Enter a valid email.'); if (!cap) return setErr('Please complete the security check.'); setBusy(true); try { await resetPassword(email, cap); setSent(true); } catch (x) { setErr(x.message); setCap(''); setN((v) => v + 1); } setBusy(false); }}>
          <Field label="Email" id="fe"><input id="fe" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
          <Turnstile key={n} onToken={setCap} />
          <ErrorBox error={err} />
          <button className="btn block" disabled={busy || !cap}>{busy ? 'Sending…' : 'Send reset link'}</button>
        </form>
      )}
      <p className="mini mt"><Link className="link" to="/login">Back to login</Link></p>
    </div></div></section>
  );
}

export function ResetPassword() {
  const { updatePassword, user, ready } = useAuth();
  const [p, setP] = useState(''), [p2, setP2] = useState(''), [err, setErr] = useState(''), [ok, setOk] = useState(false), [busy, setBusy] = useState(false);
  const nav = useNavigate();
  if (!ready) return <Spinner />;
  if (!user) return <section className="block"><div className="container"><div className="card flat form-card"><div className="alert warn">This reset link is invalid or has expired. Please request a new one.</div><Link className="btn mt" to="/forgot-password">Request new link</Link></div></div></section>;
  return (
    <section className="block"><div className="container"><div className="card flat form-card">
      <h1 className="title" style={{ fontSize: '1.7rem' }}>Set a new password</h1>
      {ok ? <><div className="alert ok">Password updated.</div><button className="btn mt" onClick={() => nav('/portal')}>Go to portal</button></> : (
        <form onSubmit={async (e) => { e.preventDefault(); setErr(''); if (p.length < 8) return setErr('Password must be at least 8 characters.'); if (p !== p2) return setErr('Passwords do not match.'); setBusy(true); try { await updatePassword(p); setOk(true); } catch (x) { setErr(x.message); } setBusy(false); }}>
          <Field label="New password" id="np"><input id="np" type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="new-password" /></Field>
          <Field label="Repeat new password" id="np2"><input id="np2" type="password" value={p2} onChange={(e) => setP2(e.target.value)} autoComplete="new-password" /></Field>
          <ErrorBox error={err} />
          <button className="btn block" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
        </form>
      )}
    </div></div></section>
  );
}

// OAuth + email-confirmation landing page. supabase-js (PKCE) exchanges the ?code automatically.
export function AuthCallback() {
  const toast = useToast();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [err, setErr] = useState(sp.get('error_description') || '');
  useEffect(() => {
    if (err) return;
    let n = 0;
    const iv = setInterval(async () => {
      const { data, error } = await sb.auth.getSession();
      if (data.session) { clearInterval(iv); toast('Signed in. Welcome to your Student Portal.'); nav('/portal', { replace: true }); }
      else if (error || ++n > 20) { clearInterval(iv); setErr(error ? friendly(error) : 'Sign-in could not be completed. The link may have expired. Please try again.'); }
    }, 300);
    return () => clearInterval(iv);
  }, [err, nav, toast]);
  return (
    <section className="block"><div className="container"><div className="card flat form-card" style={{ textAlign: 'center' }}>
      {err ? <><div className="alert bad">{err}</div><Link className="btn mt" to="/login">Back to login</Link></> : <Spinner label="Signing you in" />}
    </div></div></section>
  );
}
