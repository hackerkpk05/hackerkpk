import { Link } from 'react-router-dom';
import { pkr } from '../api';

export default function CourseCard({ c, index }) {
  return (
    <Link to={`/courses/${c.slug}`} className="card tilt tier">
      <span className="tier-no">0{index + 1}</span>
      <span className="pill">Level 0{index + 1}</span>
      <span className="pill">{c.level}</span>
      <h3 style={{ marginTop: 12 }}>{c.title}</h3>
      {c.shortName && <p className="short">Short: {c.shortName}</p>}
      <p style={{ marginTop: 6 }}>{c.tagline}</p>
      <div className="price">{pkr(c.pricePKR)}</div>
      <p className="incl">Training + Certificate{c.hasProjects ? ' + Live Projects' : ''}{c.hasInternship ? ' + Internship' : ''}</p>
      <p className="incl" style={{ marginTop: 6 }}>Schedule: coming soon</p>
    </Link>
  );
}
