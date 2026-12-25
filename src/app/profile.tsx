import {
  HeroCard,
  ScreenScroll,
  SectionHeader,
  SurfaceCard,
} from "@/components/ui";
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
import { Pressable, StyleSheet, Text, View } from "react-native";

export default function ProfileScreen() {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { user, logout, isLoading } = useAuthStore();

  async function handleLogout() {
    await logout();
    router.back();
  }

  return (
    <ScreenScroll>
      <HeroCard
        eyebrow={user ? `@${user.username}` : "Account"}
        title={user ? user.full_name : "Mavuno account"}
        subtitle={
          user
            ? user.email
            : "Manage your portfolio, payment rails, and CDS details."
        }
        icon={<UserRound color={colors.gold} size={22} />}
      />

      {!user ? (
        <SurfaceCard>
          <View style={styles.buttonRow}>
            <Pressable
              style={({ pressed }) => [
                styles.actionButton,
                styles.primaryButton,
                pressed && { opacity: 0.85 },
              ]}
              onPress={() => router.replace("/login")}
            >
              <Text style={styles.primaryButtonText}>Sign in</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.actionButton,
                styles.secondaryButton,
                pressed && { opacity: 0.85 },
              ]}
              onPress={() => router.replace("/signup")}
            >
              <Text style={styles.secondaryButtonText}>Create account</Text>
            </Pressable>
          </View>
        </SurfaceCard>
      ) : (
        <>
          <SurfaceCard>
            <SectionHeader title="Compliance & account" />
            <ProfileRow
              icon={<FileCheck2 size={20} color={colors.green} />}
              title="KYC verification"
              detail="Identity & KRA PIN readiness"
              status={user.kyc?.verification_status ?? "Not started"}
            />
            <ProfileRow
              icon={<BadgeCheck size={20} color={colors.green} />}
              title="CDSC depository"
              detail={
                user.cds_accounts?.[0]?.cds_number ??
                "Central Depository link"
              }
              status={user.cds_accounts?.[0]?.status ?? "Not linked"}
            />
            <ProfileRow
              icon={<Lock size={20} color={colors.green} />}
              title="Security"
              detail="Bearer session & credential protection"
            />
            <ProfileRow
              icon={<CircleHelp size={20} color={colors.green} />}
              title="NSE rules & help"
              detail="5% / 15% WHT and KES 100 fee floor modeled across tools"
              isLast
            />
          </SurfaceCard>

          <Pressable
            onPress={handleLogout}
            disabled={isLoading}
            style={({ pressed }) => [
              styles.logoutButton,
              pressed && { opacity: 0.82 },
            ]}
          >
            <LogOut color={colors.red} size={18} />
            <Text style={styles.logoutText}>
              {isLoading ? "Signing out..." : "Sign out"}
            </Text>
          </Pressable>
        </>
      )}
    </ScreenScroll>
  );
}

function ProfileRow({
  icon,
  title,
  detail,
  status,
  isLast = false,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  status?: string;
  isLast?: boolean;
}) {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View
      style={[
        styles.row,
        !isLast && {
          borderBottomWidth: 1,
          borderBottomColor: colors.lineSubtle,
        },
      ]}
    >
      <View style={styles.rowIcon}>{icon}</View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDetail}>{detail}</Text>
      </View>
      {status ? (
        <View style={styles.statusPill}>
          <Text style={styles.statusPillText}>{status}</Text>
        </View>
      ) : null}
    </View>
  );
}

function createStyles(colors: BrandTheme) {
  return StyleSheet.create({
    buttonRow: {
      flexDirection: "row",
      gap: 10,
    },
    actionButton: {
      flex: 1,
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 15,
      borderCurve: "continuous",
    },
    primaryButton: {
      backgroundColor: colors.green,
    },
    primaryButtonText: {
      color: "#FFFFFF",
      fontWeight: "900",
      fontSize: 14,
    },
    secondaryButton: {
      backgroundColor: colors.mint,
      borderWidth: 1,
      borderColor: colors.mintBorder,
    },
    secondaryButtonText: {
      color: colors.green,
      fontWeight: "900",
      fontSize: 14,
    },
    logoutButton: {
      minHeight: 52,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.negativeBg,
    },
    logoutText: {
      color: colors.red,
      fontWeight: "900",
      fontSize: 15,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
    },
    rowIcon: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 13,
      borderCurve: "continuous",
      backgroundColor: colors.mint,
    },
    rowBody: {
      flex: 1,
      gap: 2,
    },
    rowTitle: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: "800",
    },
    rowDetail: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "500",
    },
    statusPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: colors.field,
    },
    statusPillText: {
      color: colors.slate,
      fontSize: 11,
      fontWeight: "800",
    },
  });
}
