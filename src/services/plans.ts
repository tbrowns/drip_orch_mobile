import AsyncStorage from "@react-native-async-storage/async-storage";
import { isAxiosError } from "axios";
import { api } from "./auth";

export type PlanFrequency = "Weekly" | "Monthly" | "Quarterly";
export type PlanPaymentMethod = "M-Pesa" | "Bank";

export type StockPlan = {
  id: number;
  ticker: string;
  amount_kes: number;
  frequency: PlanFrequency;
  collection_day: number;
  payment_method: PlanPaymentMethod;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  source?: "backend" | "local";
};

const LOCAL_PLANS_KEY = "@mavuno/local_plans_v1";

function isRouteUnavailable(err: unknown): boolean {
  if (!isAxiosError(err)) {
    return false;
  }
  if (!err.response) {
    return true;
  }
  return [404, 405, 501, 502, 503, 504].includes(err.response.status);
}

async function readLocalPlans(): Promise<StockPlan[]> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_PLANS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StockPlan[]) : [];
  } catch {
    return [];
  }
}

async function writeLocalPlans(plans: StockPlan[]): Promise<void> {
  await AsyncStorage.setItem(LOCAL_PLANS_KEY, JSON.stringify(plans));
}

export async function fetchPlans(
  isAuthenticated: boolean,
): Promise<StockPlan[]> {
  if (isAuthenticated) {
    try {
      const res = await api.get<{ plans: StockPlan[] }>("/plans");
      return (res.data.plans ?? []).map((p) => ({ ...p, source: "backend" }));
    } catch (err) {
      if (!isRouteUnavailable(err)) {
        throw err;
      }
    }
  }
  return (await readLocalPlans()).map((p) => ({ ...p, source: "local" }));
}

export async function createPlan(
  input: {
    ticker: string;
    amount_kes: number;
    frequency: PlanFrequency;
    collection_day: number;
    payment_method: PlanPaymentMethod;
  },
  isAuthenticated: boolean,
): Promise<StockPlan> {
  const payload = {
    ...input,
    ticker: input.ticker.trim().toUpperCase(),
    amount_kes: Math.round(input.amount_kes * 100) / 100,
    collection_day: Math.min(28, Math.max(1, Math.round(input.collection_day))),
  };

  if (isAuthenticated) {
    try {
      const res = await api.post<StockPlan>("/plans", payload);
      return { ...res.data, source: "backend" };
    } catch (err) {
      if (!isRouteUnavailable(err)) {
        throw err;
      }
    }
  }

  const nowIso = new Date().toISOString();
  const created: StockPlan = {
    id: Date.now(),
    ...payload,
    is_active: true,
    created_at: nowIso,
    updated_at: nowIso,
    source: "local",
  };
  const existing = await readLocalPlans();
  await writeLocalPlans([created, ...existing]);
  return created;
}

export async function togglePlanActive(
  plan: StockPlan,
  isAuthenticated: boolean,
): Promise<StockPlan> {
  const nextActive = !plan.is_active;

  if (isAuthenticated && plan.source !== "local") {
    try {
      const res = await api.patch<StockPlan>(`/plans/${plan.id}`, {
        is_active: nextActive,
      });
      return { ...res.data, source: "backend" };
    } catch (err) {
      if (!isRouteUnavailable(err)) {
        throw err;
      }
    }
  }

  const existing = await readLocalPlans();
  const updated: StockPlan = {
    ...plan,
    is_active: nextActive,
    updated_at: new Date().toISOString(),
    source: "local",
  };
  await writeLocalPlans(
    existing.map((item) => (item.id === plan.id ? updated : item)),
  );
  return updated;
}

export async function deletePlan(
  plan: StockPlan,
  isAuthenticated: boolean,
): Promise<void> {
  if (isAuthenticated && plan.source !== "local") {
    try {
      await api.delete(`/plans/${plan.id}`);
      return;
    } catch (err) {
      if (!isRouteUnavailable(err)) {
        throw err;
      }
    }
  }

  const existing = await readLocalPlans();
  await writeLocalPlans(existing.filter((item) => item.id !== plan.id));
}
