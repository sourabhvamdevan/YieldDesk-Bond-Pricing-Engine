import test from 'node:test';
import assert from 'node:assert/strict';
import { yearFrac } from '../src/engine/daycount.js';
import { couponSchedule, isValidISO } from '../src/engine/schedule.js';
import { priceBond } from '../src/engine/pricing.js';
import { SAMPLES } from '../src/data/samples.js';

const base = { settlement: '2026-12-05', maturity: '2031-12-05', couponRate: 0.08, frequency: 2, dayCount: '30/360', face: 100 };
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const P = (o, c = false) => priceBond({ ...base, ...o }, { curve: c });

test('day counts', () => {
  near(yearFrac('2024-01-31', '2024-03-31', '30/360'), 60 / 360);
  near(yearFrac('2024-01-01', '2025-01-01', 'ACT/365'), 366 / 365);
  near(yearFrac('2024-01-01', '2025-01-01', 'ACT/ACT'), 1);
  near(yearFrac('2023-01-01', '2024-01-01', 'ACT/ACT'), 1);
  near(yearFrac('2026-01-01', '2026-07-01', 'ACT/360'), 181 / 360);
});

test('schedule: end-of-month anchor and date validity', () => {
  const s = couponSchedule('2029-01-01', '2030-08-31', 2);
  assert.deepEqual(s.dates, ['2029-02-28', '2029-08-31', '2030-02-28', '2030-08-31']);
  assert.equal(isValidISO('2023-02-29'), false);
  assert.equal(isValidISO('2024-02-29'), true);
});

test('par bond on a coupon date prices at exactly 100', () => {
  for (const f of [1, 2, 4, 12]) near(P({ frequency: f, yield: 0.08 }).cleanPrice, 100);
});

test('zero coupon closed form', () => {
  const r = priceBond({ ...base, maturity: '2027-12-05', couponRate: 0, frequency: 0, dayCount: 'ACT/365', yield: 0.05 });
  near(r.cleanPrice, 100 / Math.pow(1.025, 2 * 365 / 365), 1e-9);
  assert.equal(r.accruedInterest, 0);
});

test('invariant: dirty = clean + accrued, 0 <= accrued <= coupon', () => {
  for (const d of ['2026-12-06', '2027-03-01', '2027-06-04', '2031-12-04']) {
    const r = P({ settlement: d, yield: 0.07 });
    near(r.dirtyPrice, r.cleanPrice + r.accruedInterest);
    assert.ok(r.accruedInterest >= 0 && r.accruedInterest <= 4);
  }
});

test('invariant: price strictly decreases as yield rises', () => {
  let prev = Infinity;
  for (let y = -0.02; y < 0.4; y += 0.01) { const c = P({ yield: y }).cleanPrice; assert.ok(c < prev); prev = c; }
});

test('negative yields are priced', () => assert.ok(P({ yield: -0.01 }).cleanPrice > 100));

test('DV01 and convexity match finite differences', () => {
  const y = 0.0765, h = 1e-4, mid = P({ yield: y });
  const up = P({ yield: y + h }).dirtyPrice, dn = P({ yield: y - h }).dirtyPrice;
  near(mid.dv01, (dn - up) / (2 * h) * 1e-4, 1e-8);
  near(mid.convexity, (up - 2 * mid.dirtyPrice + dn) / (h * h) / mid.dirtyPrice, 1e-3);
});

test('seeded random bonds: price -> yield -> price round-trips', () => {
  let s = 7; const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const FQ = [0, 1, 2, 4, 12], DC = ['30/360', 'ACT/360', 'ACT/365', 'ACT/ACT'];
  for (let i = 0; i < 2000; i += 1) {
    const f = FQ[Math.floor(r() * 5)];
    const b = { settlement: '2026-12-05', maturity: new Date(Date.UTC(2026, 11, 5) + (30 + Math.floor(r() * 9000)) * 864e5).toISOString().slice(0, 10), couponRate: f ? r() * 0.15 : 0, frequency: f, dayCount: DC[Math.floor(r() * 4)], face: 100 };
    const y = 0.001 + r() * 0.2;
    const a = priceBond({ ...b, yield: y }, { curve: false });
    const c = priceBond({ ...b, cleanPrice: a.cleanPrice }, { curve: false });
    near(c.yield, y, 1e-9);
  }
});

test('deterministic: identical input gives identical output', () => {
  assert.equal(JSON.stringify(P({ yield: 0.0712 }, true)), JSON.stringify(P({ yield: 0.0712 }, true)));
});

test('face value scales amounts, not quotes', () => {
  const a = P({ yield: 0.07 }), b = P({ yield: 0.07, face: 1e6 });
  near(a.cleanPrice, b.cleanPrice);
  near(b.marketValue, a.marketValue * 1e4, 1e-5);
  near(b.schedule[0].cashflow, a.schedule[0].cashflow * 1e4, 1e-6);
});

test('rejects bad input with clear errors', () => {
  const bad = [{ maturity: '2026-12-05', yield: 0.05 }, { frequency: 3, yield: 0.05 }, { face: -1, yield: 0.05 },
    { settlement: '2026-02-30', yield: 0.05 }, { dayCount: 'X', yield: 0.05 }, {}, { yield: 0.05, cleanPrice: 99 }, { cleanPrice: -5 }];
  for (const o of bad) assert.throws(() => P(o), (e) => e.validation === true);
});

test('sample set prices without error', () => { for (const s of SAMPLES) assert.ok(Number.isFinite(priceBond(s).cleanPrice)); });
