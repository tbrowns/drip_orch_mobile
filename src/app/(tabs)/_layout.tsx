import { useBrandTheme } from "@/hooks/use-brand-theme";
import { Tabs } from "expo-router";
import {
  BarChart3,
  Calculator,
  Home,
  ListChecks,
  WalletCards,
  type LucideIcon,
} from "lucide-react-native";
import { View, type ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function TabIcon({
  Icon,
  color,
  focused,
  activeBg,
}: {
  Icon: LucideIcon;
  color: ColorValue;
  focused: boolean;
  activeBg: string;
}) {
  return (
    <View
      style={{
        paddingHorizontal: 14,
        paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: focused ? activeBg : "transparent",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon color={color} size={20} strokeWidth={focused ? 2.5 : 2} />
    </View>
  );
}

export default function TabLayout() {
  const { colors } = useBrandTheme();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 10);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: colors.slate,
        tabBarStyle: {
          backgroundColor: colors.tab,
          borderTopColor: colors.line,
          borderTopWidth: 1,
          height: 62 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 8,
          boxShadow: colors.shadow,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "800",
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              Icon={Home}
              color={color}
              focused={focused}
              activeBg={colors.mint}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="markets"
        options={{
          title: "Markets",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              Icon={BarChart3}
              color={color}
              focused={focused}
              activeBg={colors.mint}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="simulate"
        options={{
          title: "Simulate",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              Icon={Calculator}
              color={color}
              focused={focused}
              activeBg={colors.mint}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="plans"
        options={{
          title: "Plans",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              Icon={ListChecks}
              color={color}
              focused={focused}
              activeBg={colors.mint}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="portfolio"
        options={{
          title: "Portfolio",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              Icon={WalletCards}
              color={color}
              focused={focused}
              activeBg={colors.mint}
            />
          ),
        }}
      />
    </Tabs>
  );
}
