import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { sb, rpc, invoke, q } from '../lib/supabase';
import { getSettings, getTrainings, paypalStatus, usdFor } from '../lib/data';
import { useLang } from '../lib/i18n.jsx';
import { useAuth } from '../lib/auth';
import { pkr, lvl, useLoad } from '../lib/util';
import { LevelTag, Loadable, PageHead, ErrorBox, BackLink, Spinner } from '../components/ui';
import { WalletPay, WALLET_NAMES } from '../components/WalletPay';

export function TrainingCard({ t, enrolled }) {
  return (
    <div className="card tilt tcard">
      <span className="bigno">0{t.level}</span>
      <LevelTag t={t} small />
      <h3>{t.title}</h3>
      <p>{t.description}</p>
      <div className="price">{pkr(t.price_pkr)}</div>
      <div className="mini">Earns the <b>{t.rank_title}</b> rank</div>
      <ul>
        <li>{t.level === 3 ? '9' : '12'} modules · lessons, labs & quizzes</li>
        {t.has_projects && <li>Reviewed practical project{t.level === 3 ? 's' : ''}</li>}
        {t.has_internship && <li>Supervised internship progression</li>}
        <li>Verifiable certificate</li>
      </ul>
      <div className="actions">
        <Link className="btn sm" to={`/trainings/${t.slug}`}>View syllabus</Link>
        {enrolled && <Link className="btn ghost sm" to={`/portal/learn/${t.slug}`}>Continue</Link>}
      </div>
    </div>
  );
}

export function Trainings() {
  const st = useLoad(() => getTrainings(), []);
  return (
    <>
      <PageHead kicker="TRAININGS" title="Choose your level" sub="Three trainings, one professional path. Every syllabus is fully visible before you enroll." />
      <section className="block" style={{ paddingTop: 20 }}>
        <div className="container">
          <Loadable state={st} label="Loading trainings">{(list) => <div className="grid g3">{list.map((t) => <TrainingCard key={t.id} t={t} />)}</div>}</Loadable>
          <div className="card flat mt">
            <h3>Which level is right for me?</h3>
            <p><b>Level 01 HACKER 101</b> is for complete beginners. <b>Level 02 Offensive Hacker</b> is for students who know Linux and networking basics. <b>Level 03 Red Team Hacker</b> is for students who can already perform web and network assessments. Not sure? <Link className="link" to="/contact">Ask us</Link>.</p>
          </div>
        </div>
      </section>
    </>
  );
}

const WHOP_LINKS = {
  'hacker-101': 'https://whop.com/hacker-kpk/hacker-101/',
  'offensive-hacker': 'https://whop.com/hacker-kpk/offensive-hacker-traning',
  'red-team-hacker': 'https://whop.com/hacker-kpk/red-team-hacker-traning',
};

function BuyBox({ t }) {
  const { user } = useAuth();
  const { t: tr } = useLang();
  const loc = useLocation();
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [wallet, setWallet] = useState(null);
  const st = useLoad(async () => {
    const [settings, pp, enr, pend] = await Promise.all([
      getSettings(), paypalStatus(),
      user ? q(sb.from('enrollments').select('status').eq('user_id', user.id).eq('training_id', t.id).maybeSingle()) : null,
      user ? q(sb.from('payments').select('provider, txn_ref').eq('user_id', user.id).eq('training_id', t.id).eq('status', 'pending').in('provider', ['jazzcash', 'easypaisa']).maybeSingle()) : null,
    ]);
    return { rate: Number(settings.pkr_per_usd), pp, enr, pend, wallets: settings.wallets || {}, whopUrl: (settings.whop_links && settings.whop_links[t.slug]) || WHOP_LINKS[t.slug] || '' };
  }, [user?.id, t.id]);

  const pay = async () => {
    setBusy(true); setErr('');
    try {
      const r = await invoke('paypal', { action: 'create', training_id: t.id, origin: window.location.origin });
      if (!r?.approve_url) throw new Error('PayPal did not return a checkout link.');
      sessionStorage.setItem('hkpk_pay', JSON.stringify({ order: r.order_id, slug: t.slug }));
      window.location.assign(r.approve_url);
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <div className="card buy sticky">
      <LevelTag t={t} small />
      <div className="price">{pkr(t.price_pkr)}</div>
      <p className="mini">{tr('One-time payment · lifetime access to this training')}</p>
      {st.loading ? <Spinner label="Checking" /> : st.error ? <ErrorBox error={st.error} onRetry={st.reload} /> : (() => {
        const { rate, pp, enr, pend, wallets, whopUrl } = st.data;
        const usd = usdFor(t.price_pkr, rate);
        if (enr && enr.status !== 'revoked') return <><div className="alert ok">You are enrolled{enr.status === 'completed' ? ' and have completed this training' : ''}.</div><Link className="btn block" to={`/portal/learn/${t.slug}`}>Open training</Link></>;
        return (
          <>
            {whopUrl ? (
              <a className="paymeth paymeth-btn whop" href={whopUrl} target="_blank" rel="noopener noreferrer">
                <span><b>Whop</b><span className="mini block">Card and more · secure checkout</span></span>
                <span className="pill">{tr('Pay now')} ↗</span>
              </a>
            ) : null}
            {['jazzcash', 'easypaisa'].map((id) => {
              const w = wallets[id];
              return w?.enabled && w.number ? (
                <button key={id} type="button" className="paymeth paymeth-btn" disabled={!user || !!pend} onClick={() => setWallet(id)}>
                  <span><b>{WALLET_NAMES[id]}</b><span className="mini block">Send {pkr(t.price_pkr)} · verified by our team</span></span>
                  <span className="pill">{user ? t('Pay now') : tr('Log in first')}</span>
                </button>
              ) : <div key={id} className="paymeth disabled"><b>{WALLET_NAMES[id]}</b><span className="pill soon">{tr('COMING SOON')}</span></div>;
            })}
            {['PayPal', 'Bank transfer'].map((name) => (
              <div key={name} className="paymeth disabled hoverinfo" tabIndex={0} aria-disabled="true" title={tr('In approval')}>
                <b>{name}</b>
                <span className="pill soon"><i className="pill-a">{name === 'PayPal' ? tr('In approval') : tr('Coming soon')}</i></span>
              </div>
            ))}
            {pend && <div className="alert warn mt">Your {WALLET_NAMES[pend.provider]} payment (TID {pend.txn_ref}) is waiting for verification. We will unlock your training and notify you.</div>}
            <ErrorBox error={err} />
            {!user ? (
              <Link className="btn block mt" to={`/login?next=${encodeURIComponent(loc.pathname)}`}>{tr('Log in to enroll')}</Link>
            ) : ['jazzcash', 'easypaisa'].some((id) => wallets[id]?.enabled && wallets[id]?.number) ? null : (
              <div className="alert warn mt">Online payment is being set up. Please <Link className="link" to="/contact">contact us</Link> to enroll.</div>
            )}
            <p className="mini mt">After paying on Whop, JazzCash or Easypaisa, our team verifies your payment and unlocks your training. For Whop, use the same email you registered with.</p>
            {wallet && <WalletPay open provider={wallet} wallet={wallets[wallet]} training={t} user={user} onClose={() => setWallet(null)} onDone={st.reload} />}
          </>
        );
      })()}
    </div>
  );
}

export function TrainingDetail() {
  const { slug } = useParams();
  const st = useLoad(() => rpc('training_outline', { p_slug: slug }), [slug]);
  return (
    <section className="block" style={{ paddingTop: 34 }}>
      <div className="container">
        <BackLink to="/trainings">All trainings</BackLink>
        <Loadable state={st} label="Loading syllabus">{(d) => {
          if (!d) return <div className="empty"><h4>Training not found</h4><Link className="link" to="/trainings">See all trainings</Link></div>;
          const t = d.training;
          const lessons = d.modules.reduce((a, m) => a + m.lessons.length, 0);
          return (
            <div className="two">
              <div>
                <LevelTag t={t} />
                <h1 className="title">{t.title}</h1>
                <p className="sub">{t.description}</p>
                <div className="stats">
                  <div className="card stat flat"><b>{d.modules.length}</b><span>Modules</span></div>
                  <div className="card stat flat"><b>{lessons}</b><span>Lessons</span></div>
                  <div className="card stat flat"><b>{d.modules.length}</b><span>Labs & quizzes</span></div>
                  <div className="card stat flat"><b>{d.projects.length}</b><span>Projects</span></div>
                </div>
                <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px,1fr))' }}>
                  <div className="card flat"><h3>You will learn to</h3><ul className="list-check mt">{t.outcomes.map((o) => <li key={o}>{o}</li>)}</ul></div>
                  <div className="card flat"><h3>Who it is for</h3><p>{t.audience}</p><h3 className="mt">Requirements</h3><ul className="list-check mt">{t.requirements.map((o) => <li key={o}>{o}</li>)}</ul></div>
                </div>
                <div className="card flat mt"><h3>Tools</h3><div className="chips mt">{t.tools.map((x) => <span key={x} className="pill">{x}</span>)}</div><p className="mini mt">{t.schedule}</p></div>

                <h2 className="title mt" style={{ fontSize: '1.5rem', marginTop: 34 }}>Complete syllabus</h2>
                <p className="mini mb">{lvl(t.level)} · {t.track_name}. Video lessons and downloads are added by our team and unlock after enrollment.</p>
                {d.modules.map((m) => (
                  <details key={m.id} className="mod">
                    <summary><span className="num">{String(m.position).padStart(2, '0')}</span><h4>{m.title}</h4><span className="plus">+</span></summary>
                    <div className="mod-body">
                      <p>{m.description}</p>
                      <p className="mt"><b>Learning objectives</b></p>
                      <ul>{m.objectives.map((o) => <li key={o}>◆ {o}</li>)}</ul>
                      <p className="mt"><b>Lessons</b></p>
                      <ul>{m.lessons.map((l) => <li key={l.id}>▸ {l.title}<span className="mini">— {l.summary}</span></li>)}</ul>
                      <p className="mt"><b>Practical lab:</b> {m.lab_title}</p>
                      {m.quiz && <p><b>Quiz:</b> {m.quiz.questions} questions</p>}
                    </div>
                  </details>
                ))}
                {d.projects.length > 0 && (
                  <>
                    <h2 className="title" style={{ fontSize: '1.5rem', marginTop: 30 }}>Projects</h2>
                    {d.projects.map((p) => <div key={p.id} className="card flat mb"><h3>{p.title}</h3><p>{p.brief}</p><p className="mini mt">{p.unlock_rule === 'training_completed' ? 'Unlocks after all lessons and quizzes are completed.' : 'Available after enrollment.'}</p></div>)}
                  </>
                )}
                {t.has_internship && <div className="card flat"><h3>Supervised internship</h3><p>After your training and projects are completed and approved, you can apply for a supervised internship. Internships are reviewed and approved by HACKER KPK. Completion is only recorded after supervisor approval.</p></div>}
              </div>
              <BuyBox t={t} />
            </div>
          );
        }}</Loadable>
      </div>
    </section>
  );
}
