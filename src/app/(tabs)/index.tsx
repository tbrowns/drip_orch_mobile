import { useAuthStore } from "@/store/authStore";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { Link } from "expo-router";

type Announcement = {
  ticker: string;
  company: string;
  dividend: number;
  date: string;
  amount_kes: number;
  event_type: string;
  description: string;
};

export default function Index() {
  const [portfolioValue, setPortfolioValue] = useState(0); // Example portfolio value
  const [profilepicture, setProfilePicture] = useState(""); // Example profile picture URL
  const [dividentAnnouncements, setDividentAnnouncements] = useState<
    Announcement[]
  >([]); // Example divident announcements

  const user = useAuthStore((state) => state.user);
  const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;



  useEffect(() => {
    async function fetchDividentAnnouncements() {
      try {
        const response = await fetch(
          (BACKEND_URL ?? "") + "/dividends/upcoming",
        );
        if (!response.ok) {
          throw new Error("Failed to fetch divident announcements");
        }
        const data: { Dividends: Announcement[] } = await response.json();
        setDividentAnnouncements(data.Dividends);
      } catch (err) {
        console.error("fetchDividentAnnouncements error", err);
      }
    }

    if (!user) {
      return;
    }
      
    setProfilePicture(
        "https://ui-avatars.com/api/?name=" +
          encodeURIComponent(user.full_name) +
          "&background=random",
    );

    setPortfolioValue(user.portfolios[0]?.cash_balance || 0); 
    
    fetchDividentAnnouncements();
  }, [user?.full_name]);
  return (
    <View className="">
      <View className="flex-row items-center justify-between p-4">
        <Link href="../profile">
          {profilepicture ? (
            <Image
              source={{ uri: profilepicture }}
              className="w-12 h-12 rounded-full"
            />
          ) : (
            <View className="w-12 h-12 rounded-full bg-gray-300 flex items-center justify-center">
              <Text className="text-gray-600">P</Text>
            </View>
          )}
        </Link>
        <View>
          <MaterialIcons name="notifications" size={24} color="black" />
        </View>
      </View>
      <View className="flex-col items-start gap-2">
        <Text className="text-2xl">Portfolio value:</Text>
        <Text className="text-4xl font-bold">
          Ksh {portfolioValue.toFixed(2)}
        </Text>
      </View>

      <View className="w-full flex-row justify-center gap-4 mt-4">
        <View className="flex-col items-start gap-1 bg-white p-4 rounded-lg">
          <Text className="">Watchlist</Text>
        </View>

        <View className="flex-col items-start gap-1 bg-white p-4 rounded-lg">
          <Text className="">MyPortfolio</Text>
        </View>
      </View>

      <View className="w-full flex-col gap-4 mt-4">
        <View className="flex-row justify-between">
          <Text className="">Upcoming divident</Text>
          <Link href="../dividends">
            <Text className="text-blue-500">See All</Text>
          </Link>
        </View>
        {dividentAnnouncements.length === 0 ? (
          <Text className="text-gray-500">No upcoming dividents</Text>
        ) : (
          dividentAnnouncements.slice(0, 3).map((announcement, index) => (
            <View key={index} className="bg-white p-4 rounded-lg mb-2">
              <Text className="font-bold">{announcement.ticker}</Text>
              <Text>{announcement.company}</Text>
              <Text>{announcement.description}</Text>
              <Text className="text-sm text-gray-500">
                {new Date(announcement.date).toLocaleDateString()}
              </Text>
            </View>
          ))
        )}
      </View>

      <View className="w-full flex-col gap-4 mt-4">
        <View className="flex-row justify-between">
          <Text className="">My plans</Text>
          <Link href="../plans">
            <Text className="text-blue-500">See All</Text>
          </Link>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
