import { isAxiosError } from "axios";

import { api } from "./auth";

/**
 * Client for the DRIP (dividend reinvestment) endpoints:
 *   POST /drip/simulate   - project one position (ticker or explicit price + DPS)
 *   GET  /drip/portfolio  - project every holding in the user's first portfolio
 * Both require `Authorization: Bearer <token>`, which the shared axios instance
 * in ./auth attaches from AsyncStorage.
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

export type DripSimulation = {
  inputs: DripInputs;
  assumptions: DripAssumptions;
  periods: DripPeriod[];
  totals: DripTotals;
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
};

export type DripPortfolioPosition = {
  ticker: string;
  name: string;
  inputs: DripInputs;
  totals: DripTotals;
  periods: DripPeriod[];
};

export type DripPortfolioSkipped = {
  ticker: string;
  shares_held: number;
  reason: string;
};

export type DripPortfolioAggregate = {
  positions: number;
  initial_value: number;
  ending_value: number;
  vs_no_reinvest_value: number;
  reinvestment_gain: number;
  total_net_dividends: number;
  total_tax_paid: number;
  total_fees_paid: number;
};

export type DripPortfolioProjection = {
  portfolio_id: number;
  portfolio_name: string;
  cash_balance: number;
  years: number;
  payments_per_year: number;
  assumptions: DripAssumptions;
  positions: DripPortfolioPosition[];
  skipped: DripPortfolioSkipped[];
  aggregate: DripPortfolioAggregate;
};

export type DripPortfolioQuery = {
  years?: number;
  payments_per_year?: PaymentsPerYear;
  price_growth_rate?: number;
  dividend_growth_rate?: number;
  withholding_tax_rate?: number;
  brokerage_rate?: number;
  min_brokerage_kes?: number;
  include_periods?: boolean;
};

export async function simulateDrip(
  body: DripSimulateRequest,
): Promise<DripSimulation> {
  const response = await api.post<DripSimulation>("/drip/simulate", body);
  return response.data;
}

export async function fetchPortfolioProjection(
  query: DripPortfolioQuery = {},
): Promise<DripPortfolioProjection> {
  const response = await api.get<DripPortfolioProjection>("/drip/portfolio", {
    params: query,
  });
  return response.data;
}

type FastApiValidationItem = {
  loc?: (string | number)[];
  msg?: string;
};

export type DripErrorInfo = {
  status: number | null;
  message: string;
};

/** Turns an axios/FastAPI failure into a status code plus a message safe to show in the UI. */
export function describeDripError(err: unknown): DripErrorInfo {
  if (isAxiosError(err)) {
    const status = err.response?.status ?? null;
    const detail = (err.response?.data as { detail?: unknown } | undefined)
      ?.detail;

    if (typeof detail === "string" && detail.trim()) {
      return { status, message: detail };
    }

    if (Array.isArray(detail)) {
      const parts = (detail as FastApiValidationItem[]).map((item) => {
        const field = item.loc
          ?.filter((part) => part !== "body" && part !== "query")
          .join(".");
        const message = item.msg ?? "invalid value";
        return field ? `${field}: ${message}` : message;
      });
      if (parts.length > 0) {
        return { status, message: parts.join("\n") };
      }
    }

    if (status === 401) {
      return { status, message: "Please log in to run DRIP simulations." };
    }
    if (!err.response) {
      return {
        status,
        message:
          "Could not reach the Mavuno backend. Check your connection and EXPO_PUBLIC_BACKEND_URL.",
      };
    }
    return { status, message: `Request failed with HTTP ${status}` };
  }

  return {
    status: null,
    message: err instanceof Error ? err.message : "Simulation failed",
  };
}
