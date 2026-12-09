import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { invoke } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Spinner } from '../components/ui';

const saved = () => { try { return JSON.parse(sessionStorage.getItem('hkpk_pay') || '{}'); } catch { return {}; } };

// PayPal sends the buyer back here with ?token=<order id>. We capture and verify on the server, then show the result.
export function PaymentReturn() {
  const [sp] = useSearchParams();
  const { user, ready } = useAuth();
  const [st, setSt] = useState({ phase: 'working' });
  const once = useRef(false);
  const order = sp.get('token') || saved().order;
  const slug = saved().slug;
  useEffect(() => {
    if (!ready || once.current) return;
    if (!user) { setSt({ phase: 'login' }); return; }
    if (!order) { setSt({ phase: 'error', msg: 'No PayPal order was found in this link.' }); return; }
    once.current = true;
    invoke('paypal', { action: 'capture', order_id: order })
      .then((r) => {
        if (r.status === 'completed') { sessionStorage.removeItem('hkpk_pay'); setSt({ phase: 'done' }); }
        else if (r.status === 'pending') setSt({ phase: 'pending' });
        else setSt({ phase: 'error', msg: 'PayPal did not complete the payment' + (r.reason ? ` (${r.reason})` : '') + '. You have not been charged twice. Please try again.' });
      })
      .catch((e) => setSt({ phase: 'error', msg: e.message }));
  }, [ready, user, order]);

  return (
    <section className="block"><div className="container"><div className="card flat form-card" style={{ textAlign: 'center', maxWidth: 560 }}>
      {st.phase === 'working' && <><Spinner label="Verifying your payment with PayPal" /><p className="mini">Please do not close this page.</p></>}
      {st.phase === 'login' && <><div className="alert warn">Please log in with the same account you used to start the payment.</div><Link className="btn mt" to={`/login?next=${encodeURIComponent('/payment/return?token=' + (order || ''))}`}>Log in</Link></>}
      {st.phase === 'done' && <>
        <h1 className="title" style={{ fontSize: '1.8rem' }}>Payment verified ✓</h1>
        <p className="muted">Your enrollment is active. A receipt is in your Payments page.</p>
        <div className="cta mt"><Link className="btn" to={slug ? `/portal/learn/${slug}` : '/portal'}>Start learning</Link><Link className="btn ghost" to="/portal/payments">View receipt</Link></div>
      </>}
      {st.phase === 'pending' && <><h1 className="title" style={{ fontSize: '1.6rem' }}>Payment pending</h1><p className="muted">PayPal is still processing this payment. Your training unlocks automatically when PayPal confirms it. You can safely close this page.</p><Link className="btn mt" to="/portal/payments">Payment history</Link></>}
      {st.phase === 'error' && <><h1 className="title" style={{ fontSize: '1.6rem' }}>Payment not completed</h1><div className="alert bad">{st.msg}</div><div className="cta mt"><Link className="btn" to={slug ? `/trainings/${slug}` : '/trainings'}>Try again</Link><Link className="btn ghost" to="/contact">Contact support</Link></div></>}
    </div></div></section>
  );
}

export function PaymentCancel() {
  const [sp] = useSearchParams();
  const { user } = useAuth();
  const order = sp.get('token') || saved().order;
  const slug = saved().slug;
  useEffect(() => { if (user && order) invoke('paypal', { action: 'cancel', order_id: order }).catch(() => {}); sessionStorage.removeItem('hkpk_pay'); }, [user, order]);
  return (
    <section className="block"><div className="container"><div className="card flat form-card" style={{ textAlign: 'center' }}>
      <h1 className="title" style={{ fontSize: '1.7rem' }}>Payment cancelled</h1>
      <p className="muted">No money was taken. You can try again whenever you are ready.</p>
      <Link className="btn mt" to={slug ? `/trainings/${slug}` : '/trainings'}>Back to training</Link>
    </div></div></section>
  );
}
