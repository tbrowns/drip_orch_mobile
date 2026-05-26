import { AuthModalProvider } from "@/components/AuthModalProvider";
import { useAuthStore } from "@/store/authStore";
import { Stack } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import "./../../global.css";

export default function RootLayout() {
  const { isHydrated, hydrate } = useAuthStore();

  useEffect(() => {
    hydrate();
  }, []);

  if (!isHydrated) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <AuthModalProvider>
      <SafeAreaProvider>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="profile"
            options={{
              presentation: "modal",
            }}
          />
          <Stack.Screen
            name="login"
            options={{
              presentation: "modal",
            }}
          />
          <Stack.Screen
            name="signup"
            options={{
              presentation: "modal",
            }}
          />
        </Stack>
      </SafeAreaProvider>
    </AuthModalProvider>
  );
}
