import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { rpc } from '../lib/supabase';
import { useLang } from '../lib/i18n.jsx';
import { ErrorBox, PageHead, useToast } from '../components/ui';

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
    <>
      <PageHead kicker="AFFILIATE" title="Bring a friend. Earn 25%." sub="Share your personal code. When someone you invite enrolls in a training, you earn 25% of its price." />
      <section className="block"><div className="container">
        <div className="aff-steps">
          {[['1', 'Get your code', 'Create a free account and open Student Portal, Affiliate. Your personal code and link are ready instantly.'],
            ['2', 'Share it', 'Send your link or code to friends, classmates or your community.'],
            ['3', 'They enroll', 'Your friend signs up with your link (or adds your code) before their first purchase, then pays for any training.'],
            ['4', 'You earn 25%', 'Once their payment is verified, 25% of the training price is added to your earnings. Payouts are made by our team.']].map(([n, h, d]) => (
            <div key={n} className="step tilt"><b>{n}</b><h4>{t(h)}</h4><p>{t(d)}</p></div>
          ))}
        </div>
        <div className="card flat aff-box">
          {user ? (
            <>
              <h3>Your affiliate dashboard</h3>
              <p className="mini">See your code, link and earnings.</p>
              <Link to="/portal/affiliate" className="btn">Open my affiliate page</Link>
              <form onSubmit={apply} className="aff-apply">
                <label htmlFor="refcode" className="mini">Did a friend invite you? Enter their code (before your first purchase)</label>
                <div className="row"><input id="refcode" value={code} onChange={(e) => setCode(e.target.value)} placeholder="HKXXXXXX" autoCapitalize="characters" /><button className="btn ghost" disabled={busy || !code.trim()}>Add code</button></div>
                <ErrorBox error={err} />
              </form>
            </>
          ) : (
            <><h3>Start earning</h3><p className="mini">Create a free account to get your personal code.</p><div className="cta"><Link to="/register" className="btn">Create Free Account</Link><Link to="/login" className="btn ghost">Login</Link></div></>
          )}
        </div>
        <p className="mini aff-fine">Rules: the code must be added before the friend's first purchase. You cannot use your own code. Earnings count only after a payment is verified. Refunded payments may be reversed. HACKER KPK can end the program or change the rate for future referrals.</p>
      </div></section>
    </>
  );
}
