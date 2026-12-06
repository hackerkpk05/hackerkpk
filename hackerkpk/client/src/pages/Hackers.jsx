import { useEffect, useState } from 'react';
import { api } from '../api';

export default function Hackers() {
  const [list, setList] = useState([]);
  useEffect(() => { api('/public/hackers').then(setList).catch(() => {}); }, []);
  return (
    <section className="block">
      <div className="container">
        <h1 className="title">Hackers Behind Hacker KPK</h1>
        <p className="sub">Professionals who allowed us to feature their name. We help give them more visibility; no money is involved.</p>
        {list.length === 0 ? (
          <div className="under-work"><b>Want to be featured?</b>Hackers who give permission are shown here with their name and profile. Message us on the Contact page to join.</div>
        ) : (
          <div className="grid">
            {list.map((h) => (
              <div className="card" key={h._id}>
                {h.photo && <img className="mini-photo" src={h.photo} alt="" style={{ marginBottom: 10 }} />}
                <h3>{h.name}</h3>
                {h.handle && <span className="pill">@{h.handle.replace('@', '')}</span>}
                <p style={{ marginTop: 10 }}>{h.bio}</p>
                {h.link && <p style={{ marginTop: 10 }}><a href={h.link} target="_blank" rel="noreferrer" style={{ color: '#fff' }}>Profile ↗</a></p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
