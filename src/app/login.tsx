import { HeroCard, ScreenScroll, SurfaceCard } from "@/components/ui";
import { type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { useAuthStore } from "@/store/authStore";
import { router } from "expo-router";
import { Eye, EyeOff, LogIn } from "lucide-react-native";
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

export default function LoginScreen() {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { login, isLoading, error, clearError } = useAuthStore();

  async function handleLogin() {
    if (!email || !password) {
      Alert.alert("Missing details", "Please fill in your email and password.");
      return;
    }

    try {
      await login(email.trim(), password);
      router.back();
    } catch {
      // Auth store exposes the error message.
    }
  }

  return (
    <ScreenScroll>
      <HeroCard
        eyebrow="Mavuno vault"
        title="Welcome back"
        subtitle="Sign in to access your saved NSE holdings, M-Pesa payment rails, and CDSC readiness."
        icon={<LogIn color={colors.gold} size={22} />}
      />

      <SurfaceCard>
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText} selectable>
              {error}
            </Text>
          </View>
        ) : null}

        <FormInput
          label="Email address"
          placeholder="investor@example.co.ke"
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
              placeholder="Enter your password"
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
          onPress={handleLogin}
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
            <Text style={styles.submitText}>Sign in</Text>
          )}
        </Pressable>

        <Pressable
          onPress={() => router.replace("/signup")}
          style={styles.linkButton}
        >
          <Text style={styles.linkText}>
            New to Mavuno? Create an account
          </Text>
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
