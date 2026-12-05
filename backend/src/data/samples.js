// Illustrative sample bonds for demo and evaluation runs. Not market quotes.
export const SAMPLES = [
  { name: 'Sample G-Sec 7.18% 2033', settlement: '2026-12-05', maturity: '2033-08-14', couponRate: 0.0718, frequency: 2, dayCount: '30/360', face: 100, yield: 0.0712 },
  { name: 'Sample NCD 10.25% monthly 2029', settlement: '2026-12-05', maturity: '2029-03-31', couponRate: 0.1025, frequency: 12, dayCount: 'ACT/365', face: 1000000, yield: 0.1085 },
  { name: 'Sample quarterly 9.40% 2028 (price given)', settlement: '2026-12-05', maturity: '2028-06-30', couponRate: 0.094, frequency: 4, dayCount: 'ACT/360', face: 100, cleanPrice: 99.2 },
  { name: 'Sample zero coupon 2027', settlement: '2026-12-05', maturity: '2027-06-05', couponRate: 0, frequency: 0, dayCount: 'ACT/365', face: 100, yield: 0.069 },
  { name: 'Sample annual 8.25% 2031', settlement: '2026-12-05', maturity: '2031-01-15', couponRate: 0.0825, frequency: 1, dayCount: 'ACT/ACT', face: 100, yield: 0.0801 },
];
