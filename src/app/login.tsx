import { useAuthStore } from "@/store/authStore";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, Text, TextInput, TouchableOpacity, View } from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { login, isLoading, error, clearError } = useAuthStore();

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    try {
      await login(email, password);
      router.back();
    } catch (err) {
      // Error is already set in store
    }
  };

  return (
    <SafeAreaView className="flex-1 mt-10 bg-white px-6 py-6">
      {error && (
        <View className="bg-red-100 border border-red-400 rounded-lg p-3 mb-4">
          <Text className="text-red-700">{error}</Text>
        </View>
      )}

      <TextInput
        placeholder="Email"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          clearError();
        }}
        editable={!isLoading}
        className="border border-gray-300 rounded-lg px-4 py-3 mb-4"
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <TextInput
        placeholder="Password"
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          clearError();
        }}
        secureTextEntry
        editable={!isLoading}
        className="border border-gray-300 rounded-lg px-4 py-3 mb-6"
      />

      <TouchableOpacity
        onPress={handleLogin}
        disabled={isLoading}
        className={`rounded-lg py-3 mb-4 ${isLoading ? "bg-blue-400" : "bg-blue-600"}`}
      >
        <Text className="text-white text-center font-semibold">
          {isLoading ? "Logging in..." : "Login"}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => router.push("/signup")}>
        <Text className="text-center text-blue-600">
          Don't have an account? Sign up
        </Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}
