import { type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { useAuthStore } from "@/store/authStore";
import { router } from "expo-router";
import { ShieldCheck, Sparkles, UserPlus } from "lucide-react-native";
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

export default function SignupScreen() {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { signup, isLoading, error, clearError } = useAuthStore();

  async function handleSignup() {
    if (!fullName || !username || !email || !password) {
      Alert.alert("Missing details", "Please fill in all account fields.");
      return;
    }

    try {
      await signup(fullName, username, email, password);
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
      {/* Hero Section */}
      <View style={styles.hero}>
        <View style={styles.heroHeader}>
          <View style={styles.heroIcon}>
            <UserPlus color={colors.gold} size={30} />
          </View>
          <View style={styles.heroBadge}>
            <Sparkles color={colors.gold} size={14} />
            <Text style={styles.heroBadgeText}>Founder access</Text>
          </View>
        </View>
        <Text style={styles.heroTitle}>Create your Mavuno account</Text>
        <Text style={styles.heroCopy}>
          A secure workspace for stock plans, portfolio tracking, M-Pesa, and
          bank setup.
        </Text>
      </View>

      {/* Form Card */}
      <View style={styles.card}>
        {/* Trust Row */}
        <View style={styles.trustRow}>
          <ShieldCheck color={colors.green} size={19} />
          <Text style={styles.trustText}>
            Private account setup, ready for NSE workflows.
          </Text>
        </View>

        {/* Error Display */}
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText} selectable>
              {error}
            </Text>
          </View>
        ) : null}

        {/* Form Inputs */}
        <FormInput
          label="Full name"
          value={fullName}
          onChangeText={(text) => {
            setFullName(text);
            clearError();
          }}
          editable={!isLoading}
        />
        <FormInput
          label="Username"
          value={username}
          onChangeText={(text) => {
            setUsername(text);
            clearError();
          }}
          autoCapitalize="none"
          editable={!isLoading}
        />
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

        {/* Submit Button */}
        <Pressable
          onPress={handleSignup}
          disabled={isLoading}
          style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
        >
          <Text style={styles.submitText}>
            {isLoading ? "Creating account..." : "Create account"}
          </Text>
        </Pressable>

        {/* Login Link */}
        <Pressable
          onPress={() => router.push("/login")}
          style={styles.linkButton}
        >
          <Text style={styles.linkText}>I already have an account</Text>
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
      gap: 12,
      borderRadius: 24,
      padding: 24,
      backgroundColor: colors.forest,
    },
    heroHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    heroIcon: {
      width: 56,
      height: 56,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 8,
      backgroundColor: colors.heroIcon,
    },
    heroBadge: {
      flexDirection: "row",
      minHeight: 32,
      alignItems: "center",
      gap: 6,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.line,
      paddingHorizontal: 12,
      backgroundColor: colors.heroIcon,
    },
    heroBadgeText: {
      color: colors.gold,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: "900",
      textTransform: "uppercase",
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
    trustRow: {
      flexDirection: "row",
      minHeight: 44,
      alignItems: "center",
      gap: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.line,
      paddingHorizontal: 12,
      backgroundColor: colors.field,
    },
    trustText: {
      flex: 1,
      color: colors.ink,
      fontSize: 12,
      lineHeight: 17,
      fontWeight: "900",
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
