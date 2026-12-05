
<div align="center">

# Yield Desk

**A deterministic bond pricing engine with day-count aware cash flows, an exact yield solver, analytic risk measures, and a live React desk.**

[![Frontend](https://img.shields.io/badge/Frontend-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://bond-pricer-a12.vercel.app/)
[![Backend](https://img.shields.io/badge/Backend-Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://yielddesk-bond-pricing-engine.onrender.com/)
[![Node 20](https://img.shields.io/badge/Node-20.18-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![React 18](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com)

[Live Demo](https://bond-pricer-a12.vercel.app/) · [Architecture](#architecture) · [Evaluation Results](#evaluation-results) · [Quick Start](#quick-start) · [API Contract](#api-contract)

</div>

---

> [!TIP]
> **Try it live:** the desk is deployed at **[https://bond-pricer-a12.vercel.app/](https://bond-pricer-a12.vercel.app/)**. Pick a sample bond, change any term, and watch price, yield, duration and the cash-flow table recompute as you type. If the API is asleep, the page keeps working with a built-in copy of the engine.

> Built for the **Yubi Engineering Campus Challenge, Problem 1: High-Precision Bond Pricing Engine**.

---

## Table of Contents

- [Overview](#overview)
- [Interactive Demo](#interactive-demo)
- [Key Architectural Decisions](#key-architectural-decisions)
- [Architecture](#architecture)
- [Repository Structure](#repository-structure)
- [Data Model](#data-model)
- [Core Pipelines](#core-pipelines)
  - [1. Validation](#1-validation)
  - [2. Coupon Schedule](#2-coupon-schedule)
  - [3. Day Counts and Accrued Interest](#3-day-counts-and-accrued-interest)
  - [4. Discounting](#4-discounting)
  - [5. Yield Solver](#5-yield-solver)
  - [6. Risk Measures](#6-risk-measures)
- [API Contract](#api-contract)
- [Evaluation Results](#evaluation-results)
- [Quick Start](#quick-start)
- [Production Deployment](#production-deployment)
- [Testing & Quality Assurance](#testing--quality-assurance)
- [License](#license)

---

## Overview

Pricing a bond looks simple until a real term sheet arrives. Three things usually go wrong:

1. **Day-count mistakes.** A 30/360 bond and an ACT/365 bond with the same coupon accrue different interest on the same day.
2. **Calendar edge cases.** Month-end maturities, leap years and short last periods silently shift cash flows by a day.
3. **Unstable yield solving.** A naive Newton loop diverges on deep discounts, premiums and negative yields.

This engine handles all three with pure, deterministic functions:

- **Convention-aware schedules:** coupon dates are built backwards from maturity with end-of-month anchoring.
- **Four day counts:** 30/360 (US), ACT/360, ACT/365 and ACT/ACT (ISDA).
- **Exact conversions both ways:** yield to price in closed form, price to yield with a bracketed Newton solver that always converges.
- **Analytic risk:** Macaulay and modified duration, convexity, DV01 and price elasticity come from the same discounting pass, with no finite-difference noise.
- **Honest inputs:** every bad request gets a plain message saying what to fix.

---

## Interactive Demo

The React desk is built for analysts, not for show:

- **Live recompute:** every field change reprices the bond within a fraction of a second.
- **Two ways to quote:** enter a yield and get the price, or enter a clean price and get the yield.
- **Price-yield curve:** a +/-200 bp curve with a marker at the current yield makes convexity visible.
- **Full cash-flow table:** date, years from settlement, cash flow, discount factor and present value for every payment, with a total that ties to the dirty price.
- **Five sample bonds:** a semi-annual G-Sec, a monthly-pay NCD with a large face value, a quarterly bond quoted by price, a zero coupon and an annual ACT/ACT bond.
- **Never a blank screen:** if the API is unreachable, the same engine runs in the browser and a note says so.

---

## Key Architectural Decisions

| Area | Decision | Engineering Rationale |
|---|---|---|
| **Architecture** | Separate `frontend/` and `backend/` apps | Each deploys on its own host (Vercel and Render), with its own lockfile and clear ownership. |
| **Backend** | Node 20, plain `node:http`, zero dependencies | Nothing to pin, nothing to break in a container build, tiny cold start on Render. |
| **Engine** | Pure functions, no I/O | Same input always gives byte-identical output, so tests can be exact and the engine is trivially thread-safe. |
| **Frontend** | React 18 and Vite 5, pinned exactly | Fast builds, reproducible installs, static output that Vercel serves from its CDN. |
| **Fallback** | Engine copy inside the frontend | Demo survives a sleeping free-tier API. A backend test fails if the copy ever drifts. |
| **Day Counts** | 30/360 US, ACT/360, ACT/365, ACT/ACT ISDA | Covers the conventions on Indian G-Sec, NCD and money-market term sheets. |
| **Yield Solver** | Newton inside a bisection bracket | Newton's speed, bisection's guarantee. Converges on negative and extreme yields. |
| **Zero Coupon** | Semi-annual compounding | A stated convention, so zero and coupon bonds are directly comparable. |
| **Numerics** | IEEE doubles, no rounding in the engine | Round-trip yield error is about $10^{-13}$. Rounding happens only when displaying. |
| **Quoting** | Prices per 100 face, amounts scaled by face | A 100 face and a 10,00,000 face bond quote the same price but different rupee amounts. |

---

## Architecture

```mermaid
flowchart LR
    USER(["Analyst<br/>browser"]) --> UI["React desk<br/>frontend/ on Vercel"]
    UI -->|"POST /api/price"| API["Node API<br/>backend/ on Render"]
    UI -.->|"API unreachable"| LOCAL["In-browser engine<br/>synced copy"]

    API --> VAL["Validation<br/>dates, ranges, one quote"]
    VAL --> SCH["Schedule builder<br/>backwards, month-end safe"]
    SCH --> DC["Day counts<br/>30/360, ACT/360, ACT/365, ACT/ACT"]
    DC --> PV["Discounting<br/>price and derivatives in one pass"]
    LOCAL --> PV
    PV --> Q{"Quoted as price?"}
    Q -->|Yes| SOLVE["Newton + bisection<br/>solve for yield"]
    SOLVE --> OUT
    Q -->|No| OUT[/"Clean, dirty, accrued, duration,<br/>convexity, DV01, schedule, curve"/]
    VAL -->|"bad input"| ERR["400 with a clear message"]

    classDef user fill:#24292f,stroke:#000000,color:#ffffff,stroke-width:2px
    classDef front fill:#1a7f37,stroke:#0b3d1a,color:#ffffff,stroke-width:2px
    classDef api fill:#e36209,stroke:#7a3300,color:#ffffff,stroke-width:2px
    classDef engine fill:#8957e5,stroke:#3b1e7a,color:#ffffff,stroke-width:2px
    classDef math fill:#d1242f,stroke:#6e1018,color:#ffffff,stroke-width:2px
    classDef decide fill:#f5c518,stroke:#7a5c00,color:#1b1f24,stroke-width:2px
    classDef good fill:#2da44e,stroke:#0b3d1a,color:#ffffff,stroke-width:2px
    classDef bad fill:#cf222e,stroke:#6e1018,color:#ffffff,stroke-width:2px
    classDef fall fill:#0e8a8a,stroke:#054545,color:#ffffff,stroke-width:2px
    class USER user
    class UI front
    class API api
    class VAL,SCH,DC engine
    class PV,SOLVE math
    class Q decide
    class OUT good
    class ERR bad
    class LOCAL fall
```

### Workflow diagram

```mermaid
flowchart TD
    A(["Start"]) --> B["1. Enter term sheet<br/>dates, coupon, frequency, day count, face"]
    B --> C{"2. What do you know?"}
    C -->|Yield| D["Use the yield directly"]
    C -->|Clean price| E["Add accrued interest<br/>to get the dirty price"]
    D --> F["3. Build coupon dates<br/>backwards from maturity"]
    E --> F
    F --> G["4. Accrued fraction<br/>under the chosen day count"]
    G --> H["5. Discount every cash flow<br/>exponent = remaining fraction + i"]
    H --> I{"Price was the input?"}
    I -->|Yes| J["6. Solve yield<br/>Newton inside a bisection bracket"]
    I -->|No| K["6. Read price off the curve"]
    J --> L["7. Risk measures<br/>duration, convexity, DV01, elasticity"]
    K --> L
    L --> M[/"Desk view<br/>figures, curve, cash-flow table"/]
    M --> N(["End"])

    classDef good fill:#2da44e,stroke:#0b3d1a,color:#ffffff,stroke-width:2px
    classDef input fill:#1f6feb,stroke:#0a3069,color:#ffffff,stroke-width:2px
    classDef decide fill:#f5c518,stroke:#7a5c00,color:#1b1f24,stroke-width:2px
    classDef engine fill:#8957e5,stroke:#3b1e7a,color:#ffffff,stroke-width:2px
    classDef math fill:#d1242f,stroke:#6e1018,color:#ffffff,stroke-width:2px
    classDef view fill:#0e8a8a,stroke:#054545,color:#ffffff,stroke-width:2px
    class A,N good
    class B,D,E input
    class C,I decide
    class F,G engine
    class H,J,K,L math
    class M view
```

### Deployment topology

```mermaid
flowchart LR
    DEV(["Developer"]) -->|"git push"| GH["GitHub repository<br/>frontend/ and backend/"]
    GH -->|"root dir: frontend"| VC["Vercel<br/>npm run build, static CDN"]
    GH -->|"root dir: backend"| RN["Render web service<br/>node src/server.js"]
    BR(["Browser"]) -->|"loads the app"| VC
    BR -->|"POST /api/price<br/>CORS checked"| RN
    RN -->|"GET /api/health"| HC["Render health check"]

    classDef dev fill:#24292f,stroke:#000000,color:#ffffff,stroke-width:2px
    classDef repo fill:#8957e5,stroke:#3b1e7a,color:#ffffff,stroke-width:2px
    classDef front fill:#1a7f37,stroke:#0b3d1a,color:#ffffff,stroke-width:2px
    classDef api fill:#e36209,stroke:#7a3300,color:#ffffff,stroke-width:2px
    classDef user fill:#1f6feb,stroke:#0a3069,color:#ffffff,stroke-width:2px
    classDef health fill:#bf8700,stroke:#5c4400,color:#ffffff,stroke-width:2px
    class DEV dev
    class GH repo
    class VC front
    class RN api
    class BR user
    class HC health
```

---

## Repository Structure

```text
yubi-challenge-bond/
├── backend/
│   ├── src/
│   │   ├── server.js                # Zero-dependency HTTP API, CORS, batch endpoint
│   │   ├── cli.js                   # Sample evaluation run and 50,000-bond benchmark
│   │   ├── engine/
│   │   │   ├── daycount.js          # 30/360, ACT/360, ACT/365, ACT/ACT year fractions
│   │   │   ├── schedule.js          # Date validation, month-end safe coupon schedule
│   │   │   └── pricing.js           # Validation, discounting, yield solver, risk measures
│   │   └── data/samples.js          # Five illustrative sample bonds
│   ├── tests/                       # Unit, edge-case, invariant, API and parity tests
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx                  # Term sheet, readout, curve, cash-flow table
│   │   ├── main.jsx                 # React entry point
│   │   ├── styles.css               # Layout and theme
│   │   ├── engine/                  # Synced copy of the backend engine (offline fallback)
│   │   └── data/samples.js          # Synced copy of the sample bonds
│   ├── scripts/sync-engine.mjs      # Refreshes the engine copy from backend/
│   ├── index.html
│   ├── vite.config.js
│   ├── .env.example                 # VITE_API_URL
│   └── package.json
├── src/ and tests/                  # Pointer files to the folders above
├── Dockerfile                       # One-command evaluation: tests, samples, benchmark
├── Makefile                         # make run
├── render.yaml                      # Render Blueprint for the backend
├── SUBMISSION.md                    # Challenge write-up
└── README.md
```

---

## Data Model

There is no database. The engine is a pure function from a bond description to a pricing result.

**Request (rates are decimals, dates are `YYYY-MM-DD`)**

| Field | Type | Notes |
|---|---|---|
| `settlement` | string | Must be a real calendar date |
| `maturity` | string | Must fall after settlement |
| `couponRate` | number | `0.0718` means 7.18% |
| `frequency` | integer | `0` zero coupon, `1`, `2`, `4` or `12` |
| `dayCount` | string | `30/360`, `ACT/360`, `ACT/365`, `ACT/ACT` |
| `face` | number | Optional, defaults to 100 |
| `yield` or `cleanPrice` | number | Exactly one of the two |

**Response**

| Field | Meaning |
|---|---|
| `cleanPrice`, `dirtyPrice`, `accruedInterest` | Per 100 face |
| `yield` | Annual yield, decimal |
| `macaulayDuration`, `modifiedDuration` | In years |
| `convexity` | Second derivative of price over price |
| `dv01` | Rupee change for 1 bp, scaled to the face amount |
| `priceYieldElasticity` | Percent price change per percent yield change |
| `schedule[]` | `date`, `t`, `cashflow`, `discountFactor`, `pv` for each payment |
| `curve[]` | Clean price at yields from -200 bp to +200 bp |

---

## Core Pipelines

### 1. Validation

Every request is checked before any math runs: real dates, maturity after settlement, a supported day count and frequency, coupon between 0% and 100%, positive face, and exactly one of `yield` or `cleanPrice`. Failures throw an error flagged `validation`, which the API turns into a `400` with the message.

### 2. Coupon Schedule

Dates are generated **backwards from maturity**, stepping $12 / f$ months at a time and clamping to month end while remembering the anchor day. A bond maturing on 31 August pays on 28 February and 31 August, never on 3 March. The first date on or before settlement is the previous coupon date.

### 3. Day Counts and Accrued Interest

| Convention | Rule |
|---|---|
| `30/360` | US bond basis: day 31 becomes 30, with the standard end-of-month adjustment |
| `ACT/360` | Actual days divided by 360 |
| `ACT/365` | Actual days divided by 365 |
| `ACT/ACT` | ISDA: days in each calendar year divided by that year's length (365 or 366) |

The accrued fraction of the current period is

$$\text{frac} = \frac{\text{yearFrac}(\text{prev},\ \text{settle})}{\text{yearFrac}(\text{prev},\ \text{next})}, \qquad \text{accrued} = c \cdot \text{frac}$$

with $c = 100 \cdot \text{rate} / f$.

### 4. Discounting

With $w = 1 - \text{frac}$ and $e_i = w + i$:

$$P_{\text{dirty}}(y) = \sum_i \frac{CF_i}{(1 + y/f)^{e_i}}, \qquad P_{\text{clean}} = P_{\text{dirty}} - \text{accrued}$$

Zero coupons use $e = f \cdot t$ with $f = 2$.

### 5. Yield Solver

When the input is a price, the engine solves $P_{\text{dirty}}(y) = \text{target}$:

- Start from the coupon rate inside the bracket $[-0.99 f,\ \text{hi}]$, doubling `hi` until the price falls below the target.
- Take a Newton step using the analytic derivative.
- If the step leaves the bracket, bisect instead.
- Stop when the price error is below $10^{-13}$ of the dirty price.

Price falls monotonically as yield rises, so the bracket always contains exactly one root.

### 6. Risk Measures

All of these come from the same sums used for the price:

$$D_{\text{mac}} = \frac{\sum PV_i \, e_i}{f \cdot P}, \qquad D_{\text{mod}} = \frac{D_{\text{mac}}}{1 + y/f}, \qquad \text{DV01} = D_{\text{mod}} \cdot P \cdot 10^{-4}$$

Convexity is $P'' / P$ and price elasticity is $-D_{\text{mod}} \cdot y$.

---

## API Contract

All endpoints return JSON. Errors use `{ "error": "message" }`.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Liveness check used by Render |
| `POST` | `/api/price` | Price one bond (object body) or up to 1000 bonds (array body) |

**Example request**

```json
{
  "settlement": "2026-12-05",
  "maturity": "2033-08-14",
  "couponRate": 0.0718,
  "frequency": 2,
  "dayCount": "30/360",
  "face": 100,
  "yield": 0.0712
}
```

Status codes: `200` success, `400` invalid input, `405` wrong method, `500` unexpected failure. In a batch, each item is either a result or `{ "error": "..." }`, so one bad bond never fails the whole call.

---

## Evaluation Results

Run on Node 22 in a single-threaded container, over 50,000 seeded random bonds (1 to 25 years, every frequency and day count, up to 300 coupons each). Timing includes per-call overhead.

```text
Benchmark (n = 50,000 seeded random bonds)
-------------------------------------------------------------------
Direction          Throughput        p50          p99
-------------------------------------------------------------------
Yield -> price     9,038 bonds/s     46.8 us      810.9 us
Price -> yield     7,853 bonds/s     55.0 us      895.9 us
-------------------------------------------------------------------
Max round-trip |yield error|:  8.42e-13

Automated tests: 15 passing, 0 failing
```

### Key Findings

- **The solver is exact in practice:** price to yield and back agrees to $10^{-12}$ across the whole random set.
- **Invariants hold:** par bonds price at exactly 100, dirty equals clean plus accrued, and price strictly falls as yield rises.
- **Risk numbers are analytic:** DV01 and convexity match central finite differences in the tests.
- **Cost scales with coupon count:** the slow tail (p99) is monthly bonds with hundreds of cash flows.

---

## Quick Start

### Option 1: Instant Browser Demo

Open **[https://YOUR-FRONTEND.vercel.app](https://YOUR-FRONTEND.vercel.app)**.

---

### Option 2: Local Development

#### Prerequisites
- **Node.js 20+**

#### 1. Clone
```bash
git clone https://github.com/your-username/yubi-challenge-bond.git
cd yubi-challenge-bond
```

#### 2. Start the backend
```bash
cd backend
npm run serve        # http://localhost:3000, no install needed
```

#### 3. Start the frontend
```bash
cd ../frontend
npm install
cp .env.example .env    # PowerShell: Copy-Item .env.example .env
npm run dev             # http://localhost:5173
```

---

### Option 3: One-Command Evaluation (Docker)

```bash
make run
# or: docker build -t yubi-bond . && docker run --rm yubi-bond
```
Runs all tests, prices the five sample bonds and prints the benchmark in well under three minutes.

---

## Production Deployment

| Service | Hosting | Setup |
|---|---|---|
| **Frontend** | [Vercel](https://vercel.com) | Root Directory `frontend`, preset `Vite`, build `npm run build`, output `dist`. Add env var `VITE_API_URL` set to the Render URL. |
| **Backend** | [Render](https://render.com) | Root Directory `backend`, build `npm ci`, start `node src/server.js`, health check `/api/health`. Or use the `render.yaml` Blueprint. |

Set `CORS_ORIGIN` on Render to your Vercel URL once the frontend is live.

---

## Testing & Quality Assurance

```bash
cd backend
npm test             # 15 tests: day counts, schedules, invariants, API, parity
npm run demo         # sample bonds and benchmark
```

```bash
cd frontend
npm run build        # production build check
npm run sync-engine  # refresh the engine copy after changing the backend engine
```

The parity test fails if `frontend/src/engine` ever differs from `backend/src/engine`.

---


