const p = (s) => s.split('-').map(Number);
const z = (n) => String(n).padStart(2, '0');
export const isValidISO = (s) => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = p(s);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
};
/** Add n months, clamping to month end but remembering the anchor day (EOM-safe). */
export function addMonths(iso, n, anchor) {
  const [y, m] = p(iso);
  const t = y * 12 + (m - 1) + n;
  const ny = Math.floor(t / 12), nm = t % 12;
  const dim = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${z(nm + 1)}-${z(Math.min(anchor, dim))}`;
}
/** Coupon dates strictly after settlement, built backwards from maturity. */
export function couponSchedule(settle, maturity, freq) {
  const step = 12 / freq, anchor = p(maturity)[2];
  const dates = [];
  let k = 0, d = maturity;
  while (d > settle) { dates.push(d); k += 1; d = addMonths(maturity, -k * step, anchor); }
  return { dates: dates.reverse(), prev: d };
}
