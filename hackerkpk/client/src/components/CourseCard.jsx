import { Link } from 'react-router-dom';
import { pkr } from '../api';

// One level, three names: main name (big), rank title (certificate / LinkedIn), track tag (small badge).
export default function CourseCard({ c, index }) {
  return (
    <Link to={`/courses/${c.slug}`} className="card tilt tier">
      <span className="tier-no">0{index + 1}</span>
      <span className="pill">Level 0{index + 1}</span>
      {c.trackTag && <span className="pill tag">{c.trackTag}</span>}
      <h3 style={{ marginTop: 12 }}>{c.title}</h3>
      {c.rankTitle && <p className="rank-title">{c.rankTitle}</p>}
      <p style={{ marginTop: 6 }}>{c.tagline}</p>
      <div className="price">{pkr(c.pricePKR)}</div>
      <p className="incl">Training + Certificate{c.hasProjects ? ' + Live Projects' : ''}{c.hasInternship ? ' + Internship' : ''}</p>
      <p className="incl" style={{ marginTop: 6 }}>{c.modules?.length || 0} modules · Lessons, Labs and Quizzes · Self-paced</p>
    </Link>
  );
}
