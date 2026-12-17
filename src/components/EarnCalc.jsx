import { useEffect, useState } from 'react';
import { getTrainings } from '../lib/data';
import { pkr } from '../lib/util';

export const RATE = 0.25;

// Earnings estimate: 25% of each training price. Shown on the public page and inside the Student Portal.
export default function EarnCalc() {
  const [list, setList] = useState(null);
  const [sel, setSel] = useState(0), [n, setN] = useState(5);
  useEffect(() => { let on = true; getTrainings().then((l) => on && setList(l || [])).catch(() => on && setList([])); return () => { on = false; }; }, []);
  if (!list || list.length === 0) return null;
  const t = list[Math.min(sel, list.length - 1)];
  const each = Math.round(t.price_pkr * RATE);
  return (
    <div className="card flat earn">
      <h3>How much can you earn?</h3>
      <p className="mini">You get <b>25%</b> of the training price for every friend who joins and pays.</p>
      <div className="earn-rows">
        {list.map((x, i) => (
          <button key={x.id} type="button" className={'earn-row' + (i === sel ? ' on' : '')} onClick={() => setSel(i)}>
            <span>{x.title}<em className="mini"> · {pkr(x.price_pkr)}</em></span><b className="mono">+ {pkr(Math.round(x.price_pkr * RATE))}</b>
          </button>
        ))}
      </div>
      <label className="earn-sl" htmlFor="earn-n"><span>If <b>{n}</b> {n === 1 ? 'friend joins' : 'friends join'} {t.title}</span>
        <input id="earn-n" type="range" min="1" max="30" value={n} onChange={(e) => setN(+e.target.value)} />
      </label>
      <div className="earn-total"><span className="mini">You can earn about</span><b className="mono">{pkr(each * n)}</b></div>
      <p className="mini">This is an estimate. Earnings count only after the friend's payment is verified.</p>
    </div>
  );
}
