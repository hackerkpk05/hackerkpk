import { useEffect, useState } from 'react';
import { api } from '../api';
import CourseCard from '../components/CourseCard';

export default function Courses() {
  const [list, setList] = useState(null);
  useEffect(() => { api('/public/courses').then(setList).catch(() => setList([])); }, []);
  return (
    <section className="block">
      <div className="container">
        <h1 className="title">Trainings</h1>
        <p className="sub">Three levels, final prices, all under PKR 15,000. Every training has lessons, hands-on labs and quizzes. Open a training to see the full syllabus.</p>
        {list === null ? <p className="sub">Loading…</p> : list.length === 0 ? <p className="sub">Trainings are being prepared. Please check back soon.</p> : (
          <div className="grid">{list.map((c, i) => <CourseCard key={c._id} c={c} index={i} />)}</div>
        )}
      </div>
    </section>
  );
}
