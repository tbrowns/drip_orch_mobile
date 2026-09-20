import { type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { useAuthStore } from "@/store/authStore";
import { router } from "expo-router";
import {
  BadgeCheck,
  CircleHelp,
  FileCheck2,
  Lock,
  LogOut,
  UserRound,
} from "lucide-react-native";
import { useMemo, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

export default function ProfileScreen() {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { user, logout, isLoading } = useAuthStore();

  async function handleLogout() {
    await logout();
    router.back();
  }

  return (
    <ScrollView
      style={styles.screen}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
    >
      {/* Hero Section */}
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <UserRound color={colors.gold} size={32} />
        </View>
        <Text style={styles.heroTitle}>
          {user ? user.full_name : "Welcome to Mavuno"}
        </Text>
        <Text style={styles.heroCopy}>
          {user
            ? `${user.email} · @${user.username}`
            : "Browse freely, then sign in when you are ready to save plans and place orders."}
        </Text>
      </View>

      {/* Content */}
      {!user ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Keep exploring as a guest</Text>
          <Text style={styles.cardCopy}>
            Market quotes and planning tools stay open. An account is only
            needed for live orders, payment methods, and your portfolio.
          </Text>
          <View style={styles.buttonRow}>
            <Pressable
              style={[styles.actionButton, styles.primaryButton]}
              onPress={() => router.push("/login")}
            >
              <Text style={styles.primaryButtonText}>Login</Text>
            </Pressable>
            <Pressable
              style={[styles.actionButton, styles.secondaryButton]}
              onPress={() => router.push("/signup")}
            >
              <Text style={styles.secondaryButtonText}>Create account</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <>
          <View style={styles.card}>
            <ProfileRow
              icon={<FileCheck2 size={21} color={colors.green} />}
              title="KYC"
              detail={user.kyc?.verification_status ?? "Not started"}
            />
            <ProfileRow
              icon={<BadgeCheck size={21} color={colors.green} />}
              title="CDS account"
              detail={user.cds_accounts?.[0]?.status ?? "Not linked"}
            />
            <ProfileRow
              icon={<Lock size={21} color={colors.green} />}
              title="Security"
              detail="Password and account protection"
            />
            <ProfileRow
              icon={<CircleHelp size={21} color={colors.green} />}
              title="Help"
              detail="Support and account guidance"
            />
          </View>

          <Pressable
            onPress={handleLogout}
            disabled={isLoading}
            style={styles.logoutButton}
          >
            <LogOut color={colors.red} size={19} />
            <Text style={styles.logoutText}>
              {isLoading ? "Logging out..." : "Logout"}
            </Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

function ProfileRow({
  icon,
  title,
  detail,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
}) {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>{icon}</View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDetail}>{detail}</Text>
      </View>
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
      width: 80,
      height: 80,
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "center",
      borderRadius: 16,
      backgroundColor: colors.heroIcon,
    },
    heroTitle: {
      color: colors.cream,
      textAlign: "center",
      fontSize: 24,
      lineHeight: 30,
      fontWeight: "900",
    },
    heroCopy: {
      color: colors.heroMuted,
      textAlign: "center",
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
    cardTitle: {
      color: colors.ink,
      fontSize: 20,
      lineHeight: 28,
      fontWeight: "900",
    },
    cardCopy: {
      color: colors.slate,
      fontSize: 14,
      lineHeight: 18,
      fontWeight: "700",
    },
    buttonRow: {
      flexDirection: "row",
      gap: 10,
    },
    actionButton: {
      flex: 1,
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
    },
    primaryButton: {
      backgroundColor: colors.green,
    },
    primaryButtonText: {
      color: "#FFFFFF",
      fontWeight: "900",
    },
    secondaryButton: {
      backgroundColor: colors.mint,
    },
    secondaryButtonText: {
      color: colors.ink,
      fontWeight: "900",
    },
    logoutButton: {
      minHeight: 52,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 16,
      backgroundColor: colors.negativeBg,
    },
    logoutText: {
      color: colors.red,
      fontWeight: "900",
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      minHeight: 64,
    },
    rowIcon: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
      backgroundColor: colors.mint,
    },
    rowBody: {
      flex: 1,
    },
    rowTitle: {
      color: colors.ink,
      fontSize: 16,
      lineHeight: 24,
      fontWeight: "900",
    },
    rowDetail: {
      color: colors.slate,
      fontSize: 14,
      lineHeight: 18,
      fontWeight: "700",
    },
  });
}
