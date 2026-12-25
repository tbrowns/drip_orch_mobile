import { create } from "zustand";
import { authService } from "../services/auth";
import { tokenStorage } from "../services/token-storage";

export type UserKYC = {
  id: number;
  user_id: number;
  id_number: string;
  kra_pin: string | null;
  phone_number: string | null;
  date_of_birth: string | null;
  nationality: string;
  county: string | null;
  address: string | null;
  verification_status: string;
  created_at: string;
  updated_at: string;
};

export type PaymentMethod = {
  id: number;
  method_type: string;
  phone_number: string | null;
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  is_default: boolean;
  is_verified: boolean;
  created_at: string;
};

export type CDSAccount = {
  id: number;
  cds_number: string;
  status: string;
  created_at: string;
};

export type PortfolioHolding = {
  id: number;
  ticker: string;
  shares_owned: number;
  average_buy_price: number;
  total_invested: number;
  created_at: string;
  updated_at: string;
};

export type Portfolio = {
  id: number;
  user_id: number;
  name: string;
  cash_balance: number;
  created_at: string;
  holdings: PortfolioHolding[];
};

export type User = {
  id: number;
  full_name: string;
  username: string;
  email: string;
  created_at: string;
  updated_at: string;
  kyc: UserKYC | null;
  payment_methods: PaymentMethod[];
  cds_accounts: CDSAccount[];
  portfolios: Portfolio[];
};

type AuthStore = {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isHydrated: boolean;
  error: string | null;

  hydrate: () => Promise<void>;
  refreshUser: () => Promise<void>;
  signup: (
    fullName: string,
    username: string,
    email: string,
    password: string,
  ) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
};

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  token: null,
  isLoading: false,
  isHydrated: false,
  error: null,

  hydrate: async () => {
    try {
      const token = await tokenStorage.getToken();
      if (token) {
        set({ token });
        try {
          const user = await authService.getCurrentUser();
          set({ user, isHydrated: true });
        } catch {
          await tokenStorage.removeToken();
          set({ token: null, isHydrated: true });
        }
      } else {
        set({ isHydrated: true });
      }
    } catch {
      set({ isHydrated: true });
    }
  },

  refreshUser: async () => {
    try {
      const user = await authService.getCurrentUser();
      set({ user });
    } catch {
      // Keep current cached user snapshot on transient failures.
    }
  },

  signup: async (fullName, username, email, password) => {
    set({ isLoading: true, error: null });
    try {
      const response = await authService.signup(
        fullName,
        username,
        email,
        password,
      );
      await tokenStorage.setToken(response.access_token);
      const user = await authService.getCurrentUser();
      set({
        token: response.access_token,
        user,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: error.response?.data?.detail || "Signup failed",
        isLoading: false,
      });
      throw error;
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const response = await authService.login(email, password);
      await tokenStorage.setToken(response.access_token);
      const user = await authService.getCurrentUser();
      set({
        token: response.access_token,
        user,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: error.response?.data?.detail || "Login failed",
        isLoading: false,
      });
      throw error;
    }
  },

  logout: async () => {
    await authService.logout();
    set({ user: null, token: null, error: null });
  },

  clearError: () => set({ error: null }),
}));
