import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Tabs } from "expo-router";

export default function TabLayout() {
  return (
    <Tabs>
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: () => <MaterialIcons name="home" size={24} />,
        }}
      />
      <Tabs.Screen
        name="markets"
        options={{
          title: "Markets",
          headerShown: false,
          tabBarIcon: () => <MaterialIcons name="trending-up" size={24} />,
        }}
      />
      <Tabs.Screen
        name="plans"
        options={{
          title: "Plans",
          headerShown: false,
          tabBarIcon: () => <MaterialIcons name="list" size={24} />,
        }}
      />
      <Tabs.Screen
        name="portfolio"
        options={{
          title: "Portfolio",
          headerShown: false,
          tabBarIcon: () => (
            <MaterialIcons name="account-balance-wallet" size={24} />
          ),
        }}
      />
    </Tabs>
  );
}
