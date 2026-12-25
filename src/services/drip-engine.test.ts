/**
 * Tests for the DRIP model. Run with `npm test` (node:test + Node's built-in
 * TypeScript stripping - no jest, no babel, no extra dependencies).
 *
 * The engine is deliberately free of React Native imports so it can be executed
 * directly here. These cases pin the rules that make the numbers Kenyan rather
 * than generic: 5% / 15% withholding, 2.12% brokerage with a KES 100 floor, and
 * whole-share trading.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DEFAULT_ASSUMPTIONS,
  DripEngineError,
  NON_RESIDENT_WHT_RATE,
  brokerageFee,
  computeBreakEvenLots,
  planPurchase,
  simulateDripLocally,
  type DripSimulateRequest,
} from "./drip-engine.ts";

/** A round Safaricom-sized position: 1,000 shares at KES 35.30, KES 1.20 a year. */
const BASE: DripSimulateRequest = {
  shares_held: 1000,
  price: 35.3,
  dividend_per_share: 1.2,
  years: 1,
  payments_per_year: 1,
};

describe("brokerageFee", () => {
  const a = DEFAULT_ASSUMPTIONS;

  it("charges the flat floor on small trades", () => {
    assert.equal(brokerageFee(1000, a), 100);
  });

  it("charges the percentage once the trade is big enough", () => {
    // The floor stops binding at 100 / 0.0212 = KES 4,716.98 of trade value.
    assert.equal(brokerageFee(10_000, a), 212);
  });

  it("charges nothing when no trade happens", () => {
    assert.equal(brokerageFee(0, a), 0);
  });
});

describe("planPurchase", () => {
  it("buys nothing when the cash cannot cover the brokerage floor", () => {
    assert.deepEqual(planPurchase(80, 35.3, DEFAULT_ASSUMPTIONS), {
      shares: 0,
      cost: 0,
      fees: 0,
    });
  });

  it("never spends more than the cash on hand", () => {
    for (const cash of [101, 250, 1140, 5000, 50_000, 1_000_000]) {
      const buy = planPurchase(cash, 35.3, DEFAULT_ASSUMPTIONS);
      assert.ok(
        buy.cost + buy.fees <= cash + 1e-6,
        `spent ${buy.cost + buy.fees} of ${cash}`,
      );
      assert.ok(Number.isInteger(buy.shares), "whole shares only by default");
    }
  });

  it("buys fractional shares when allowed, leaving nothing behind", () => {
    const buy = planPurchase(1140, 35.3, {
      ...DEFAULT_ASSUMPTIONS,
      allow_fractional_shares: true,
    });
    assert.ok(!Number.isInteger(buy.shares));
    assert.ok(Math.abs(1140 - buy.cost - buy.fees) < 0.01);
  });
});

describe("simulateDripLocally - one year, one payment", () => {
  const result = simulateDripLocally(BASE);
  const period = result.periods[0];

  it("runs exactly one period", () => {
    assert.equal(result.periods.length, 1);
    assert.equal(period.year, 1);
    assert.equal(period.payment_in_year, 1);
  });

  it("withholds 5% from a resident's gross dividend", () => {
    assert.equal(period.gross_dividend, 1200);
    assert.equal(period.withholding_tax, 60);
    assert.equal(period.net_dividend, 1140);
  });

  it("pays the KES 100 brokerage floor and buys whole shares only", () => {
    // 1140 net, 100 floor leaves 1040, which buys 29 shares at 35.30.
    assert.equal(period.shares_bought, 29);
    assert.equal(period.fees, 100);
    assert.equal(period.cash_carried, 16.3);
    assert.equal(period.shares_end, 1029);
  });

  it("reports the reinvestment as costing exactly the fee over one flat year", () => {
    // With no price growth and a single payment, reinvesting can only lose the
    // brokerage - there is no time left for the extra shares to earn anything.
    assert.equal(result.totals.ending_value, 36_340);
    assert.equal(result.totals.vs_no_reinvest_value, 36_440);
    assert.equal(result.totals.reinvestment_gain, -100);
    assert.equal(
      result.totals.reinvestment_gain,
      -result.totals.total_fees_paid,
    );
  });

  it("quotes the yield in percent, gross and net of tax", () => {
    assert.ok(Math.abs(result.inputs.annual_dividend_yield_pct - 3.3994) < 1e-3);
    assert.ok(Math.abs(result.inputs.net_dividend_yield_pct - 3.2295) < 1e-3);
  });

  it("marks the result as computed on-device", () => {
    assert.equal(result.source, "device");
  });
});

describe("simulateDripLocally - tax residency", () => {
  it("withholds 15% from a non-resident, a final tax in Kenya", () => {
    const result = simulateDripLocally({
      ...BASE,
      assumptions: { withholding_tax_rate: NON_RESIDENT_WHT_RATE },
    });
    const period = result.periods[0];
    assert.equal(period.gross_dividend, 1200);
    assert.equal(period.withholding_tax, 180);
    assert.equal(period.net_dividend, 1020);
    // Less cash to reinvest means fewer shares than the resident's 29.
    assert.equal(period.shares_bought, 26);
  });
});

describe("simulateDripLocally - horizon and compounding", () => {
  it("compounds the price to exactly (1 + g)^years", () => {
    const result = simulateDripLocally({
      ...BASE,
      years: 10,
      price_growth_rate: 0.07,
    });
    const expected = Math.round(35.3 * Math.pow(1.07, 10) * 100) / 100;
    assert.equal(result.totals.ending_price, expected);
    assert.equal(
      result.periods[result.periods.length - 1].price,
      result.totals.ending_price,
    );
  });

  it("splits the annual dividend across quarterly payments", () => {
    const result = simulateDripLocally({
      ...BASE,
      years: 3,
      payments_per_year: 4,
    });
    assert.equal(result.periods.length, 12);
    // First payment: 1000 shares x (1.20 / 4).
    assert.equal(result.periods[0].gross_dividend, 300);
    assert.deepEqual(
      result.periods.slice(0, 4).map((p) => p.payment_in_year),
      [1, 2, 3, 4],
    );
    assert.equal(result.periods[4].year, 2);
  });

  it("steps the dividend up once a year, not once a period", () => {
    const result = simulateDripLocally({
      ...BASE,
      years: 2,
      payments_per_year: 2,
      dividend_growth_rate: 0.1,
      shares_held: 1000,
      assumptions: { ...DEFAULT_ASSUMPTIONS, reinvest_leftover: false },
    });
    // Year 1 pays 1.20/2 per share; year 2 pays 1.32/2 on a share count that
    // only moves when a purchase actually clears.
    assert.equal(result.periods[0].gross_dividend, 600);
    const year2 = result.periods[2];
    // The engine rounds to the cent, so compare within half a cent.
    assert.ok(
      Math.abs(year2.gross_dividend - year2.shares_start * 0.66) < 0.005,
      `${year2.gross_dividend} != ${year2.shares_start} x 0.66`,
    );
  });

  it("beats taking the cash once there is time to compound", () => {
    const result = simulateDripLocally({ ...BASE, years: 20 });
    assert.ok(
      result.totals.reinvestment_gain > 0,
      `expected a gain, got ${result.totals.reinvestment_gain}`,
    );
    assert.ok(result.totals.shares_end > result.totals.initial_shares);
  });
});

describe("simulateDripLocally - leftover cash", () => {
  it("carries leftover cash forward by default", () => {
    const result = simulateDripLocally({ ...BASE, years: 5 });
    assert.equal(result.totals.cash_paid_out, 0);
    assert.ok(result.totals.cash_carried_end >= 0);
  });

  it("pays leftover cash out when reinvest_leftover is off", () => {
    const result = simulateDripLocally({
      ...BASE,
      years: 5,
      assumptions: { reinvest_leftover: false },
    });
    assert.equal(result.totals.cash_carried_end, 0);
    assert.ok(result.totals.cash_paid_out > 0);
  });

  it("buys nothing at all when the dividend cannot cover the floor", () => {
    // 10 shares x KES 1.20 x 0.95 = KES 11.40 a year. The KES 100 floor makes
    // reinvestment impossible, which is the point of modelling the floor.
    const result = simulateDripLocally({ ...BASE, shares_held: 10, years: 5 });
    assert.equal(result.totals.shares_bought, 0);
    assert.equal(result.totals.total_fees_paid, 0);
    assert.equal(result.totals.cash_carried_end, 57);
  });
});

describe("simulateDripLocally - accounting identities", () => {
  const result = simulateDripLocally({
    ...BASE,
    years: 15,
    payments_per_year: 2,
    price_growth_rate: 0.05,
    dividend_growth_rate: 0.03,
  });

  it("splits every gross dividend into tax plus net", () => {
    for (const p of result.periods) {
      assert.ok(
        Math.abs(p.gross_dividend - p.withholding_tax - p.net_dividend) < 0.011,
        `period ${p.period} does not balance`,
      );
    }
  });

  it("never lets the share count fall", () => {
    let previous = result.totals.initial_shares;
    for (const p of result.periods) {
      assert.equal(p.shares_start, previous);
      assert.ok(p.shares_end >= p.shares_start);
      previous = p.shares_end;
    }
    assert.equal(previous, result.totals.shares_end);
  });

  it("totals the periods it reports", () => {
    const sum = (pick: (p: (typeof result.periods)[number]) => number) =>
      Math.round(result.periods.reduce((a, p) => a + pick(p), 0) * 100) / 100;
    assert.equal(sum((p) => p.gross_dividend), result.totals.total_gross_dividends);
    assert.equal(sum((p) => p.withholding_tax), result.totals.total_tax_paid);
    assert.equal(sum((p) => p.fees), result.totals.total_fees_paid);
    assert.equal(
      Math.round(result.periods.reduce((a, p) => a + p.shares_bought, 0) * 1e6) /
        1e6,
      result.totals.shares_bought,
    );
  });
});

describe("simulateDripLocally - rejected input", () => {
  const cases: [string, DripSimulateRequest][] = [
    ["fractional shares held", { ...BASE, shares_held: 10.5 }],
    ["zero shares held", { ...BASE, shares_held: 0 }],
    ["too long a horizon", { ...BASE, years: 41 }],
    ["a zero price", { ...BASE, price: 0 }],
    ["a missing price", { ...BASE, price: undefined }],
    ["a missing dividend", { ...BASE, dividend_per_share: undefined }],
    ["a negative dividend", { ...BASE, dividend_per_share: -1 }],
  ];

  for (const [label, request] of cases) {
    it(`rejects ${label} with a message fit for the UI`, () => {
      assert.throws(() => simulateDripLocally(request), (err: unknown) => {
        assert.ok(err instanceof DripEngineError);
        assert.ok(err.message.length > 20, "message should explain itself");
        return true;
      });
    });
  }
});

describe("computeBreakEvenLots", () => {
  it("finds the exact minimum share count needed to buy 1 whole share after fees", () => {
    const lots = computeBreakEvenLots(20, 1.5, 1, DEFAULT_ASSUMPTIONS);
    assert.ok(lots !== null);
    // 1 share (20) + KES 100 floor = 120; net DPS = 1.5 * 0.95 = 1.425 -> ceil(120 / 1.425) = 85
    assert.equal(lots.min_shares_to_reinvest, 85);

    const below = simulateDripLocally({
      shares_held: 84,
      price: 20,
      dividend_per_share: 1.5,
      years: 1,
      payments_per_year: 1,
    });
    const atThreshold = simulateDripLocally({
      shares_held: 85,
      price: 20,
      dividend_per_share: 1.5,
      years: 1,
      payments_per_year: 1,
    });
    assert.equal(below.periods[0].shares_bought, 0);
    assert.equal(atThreshold.periods[0].shares_bought, 1);
  });

  it("finds the efficient lot size where the KES 100 floor stops binding", () => {
    const lots = computeBreakEvenLots(20, 1.5, 1, DEFAULT_ASSUMPTIONS);
    assert.ok(lots !== null);
    assert.ok(lots.efficient_shares_threshold > lots.min_shares_to_reinvest);

    const sim = simulateDripLocally({
      shares_held: lots.efficient_shares_threshold,
      price: 20,
      dividend_per_share: 1.5,
      years: 1,
      payments_per_year: 1,
    });
    const tradeCost = sim.periods[0].shares_bought * 20;
    assert.ok(tradeCost >= lots.floor_trade_threshold_kes);
  });

  it("returns null for non-dividend or zero-priced stocks", () => {
    assert.equal(computeBreakEvenLots(20, 0), null);
    assert.equal(computeBreakEvenLots(0, 1.5), null);
  });
});

