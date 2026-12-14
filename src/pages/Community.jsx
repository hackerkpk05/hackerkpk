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

export default function Community() {
  const { t } = useLang();
  return (
    <>
      <PageHead kicker="COMMUNITY" title="Learn together" sub="Free channels and groups for everyone, and private groups for each training." />
      <section className="block"><div className="container">
        <h2 className="title" style={{ fontSize: '1.4rem' }}>{t('Open to anyone (free)')}</h2>
        <div className="com-grid">
          <Card tag="CHANNEL" title="Learning & Resources Channel" desc="Free learning material, tools, tips and announcements. Follow to stay updated." url={COMMUNITY.channel} delay="0ms" />
          <Card tag="GROUP" title="Open Community Group" desc="Ask questions, share progress and meet other learners. Anyone can join." url={COMMUNITY.group} delay="90ms" />
        </div>
        <h2 className="title" style={{ fontSize: '1.4rem', marginTop: 34 }}>{t('Training groups')}</h2>
        <p className="mini">{t('After you enroll, our team adds you to the private group of your training. If you are already enrolled, use the link below or message us.')}</p>
        <div className="com-grid">
          <Card tag="LEVEL 01" title="HACKER 101 Group" desc="For HACKER 101 students." url={COMMUNITY.levels['hacker-101']} delay="0ms" />
          <Card tag="LEVEL 02" title="Offensive Hacker Group" desc="For Offensive Hacker students." url={COMMUNITY.levels['offensive-hacker']} delay="90ms" />
          <Card tag="LEVEL 03" title="Red Team Hacker Group" desc="For Red Team Hacker students." url={COMMUNITY.levels['red-team-hacker']} delay="180ms" />
        </div>
      </div></section>
    </>
  );
}
