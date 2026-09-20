import { type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { useAuthStore } from "@/store/authStore";
import { router } from "expo-router";
import { LogIn } from "lucide-react-native";
import { useMemo, useState, type ComponentProps } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export default function LoginScreen() {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { login, isLoading, error, clearError } = useAuthStore();

  async function handleLogin() {
    if (!email || !password) {
      Alert.alert("Missing details", "Please fill in your email and password.");
      return;
    }

    try {
      await login(email, password);
      router.back();
    } catch {
      // Auth store already exposes the error.
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
    >
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <LogIn color={colors.gold} size={30} />
        </View>
        <Text style={styles.heroTitle}>Login to Mavuno</Text>
        <Text style={styles.heroCopy}>
          Save plans, connect payment methods, and prepare stock orders.
        </Text>
      </View>

      <View style={styles.card}>
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText} selectable>
              {error}
            </Text>
          </View>
        ) : null}

        <FormInput
          label="Email"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            clearError();
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          editable={!isLoading}
        />
        <FormInput
          label="Password"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            clearError();
          }}
          secureTextEntry
          editable={!isLoading}
        />

        <Pressable
          onPress={handleLogin}
          disabled={isLoading}
          style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
        >
          <Text style={styles.submitText}>
            {isLoading ? "Logging in..." : "Login"}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push("/signup")}
          style={styles.linkButton}
        >
          <Text style={styles.linkText}>Create an account</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function FormInput({
  label,
  ...props
}: ComponentProps<typeof TextInput> & { label: string }) {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholder={label}
        placeholderTextColor="#8A9892"
        style={styles.input}
        {...props}
      />
    </View>
  );
}

function createStyles(colors: BrandTheme) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.cloud,
    },
    content: {
      gap: 16,
      padding: 18,
      paddingBottom: 36,
    },
    hero: {
      gap: 10,
      borderRadius: 24,
      padding: 24,
      backgroundColor: colors.forest,
    },
    heroIcon: {
      width: 56,
      height: 56,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 8,
      backgroundColor: colors.heroIcon,
    },
    heroTitle: {
      color: colors.cream,
      fontSize: 30,
      lineHeight: 38,
      fontWeight: "900",
    },
    heroCopy: {
      color: colors.heroMuted,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: "600",
    },
    card: {
      gap: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 18,
      backgroundColor: colors.card,
    },
    errorBox: {
      borderRadius: 16,
      padding: 12,
      backgroundColor: colors.negativeBg,
    },
    errorText: {
      color: colors.red,
      fontWeight: "900",
    },
    submitButton: {
      minHeight: 52,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
      backgroundColor: colors.green,
    },
    submitButtonDisabled: {
      opacity: 0.65,
    },
    submitText: {
      color: "#FFFFFF",
      fontSize: 16,
      lineHeight: 24,
      fontWeight: "900",
    },
    linkButton: {
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    linkText: {
      color: colors.green,
      fontWeight: "900",
    },
    field: {
      gap: 8,
    },
    fieldLabel: {
      color: colors.slate,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: "900",
    },
    input: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.line,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      fontWeight: "700",
      backgroundColor: colors.field,
      color: colors.ink,
    },
  });
}
