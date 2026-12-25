import { AuthModalProvider } from "@/components/AuthModalProvider";
import { brand } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { useAuthStore } from "@/store/authStore";
import { Image } from "expo-image";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

SplashScreen.preventAutoHideAsync().catch(() => null);
SplashScreen.setOptions({
  duration: 500,
  fade: true,
});

export default function RootLayout() {
  const { isHydrated, hydrate } = useAuthStore();
  const { colors, isDark } = useBrandTheme();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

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
          gap: 16,
          backgroundColor: colors.forest,
        }}
      >
        <Image
          source={require("@/assets/images/icon.png")}
          style={{
            width: 68,
            height: 68,
            borderRadius: 22,
          }}
          contentFit="cover"
        />
        <View style={{ alignItems: "center", gap: 6 }}>
          <Text
            style={{
              color: colors.cream,
              fontSize: 22,
              fontWeight: "900",
              letterSpacing: -0.3,
            }}
          >
            {brand.name}
          </Text>
          <ActivityIndicator color={colors.gold} size="small" />
        </View>
      </View>
    );
  }

  return (
    <AuthModalProvider>
      <SafeAreaProvider>
        <StatusBar style={isDark ? "light" : "dark"} />
        <Stack
          screenOptions={{
            headerStyle: {
              backgroundColor: colors.cloud,
            },
            headerTintColor: colors.ink,
            headerShadowVisible: false,
            headerTitleStyle: {
              fontWeight: "800",
              fontSize: 17,
              color: colors.ink,
            },
            contentStyle: {
              backgroundColor: colors.cloud,
            },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="profile"
            options={{
              title: "Account",
              presentation: "modal",
            }}
          />
          <Stack.Screen
            name="login"
            options={{
              title: "Sign in",
              presentation: "modal",
            }}
          />
          <Stack.Screen
            name="signup"
            options={{
              title: "Create account",
              presentation: "modal",
            }}
          />
          <Stack.Screen
            name="dividends"
            options={{
              title: "Dividend Calendar",
              headerBackTitle: "Home",
            }}
          />
          <Stack.Screen
            name="stock/[ticker]"
            options={{
              title: "Equity Overview",
              headerBackTitle: "Markets",
            }}
          />
        </Stack>
      </SafeAreaProvider>
    </AuthModalProvider>
  );
}
