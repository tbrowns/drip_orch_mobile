import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

const WATCHLIST_KEY = "@mavuno/watchlist_v1";

type WatchlistState = {
  tickers: string[];
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  toggle: (ticker: string) => Promise<void>;
};

export const useWatchlistStore = create<WatchlistState>((set, get) => ({
  tickers: [],
  isHydrated: false,

  hydrate: async () => {
    if (get().isHydrated) {
      return;
    }
    try {
      const raw = await AsyncStorage.getItem(WATCHLIST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const clean = Array.from(
            new Set(
              parsed
                .filter((x): x is string => typeof x === "string")
                .map((s) => s.trim().toUpperCase())
                .filter(Boolean),
            ),
          );
          set({ tickers: clean, isHydrated: true });
          return;
        }
      }
    } catch {
      // Ignore corrupt cache
    }
    set({ isHydrated: true });
  },

  toggle: async (ticker: string) => {
    const symbol = ticker.trim().toUpperCase();
    if (!symbol) {
      return;
    }
    const current = get().tickers;
    const exists = current.includes(symbol);
    const next = exists
      ? current.filter((item) => item !== symbol)
      : [...current, symbol];

    set({ tickers: next });
    try {
      await AsyncStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
  },
}));
