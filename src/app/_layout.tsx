import { AuthModalProvider } from "@/components/AuthModalProvider";
import { brand } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { useAuthStore } from "@/store/authStore";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

SplashScreen.preventAutoHideAsync().catch(() => null);
SplashScreen.setOptions({
  duration: 650,
  fade: true,
});

export default function RootLayout() {
  const { isHydrated, hydrate } = useAuthStore();
  const { colors, isDark } = useBrandTheme();

  useEffect(() => {
    hydrate();
  }, []);

  useEffect(() => {
    if (isHydrated) {
      SplashScreen.hideAsync();
    }
  }, [isHydrated]);

  if (!isHydrated) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          gap: 14,
          backgroundColor: colors.forest,
        }}
      >
        <ActivityIndicator color={colors.gold} size="large" />
        <Text style={{ color: colors.cream, fontSize: 18, fontWeight: "700" }}>
          {brand.name}
        </Text>
      </View>
    );
  }

  return (
    <AuthModalProvider>
      <SafeAreaProvider>
        <StatusBar style={isDark ? "light" : "dark"} />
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
          <Stack.Screen
            name="stock/[ticker]"
            options={{
              title: "Stock details",
              headerBackTitle: "Markets",
            }}
          />
        </Stack>
      </SafeAreaProvider>
    </AuthModalProvider>
  );
}
