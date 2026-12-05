import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

function GoogleButton({ onError }) {
  const { signInWithGoogle } = useAuth();
  return (
    <>
      <div className="or">or</div>
      <button type="button" className="btn ghost" style={{ width: '100%' }} onClick={() => signInWithGoogle().catch((e) => onError(e.message))}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.7 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z" /><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" /><path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.9-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6.1z" /><path fill="#34A853" d="M24 48c6.2 0 11.4-2 15.2-5.5l-7.5-5.8c-2.1 1.4-4.8 2.3-7.7 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.5 42.6 14.6 48 24 48z" /></svg>
        Continue with Google
      </button>
    </>
  );
}

function AuthForm({ mode }) {
  const { signIn, signUp } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '', city: '' });
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const reg = mode === 'register';
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setInfo(''); setBusy(true);
    try {
      if (reg) {
        const r = await signUp(f);
        if (r.needsConfirm) { setInfo('Account created. Check your email and click the confirmation link, then login.'); setBusy(false); return; }
      } else await signIn(f.email, f.password);
      nav('/dashboard');
    } catch (er) { setErr(er.message); setBusy(false); }
  };
  return (
    <div className="form card">
      <h2 style={{ marginBottom: 18 }}>{reg ? 'Become Hacker KPK' : 'Welcome back'}</h2>
      <form onSubmit={submit}>
        {reg && <div className="field"><label>Full name</label><input value={f.name} onChange={set('name')} required maxLength={80} /></div>}
        <div className="field"><label>Email</label><input type="email" value={f.email} onChange={set('email')} required /></div>
        <div className="field"><label>Password {reg && '(8+ characters)'}</label><input type="password" value={f.password} onChange={set('password')} required minLength={reg ? 8 : 1} /></div>
        {reg && <div className="field"><label>City (optional)</label><input value={f.city} onChange={set('city')} maxLength={60} /></div>}
        {err && <p className="err">{err}</p>}
        {info && <p className="okmsg" style={{ margin: '8px 0' }}>{info}</p>}
        <button className="btn" style={{ width: '100%' }} disabled={busy}>{busy ? 'Please wait…' : reg ? 'Create account' : 'Login'}</button>
      </form>
      {!reg && <p className="mini" style={{ marginTop: 12 }}><Link to="/forgot" style={{ color: '#fff' }}>Forgot password?</Link></p>}
      <GoogleButton onError={setErr} />
      <p className="mini" style={{ marginTop: 16 }}>{reg ? <>Already have an account? <Link to="/login" style={{ color: '#fff' }}>Login</Link></> : <>New here? <Link to="/register" style={{ color: '#fff' }}>Create an account</Link></>}</p>
    </div>
  );
}
export const Login = () => <AuthForm mode="login" />;
export const Register = () => <AuthForm mode="register" />;

export function Forgot() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState({ ok: '', err: '' });
  const submit = async (e) => {
    e.preventDefault();
    try { await resetPassword(email); setMsg({ ok: 'If this email has an account, a reset link is on its way.', err: '' }); }
    catch (er) { setMsg({ ok: '', err: er.message }); }
  };
  return (
    <div className="form card">
      <h2 style={{ marginBottom: 18 }}>Reset password</h2>
      <form onSubmit={submit}>
        <div className="field"><label>Your email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        {msg.err && <p className="err">{msg.err}</p>}{msg.ok && <p className="okmsg">{msg.ok}</p>}
        <button className="btn" style={{ width: '100%', marginTop: 8 }}>Send reset link</button>
      </form>
    </div>
  );
}

// Opened from the email link: Supabase signs the person in, then they choose a new password.
export function Reset() {
  const { user, ready, updatePassword } = useAuth();
  const nav = useNavigate();
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try { await updatePassword(pw); nav('/dashboard'); } catch (er) { setMsg(er.message); }
  };
  if (!ready) return null;
  return (
    <div className="form card">
      <h2 style={{ marginBottom: 18 }}>Choose a new password</h2>
      {!user ? <p className="err">This reset link is invalid or expired. <Link to="/forgot" style={{ color: '#fff' }}>Request a new one</Link>.</p> : (
        <form onSubmit={submit}>
          <div className="field"><label>New password (8+ characters)</label><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} required /></div>
          {msg && <p className="err">{msg}</p>}
          <button className="btn" style={{ width: '100%' }}>Save password</button>
        </form>
      )}
    </div>
  );
}
