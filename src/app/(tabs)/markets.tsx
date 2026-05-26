import { useEffect, useState } from "react";
import {
  FlatList,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import Entypo from "@expo/vector-icons/Entypo";

type Quote = {
  ticker: string;
  name: string;
  price: number;
  change_pct: number;
  previous: number;
  open: number;
  volume: number;
  turnover: number;
};

export default function Markets() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [search, setSearch] = useState("");
  const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

  const categories = ["All", "Gainers", "Losers"];
  const [selectedCategory, setSelectedCategory] = useState("All");

  const filteredQuotes = quotes.filter((quote) => {
    if (selectedCategory === "Gainers") {
      return quote.change_pct > 0;
    }
    if (selectedCategory === "Losers") {
      return quote.change_pct < 0;
    }
    return true;
  });

  if (!BACKEND_URL) {
    console.warn("Missing EXPO_PUBLIC_BACKEND_URL in .env");
  }

  async function getQuotes() {
    try {
      const response = await fetch((BACKEND_URL ?? "") + "/quotes");

      if (!response.ok) {
        throw new Error("Failed to fetch quotes");
      }
      const data: { Quotes: Quote[] } = await response.json();
      if (!Array.isArray(data.Quotes)) {
        console.warn("Expected quotes array, got:", data);
        return;
      }
      // Remove duplicates based on ticker
      const seen = new Set<string>();
      const uniqueQuotes = data.Quotes.filter((quote) => {
        if (seen.has(quote.ticker)) {
          return false;
        }
        seen.add(quote.ticker);
        return true;
      });
      setQuotes(uniqueQuotes);
    } catch (err) {
      console.error("getQuotes error", err);
    }
  }

  useEffect(() => {
    getQuotes();
  }, []);

  return (
    <SafeAreaView className="p-4 gap-4">
      <View className="flex-row items-center gap-2">
        <Entypo name="magnifying-glass" size={20} color="gray" />
        <TextInput
          placeholder="Search stocks..."
          value={search}
          onChangeText={setSearch}
          className="flex-1 border border-gray-300 rounded px-2 py-1"
        />
      </View>

      <View className="flex-row gap-4">
        {categories.map((category) => (
          <TouchableOpacity
            key={category}
            className={`px-3 py-1 border border-gray-300 rounded-full ${selectedCategory === category ? "bg-blue-500 text-white" : ""}`}
            onPress={() => setSelectedCategory(category)}
          >
            <Text>{category}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filteredQuotes}
        renderItem={({ item }) => (
          <View className="flex-row justify-between items-center p-4">
            <View className="flex-col">
              <Text className="font-bold">{item.ticker}</Text>
              <Text className="text-sm text-gray-500">{item.name}</Text>
            </View>
            <View className="flex-col items-end">
              <Text>Ksh. {item.price}</Text>
              {item.change_pct >= 0 ? (
                <Text className="text-green-500">
                  <Entypo name="triangle-up" size={24} color="green" />+
                  {item.change_pct.toFixed(2)}%
                </Text>
              ) : (
                <Text className="text-red-500">
                  <Entypo name="triangle-down" size={24} color="red" />
                  {item.change_pct.toFixed(2)}%{" "}
                </Text>
              )}
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  );
}
