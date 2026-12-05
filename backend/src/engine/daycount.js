const MS = 86400000;
const parts = (s) => s.split('-').map(Number);
export const toDay = (s) => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d) / MS; };
const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const ylen = (y) => (leap(y) ? 366 : 365);
export const CONVENTIONS = ['30/360', 'ACT/360', 'ACT/365', 'ACT/ACT'];

/** Year fraction between two ISO dates (a <= b). */
export function yearFrac(a, b, conv) {
  const [y1, m1, d1] = parts(a);
  const [y2, m2, d2] = parts(b);
  const days = toDay(b) - toDay(a);
  switch (conv) {
    case '30/360': { // US bond basis
      const D1 = Math.min(d1, 30);
      const D2 = D1 === 30 && d2 === 31 ? 30 : d2;
      return (360 * (y2 - y1) + 30 * (m2 - m1) + (D2 - D1)) / 360;
    }
    case 'ACT/360': return days / 360;
    case 'ACT/365': return days / 365;
    case 'ACT/ACT': { // ISDA: split across calendar years
      if (y1 === y2) return days / ylen(y1);
      return (toDay(`${y1 + 1}-01-01`) - toDay(a)) / ylen(y1) + (y2 - y1 - 1)
        + (toDay(b) - toDay(`${y2}-01-01`)) / ylen(y2);
    }
    default: throw new Error(`Unknown day-count convention: ${conv}`);
  }
}
