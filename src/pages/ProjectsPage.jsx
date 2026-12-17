import { Link } from 'react-router-dom';
import { sb, q } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/util';
import { LEVELS } from '../lib/useEnrolled';
import { Hero, Reveal } from './Career';

// What each level asks you to do, hand in, and what you get at the end. The project titles and briefs come from the database.
const INFO = [
  { track: 'Core Hacker Track',
    hand: ['Lab notes from the practical labs in each module', 'Quiz results after each module'],
    review: 'Quizzes are marked automatically. Your progress and XP show in your Student Portal.',
    after: ['Associate Hacker certificate, verifiable by anyone on the Verify page', 'Your base is ready to move into Offensive Hacker', 'Free CV and resume built by HACKER KPK'],
    fallback: [['Guided practical labs', 'Hands-on labs inside the modules on operating systems, networking and legal hacking principles. There is no graded project at this level, you build the base.']] },
  { track: 'Advanced Hacker Track',
    hand: ['A written penetration test report on an assigned lab target', 'Your findings, evidence and fixes explained clearly'],
    review: 'The HACKER KPK team reviews your report and approves it, asks for changes, or rejects it with feedback.',
    after: ['Specialist Hacker certificate, verifiable on the Verify page', 'Free CV, resume and portfolio built by HACKER KPK', 'Opens junior testing roles and the Red Team Hacker level'],
    fallback: [] },
  { track: 'Principal Hacker Track',
    hand: ['A findings report from a supervised, authorized assessment', 'A capstone report and presentation that combines everything'],
    review: 'Your work is reviewed by the HACKER KPK team. Approval unlocks your final stage and your certificate.',
    after: ['Master Hacker certificate, verifiable on the Verify page', 'Free portfolio with your assessment and capstone write-ups', 'Supervised internship path, plus the Business and Jobs paths'],
    fallback: [] },
];

export default function ProjectsPage() {
  const { user } = useAuth();
  const st = useLoad(() => q(sb.from('projects').select('id, title, brief, unlock_rule, trainings(slug)').eq('published', true).order('position')), []);
  const list = st.data || [];
  return (
    <>
      <Hero kicker="PROJECTS" title="Build real work. Leave with proof." sub="Every level ends in work you can show. See what you will do at each level, how it is reviewed, and what you get after your certificate." />
      <section className="block" style={{ paddingTop: 10 }}><div className="container">
        <div className="pj-path">
          {LEVELS.map((L, i) => {
            const projs = list.filter((p) => p.trainings?.slug === L.slug);
            const rows = projs.length ? projs.map((p) => [p.title, p.brief, p.unlock_rule === 'training_completed' ? 'Unlocks after all lessons and quizzes.' : 'Available after enrollment.']) : INFO[i].fallback.map(([a, b]) => [a, b, '']);
            return (
              <Reveal key={L.slug} className="pj-lvl" delay={60}>
                <article className="pj-card">
                  <div>
                    <span className="pill">{L.tag} · {INFO[i].track}</span>
                    <h2>{L.name}</h2>
                  </div>
                  <div className="pj-grid">
                    <div className="pj-box"><h4>What you work on</h4>
                      <ul>{rows.length ? rows.map(([a, b, c]) => <li key={a}><b>{a}</b>. {b}{c ? <em className="mini"> {c}</em> : null}</li>) : <li>Loading…</li>}</ul></div>
                    <div className="pj-box"><h4>What you hand in</h4><ul>{INFO[i].hand.map((h) => <li key={h}>{h}</li>)}</ul></div>
                    <div className="pj-box"><h4>How it is reviewed</h4><p>{INFO[i].review}</p></div>
                    <div className="pj-box pj-after"><h4>After your certificate</h4><ul>{INFO[i].after.map((h) => <li key={h}>{h}</li>)}</ul></div>
                  </div>
                  <div className="cta">
                    <Link className="btn sm" to={`/trainings/${L.slug}`}>View syllabus</Link>
                    <Link className="btn sm ghost" to="/jobs">Jobs after this level</Link>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
        <Reveal className="cr-next" delay={100}>
          <Link className="cr-link" to="/portfolio"><b>Free CV, resume and portfolio</b><span>Built by HACKER KPK from your projects →</span></Link>
          <Link className="cr-link" to={user ? '/portal/projects' : '/login?next=/portal/projects'}><b>Open the Projects portal</b><span>Submit and track your work →</span></Link>
        </Reveal>
        <p className="mini mt" style={{ textAlign: 'center' }}>All practical work must use authorized targets, isolated labs or explicitly permitted environments.</p>
      </div></section>
    </>
  );
}
