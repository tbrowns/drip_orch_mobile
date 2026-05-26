import React from "react";
import { Text, TextInput, View } from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { Dropdown } from "react-native-element-dropdown";

type Stock = {
  ticker: string;
  name: string;
};

export default function plans() {
  const [search, setSearch] = React.useState("");
  const [stocks, setStocks] = React.useState<Stock[]>([]);
  return (
    <SafeAreaView className="flex-1 p-4">
      <Text>Create a monthly plan</Text>
      <View>
        <View className="p-4">
          <Text className="text-lg font-bold mb-2">
            Select a stock to invest in:
          </Text>
          <Dropdown
            data={stocks}
            labelField="name"
            valueField="ticker"
            placeholder="Select stock"
            search
            searchPlaceholder="Search..."
            value={search}
            onChange={(item) => {
              setSearch(item.ticker);
            }}
            style={{
              height: 50,
              borderWidth: 1,
              borderRadius: 12,
              paddingHorizontal: 12,
            }}
          />
        </View>
        <View className="p-4">
          <Text className="text-lg font-bold mb-2">
            Select amount to invest:
          </Text>
          <TextInput
            placeholder="Enter amount in USD"
            keyboardType="numeric"
            className="border p-2 rounded-md"
          />
        </View>

        <View className="p-4">
          <View>
            <Text className="text-lg font-bold mb-2">Select frequency:</Text>
            <Dropdown
              data={[
                { label: "Daily", value: "daily" },
                { label: "Weekly", value: "weekly" },
                { label: "Monthly", value: "monthly" },
              ]}
              labelField="label"
              valueField="value"
              placeholder="Select frequency"
              style={{
                height: 50,
                borderWidth: 1,
                borderRadius: 12,
                paddingHorizontal: 12,
              }}
              value={search}
              onChange={(item) => {
                setSearch(item.value);
              }}
            />
          </View>
          <View>
            <Text className="text-lg font-bold mb-2">
              Select date to invest:
            </Text>
            <TextInput
              placeholder="Enter date (e.g. 2024-07-01)"
              className="border p-2 rounded-md"
            />
          </View>
        </View>
        <View className="p-4"></View>
        <Text className="text-lg font-bold mb-2">Review your plan:</Text>
        <Text>Invest $100 in AAPL on the 1st of every month</Text>
      </View>
      <View className="p-4">
        <Text className="text-lg font-bold mb-2">Confirm and create plan:</Text>
        <View className="bg-blue-500 p-3 rounded-md">
          <Text className="text-white text-center font-bold">Create Plan</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
