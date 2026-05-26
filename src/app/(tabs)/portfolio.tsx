import { View, Text } from "react-native";
import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuthStore } from "@/store/authStore";

export default function Portfolio() {
  const { user } = useAuthStore();

  if (!user) {
    return (
      <SafeAreaView className="flex-1 p-4">
        <Text>Please log in to view your portfolio.</Text>
      </SafeAreaView>
    );
  }

  const portfolioValue = user.portfolios[0]?.cash_balance || 0;
  const portfolioName = user.portfolios[0]?.name || "My Portfolio";
  const portfolioHoldings = user.portfolios[0]?.holdings || [];

  return (
    <SafeAreaView className="flex-1 p-4">
      <Text>Portfolio: {portfolioName}</Text>
      <Text>Value: ${portfolioValue.toFixed(2)}</Text>

      <View className="mt-4">
        <Text className="text-lg font-bold mb-2">Holdings:</Text>
        {portfolioHoldings.length === 0 ? (
          <Text>No holdings in this portfolio.</Text>
        ) : (
          portfolioHoldings.map((holding, index) => (
            <View key={index} className="p-2 border-b">
              <Text>
                {holding.ticker}: {holding.shares_owned} shares @ $
                {holding.average_buy_price.toFixed(2)} each
              </Text>
            </View>
          ))
        )}
      </View>
    </SafeAreaView>
  );
}
