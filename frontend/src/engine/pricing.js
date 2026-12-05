import { yearFrac, CONVENTIONS } from './daycount.js';
import { couponSchedule, isValidISO } from './schedule.js';

const FREQS = [0, 1, 2, 4, 12];

export function validate(b) {
  const bad = (m) => { const e = new Error(m); e.validation = true; throw e; };
  if (!b || typeof b !== 'object') bad('Request body must be a JSON object.');
  if (!isValidISO(b.settlement)) bad('Settlement must be a real date (YYYY-MM-DD).');
  if (!isValidISO(b.maturity)) bad('Maturity must be a real date (YYYY-MM-DD).');
  if (b.maturity <= b.settlement) bad('Maturity must fall after the settlement date.');
  if (!CONVENTIONS.includes(b.dayCount)) bad(`Day count must be one of ${CONVENTIONS.join(', ')}.`);
  if (!FREQS.includes(b.frequency)) bad('Frequency must be 0 (zero coupon), 1, 2, 4 or 12.');
  if (!Number.isFinite(b.couponRate) || b.couponRate < 0 || b.couponRate > 1) bad('Coupon rate must be between 0% and 100%.');
  const face = b.face ?? 100;
  if (!Number.isFinite(face) || face <= 0) bad('Face value must be greater than zero.');
  const hasY = b.yield !== undefined && b.yield !== null, hasP = b.cleanPrice !== undefined && b.cleanPrice !== null;
  if (hasY === hasP) bad('Provide exactly one of yield or cleanPrice.');
  if (hasY && !(Number.isFinite(b.yield) && b.yield > -0.5 && b.yield < 5)) bad('Yield must be between -50% and 500%.');
  if (hasP && !(Number.isFinite(b.cleanPrice) && b.cleanPrice > 0)) bad('Clean price must be greater than zero.');
  return face;
}

// Cash flows on a 100-face basis with discount exponents e_i (in compounding periods).
function build(b) {
  const f = b.frequency || 2; // zero coupons compound semi-annually
  if (b.frequency === 0) {
    const t = yearFrac(b.settlement, b.maturity, b.dayCount);
    return { f, flows: [{ date: b.maturity, cf: 100, e: f * t }], accrued: 0, prev: null, next: b.maturity };
  }
  const { dates, prev } = couponSchedule(b.settlement, b.maturity, b.frequency);
  const c = (100 * b.couponRate) / b.frequency;
  const frac = yearFrac(prev, b.settlement, b.dayCount) / yearFrac(prev, dates[0], b.dayCount);
  const w = 1 - frac;
  const flows = dates.map((date, i) => ({ date, cf: c + (i === dates.length - 1 ? 100 : 0), e: w + i }));
  return { f, flows, accrued: c * frac, prev, next: dates[0] };
}

function analytics(m, y) {
  const g = 1 + y / m.f;
  let P = 0, S1 = 0, S2 = 0;
  for (const { cf, e } of m.flows) { const pv = cf * Math.pow(g, -e); P += pv; S1 += pv * e; S2 += pv * e * (e + 1); }
  return { P, S1, dP: -S1 / (m.f * g), d2P: S2 / (m.f * m.f * g * g) };
}

function solveYield(m, dirty, guess) {
  let lo = -0.99 * m.f, hi = 1;
  if (analytics(m, lo).P < dirty) { const e = new Error('Price is too high to be matched by any yield above -99%.'); e.validation = true; throw e; }
  while (analytics(m, hi).P > dirty && hi < 1000) hi *= 2;
  let y = Math.min(Math.max(guess, lo + 1e-9), hi);
  for (let i = 0; i < 200; i += 1) {
    const { P, dP } = analytics(m, y);
    const err = P - dirty;
    if (Math.abs(err) < 1e-13 * dirty) return y;
    if (err > 0) lo = y; else hi = y; // price falls as yield rises
    let n = y - err / dP;
    if (!(n > lo && n < hi)) n = (lo + hi) / 2; // safeguard: bisect
    if (Math.abs(n - y) < 1e-16) return n;
    y = n;
  }
  return y;
}

export function priceBond(input, { curve = true } = {}) {
  const face = validate(input);
  const k = face / 100;
  const m = build(input);
  let y = input.yield;
  if (input.cleanPrice != null) y = solveYield(m, input.cleanPrice + m.accrued, input.couponRate || 0.05);
  const a = analytics(m, y);
  const dirty = a.P;
  const clean = dirty - m.accrued;
  const g = 1 + y / m.f;
  const modDur = a.S1 / (m.f * g * dirty);
  const out = {
    yield: y, cleanPrice: clean, dirtyPrice: dirty, accruedInterest: m.accrued,
    macaulayDuration: a.S1 / (m.f * dirty), modifiedDuration: modDur, convexity: a.d2P / dirty,
    dv01: modDur * dirty * 1e-4 * k, priceYieldElasticity: -modDur * y,
    currentYield: input.frequency === 0 ? null : (100 * input.couponRate) / clean,
    marketValue: dirty * k, prevCoupon: m.prev, nextCoupon: m.next,
    schedule: m.flows.map((fl) => ({
      date: fl.date, t: yearFrac(input.settlement, fl.date, input.dayCount), cashflow: fl.cf * k,
      discountFactor: Math.pow(g, -fl.e), pv: fl.cf * k * Math.pow(g, -fl.e),
    })),
  };
  if (curve) {
    out.curve = [];
    for (let i = -8; i <= 8; i += 1) {
      const yy = y + i * 0.0025;
      if (yy > -0.5) out.curve.push({ y: yy, clean: analytics(m, yy).P - m.accrued });
    }
  }
  return out;
}
