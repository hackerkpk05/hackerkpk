import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { sb } from '../lib/supabase';
import { COMMUNITY } from '../lib/socials';
import { useLang } from '../lib/i18n.jsx';
import { PageHead } from '../components/ui';

const WA = <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.48-1.77-1.66-2.07-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.8a9.9 9.9 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88a9.82 9.82 0 0 1 6.99 2.9 9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.89 9.88zm8.41-18.3A11.8 11.8 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.41z" /></svg>;

function Card({ title, desc, url, tag, delay }) {
  const { t } = useLang();
  const body = (<><span className="com-ic">{WA}</span><span className="com-tag mono">{t(tag)}</span><h3>{t(title)}</h3><p>{t(desc)}</p>
    <span className={'btn com-btn' + (url ? '' : ' ghost')} aria-disabled={!url}>{url ? t('Join on WhatsApp') : t('Link coming soon')}</span></>);
  return url
    ? <a className="com-card" style={{ '--d': delay }} href={url} target="_blank" rel="noopener noreferrer">{body}</a>
    : <div className="com-card off" style={{ '--d': delay }} tabIndex={0}>{body}</div>;
}

const LEVELS = [['hacker-101', 'HACKER 101', 'LEVEL 01'], ['offensive-hacker', 'Offensive Hacker', 'LEVEL 02'], ['red-team-hacker', 'Red Team Hacker', 'LEVEL 03']];

function Finder() {
  const { user } = useAuth();
  const { t } = useLang();
  const [step, setStep] = useState('q1');     // q1 | q2 | result
  const [pick, setPick] = useState(null);     // training slug or 'free'
  const [mine, setMine] = useState(null);     // slugs the logged-in student is enrolled in
  useEffect(() => {
    if (!user) return;
    sb.from('enrollments').select('status, trainings(slug)').eq('user_id', user.id).neq('status', 'revoked')
      .then(({ data }) => setMine((data || []).map((e) => e.trainings?.slug).filter(Boolean)));
  }, [user]);
  const go = (slug) => { setPick(slug); setStep('result'); };
  const reset = () => { setPick(null); setStep('q1'); };
  const lv = LEVELS.find(([s]) => s === pick);
  const enrolledSlugs = mine && mine.length ? mine : null;
  return (
    <div className="finder card flat">
      {enrolledSlugs && step === 'q1' && (
        <div className="finder-found"><b>{t('We found your enrollment')}</b>
          <div className="chips">{LEVELS.filter(([s]) => enrolledSlugs.includes(s)).map(([s, n]) => <button key={s} className="btn sm" onClick={() => go(s)}>{n}</button>)}</div></div>
      )}
      {step === 'q1' && (
        <div className="finder-step" key="q1">
          <span className="mono finder-n">1 / 2</span>
          <h3>{t('Are you already enrolled in a HACKER KPK training?')}</h3>
          <div className="finder-opts">
            <button onClick={() => setStep('q2')}><b>{t('Yes, I am enrolled')}</b><small>{t('I want my training group')}</small></button>
            <button onClick={() => go('free')}><b>{t('Not yet')}</b><small>{t('I am just exploring')}</small></button>
            <button onClick={() => go('free')}><b>{t('Free resources only')}</b><small>{t('Learning material and tips')}</small></button>
          </div>
        </div>
      )}
      {step === 'q2' && (
        <div className="finder-step" key="q2">
          <span className="mono finder-n">2 / 2</span>
          <h3>{t('Which training are you in?')}</h3>
          <div className="finder-opts">{LEVELS.map(([s, n, tag]) => <button key={s} onClick={() => go(s)}><b>{n}</b><small>{tag}</small></button>)}</div>
          <button className="link mini" onClick={reset}>{t('Back')}</button>
        </div>
      )}
      {step === 'result' && (
        <div className="finder-step" key="r">
          <span className="mono finder-n">{t('YOUR MATCH')}</span>
          <h3>{lv ? `${t('Join the')} ${lv[1]} ${t('group')}` : t('Join our free channel and group')}</h3>
          <p className="mini">{lv ? t('This is the private group for your training. Our team adds enrolled students. If you are not added, message us from the Contact page.') : t('These are open to anyone, free. When you enroll later, you will also get your training group.')}</p>
          <div className="com-grid">
            {lv && <Card tag={lv[2]} title={`${lv[1]} Group`} desc={`For ${lv[1]} students.`} url={COMMUNITY.levels[lv[0]]} delay="0ms" />}
            <Card tag="CHANNEL" title="Learning & Resources Channel" desc="Free learning material, tools, tips and announcements." url={COMMUNITY.channel} delay="80ms" />
            <Card tag="GROUP" title="Open Community Group" desc="Ask questions and meet other learners. Anyone can join." url={COMMUNITY.group} delay="160ms" />
          </div>
          <button className="btn ghost sm" onClick={reset}>{t('Start over')}</button>
        </div>
      )}
    </div>
  );
}

export default function Community() {
  return (
    <>
      <PageHead kicker="COMMUNITY" title="Find your group" sub="Answer one or two quick questions and we show the right WhatsApp group for you." />
      <section className="block"><div className="container"><Finder /></div></section>
    </>
  );
}
