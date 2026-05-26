import { useAuthStore } from "@/store/authStore";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { router } from "expo-router";
import { Text, TouchableOpacity, View } from "react-native";

export default function ProfileScreen() {
  const { user, logout, isLoading } = useAuthStore();

  const handleLogout = async () => {
    await logout();
    router.back();
  };

  return (
    <View className="flex-1 bg-white px-6 py-6">
      {!user ? (
        // Unauthenticated state
        <View className="flex-1 ">
          <View className="w-16 h-16 rounded-full bg-gray-300 flex items-center justify-center mb-6 self-center">
            <Text className="text-gray-600 text-2xl">P</Text>
          </View>

          <Text className="text-xl font-semibold text-center mb-2">
            Sign in to your account
          </Text>
          <Text className="text-gray-600 text-center mb-8">
            Access your portfolio, plans, and more
          </Text>

          <TouchableOpacity
            onPress={() => router.push("/login")}
            className="bg-blue-600 rounded-lg py-3 mb-3"
          >
            <Text className="text-white text-center font-semibold">Login</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/signup")}
            className="bg-gray-200 rounded-lg py-3"
          >
            <Text className="text-gray-800 text-center font-semibold">
              Sign Up
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        // Authenticated state
        <View className="flex-1">
          <View className="items-center mb-8">
            <View className="w-16 h-16 rounded-full bg-blue-200 flex items-center justify-center mb-4">
              <MaterialIcons name="person" size={32} color="blue" />
            </View>
            <Text className="text-2xl font-bold">{user.full_name}</Text>
            <Text className="text-gray-600">@{user.username}</Text>
            <Text className="text-gray-600">{user.email}</Text>
          </View>

          <View className="border-t border-gray-200 pt-4">
            <TouchableOpacity className="py-3 border-b border-gray-100">
              <Text className="text-base">Account Settings</Text>
            </TouchableOpacity>
            <TouchableOpacity className="py-3 border-b border-gray-100">
              <Text className="text-base">KYC Information</Text>
            </TouchableOpacity>
            <TouchableOpacity className="py-3 border-b border-gray-100">
              <Text className="text-base">Security</Text>
            </TouchableOpacity>
            <TouchableOpacity className="py-3">
              <Text className="text-base">Help & Support</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={handleLogout}
            disabled={isLoading}
            className="bg-red-100 rounded-lg py-3 mt-auto"
          >
            <Text className="text-red-600 text-center font-semibold">
              {isLoading ? "Logging out..." : "Logout"}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
