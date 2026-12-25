import AsyncStorage from "@react-native-async-storage/async-storage";
import { isAxiosError } from "axios";
import { api } from "./auth";
import type { PortfolioHolding } from "@/store/authStore";

const LOCAL_PORTFOLIO_KEY = "@mavuno/local_portfolio_v1";

export type LocalPortfolioState = {
  name: string;
  cash_balance: number;
  holdings: PortfolioHolding[];
};

const DEFAULT_LOCAL_PORTFOLIO: LocalPortfolioState = {
  name: "My portfolio",
  cash_balance: 0,
  holdings: [],
};

function isRouteUnavailable(err: unknown): boolean {
  if (!isAxiosError(err)) {
    return false;
  }
  if (!err.response) {
    return true;
  }
  return [404, 405, 501, 502, 503, 504].includes(err.response.status);
}

export async function readLocalPortfolio(): Promise<LocalPortfolioState> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_PORTFOLIO_KEY);
    if (!raw) {
      return DEFAULT_LOCAL_PORTFOLIO;
    }
    const parsed = JSON.parse(raw) as Partial<LocalPortfolioState>;
    return {
      name: typeof parsed.name === "string" ? parsed.name : "My portfolio",
      cash_balance:
        typeof parsed.cash_balance === "number" ? parsed.cash_balance : 0,
      holdings: Array.isArray(parsed.holdings) ? parsed.holdings : [],
    };
  } catch {
    return DEFAULT_LOCAL_PORTFOLIO;
  }
}

async function writeLocalPortfolio(state: LocalPortfolioState): Promise<void> {
  await AsyncStorage.setItem(LOCAL_PORTFOLIO_KEY, JSON.stringify(state));
}

export async function saveCashBalance(
  cashBalance: number,
  isAuthenticated: boolean,
): Promise<{ source: "backend" | "local"; cash_balance: number }> {
  const cleanCash = Math.max(0, Math.round(cashBalance * 100) / 100);

  if (isAuthenticated) {
    try {
      const res = await api.patch<{ cash_balance: number }>("/portfolio", {
        cash_balance: cleanCash,
      });
      return { source: "backend", cash_balance: res.data.cash_balance };
    } catch (err) {
      if (!isRouteUnavailable(err)) {
        throw err;
      }
    }
  }

  const local = await readLocalPortfolio();
  const next = { ...local, cash_balance: cleanCash };
  await writeLocalPortfolio(next);
  return { source: "local", cash_balance: cleanCash };
}

export async function upsertHolding(
  input: {
    ticker: string;
    shares_owned: number;
    average_buy_price: number;
    mode?: "set" | "add";
  },
  isAuthenticated: boolean,
): Promise<{ source: "backend" | "local"; holding: PortfolioHolding }> {
  const symbol = input.ticker.trim().toUpperCase();
  const mode = input.mode ?? "set";

  if (isAuthenticated) {
    try {
      const res = await api.post<PortfolioHolding>("/portfolio/holdings", {
        ticker: symbol,
        shares_owned: input.shares_owned,
        average_buy_price: input.average_buy_price,
        mode,
      });
      return { source: "backend", holding: res.data };
    } catch (err) {
      if (!isRouteUnavailable(err)) {
        throw err;
      }
    }
  }

  const local = await readLocalPortfolio();
  const nowIso = new Date().toISOString();
  const existingIdx = local.holdings.findIndex((h) => h.ticker === symbol);
  let saved: PortfolioHolding;

  if (existingIdx >= 0) {
    const prev = local.holdings[existingIdx];
    const nextShares =
      mode === "add"
        ? prev.shares_owned + input.shares_owned
        : input.shares_owned;
    const nextAvg =
      mode === "add"
        ? (prev.shares_owned * prev.average_buy_price +
            input.shares_owned * input.average_buy_price) /
          nextShares
        : input.average_buy_price;
    saved = {
      ...prev,
      shares_owned: Math.round(nextShares * 1e6) / 1e6,
      average_buy_price: Math.round(nextAvg * 1e4) / 1e4,
      total_invested: Math.round(nextShares * nextAvg * 100) / 100,
      updated_at: nowIso,
    };
    const nextHoldings = [...local.holdings];
    nextHoldings[existingIdx] = saved;
    await writeLocalPortfolio({ ...local, holdings: nextHoldings });
  } else {
    saved = {
      id: Date.now(),
      ticker: symbol,
      shares_owned: Math.round(input.shares_owned * 1e6) / 1e6,
      average_buy_price: Math.round(input.average_buy_price * 1e4) / 1e4,
      total_invested:
        Math.round(input.shares_owned * input.average_buy_price * 100) / 100,
      created_at: nowIso,
      updated_at: nowIso,
    };
    await writeLocalPortfolio({
      ...local,
      holdings: [...local.holdings, saved].sort((a, b) =>
        a.ticker.localeCompare(b.ticker),
      ),
    });
  }

  return { source: "local", holding: saved };
}

export async function removeHolding(
  holdingId: number,
  isAuthenticated: boolean,
): Promise<void> {
  if (isAuthenticated) {
    try {
      await api.delete(`/portfolio/holdings/${holdingId}`);
      return;
    } catch (err) {
      if (!isRouteUnavailable(err)) {
        throw err;
      }
    }
  }

  const local = await readLocalPortfolio();
  await writeLocalPortfolio({
    ...local,
    holdings: local.holdings.filter((h) => h.id !== holdingId),
  });
}
