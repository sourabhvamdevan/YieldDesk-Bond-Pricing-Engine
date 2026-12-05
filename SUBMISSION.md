# Problem 1: High-Precision Bond Pricing Engine

**Candidate Name:** TODO full name
**Institution & Roll Identifier:** Vellore Institute of Technology, Bhopal | TODO roll number
**GitHub Repository Link:** TODO
**Target Commit Hash:** TODO

## 1. Problem Definition
Price fixed-income instruments exactly and repeatably from term-sheet conventions: given dates, coupon, frequency and day count, convert between yield and price, and report accrued interest, risk measures and the cash-flow schedule.

## 2. Solution Approach with use case
1. A desk user enters the term sheet and either a yield or a clean price.
2. The engine builds the coupon schedule, discounts each flow, and shows clean/dirty price, accrued interest, duration, convexity, DV01 and the schedule.
3. A price-yield curve (+/-200 bp) shows where the bond sits.

Trade-offs: one pure-JS engine runs in the API and in the browser, so the demo works even if the server is down. Plain `node:http` instead of a framework keeps the build tiny and fully pinned.

## 3. User Interface Design
Left panel holds the term sheet; the right side leads with the clean price and the price-yield curve, then sensitivities and the cash-flow table. Validation errors state what to fix.

## 4. System Architecture & Technical Approach
Dirty price P(y) = sum CF_i (1 + y/f)^(-e_i), with e_i = w + i, where w = 1 - (accrued fraction of the current period). Accrued fraction = yearFrac(prev, settle) / yearFrac(prev, next) under the chosen convention. Zero coupons use e = f * t with f = 2.
Analytic derivatives give Macaulay/modified duration, convexity and DV01 in the same pass. Yield from price uses Newton's method inside a bisection bracket, so it always converges. Schedules are built backwards from maturity with end-of-month anchoring. Day counts: 30/360 US, ACT/360, ACT/365, ACT/ACT ISDA.

## 5. Invariants, Concurrency & Edge Conditions
- Pure functions with no shared state: same input gives byte-identical output.
- Par bond on a coupon date prices at exactly 100; dirty = clean + accrued; 0 <= accrued <= coupon.
- Price strictly decreases in yield; price to yield to price round-trips (2,000 seeded random bonds).
- DV01 and convexity match finite differences.
- Edge cases tested: month-end anchors, leap years, negative yields, zero coupon, last coupon period, invalid dates, maturity before settlement, bad frequency, both/neither of price and yield.

## 6. Empirical Benchmarks & Performance Metrics
Environment: Node 22.23, single thread, sandbox container, 50,000 seeded random bonds (1 to 25 years, all frequencies and day counts, up to 300 coupons), per-call timing included.
- Yield to price: 9,038 bonds/s, p50 46.8 us, p99 811 us.
- Price to yield: 7,853 bonds/s, p50 55.0 us, p99 896 us.
- Max round-trip yield error: 8.4e-13.
Re-run with `make run`; numbers vary by machine.

## 7. Trade-Off Analysis & Scalability Limits
Floating-point doubles are used instead of decimals for speed; error is about 1e-13 in yield and results are not rounded inside the engine. Zero-coupon compounding is a stated convention (semi-annual).
At 10x load the single event loop and per-call date-string parsing are the bottlenecks. Fix: cache schedules per (settle, maturity, frequency), use integer day numbers, and fan out over worker threads or several Render instances.

## 8. AI Assistance Audit Log
TODO: list the tools you used and describe at least one real mistake an AI tool made in this project, how you found it and how you fixed it.
