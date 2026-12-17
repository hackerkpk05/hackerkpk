import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { rpc } from '../lib/supabase';
import { useLang } from '../lib/i18n.jsx';
import { ErrorBox, useToast } from '../components/ui';
import KpkHero from '../components/KpkHero';
import EarnCalc from '../components/EarnCalc';

export default function Affiliate() {
  const { user } = useAuth();
  const { t } = useLang();
  const toast = useToast();
  const [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const apply = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await rpc('apply_referral', { p_code: code }); toast('Referral code added. Your friend earns from your first purchase.'); setCode(''); } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return (
    <section className="block"><div className="container">
      <div className="aff-hero">
        <div className="aff-copy">
          <span className="badge">{t('AFFILIATE')}</span>
          <h1>{t('Bring a friend. Earn 25%.')}</h1>
          <p className="sub">{t('Invite friends. Earn 25% of the training price.')}</p>
          <div className="aff-steps simple">
            {[['1', 'Pick your own code', 'Free account, then Student Portal, then Affiliate. Type your name and see if it is free.'],
              ['2', 'Share your link', 'Your friend signs up with it.'],
              ['3', 'Earn 25%', 'When their payment is verified.']].map(([n, h, d]) => (
              <div key={n} className="aff-step"><i>{n}</i><div><h4>{t(h)}</h4><p>{t(d)}</p></div></div>
            ))}
          </div>
        </div>
        <div className="aff-art"><KpkHero /></div>
      </div>
      <div className="aff-lower">
        <EarnCalc />
        <div className="card flat aff-box">
          {user ? (
            <>
              <h3>Your affiliate dashboard</h3>
              <p className="mini">Choose your code, copy your link and see your earnings.</p>
              <Link to="/portal/affiliate" className="btn">Open my affiliate page</Link>
              <form onSubmit={apply} className="aff-apply">
                <label htmlFor="refcode" className="mini">Did a friend invite you? Enter their code (before your first purchase)</label>
                <div className="row"><input id="refcode" value={code} onChange={(e) => setCode(e.target.value)} placeholder="FRIEND_CODE" autoCapitalize="characters" /><button className="btn ghost" disabled={busy || !code.trim()}>Add code</button></div>
                <ErrorBox error={err} />
              </form>
            </>
          ) : (
            <><h3>Start earning</h3><p className="mini">Create a free account, choose your own affiliate code and start sharing.</p><div className="cta"><Link to="/register" className="btn">Create Free Account</Link><Link to="/login" className="btn ghost">Login</Link></div></>
          )}
        </div>
      </div>
      <details className="aff-fine"><summary className="mini">Rules</summary><p className="mini">The code must be added before the friend's first purchase. You cannot use your own code. Earnings count only after a payment is verified. Refunded payments may be reversed. Your code is locked once a friend has joined with it. HACKER KPK can end the program or change the rate for future referrals.</p></details>
    </div></section>
  );
}
