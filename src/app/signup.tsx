import { HeroCard, ScreenScroll, SurfaceCard } from "@/components/ui";
import { type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { useAuthStore } from "@/store/authStore";
import { router } from "expo-router";
import { Eye, EyeOff, ShieldCheck, Sparkles, UserPlus } from "lucide-react-native";
import { useMemo, useState, type ComponentProps } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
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
  const [showPassword, setShowPassword] = useState(false);
  const { signup, isLoading, error, clearError } = useAuthStore();

  async function handleSignup() {
    if (!fullName || !username || !email || !password) {
      Alert.alert("Missing details", "Please fill in all account fields.");
      return;
    }

    try {
      await signup(fullName.trim(), username.trim(), email.trim(), password);
      router.back();
    } catch {
      // Auth store exposes the error message.
    }
  }

  return (
    <ScreenScroll>
      <HeroCard
        eyebrow="NSE investor onboarding"
        title="Create your Mavuno account"
        subtitle="A dedicated shilling workspace for NSE equity holdings, recurring plans, and M-Pesa / bank rails."
        icon={<UserPlus color={colors.gold} size={22} />}
        badge={
          <View style={styles.heroBadge}>
            <Sparkles color={colors.gold} size={12} />
            <Text style={styles.heroBadgeText}>Early access</Text>
          </View>
        }
      />

      <SurfaceCard>
        <View style={styles.trustRow}>
          <ShieldCheck color={colors.green} size={18} />
          <Text style={styles.trustText}>
            Built for Kenyan withholding tax, brokerage, and CDSC workflows.
          </Text>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText} selectable>
              {error}
            </Text>
          </View>
        ) : null}

        <FormInput
          label="Full name"
          placeholder="Wanjiku Mwangi"
          value={fullName}
          onChangeText={(text) => {
            setFullName(text);
            clearError();
          }}
          editable={!isLoading}
        />

        <FormInput
          label="Username"
          placeholder="wanjiku"
          value={username}
          onChangeText={(text) => {
            setUsername(text);
            clearError();
          }}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isLoading}
        />

        <FormInput
          label="Email address"
          placeholder="wanjiku@example.co.ke"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            clearError();
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isLoading}
        />

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Password</Text>
          <View style={styles.passwordWrap}>
            <TextInput
              placeholder="Create a strong password"
              placeholderTextColor={colors.muted}
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                clearError();
              }}
              secureTextEntry={!showPassword}
              editable={!isLoading}
              style={styles.passwordInput}
            />
            <Pressable
              onPress={() => setShowPassword((v) => !v)}
              hitSlop={8}
              style={{ padding: 6 }}
            >
              {showPassword ? (
                <EyeOff color={colors.slate} size={18} />
              ) : (
                <Eye color={colors.slate} size={18} />
              )}
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={handleSignup}
          disabled={isLoading}
          style={({ pressed }) => [
            styles.submitButton,
            isLoading && styles.submitButtonDisabled,
            pressed && { opacity: 0.88 },
          ]}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitText}>Create account</Text>
          )}
        </Pressable>

        <Pressable
          onPress={() => router.replace("/login")}
          style={styles.linkButton}
        >
          <Text style={styles.linkText}>I already have an account</Text>
        </Pressable>
      </SurfaceCard>
    </ScreenScroll>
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
        placeholderTextColor={colors.muted}
        style={styles.input}
        {...props}
      />
    </View>
  );
}

function createStyles(colors: BrandTheme) {
  return StyleSheet.create({
    heroBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.heroBorder,
      paddingHorizontal: 10,
      paddingVertical: 5,
      backgroundColor: colors.heroIcon,
    },
    heroBadgeText: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
      textTransform: "uppercase",
    },
    trustRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderRadius: 14,
      borderCurve: "continuous",
      padding: 12,
      backgroundColor: colors.mint,
    },
    trustText: {
      flex: 1,
      color: colors.ink,
      fontSize: 12,
      lineHeight: 17,
      fontWeight: "700",
    },
    errorBox: {
      borderRadius: 14,
      padding: 12,
      backgroundColor: colors.negativeBg,
    },
    errorText: {
      color: colors.red,
      fontWeight: "800",
    },
    submitButton: {
      minHeight: 52,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.green,
      marginTop: 4,
    },
    submitButtonDisabled: {
      opacity: 0.65,
    },
    submitText: {
      color: "#FFFFFF",
      fontSize: 15,
      fontWeight: "900",
    },
    linkButton: {
      minHeight: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    linkText: {
      color: colors.green,
      fontWeight: "800",
      fontSize: 14,
    },
    field: {
      gap: 7,
    },
    fieldLabel: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "800",
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    input: {
      borderRadius: 14,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.line,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      fontWeight: "600",
      backgroundColor: colors.field,
      color: colors.ink,
    },
    passwordWrap: {
      flexDirection: "row",
      alignItems: "center",
      borderRadius: 14,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.line,
      paddingLeft: 14,
      paddingRight: 10,
      backgroundColor: colors.field,
    },
    passwordInput: {
      flex: 1,
      paddingVertical: 12,
      fontSize: 15,
      fontWeight: "600",
      color: colors.ink,
    },
  });
}
