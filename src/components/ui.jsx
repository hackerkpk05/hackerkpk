import { useLang } from '../lib/i18n.jsx';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { lvl, pct } from '../lib/util';

export const Spinner = ({ label = 'Loading' }) => <div className="spinner" role="status"><i /><span>{label}…</span></div>;
export const ErrorBox = ({ error, onRetry }) => error ? <div className="alert bad" role="alert">{error}{onRetry && <button className="link" onClick={onRetry}>Try again</button>}</div> : null;
export const Empty = ({ title, children, icon }) => <div className="empty">{icon}<h4>{title}</h4>{children && <div className="mini">{children}</div>}</div>;

export function Loadable({ state, children, label }) {
  if (state.loading && !state.data) return <Spinner label={label} />;
  if (state.error) return <ErrorBox error={state.error} onRetry={state.reload} />;
  return children(state.data);
}

export const Progress = ({ value, total, label }) => {
  const p = total === undefined ? value : pct(value, total);
  return <div className="progress" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={label || 'Progress'}><i style={{ width: p + '%' }} /></div>;
};

// Main name on cards, level number, rank + track as secondary labels (never shown as separate courses).
export const LevelTag = ({ t, small }) => (
  <div className={'level-tag' + (small ? ' small' : '')}>
    <span className="lv">{lvl(t.level)}</span>
    <span className="pill">{t.track_name}</span>
    {!small && <span className="pill ghost">Rank: {t.rank_title}</span>}
  </div>
);

export const Status = ({ s }) => <span className={'status s-' + String(s).replace(/_/g, '-')}>{String(s).replace(/_/g, ' ')}</span>;

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k); document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h3>{title}</h3><button className="x" onClick={onClose} aria-label="Close">×</button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, hint, children, id }) {
  const { t } = useLang();
  return <div className="field"><label htmlFor={id}>{t(label)}</label>{children}{hint && <small className="mini">{t(hint)}</small>}</div>;
}

export function Pager({ page, total, size, onPage }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  return (
    <div className="pager">
      <button className="btn ghost sm" disabled={page <= 0} onClick={() => onPage(page - 1)}>← Prev</button>
      <span className="mini">Page {page + 1} of {pages} · {total} total</span>
      <button className="btn ghost sm" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>Next →</button>
    </div>
  );
}

/* Toasts */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((msg, kind = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setItems((x) => [...x, { id, msg, kind }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">{items.map((t) => <div key={t.id} className={'toast ' + t.kind}>{t.msg}</div>)}</div>
    </ToastCtx.Provider>
  );
}

export function PageHead({ kicker, title, sub, children }) {
  const { t } = useLang();
  return (
    <section className="page-head">
      <div className="container">
        {kicker && <span className="badge">{t(kicker)}</span>}
        <h1>{t(title)}</h1>
        {sub && <p className="sub">{t(sub)}</p>}
        {children}
      </div>
    </section>
  );
}

export const BackLink = ({ to, children }) => <Link to={to} className="back">← {children}</Link>;
