import { type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react-native";
import { type ReactNode } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const MAX_CONTENT_WIDTH = 860;

export function ScreenScroll({
  children,
  includeTopInset = false,
  refreshing,
  onRefresh,
  contentContainerStyle,
  ...props
}: ScrollViewProps & {
  children: ReactNode;
  includeTopInset?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const { colors } = useBrandTheme();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.cloud }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={Boolean(refreshing)}
            onRefresh={onRefresh}
            tintColor={colors.green}
            colors={[colors.green]}
          />
        ) : undefined
      }
      contentContainerStyle={[
        {
          paddingTop: includeTopInset ? Math.max(insets.top + 10, 18) : 18,
          paddingHorizontal: 18,
          paddingBottom: 42,
        },
        contentContainerStyle,
      ]}
      {...props}
    >
      <View
        style={{
          width: "100%",
          maxWidth: MAX_CONTENT_WIDTH,
          alignSelf: "center",
          gap: 16,
        }}
      >
        {children}
      </View>
    </ScrollView>
  );
}

export function HeroCard({
  eyebrow,
  title,
  subtitle,
  icon,
  badge,
  children,
  style,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  badge?: ReactNode;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useBrandTheme();

  return (
    <View
      style={[
        {
          position: "relative",
          overflow: "hidden",
          backgroundColor: colors.forest,
          borderRadius: 28,
          borderCurve: "continuous",
          padding: 22,
          gap: 12,
          borderWidth: 1,
          borderColor: colors.heroBorder,
          boxShadow: colors.shadowHero,
        },
        style,
      ]}
    >
      {/* Subtle geometric architectural accents */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: -54,
          right: -36,
          width: 170,
          height: 170,
          borderRadius: 999,
          backgroundColor: "rgba(242, 182, 61, 0.09)",
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          bottom: -68,
          left: -44,
          width: 180,
          height: 180,
          borderRadius: 999,
          backgroundColor: "rgba(34, 197, 132, 0.09)",
        }}
      />

      {(icon || badge || eyebrow) && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
            {icon ? (
              <View
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 15,
                  borderCurve: "continuous",
                  backgroundColor: colors.heroIcon,
                  borderWidth: 1,
                  borderColor: colors.heroBorder,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {icon}
              </View>
            ) : null}
            {eyebrow ? (
              <Text
                style={{
                  color: colors.heroSubtle,
                  fontSize: 11,
                  fontWeight: "800",
                  letterSpacing: 1.1,
                  textTransform: "uppercase",
                  flexShrink: 1,
                }}
              >
                {eyebrow}
              </Text>
            ) : null}
          </View>
          {badge}
        </View>
      )}

      <View style={{ gap: 6 }}>
        <Text
          style={{
            color: colors.cream,
            fontSize: 30,
            lineHeight: 36,
            fontWeight: "900",
            letterSpacing: -0.4,
          }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={{
              color: colors.heroMuted,
              fontSize: 14,
              lineHeight: 20,
              fontWeight: "500",
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {children}
    </View>
  );
}

export function SurfaceCard({
  children,
  style,
  padded = true,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const { colors } = useBrandTheme();

  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderRadius: 22,
          borderCurve: "continuous",
          borderWidth: 1,
          borderColor: colors.line,
          padding: padded ? 18 : 0,
          gap: padded ? 14 : 0,
          boxShadow: colors.shadow,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionHeader({
  title,
  subtitle,
  icon,
  actionLabel,
  onAction,
  right,
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  right?: ReactNode;
}) {
  const { colors } = useBrandTheme();

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {icon}
          <Text
            style={{
              color: colors.ink,
              fontSize: 18,
              fontWeight: "800",
              letterSpacing: -0.2,
            }}
          >
            {title}
          </Text>
        </View>
        {subtitle ? (
          <Text
            style={{
              color: colors.slate,
              fontSize: 13,
              lineHeight: 18,
              fontWeight: "500",
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {right ? (
        right
      ) : actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          style={({ pressed }) => ({
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: colors.mint,
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <Text
            style={{
              color: colors.green,
              fontSize: 13,
              fontWeight: "800",
            }}
          >
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function TickerBadge({
  ticker,
  size = 44,
  variant = "mint",
}: {
  ticker: string;
  size?: number;
  variant?: "mint" | "gold" | "forest";
}) {
  const { colors } = useBrandTheme();
  const label = ticker.trim().slice(0, 4).toUpperCase() || "NSE";

  const palette: Record<
    "mint" | "gold" | "forest",
    { bg: string; border: string; fg: string }
  > = {
    mint: {
      bg: colors.mint,
      border: colors.mintBorder,
      fg: colors.green,
    },
    gold: {
      bg: colors.gold,
      border: colors.gold,
      fg: "#06231D",
    },
    forest: {
      bg: colors.forest,
      border: colors.forestMid,
      fg: colors.gold,
    },
  };

  const token = palette[variant];
  const fontSize = label.length > 3 ? Math.round(size * 0.25) : Math.round(size * 0.29);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.34),
        borderCurve: "continuous",
        backgroundColor: token.bg,
        borderWidth: 1,
        borderColor: token.border,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        style={{
          color: token.fg,
          fontSize,
          fontWeight: "900",
          letterSpacing: 0.3,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export function ChangePill({
  changePct,
  size = "sm",
  onDark = false,
}: {
  changePct: number;
  size?: "sm" | "md";
  onDark?: boolean;
}) {
  const { colors } = useBrandTheme();
  const isGain = changePct > 0.004;
  const isLoss = changePct < -0.004;

  const bg = isGain
    ? onDark
      ? "rgba(34, 197, 132, 0.18)"
      : colors.positiveBg
    : isLoss
      ? onDark
        ? "rgba(248, 113, 113, 0.20)"
        : colors.negativeBg
      : onDark
        ? "rgba(255, 255, 255, 0.12)"
        : colors.neutralBg;

  const fg = isGain
    ? onDark
      ? colors.greenBright
      : colors.green
    : isLoss
      ? onDark
        ? "#FCA5A5"
        : colors.red
      : onDark
        ? colors.heroMuted
        : colors.slate;

  const iconSize = size === "md" ? 15 : 13;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        borderRadius: 999,
        paddingHorizontal: size === "md" ? 11 : 8,
        paddingVertical: size === "md" ? 6 : 4,
        backgroundColor: bg,
      }}
    >
      {isGain ? (
        <ArrowUpRight color={fg} size={iconSize} />
      ) : isLoss ? (
        <ArrowDownRight color={fg} size={iconSize} />
      ) : (
        <Minus color={fg} size={iconSize - 1} />
      )}
      <Text
        style={{
          color: fg,
          fontSize: size === "md" ? 13 : 12,
          fontWeight: "800",
          fontVariant: ["tabular-nums"],
        }}
      >
        {isGain ? "+" : ""}
        {changePct.toFixed(2)}%
      </Text>
    </View>
  );
}

export function MarketBreadthStrip({
  gainers,
  unchanged,
  losers,
  colors,
}: {
  gainers: number;
  unchanged: number;
  losers: number;
  colors: BrandTheme;
}) {
  const total = gainers + unchanged + losers;
  if (total === 0) {
    return null;
  }

  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          flexDirection: "row",
          height: 7,
          borderRadius: 999,
          overflow: "hidden",
          backgroundColor: colors.field,
          gap: 2,
        }}
      >
        {gainers > 0 ? (
          <View
            style={{
              flex: gainers,
              backgroundColor: colors.green,
              borderRadius: 999,
            }}
          />
        ) : null}
        {unchanged > 0 ? (
          <View
            style={{
              flex: unchanged,
              backgroundColor: colors.muted,
              opacity: 0.45,
              borderRadius: 999,
            }}
          />
        ) : null}
        {losers > 0 ? (
          <View
            style={{
              flex: losers,
              backgroundColor: colors.red,
              borderRadius: 999,
            }}
          />
        ) : null}
      </View>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 999,
              backgroundColor: colors.green,
            }}
          />
          <Text
            style={{
              color: colors.slate,
              fontSize: 12,
              fontWeight: "700",
              fontVariant: ["tabular-nums"],
            }}
          >
            {gainers} advancing
          </Text>
        </View>
        <Text
          style={{
            color: colors.muted,
            fontSize: 12,
            fontWeight: "600",
            fontVariant: ["tabular-nums"],
          }}
        >
          {unchanged} flat
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text
            style={{
              color: colors.slate,
              fontSize: 12,
              fontWeight: "700",
              fontVariant: ["tabular-nums"],
            }}
          >
            {losers} declining
          </Text>
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 999,
              backgroundColor: colors.red,
            }}
          />
        </View>
      </View>
    </View>
  );
}
