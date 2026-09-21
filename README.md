# Mavuno

A mobile client for the **Nairobi Securities Exchange**, built with Expo and
React Native. It lists live NSE quotes, tracks upcoming dividend announcements,
and (the reason it exists) projects what a dividend reinvestment plan actually
does to a Kenyan shilling position over one to forty years, using the tax and
brokerage rules that apply in Kenya rather than the ones a generic compound
interest calculator assumes.

*Mavuno* is Swahili for *harvest*.

## The problem

Every DRIP calculator on the internet is built for a US brokerage account with
zero-commission trading, fractional shares and a 0% or 15% dividend tax. None of
those things are true on the NSE:

| Rule | On the NSE | What generic calculators assume |
| --- | --- | --- |
| Dividend withholding tax | 5% for residents, a **final** 15% for non-residents | 0%, or 15% recoverable |
| Brokerage | ~2.12% of trade value, **minimum KES 100** | free |
| Share fractions | whole shares only | fractional shares |
| Leftover cash | sits idle until the next payment | reinvested instantly |

The flat KES 100 brokerage floor is the one that matters and the one nobody
models. Any reinvestment below about KES 4,717 of trade value pays a
disproportionate fee, and a holding whose annual dividend is under KES 100
**cannot compound at all**, because the fee eats the entire payment. A 3.4%
headline yield on a small position is not a 3.4% compounding rate, and Mavuno
shows you the difference in shillings.

## What the simulator does

Give it a ticker (or a price and a gross annual dividend per share), a share
count, and a horizon. It walks period by period, where a period is one dividend
payment (annual, semi-annual or quarterly), and for each one:

1. pays the gross dividend on the shares held at the start of the period,
2. deducts withholding tax at 5% or 15%,
3. works out the largest whole-share purchase the net dividend can afford
   *including* brokerage, where the fee is `max(value x 2.12%, KES 100)`,
4. carries the leftover cash to the next payment, or pays it out,
5. grows the price and the dividend by their annual rates.

It then reports the ending value against the counterfactual: the same holding
with every dividend taken as cash. So the headline number is the *gain from
reinvesting*, net of tax and fees, not a gross projection.

Everything in the assumptions panel is editable: tax residency, brokerage rate
and floor, price and dividend growth, whether to allow fractional shares, and
whether leftover cash is carried or paid out.

## Running it

```bash
npm install
npm run web     # fastest way to see it; Chrome, no native build needed
```

For iOS or Android you need a **development build**, not Expo Go. The Home,
Plans and Portfolio tabs are built on `@expo/ui`, which bridges to SwiftUI and
Jetpack Compose and is not part of the Expo Go sandbox. Those components do ship
web implementations, which is why `npm run web` works.

```bash
npx expo run:ios       # or run:android
```

No `.env` is required. `src/services/config.ts` defaults to the deployed
backend; copy `.env.example` to `.env` only if you want to point the app at a
local FastAPI instance.

```bash
npm run typecheck   # tsc --noEmit, strict mode
npm run lint
npm test            # node:test, no jest, no bundler
npm run check       # all three
```

## Backend

The API lives in a separate repo and is deployed at
`https://drip-orch.fastapicloud.dev`. It scrapes the NSE and serves:

| Endpoint | Status |
| --- | --- |
| `GET /quotes`, `GET /detailed-quotes/{ticker}` | live |
| `GET /dividends/upcoming` | live, currently an empty list (nothing announced) |
| `POST /auth/signup`, `POST /auth/login`, `GET /users/me`, `GET /kyc/me` | live |
| `POST /drip/simulate`, `GET /drip/portfolio` | **not deployed, returns 404** |

The DRIP routes exist in the backend repo but are not on the deployed instance.
Rather than ship a flagship screen that 404s, the model is also implemented on
the client in [`src/services/drip-engine.ts`](src/services/drip-engine.ts), and
[`simulateDrip`](src/services/drip.ts) falls back to it when the route is
unavailable. Results carry `source: "backend" | "device"` and the screen says
which one you are looking at. Single-position simulations therefore work for
anyone who opens the app, with or without an account. The whole-portfolio
projection still needs the backend, because it needs your holdings.

**A data caveat the UI is honest about:** the NSE feed carries no last-traded
price, only previous close, open, and a daily average on the detailed endpoint.
So `normalizeQuote` picks the best field available and records which one it
used, and the screens label it ("Opening price", "Average today") instead of
calling an opening price "the price".

## What is worth reading

- **[`src/services/drip-engine.ts`](src/services/drip-engine.ts)** is the model.
  Pure TypeScript with no React Native imports, which is what lets it run under
  `node --test` with no bundler. The interesting function is `planPurchase`:
  finding the largest affordable whole-share trade is not `floor(cash / price)`
  once a fee floor is in play, because the floor binds below a threshold and the
  percentage binds above it.
- **[`src/services/drip-engine.test.ts`](src/services/drip-engine.test.ts)** is
  30 tests over the arithmetic. They pin the identities that must hold (gross =
  tax + net, share counts never fall, period sums equal the reported totals) and
  one worked example: 1,000 shares at KES 35.30 paying KES 1.20, held for one
  flat year, ends up exactly KES 100 *worse off* than taking the cash. That is
  the brokerage floor, and nothing else.
- **[`src/services/market.ts`](src/services/market.ts)** is defensive
  normalisation of a scraped feed. Numbers arrive as `"13,104"` and `"3.39M"`,
  fields come and go, and company profiles arrive double-encoded (`Kenyaâ€™s`
  where `Kenya's` belongs). All of it is repaired at the edge so no screen has
  to think about it.

## Honest state of things

- **Plans** is a design preview. There is no plans endpoint, nothing is saved,
  and the screen says so when you tap through.
- **Portfolio** projection needs `GET /drip/portfolio`, which is not deployed.
- The backend scales to zero, so the first request after an idle period can take
  over a minute. The client timeout is 45s and the error copy explains it.
- No tests above the model layer: no component or integration tests.
- `LICENSE` is still the Expo template's MIT, carrying Expo's copyright line.
- `firebase` and `expo-glass-effect` are in `package.json` but imported nowhere.

## Stack

Expo SDK 56, React Native 0.85, expo-router with typed routes, TypeScript in
`strict` mode, zustand, axios, lucide-react-native. Styling is plain
`StyleSheet`; NativeWind was removed.
