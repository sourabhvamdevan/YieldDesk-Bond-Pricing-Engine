import { useEffect, useState } from 'react';
import { priceBond } from './engine/pricing.js';
import { SAMPLES } from './data/samples.js';

const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const DAYCOUNTS = ['30/360', 'ACT/360', 'ACT/365', 'ACT/ACT'];
const FREQS = [['0', 'Zero coupon'], ['1', 'Annual'], ['2', 'Semi-annual'], ['4', 'Quarterly'], ['12', 'Monthly']];

const toForm = (s) => ({
  settlement: s.settlement, maturity: s.maturity, couponRate: String(+(s.couponRate * 100).toFixed(6)),
  frequency: String(s.frequency), dayCount: s.dayCount, face: String(s.face),
  mode: s.cleanPrice != null ? 'price' : 'yield', value: String(s.cleanPrice != null ? s.cleanPrice : +(s.yield * 100).toFixed(6)),
});
const toInput = (f) => ({
  settlement: f.settlement, maturity: f.maturity, couponRate: f.frequency === '0' ? 0 : Number(f.couponRate) / 100,
  frequency: Number(f.frequency), dayCount: f.dayCount, face: Number(f.face),
  ...(f.mode === 'yield' ? { yield: Number(f.value) / 100 } : { cleanPrice: Number(f.value) }),
});
const num = (n, d = 4) => n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });

async function run(input) {
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch(`${API}/api/price`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal: ctl.signal });
    clearTimeout(timer);
    if ((r.headers.get('content-type') || '').includes('json')) {
      const j = await r.json();
      if (r.ok) return { out: j, src: 'server' };
      if (r.status === 400) { const e = new Error(j.error); e.validation = true; throw e; }
    }
  } catch (e) { if (e.validation) throw e; }
  return { out: priceBond(input), src: 'browser' }; // demo fallback when the server is unreachable
}

function Curve({ pts, cur }) {
  const W = 560, H = 230, L = 52, R = 14, T = 14, B = 34;
  const xs = pts.map((p) => p.y), ys = pts.map((p) => p.clean);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const X = (v) => L + ((v - x0) / (x1 - x0)) * (W - L - R), Y = (v) => H - B - ((v - y0) / (y1 - y0)) * (H - T - B);
  const line = pts.map((p) => `${X(p.y)},${Y(p.clean)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="curve" role="img" aria-label="Clean price at different yields">
      {[0, 0.5, 1].map((k) => <line key={k} x1={L} x2={W - R} y1={T + k * (H - T - B)} y2={T + k * (H - T - B)} className="grid" />)}
      <text x={L - 8} y={T + 4} textAnchor="end">{y1.toFixed(2)}</text>
      <text x={L - 8} y={H - B + 4} textAnchor="end">{y0.toFixed(2)}</text>
      <text x={L} y={H - 10}>{(x0 * 100).toFixed(2)}%</text>
      <text x={W - R} y={H - 10} textAnchor="end">{(x1 * 100).toFixed(2)}%</text>
      <text x={(L + W - R) / 2} y={H - 10} textAnchor="middle">yield</text>
      <polyline points={line} className="line" />
      <line x1={X(cur.y)} x2={X(cur.y)} y1={T} y2={H - B} className="mark" />
      <circle cx={X(cur.y)} cy={Y(cur.clean)} r="5" className="dot" />
    </svg>
  );
}

function Field({ label, children }) { return <label className="field"><span>{label}</span>{children}</label>; }

export default function App() {
  const [f, setF] = useState(toForm(SAMPLES[0]));
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    let dead = false;
    const t = setTimeout(async () => {
      try { const r = await run(toInput(f)); if (!dead) { setRes(r); setErr(''); } }
      catch (e) { if (!dead) setErr(e.message || 'Could not price this bond.'); }
    }, 200);
    return () => { dead = true; clearTimeout(t); };
  }, [f]);

  const o = res?.out;
  const cur = o && o.curve.reduce((a, p) => (Math.abs(p.y - o.yield) < Math.abs(a.y - o.yield) ? p : a));
  return (
    <div className="app">
      <aside className="terms">
        <h1>Bond pricer</h1>
        <p className="lede">Enter the term sheet. Price, yield and cash flows update as you type.</p>
        <Field label="Start from a sample">
          <select onChange={(e) => setF(toForm(SAMPLES[e.target.value]))} defaultValue="0">
            {SAMPLES.map((s, i) => <option key={s.name} value={i}>{s.name}</option>)}
          </select>
        </Field>
        <div className="two">
          <Field label="Settlement"><input type="date" value={f.settlement} onChange={set('settlement')} /></Field>
          <Field label="Maturity"><input type="date" value={f.maturity} onChange={set('maturity')} /></Field>
        </div>
        <div className="two">
          <Field label="Coupon rate (%)"><input inputMode="decimal" value={f.couponRate} onChange={set('couponRate')} disabled={f.frequency === '0'} /></Field>
          <Field label="Face value"><input inputMode="decimal" value={f.face} onChange={set('face')} /></Field>
        </div>
        <div className="two">
          <Field label="Coupon frequency"><select value={f.frequency} onChange={set('frequency')}>{FREQS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Day count"><select value={f.dayCount} onChange={set('dayCount')}>{DAYCOUNTS.map((d) => <option key={d}>{d}</option>)}</select></Field>
        </div>
        <div className="seg" role="group" aria-label="Quote type">
          <button className={f.mode === 'yield' ? 'on' : ''} onClick={() => setF({ ...f, mode: 'yield', value: o ? String(+(o.yield * 100).toFixed(6)) : f.value })}>I know the yield</button>
          <button className={f.mode === 'price' ? 'on' : ''} onClick={() => setF({ ...f, mode: 'price', value: o ? String(+o.cleanPrice.toFixed(6)) : f.value })}>I know the price</button>
        </div>
        <Field label={f.mode === 'yield' ? 'Yield (% per year)' : 'Clean price (per 100 face)'}>
          <input inputMode="decimal" value={f.value} onChange={set('value')} />
        </Field>
        {err && <p className="error" role="alert">{err}</p>}
      </aside>

      <main>
        {o && (
          <>
            <section className="hero">
              <div className="readout">
                <p className="big">{num(o.cleanPrice, 4)}</p>
                <p className="biglabel">clean price per 100</p>
                <dl>
                  <div><dt>Yield</dt><dd>{num(o.yield * 100, 4)}%</dd></div>
                  <div><dt>Accrued interest</dt><dd>{num(o.accruedInterest, 4)}</dd></div>
                  <div><dt>Dirty price</dt><dd>{num(o.dirtyPrice, 4)}</dd></div>
                  <div><dt>Settlement amount</dt><dd>{num(o.marketValue, 2)}</dd></div>
                </dl>
              </div>
              <Curve pts={o.curve} cur={cur} />
            </section>

            <section className="risk">
              <h2>Sensitivity</h2>
              <dl>
                <div><dt>Modified duration</dt><dd>{num(o.modifiedDuration, 4)} yrs</dd></div>
                <div><dt>Macaulay duration</dt><dd>{num(o.macaulayDuration, 4)} yrs</dd></div>
                <div><dt>Convexity</dt><dd>{num(o.convexity, 3)}</dd></div>
                <div><dt>DV01 for this position</dt><dd>{num(o.dv01, 4)}</dd></div>
                <div><dt>Price elasticity to yield</dt><dd>{num(o.priceYieldElasticity, 4)}</dd></div>
                <div><dt>Current yield</dt><dd>{o.currentYield == null ? 'n/a' : `${num(o.currentYield, 4)}%`}</dd></div>
              </dl>
              <p className="note">Elasticity is the percentage change in price for a one percent change in yield. DV01 is the rupee change for a one basis point rise.</p>
            </section>

            <section>
              <h2>Cash flows</h2>
              <div className="scroll">
                <table>
                  <thead><tr><th>Date</th><th>Years</th><th>Cash flow</th><th>Discount factor</th><th>Present value</th></tr></thead>
                  <tbody>
                    {o.schedule.map((r) => (
                      <tr key={r.date}><td>{r.date}</td><td>{num(r.t, 4)}</td><td>{num(r.cashflow, 2)}</td><td>{num(r.discountFactor, 6)}</td><td>{num(r.pv, 2)}</td></tr>
                    ))}
                  </tbody>
                  <tfoot><tr><td colSpan="4">Total present value</td><td>{num(o.schedule.reduce((a, r) => a + r.pv, 0), 2)}</td></tr></tfoot>
                </table>
              </div>
            </section>
            <p className="src">{res.src === 'server' ? 'Priced by the server.' : 'Server not reachable, priced with the built-in engine in your browser.'}</p>
          </>
        )}
      </main>
    </div>
  );
}
