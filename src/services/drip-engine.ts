/**
 * Pure, dependency-free implementation of the DRIP (dividend reinvestment) model.
 *
 * The canonical implementation lives in the backend (`scraper/drip.py`) and is
 * served from POST /drip/simulate. That route is not deployed yet - the live
 * API at EXPO_PUBLIC_BACKEND_URL answers 404 for it - so this module is both:
 *
 *   1. the fallback the app runs on-device when the route is unavailable, and
 *   2. the executable specification of the model, pinned by drip-engine.test.ts.
 *
 * Nothing here imports React Native, axios or AsyncStorage, which is what lets
 * the tests run under `node --test` with no bundler.
 *
 * ---------------------------------------------------------------------------
 * Conventions, all of which the tests assert:
 *
 * - A period is one dividend payment. periods = years * payments_per_year.
 * - Growth rates are quoted per year and compounded per period, so the price
 *   after `years` years is price0 * (1 + price_growth_rate) ** years exactly.
 * - The price used to buy at payment p is the END-of-period price, so the last
 *   period's price equals totals.ending_price.
 * - The annual dividend per share steps once a year (it is flat within a year)
 *   and each payment is that annual figure divided by payments_per_year.
 * - Withholding tax is deducted from the gross dividend at source: Kenya levies
 *   5% on residents and a final 15% on non-residents.
 * - Brokerage is a percentage of trade value with a floor in KES, which is what
 *   makes small reinvestments uneconomic and is the whole point of the model.
 * - The NSE trades whole shares, so shares_bought is floored unless the caller
 *   opts into fractional shares. Leftover cash is either carried to the next
 *   payment or paid out, per reinvest_leftover.
 */

export type PaymentsPerYear = 1 | 2 | 4;

export type DripAssumptions = {
  withholding_tax_rate: number;
  brokerage_rate: number;
  min_brokerage_kes: number;
  allow_fractional_shares: boolean;
  reinvest_leftover: boolean;
};

/** Backend defaults (scraper/drip.py DripAssumptions). Every field can be overridden per request. */
export const DEFAULT_ASSUMPTIONS: DripAssumptions = {
  withholding_tax_rate: 0.05,
  brokerage_rate: 0.0212,
  min_brokerage_kes: 100,
  allow_fractional_shares: false,
  reinvest_leftover: true,
};

/** Final withholding tax for non-resident individuals (DripAssumptions.non_resident()). */
export const NON_RESIDENT_WHT_RATE = 0.15;

export const DRIP_LIMITS = {
  minYears: 1,
  maxYears: 40,
  defaultYears: 10,
  minShares: 1,
} as const;

export type DividendEventUsed = {
  ticker: string;
  amount: number;
  date: string;
  event_type: string;
  dividend_type: string;
  company: string;
  description: string;
};

export type DripInputs = {
  ticker: string | null;
  name: string | null;
  price: number;
  price_source: string;
  dividend_per_share_annual: number;
  dividend_source: string;
  shares_held: number;
  years: number;
  payments_per_year: number;
  price_growth_rate: number;
  dividend_growth_rate: number;
  annual_dividend_yield_pct: number;
  net_dividend_yield_pct: number;
  quote_scraped_at: string | null;
  dividend_events_used: DividendEventUsed[];
};

export type DripPeriod = {
  period: number;
  year: number;
  payment_in_year: number;
  price: number;
  shares_start: number;
  gross_dividend: number;
  withholding_tax: number;
  net_dividend: number;
  cash_available: number;
  shares_bought: number;
  fees: number;
  cash_carried: number;
  shares_end: number;
  portfolio_value: number;
};

export type DripTotals = {
  initial_shares: number;
  shares_end: number;
  shares_bought: number;
  total_gross_dividends: number;
  total_tax_paid: number;
  total_net_dividends: number;
  total_fees_paid: number;
  cash_carried_end: number;
  cash_paid_out: number;
  ending_price: number;
  ending_value: number;
  vs_no_reinvest_value: number;
  reinvestment_gain: number;
  reinvestment_gain_pct: number;
};

/** Where a simulation was computed. Absent on responses from older backends. */
export type DripSource = "backend" | "device";

export type DripSimulation = {
  inputs: DripInputs;
  assumptions: DripAssumptions;
  periods: DripPeriod[];
  totals: DripTotals;
  source?: DripSource;
};

export type DripSimulateRequest = {
  /** Give a ticker OR both price and dividend_per_share. Explicit values override the DB. */
  ticker?: string;
  price?: number;
  dividend_per_share?: number;
  /** Integer >= 1. The only required field. */
  shares_held: number;
  /** 1..40, default 10. */
  years?: number;
  /** 1, 2 or 4, default 1. */
  payments_per_year?: PaymentsPerYear;
  /** Range (-1, 1], default 0. */
  price_growth_rate?: number;
  /** Range (-1, 1], default 0. */
  dividend_growth_rate?: number;
  assumptions?: Partial<DripAssumptions>;
  /** Display name, used only to label on-device results. */
  name?: string;
};

/** Raised when a request cannot be simulated on-device, with a message fit for the UI. */
export class DripEngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DripEngineError";
  }
}

/** KES are quoted to two decimals; carrying full float error between periods is noise. */
function money(value: number): number {
  return Math.round(value * 100) / 100;
}

function shareCount(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/**
 * Cost of a buy: a percentage of trade value, but never less than the flat floor.
 * On a KES 100 floor at 2.12%, anything under KES 4,717 of value pays the floor,
 * which is why small holdings compound so much more slowly than the headline yield.
 */
export function brokerageFee(
  tradeValue: number,
  assumptions: Pick<DripAssumptions, "brokerage_rate" | "min_brokerage_kes">,
): number {
  if (tradeValue <= 0) {
    return 0;
  }
  return Math.max(
    tradeValue * assumptions.brokerage_rate,
    assumptions.min_brokerage_kes,
  );
}

/**
 * Largest purchase affordable with `cash` at `price`, fees included.
 * Returns zeros when the cash on hand cannot even cover the brokerage floor.
 */
export function planPurchase(
  cash: number,
  price: number,
  assumptions: DripAssumptions,
): { shares: number; cost: number; fees: number } {
  const none = { shares: 0, cost: 0, fees: 0 };
  if (cash <= 0 || price <= 0) {
    return none;
  }

  // Ignoring the floor, cash = value * (1 + rate).
  let value = cash / (1 + assumptions.brokerage_rate);
  if (brokerageFee(value, assumptions) > value * assumptions.brokerage_rate) {
    // The floor binds, so the fee is fixed and the rest is trade value.
    value = cash - assumptions.min_brokerage_kes;
  }
  if (value <= 0) {
    return none;
  }

  let shares = value / price;
  if (!assumptions.allow_fractional_shares) {
    shares = Math.floor(shares);
  }

  // Flooring the share count can only lower the trade value, but it can also
  // push the fee down onto the flat floor, so confirm the bill fits and step
  // down a share at a time if it does not.
  while (shares > 0) {
    const cost = shares * price;
    const fees = brokerageFee(cost, assumptions);
    if (cost + fees <= cash + 1e-9) {
      return {
        shares: shareCount(shares),
        cost: money(cost),
        fees: money(fees),
      };
    }
    if (assumptions.allow_fractional_shares) {
      return none;
    }
    shares -= 1;
  }

  return none;
}

function resolveAssumptions(
  overrides: Partial<DripAssumptions> | undefined,
): DripAssumptions {
  return { ...DEFAULT_ASSUMPTIONS, ...(overrides ?? {}) };
}

function validate(request: DripSimulateRequest, years: number, ppy: number) {
  if (
    !Number.isInteger(request.shares_held) ||
    request.shares_held < DRIP_LIMITS.minShares
  ) {
    throw new DripEngineError("Shares held must be a whole number of at least 1.");
  }
  if (!Number.isInteger(years) || years < DRIP_LIMITS.minYears || years > DRIP_LIMITS.maxYears) {
    throw new DripEngineError(
      `Years must be a whole number between ${DRIP_LIMITS.minYears} and ${DRIP_LIMITS.maxYears}.`,
    );
  }
  if (ppy !== 1 && ppy !== 2 && ppy !== 4) {
    throw new DripEngineError("Payments per year must be 1, 2 or 4.");
  }
  if (typeof request.price !== "number" || !(request.price > 0)) {
    throw new DripEngineError(
      "Price must be greater than zero. The backend's ticker lookup is unavailable, so enter a price.",
    );
  }
  if (
    typeof request.dividend_per_share !== "number" ||
    !Number.isFinite(request.dividend_per_share) ||
    request.dividend_per_share < 0
  ) {
    throw new DripEngineError(
      "Enter the gross annual dividend per share. The backend's dividend lookup is unavailable, so it cannot be resolved from the ticker.",
    );
  }
}

/**
 * Run the model on-device. Produces exactly the shape POST /drip/simulate
 * returns, so the UI cannot tell the two apart beyond the `source` field.
 */
export function simulateDripLocally(
  request: DripSimulateRequest,
): DripSimulation {
  const years = request.years ?? DRIP_LIMITS.defaultYears;
  const ppy = request.payments_per_year ?? 1;
  const assumptions = resolveAssumptions(request.assumptions);

  validate(request, years, ppy);

  const price0 = request.price as number;
  const annualDps = request.dividend_per_share as number;
  const priceGrowth = request.price_growth_rate ?? 0;
  const dividendGrowth = request.dividend_growth_rate ?? 0;

  if (priceGrowth <= -1 || dividendGrowth <= -1) {
    throw new DripEngineError("Growth rates must be greater than -100% per year.");
  }
  if (assumptions.brokerage_rate < 0 || assumptions.brokerage_rate >= 1) {
    throw new DripEngineError("Brokerage must be between 0% and 99%.");
  }
  if (
    assumptions.withholding_tax_rate < 0 ||
    assumptions.withholding_tax_rate >= 1
  ) {
    throw new DripEngineError("Withholding tax must be between 0% and 99%.");
  }

  const totalPeriods = years * ppy;
  const periods: DripPeriod[] = [];

  let shares = request.shares_held;
  let cashCarried = 0;
  let cashPaidOut = 0;
  let totalGross = 0;
  let totalTax = 0;
  let totalNet = 0;
  let totalFees = 0;
  let sharesBought = 0;
  // The counterfactual: same holding, dividends taken as cash instead.
  let noReinvestNet = 0;

  for (let p = 0; p < totalPeriods; p++) {
    const year = Math.floor(p / ppy) + 1;
    const paymentInYear = (p % ppy) + 1;

    // End-of-period price, so the final period's price is the ending price.
    const price = money(price0 * Math.pow(1 + priceGrowth, (p + 1) / ppy));
    const dpsThisPayment =
      (annualDps * Math.pow(1 + dividendGrowth, year - 1)) / ppy;

    const sharesStart = shares;
    const gross = money(sharesStart * dpsThisPayment);
    const tax = money(gross * assumptions.withholding_tax_rate);
    const net = money(gross - tax);

    noReinvestNet += money(
      request.shares_held * dpsThisPayment * (1 - assumptions.withholding_tax_rate),
    );

    const cashAvailable = money(
      net + (assumptions.reinvest_leftover ? cashCarried : 0),
    );
    const buy = planPurchase(cashAvailable, price, assumptions);
    // Rounding each leg to the cent can leave a sub-cent negative; clamp it.
    const leftover = Math.max(0, money(cashAvailable - buy.cost - buy.fees));

    shares = shareCount(sharesStart + buy.shares);
    if (assumptions.reinvest_leftover) {
      cashCarried = leftover;
    } else {
      cashPaidOut = money(cashPaidOut + leftover);
      cashCarried = 0;
    }

    totalGross = money(totalGross + gross);
    totalTax = money(totalTax + tax);
    totalNet = money(totalNet + net);
    totalFees = money(totalFees + buy.fees);
    sharesBought = shareCount(sharesBought + buy.shares);

    periods.push({
      period: p + 1,
      year,
      payment_in_year: paymentInYear,
      price,
      shares_start: sharesStart,
      gross_dividend: gross,
      withholding_tax: tax,
      net_dividend: net,
      cash_available: cashAvailable,
      shares_bought: buy.shares,
      fees: buy.fees,
      cash_carried: cashCarried,
      shares_end: shares,
      portfolio_value: money(shares * price),
    });
  }

  const endingPrice = money(price0 * Math.pow(1 + priceGrowth, years));
  const endingValue = money(shares * endingPrice + cashCarried);
  const vsNoReinvest = money(
    request.shares_held * endingPrice + money(noReinvestNet),
  );
  const gain = money(endingValue - vsNoReinvest);

  const grossYieldPct = (annualDps / price0) * 100;

  return {
    inputs: {
      ticker: request.ticker?.trim() ? request.ticker.trim().toUpperCase() : null,
      name: request.name ?? null,
      price: price0,
      price_source: "entered",
      dividend_per_share_annual: annualDps,
      dividend_source: "entered",
      shares_held: request.shares_held,
      years,
      payments_per_year: ppy,
      price_growth_rate: priceGrowth,
      dividend_growth_rate: dividendGrowth,
      annual_dividend_yield_pct: grossYieldPct,
      net_dividend_yield_pct:
        grossYieldPct * (1 - assumptions.withholding_tax_rate),
      quote_scraped_at: null,
      dividend_events_used: [],
    },
    assumptions,
    periods,
    totals: {
      initial_shares: request.shares_held,
      shares_end: shares,
      shares_bought: sharesBought,
      total_gross_dividends: totalGross,
      total_tax_paid: totalTax,
      total_net_dividends: totalNet,
      total_fees_paid: totalFees,
      cash_carried_end: cashCarried,
      cash_paid_out: cashPaidOut,
      ending_price: endingPrice,
      ending_value: endingValue,
      vs_no_reinvest_value: vsNoReinvest,
      reinvestment_gain: gain,
      reinvestment_gain_pct:
        vsNoReinvest > 0 ? (gain / vsNoReinvest) * 100 : 0,
    },
    source: "device",
  };
}

export type BreakEvenLots = {
  payments_per_year: number;
  net_dps_per_payment: number;
  floor_trade_threshold_kes: number;
  min_shares_to_reinvest: number;
  min_position_kes: number;
  efficient_shares_threshold: number;
  efficient_position_kes: number;
};

/**
 * Compute two NSE buy-sizing thresholds for a dividend stock:
 * 1. `min_shares_to_reinvest`: smallest whole-share position whose single net
 *    dividend payment affords at least 1 new whole share + minimum brokerage.
 * 2. `efficient_shares_threshold`: smallest whole-share position whose single
 *    net dividend payment clears the flat KES 100 fee floor so brokerage drops
 *    to the flat percentage (~2.12%).
 */
export function computeBreakEvenLots(
  price: number,
  dividendPerShareAnnual: number,
  paymentsPerYear: PaymentsPerYear | number = 1,
  assumptions: DripAssumptions = DEFAULT_ASSUMPTIONS,
): BreakEvenLots | null {
  if (
    !Number.isFinite(price) ||
    price <= 0 ||
    !Number.isFinite(dividendPerShareAnnual) ||
    dividendPerShareAnnual <= 0 ||
    paymentsPerYear < 1
  ) {
    return null;
  }

  const netDpsPerPayment =
    (dividendPerShareAnnual / paymentsPerYear) *
    (1 - assumptions.withholding_tax_rate);
  if (netDpsPerPayment <= 0) {
    return null;
  }

  const eps = 1e-9;
  const oneShareAllIn = price + brokerageFee(price, assumptions);
  const minShares = Math.max(
    1,
    Math.ceil((oneShareAllIn - eps) / netDpsPerPayment),
  );

  let floorTradeKes = 0;
  let efficientShares = minShares;

  if (assumptions.brokerage_rate > 0 && assumptions.min_brokerage_kes > 0) {
    floorTradeKes = assumptions.min_brokerage_kes / assumptions.brokerage_rate;
    const minEfficientBuyShares = Math.max(
      1,
      Math.ceil((floorTradeKes - eps) / price),
    );
    const efficientTradeValue = minEfficientBuyShares * price;
    const cashNeeded =
      efficientTradeValue + brokerageFee(efficientTradeValue, assumptions);
    efficientShares = Math.max(
      minShares,
      Math.ceil((cashNeeded - eps) / netDpsPerPayment),
    );
  }

  return {
    payments_per_year: Math.round(paymentsPerYear),
    net_dps_per_payment: Math.round(netDpsPerPayment * 10000) / 10000,
    floor_trade_threshold_kes: money(floorTradeKes),
    min_shares_to_reinvest: minShares,
    min_position_kes: money(minShares * price),
    efficient_shares_threshold: efficientShares,
    efficient_position_kes: money(efficientShares * price),
  };
}

