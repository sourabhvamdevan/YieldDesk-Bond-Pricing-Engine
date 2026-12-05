import { priceBond } from './engine/pricing.js';
import { SAMPLES } from './data/samples.js';

console.log('Sample evaluation set');
for (const s of SAMPLES) {
  const r = priceBond(s, { curve: false });
  console.log(`  ${s.name.padEnd(44)} clean ${r.cleanPrice.toFixed(6)}  yield ${(r.yield * 100).toFixed(4)}%  accrued ${r.accruedInterest.toFixed(6)}  modDur ${r.modifiedDuration.toFixed(4)}  DV01 ${r.dv01.toFixed(4)}`);
}

let seed = 42;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const FQ = [0, 1, 2, 4, 12], DC = ['30/360', 'ACT/360', 'ACT/365', 'ACT/ACT'];
const N = 50000;
const bonds = Array.from({ length: N }, () => {
  const fq = FQ[Math.floor(rnd() * 5)];
  const mat = new Date(Date.UTC(2026, 11, 5) + (30 + Math.floor(rnd() * 9000)) * 86400000).toISOString().slice(0, 10);
  return { settlement: '2026-12-05', maturity: mat, couponRate: fq ? rnd() * 0.15 : 0, frequency: fq, dayCount: DC[Math.floor(rnd() * 4)], face: 100, y: 0.001 + rnd() * 0.2 };
});
const pct = (a, q) => a[Math.min(a.length - 1, Math.floor(q * a.length))];
function run(label, fn) {
  const lat = new Array(N);
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < N; i += 1) { const s = process.hrtime.bigint(); fn(bonds[i], i); lat[i] = Number(process.hrtime.bigint() - s) / 1e3; }
  const sec = Number(process.hrtime.bigint() - t0) / 1e9;
  lat.sort((a, b) => a - b);
  console.log(`BENCH ${label}: ${Math.round(N / sec)} bonds/s  p50 ${pct(lat, 0.5).toFixed(1)}us  p99 ${pct(lat, 0.99).toFixed(1)}us  (n=${N})`);
}
const prices = new Array(N);
run('yield -> price', (b, i) => { prices[i] = priceBond({ ...b, yield: b.y }, { curve: false }).cleanPrice; });
let maxErr = 0;
run('price -> yield', (b, i) => { const r = priceBond({ ...b, cleanPrice: prices[i] }, { curve: false }); maxErr = Math.max(maxErr, Math.abs(r.yield - b.y)); });
console.log(`BENCH round-trip max |yield error|: ${maxErr.toExponential(2)}`);
