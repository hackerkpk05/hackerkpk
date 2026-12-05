import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api';

export default function Verify() {
  const { code: urlCode } = useParams();
  const [code, setCode] = useState(urlCode || '');
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);

  const check = async (c = code) => {
    if (!c.trim()) return;
    setBusy(true);
    try { setRes(await api(`/public/verify/${encodeURIComponent(c.trim())}`)); }
    catch { setRes({ valid: false }); }
    setBusy(false);
  };
  useEffect(() => { if (urlCode) check(urlCode); /* eslint-disable-next-line */ }, [urlCode]);

  return (
    <section className="block">
      <div className="container" style={{ maxWidth: 640 }}>
        <h1 className="title">Verify a Certificate</h1>
        <p className="sub">Enter the certificate code (for example HKPK-1A2B3C4D) to confirm it was issued by Hacker KPK.</p>
        <form onSubmit={(e) => { e.preventDefault(); check(); }} style={{ display: 'flex', gap: 10 }}>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="HKPK-XXXXXXXX" />
          <button className="btn" disabled={busy}>Verify</button>
        </form>
        {res && (res.valid ? (
          <div className="verify-result good">
            <h3 className="okmsg">✔ Valid certificate</h3>
            <p><b>{res.holder}</b></p>
            <p>{res.type === 'internship' ? 'Internship completion' : 'Course completion'}: {res.course}</p>
            <p style={{ color: 'var(--muted)' }}>Issued {new Date(res.issuedAt).toLocaleDateString()} · Code {res.code}</p>
          </div>
        ) : (
          <div className="verify-result badc"><h3 style={{ color: 'var(--bad)' }}>✖ Not found</h3><p>No valid certificate matches this code.</p></div>
        ))}
      </div>
    </section>
  );
}
