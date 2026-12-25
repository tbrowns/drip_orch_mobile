import { isAxiosError } from "axios";

import { api } from "./auth";
import { DripEngineError, simulateDripLocally } from "./drip-engine";
import type { DripSimulateRequest, DripSimulation } from "./drip-engine";

/**
 * Client for the DRIP (dividend reinvestment) endpoints:
 *   POST /drip/simulate   - project one position (ticker or explicit price + DPS)
 *   GET  /drip/portfolio  - project every holding in the user's first portfolio
 * Both require `Authorization: Bearer <token>`, which the shared axios instance
 * in ./auth attaches from AsyncStorage.
 *
 * Neither route is live on the deployed backend yet (both answer 404), so
 * simulateDrip falls back to ./drip-engine and runs the model on-device. The
 * result carries `source: "device"` so the UI can say where the numbers came
 * from rather than quietly pretending they came from the server.
 */

export {
  DEFAULT_ASSUMPTIONS,
  DRIP_LIMITS,
  DripEngineError,
  NON_RESIDENT_WHT_RATE,
  brokerageFee,
  computeBreakEvenLots,
  planPurchase,
  simulateDripLocally,
} from "./drip-engine";

export type {
  BreakEvenLots,
  DividendEventUsed,
  DripAssumptions,
  DripInputs,
  DripPeriod,
  DripSimulateRequest,
  DripSimulation,
  DripSource,
  DripTotals,
  PaymentsPerYear,
} from "./drip-engine";

export type DripPortfolioPosition = {
  ticker: string;
  name: string;
  inputs: import("./drip-engine").DripInputs;
  totals: import("./drip-engine").DripTotals;
  periods: import("./drip-engine").DripPeriod[];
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
  assumptions: import("./drip-engine").DripAssumptions;
  positions: DripPortfolioPosition[];
  skipped: DripPortfolioSkipped[];
  aggregate: DripPortfolioAggregate;
};

export type DripPortfolioQuery = {
  years?: number;
  payments_per_year?: import("./drip-engine").PaymentsPerYear;
  price_growth_rate?: number;
  dividend_growth_rate?: number;
  withholding_tax_rate?: number;
  brokerage_rate?: number;
  min_brokerage_kes?: number;
  include_periods?: boolean;
};

/**
 * True when the failure means "this backend does not serve this route",
 * as opposed to "the request was wrong" or "you are not logged in".
 * Those are the cases where computing on-device is the right answer.
 */
function isRouteUnavailable(err: unknown): boolean {
  if (!isAxiosError(err)) {
    return false;
  }
  if (!err.response) {
    // Timeout, DNS failure, offline, or the backend cold-starting.
    return true;
  }
  return [404, 405, 501, 502, 503, 504].includes(err.response.status);
}

/**
 * Run a DRIP projection. Prefers the backend (it can resolve a ticker's price
 * and dividend history), and falls back to the on-device engine when the route
 * is not deployed or unreachable.
 */
export async function simulateDrip(
  body: DripSimulateRequest,
): Promise<DripSimulation> {
  try {
    const response = await api.post<DripSimulation>("/drip/simulate", body);
    return { ...response.data, source: "backend" };
  } catch (err) {
    if (!isRouteUnavailable(err)) {
      throw err;
    }
    // Throws DripEngineError with a UI-ready message if price/DPS are missing.
    return simulateDripLocally(body);
  }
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
  if (err instanceof DripEngineError) {
    return { status: null, message: err.message };
  }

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
    if (status === 404) {
      return {
        status,
        message:
          "This backend does not serve the DRIP portfolio route yet. Single-position simulations still run on-device.",
      };
    }
    if (!err.response) {
      return {
        status,
        message:
          "Could not reach the Mavuno backend. It sleeps when idle, so the first request can take a while - try again, or check EXPO_PUBLIC_BACKEND_URL.",
      };
    }
    return { status, message: `Request failed with HTTP ${status}` };
  }

  return {
    status: null,
    message: err instanceof Error ? err.message : "Simulation failed",
  };
}
