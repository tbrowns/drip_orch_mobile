import axios from "axios";

import { API_BASE_URL, API_TIMEOUT_MS } from "./config";
import { tokenStorage } from "./token-storage";

// eslint-disable-next-line import/no-named-as-default-member
export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
});

api.interceptors.request.use(async (config) => {
  const token = await tokenStorage.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authService = {
  signup: async (
    fullName: string,
    username: string,
    email: string,
    password: string,
  ) => {
    const response = await api.post("/auth/signup", {
      full_name: fullName,
      username,
      email,
      password,
    });
    return response.data;
  },

  login: async (email: string, password: string) => {
    const response = await api.post("/auth/login", {
      email,
      password,
    });
    return response.data;
  },

  getCurrentUser: async () => {
    const response = await api.get("/users/me");
    return response.data;
  },

  logout: async () => {
    await tokenStorage.removeToken();
  },
};
