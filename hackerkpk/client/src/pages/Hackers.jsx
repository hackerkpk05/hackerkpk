import { useEffect, useState } from 'react';
import { api } from '../api';

const empty = { name: '', email: '', handle: '', bio: '', link: '', photo: '', displayConsent: false, marketingConsent: false };

export default function Hackers() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(empty);
  const [state, setState] = useState({ busy: false, ok: '', err: '' });
  useEffect(() => { api('/public/hackers').then(setList).catch(() => {}); }, []);
  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, ok: '', err: '' });
    try {
      const result = await api('/public/hackers/apply', { method: 'POST', body: form });
      setState({ busy: false, ok: result.message || 'Application received. Your profile remains private until approved.', err: '' });
      setForm(empty);
    } catch (error) { setState({ busy: false, ok: '', err: error.message }); }
  };
  return (
    <section className="block">
      <div className="container">
        <h1 className="title">Hackers Behind Hacker KPK</h1>
        <p className="sub">Meet security professionals who have explicitly agreed to be featured. Profiles are published only after review and permission.</p>
        {list.length > 0 && <div className="grid">
          {list.map((h) => <div className="card" key={h._id}>
            {h.photo && <img className="mini-photo" src={h.photo} alt={h.name} style={{ marginBottom: 10 }} />}
            <h3>{h.name}</h3>
            {h.handle && <span className="pill">@{h.handle.replace('@', '')}</span>}
            {h.bio && <p style={{ marginTop: 10 }}>{h.bio}</p>}
            {h.link && <p style={{ marginTop: 10 }}><a href={h.link} target="_blank" rel="noreferrer" style={{ color: '#fff' }}>Profile ↗</a></p>}
          </div>)}
        </div>}
        <div className="card stack" style={{ marginTop: 24, maxWidth: 760 }}>
          <span className="pill">COMMUNITY INVITATION</span>
          <h2>Get featured on Hacker KPK</h2>
          <p className="mini">Share your professional profile and help learners discover your work. There is no fee. You may optionally share a syllabus or learning material later. Submitting this form does not publish your profile automatically.</p>
          <form className="stack" onSubmit={submit}>
            <div className="row">
              <input placeholder="Full name" maxLength={80} value={form.name} onChange={update('name')} required />
              <input type="email" placeholder="Email address" maxLength={120} value={form.email} onChange={update('email')} required />
            </div>
            <div className="row">
              <input placeholder="Public handle (optional)" maxLength={60} value={form.handle} onChange={update('handle')} />
              <input type="url" placeholder="Professional profile URL (optional)" value={form.link} onChange={update('link')} />
            </div>
            <input type="url" placeholder="Photo URL (optional)" value={form.photo} onChange={update('photo')} />
            <textarea placeholder="Short professional bio (optional)" maxLength={600} value={form.bio} onChange={update('bio')} />
            <label className="checkline"><input type="checkbox" checked={form.displayConsent} onChange={update('displayConsent')} required /> I give Hacker KPK permission to display my name and submitted profile details on its website.</label>
            <label className="checkline"><input type="checkbox" checked={form.marketingConsent} onChange={update('marketingConsent')} required /> I give Hacker KPK permission to mention my approved profile in its promotional content.</label>
            {state.err && <p className="err">{state.err}</p>}
            {state.ok && <p className="okmsg">{state.ok}</p>}
            <button className="btn" disabled={state.busy}>{state.busy ? 'Submitting…' : 'Request profile review'}</button>
          </form>
        </div>
      </div>
    </section>
  );
}
