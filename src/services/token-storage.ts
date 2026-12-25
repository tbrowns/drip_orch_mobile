import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const SECURE_TOKEN_KEY = "mavuno_auth_token";
const LEGACY_ASYNC_KEY = "authToken";

const isNativeSecureStoreSupported =
  Platform.OS === "ios" || Platform.OS === "android";

export const tokenStorage = {
  async getToken(): Promise<string | null> {
    if (isNativeSecureStoreSupported) {
      try {
        const secure = await SecureStore.getItemAsync(SECURE_TOKEN_KEY);
        if (secure) {
          return secure;
        }
        // Migrate any pre-existing token from legacy AsyncStorage once
        const legacy = await AsyncStorage.getItem(LEGACY_ASYNC_KEY);
        if (legacy) {
          await SecureStore.setItemAsync(SECURE_TOKEN_KEY, legacy);
          await AsyncStorage.removeItem(LEGACY_ASYNC_KEY);
          return legacy;
        }
        return null;
      } catch {
        return AsyncStorage.getItem(LEGACY_ASYNC_KEY);
      }
    }

    return AsyncStorage.getItem(LEGACY_ASYNC_KEY);
  },

  async setToken(token: string): Promise<void> {
    if (isNativeSecureStoreSupported) {
      try {
        await SecureStore.setItemAsync(SECURE_TOKEN_KEY, token);
        await AsyncStorage.removeItem(LEGACY_ASYNC_KEY);
        return;
      } catch {
        // Fallback if keychain is unavailable
      }
    }
    await AsyncStorage.setItem(LEGACY_ASYNC_KEY, token);
  },

  async removeToken(): Promise<void> {
    if (isNativeSecureStoreSupported) {
      try {
        await SecureStore.deleteItemAsync(SECURE_TOKEN_KEY);
      } catch {
        // Ignore
      }
    }
    await AsyncStorage.removeItem(LEGACY_ASYNC_KEY);
  },
};
