import { useAuthStore } from "@/store/authStore";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, Text, TextInput, TouchableOpacity, View } from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
export default function SignupScreen() {
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { signup, isLoading, error, clearError } = useAuthStore();

  const handleSignup = async () => {
    if (!fullName || !username || !email || !password) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    try {
      await signup(fullName, username, email, password);
      router.back();
    } catch (err) {
      // Error is already set in store
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white px-6 py-6">
      {error && (
        <View className="bg-red-100 border border-red-400 rounded-lg p-3 mb-4">
          <Text className="text-red-700">{error}</Text>
        </View>
      )}

      <TextInput
        placeholder="Full Name"
        value={fullName}
        onChangeText={(text) => {
          setFullName(text);
          clearError();
        }}
        editable={!isLoading}
        className="border border-gray-300 rounded-lg px-4 py-3 mb-4"
      />

      <TextInput
        placeholder="Username"
        value={username}
        onChangeText={(text) => {
          setUsername(text);
          clearError();
        }}
        editable={!isLoading}
        className="border border-gray-300 rounded-lg px-4 py-3 mb-4"
        autoCapitalize="none"
      />

      <TextInput
        placeholder="Email"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          clearError();
        }}
        editable={!isLoading}
        keyboardType="email-address"
        className="border border-gray-300 rounded-lg px-4 py-3 mb-4"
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
        onPress={handleSignup}
        disabled={isLoading}
        className={`rounded-lg py-3 mb-4 ${isLoading ? "bg-blue-400" : "bg-blue-600"}`}
      >
        <Text className="text-white text-center font-semibold">
          {isLoading ? "Creating account..." : "Sign Up"}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => router.push("/login")}>
        <Text className="text-center text-blue-600">
          Already have an account? Login
        </Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}
