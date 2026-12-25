import {
  ChangePill,
  HeroCard,
  ScreenScroll,
  SectionHeader,
  SurfaceCard,
  TickerBadge,
} from "@/components/ui";
import {
  currency,
  formatCompact,
  wholeCurrency,
  type BrandTheme,
} from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { DEFAULT_ASSUMPTIONS, planPurchase } from "@/services/drip";
import {
  DetailedQuote,
  PRICE_SOURCE_LABEL,
  fetchDetailedQuote,
} from "@/services/market";
import { useAuthStore } from "@/store/authStore";
import { useWatchlistStore } from "@/store/watchlistStore";
import { Stack, router, useLocalSearchParams } from "expo-router";
import {
  Building2,
  Calculator,
  CheckCircle2,
  Landmark,
  RefreshCw,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Star,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type PaymentMethod = "mpesa" | "bank";
const AMOUNT_PRESETS = [2500, 5000, 10000, 25000];

function parseRange(rangeStr?: string | null): [number, number] | null {
  if (!rangeStr) return null;
  const parts = rangeStr
    .split(/[-–—]/)
    .map((s) => Number(s.replace(/,/g, "").trim()));
  if (
    parts.length === 2 &&
    Number.isFinite(parts[0]) &&
    Number.isFinite(parts[1]) &&
    parts[1] > parts[0]
  ) {
    return [parts[0], parts[1]];
  }
  return null;
}

export default function StockDetailsScreen() {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const params = useLocalSearchParams<{ ticker: string }>();
  const ticker = Array.isArray(params.ticker) ? params.ticker[0] : params.ticker;
  const user = useAuthStore((state) => state.user);
  const {
    tickers: watchlistTickers,
    toggle: toggleWatchlist,
    hydrate: hydrateWatchlist,
  } = useWatchlistStore();

  const [quote, setQuote] = useState<DetailedQuote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [amount, setAmount] = useState("10000");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("mpesa");

  const loadQuote = useCallback(
    async (refresh = false) => {
      if (!ticker) return;
      if (refresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);
      try {
        setQuote(await fetchDetailedQuote(ticker));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load quote");
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [ticker],
  );

  useEffect(() => {
    hydrateWatchlist();
    if (!ticker) {
      return;
    }
    let isMounted = true;

    fetchDetailedQuote(ticker)
      .then((nextQuote) => {
        if (isMounted) {
          setQuote(nextQuote);
          setError(null);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Unable to load quote");
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [ticker, hydrateWatchlist]);

  const orderBreakdown = useMemo(() => {
    const budget = Number(amount.replace(/,/g, ""));
    if (!quote || !Number.isFinite(budget) || budget <= 0 || quote.price <= 0) {
      return { wholeShares: 0, tradeValue: 0, fee: 0, totalCost: 0 };
    }
    const planned = planPurchase(budget, quote.price, DEFAULT_ASSUMPTIONS);
    return {
      wholeShares: planned.shares,
      tradeValue: planned.cost,
      fee: planned.fees,
      totalCost: planned.cost + planned.fees,
    };
  }, [amount, quote]);

  function handleOrder() {
    if (!quote) return;

    if (!user) {
      Alert.alert("Sign in required", "Sign in to place orders.", [
        { text: "Cancel", style: "cancel" },
        { text: "Sign in", onPress: () => router.push("/login") },
      ]);
      return;
    }

    Alert.alert(
      "Order ticket prepared",
      `${orderBreakdown.wholeShares.toLocaleString("en-KE")} shares of ${quote.ticker} (${currency.format(orderBreakdown.totalCost)} incl. ${currency.format(orderBreakdown.fee)} brokerage) via ${
        paymentMethod === "mpesa" ? "M-Pesa STK" : "bank transfer"
      }.`,
    );
  }

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <Stack.Screen options={{ title: ticker ? `${ticker} · NSE` : "Equity" }} />
        <ActivityIndicator color={colors.green} size="large" />
        <Text style={styles.muted}>Loading {ticker ?? "equity"} details...</Text>
      </View>
    );
  }

  if (error || !quote) {
    return (
      <View style={styles.centered}>
        <Stack.Screen options={{ title: "Equity Overview" }} />
        <Text style={styles.errorText} selectable>
          {error ?? "Quote not found"}
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable
            style={[styles.primaryButton, { backgroundColor: colors.field }]}
            onPress={() => router.back()}
          >
            <Text style={[styles.primaryButtonText, { color: colors.ink }]}>
              Back
            </Text>
          </Pressable>
          <Pressable
            style={styles.primaryButton}
            onPress={() => loadQuote(false)}
          >
            <Text style={styles.primaryButtonText}>Retry</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const isStarred = watchlistTickers.includes(quote.ticker);
  const week52 = parseRange(quote.week_52_range);
  const week52Pos =
    week52 && quote.price > 0
      ? Math.min(
          1,
          Math.max(0, (quote.price - week52[0]) / (week52[1] - week52[0])),
        )
      : null;

  const fields = [
    ["Previous close", quote.previous ? currency.format(quote.previous) : "—"],
    ["Opening price", quote.open ? currency.format(quote.open) : "—"],
    ["Day average", quote.average ? currency.format(quote.average) : "—"],
    [
      "Trailing DPS",
      quote.trailingDividend ? currency.format(quote.trailingDividend) : "—",
    ],
    [
      "Dividend yield",
      quote.dividendYieldPct ? `${quote.dividendYieldPct.toFixed(2)}%` : "—",
    ],
    ["Session deals", formatCompact(quote.deals)],
    ["Volume traded", formatCompact(quote.volume)],
    ["Turnover", quote.turnover ? `KES ${formatCompact(quote.turnover)}` : "—"],
    ["Day range", quote.day_range ?? "—"],
    ["52-week range", quote.week_52_range ?? "—"],
    ["Avg volume", formatCompact(quote.average_volume)],
    ["Beta", quote.beta?.toFixed(2) ?? "—"],
  ];

  return (
    <ScreenScroll refreshing={isRefreshing} onRefresh={() => loadQuote(true)}>
      <Stack.Screen
        options={{
          title: `${quote.ticker} · NSE`,
          headerRight: () => (
            <Pressable
              onPress={() => toggleWatchlist(quote.ticker)}
              hitSlop={10}
              style={{ paddingHorizontal: 6 }}
            >
              <Star
                size={21}
                color={isStarred ? colors.gold : colors.slate}
                fill={isStarred ? colors.gold : "transparent"}
              />
            </Pressable>
          ),
        }}
      />

      {/* Equity Hero */}
      <HeroCard
        eyebrow={quote.sector ?? "Nairobi Securities Exchange"}
        title={quote.ticker}
        subtitle={quote.name}
        icon={<TickerBadge ticker={quote.ticker} size={44} variant="gold" />}
        badge={<ChangePill changePct={quote.changePct} size="md" onDark />}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
            marginTop: 4,
          }}
        >
          <View style={{ gap: 3 }}>
            <Text
              selectable
              style={{
                color: colors.gold,
                fontSize: 32,
                lineHeight: 38,
                fontWeight: "900",
                fontVariant: ["tabular-nums"],
              }}
            >
              {currency.format(quote.price)}
            </Text>
            <Text
              style={{
                color: colors.heroMuted,
                fontSize: 12,
                fontWeight: "600",
                fontVariant: ["tabular-nums"],
              }}
            >
              {PRICE_SOURCE_LABEL[quote.priceSource]}
              {quote.trailingDividend
                ? ` · DPS ${currency.format(quote.trailingDividend)}${quote.dividendYieldPct ? ` (${quote.dividendYieldPct.toFixed(1)}%)` : ""}`
                : ""}
            </Text>
          </View>

          <Pressable
            onPress={() =>
              router.push({
                pathname: "/simulate",
                params: {
                  ticker: quote.ticker,
                  price: quote.price > 0 ? String(quote.price) : undefined,
                  dps: quote.trailingDividend
                    ? String(quote.trailingDividend)
                    : undefined,
                },
              })
            }
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 7,
              paddingHorizontal: 14,
              paddingVertical: 10,
              borderRadius: 14,
              borderCurve: "continuous",
              backgroundColor: colors.heroIcon,
              borderWidth: 1,
              borderColor: colors.heroBorder,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Calculator color={colors.gold} size={16} />
            <Text
              style={{
                color: colors.cream,
                fontSize: 13,
                fontWeight: "800",
              }}
            >
              Simulate DRIP
            </Text>
          </Pressable>
        </View>

        {week52 && week52Pos !== null ? (
          <View
            style={{
              gap: 6,
              marginTop: 6,
              padding: 12,
              borderRadius: 16,
              borderCurve: "continuous",
              backgroundColor: "rgba(0, 0, 0, 0.20)",
              borderWidth: 1,
              borderColor: colors.heroBorder,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
              }}
            >
              <Text style={styles.rangeLabel}>
                52W Low · {currency.format(week52[0])}
              </Text>
              <Text style={styles.rangeLabel}>
                52W High · {currency.format(week52[1])}
              </Text>
            </View>
            <View
              style={{
                height: 6,
                borderRadius: 999,
                backgroundColor: "rgba(255, 255, 255, 0.16)",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: `${Math.round(week52Pos * 100)}%`,
                  height: 6,
                  borderRadius: 999,
                  backgroundColor: colors.gold,
                }}
              />
            </View>
          </View>
        ) : null}
      </HeroCard>

      {/* Fee-Floor Break-Even Card */}
      {quote.breakeven ? (
        <SurfaceCard>
          <SectionHeader
            title="DRIP lot thresholds"
            icon={<Scale color={colors.goldInk} size={18} />}
          />
          <View style={styles.breakevenGrid}>
            <View style={styles.breakevenTile}>
              <Text style={styles.breakevenTag}>Min lot to compound</Text>
              <Text style={styles.breakevenShares} selectable>
                {quote.breakeven.min_shares_to_reinvest.toLocaleString("en-KE")}{" "}
                shares
              </Text>
              <Text style={styles.breakevenKes} selectable>
                {wholeCurrency.format(quote.breakeven.min_position_kes)}
              </Text>
              <Text style={styles.breakevenNote}>
                Covers 1 share + KES 100 fee
              </Text>
            </View>

            <View
              style={[
                styles.breakevenTile,
                { backgroundColor: colors.mint, borderColor: colors.mintBorder },
              ]}
            >
              <Text style={[styles.breakevenTag, { color: colors.green }]}>
                2.12% fee-efficient lot
              </Text>
              <Text style={styles.breakevenShares} selectable>
                {quote.breakeven.efficient_shares_threshold.toLocaleString(
                  "en-KE",
                )}{" "}
                shares
              </Text>
              <Text
                style={[styles.breakevenKes, { color: colors.green }]}
                selectable
              >
                {wholeCurrency.format(quote.breakeven.efficient_position_kes)}
              </Text>
              <Text style={styles.breakevenNote}>
                Clears KES 100 brokerage floor
              </Text>
            </View>
          </View>
        </SurfaceCard>
      ) : null}

      {/* Order Ticket */}
      <SurfaceCard>
        <SectionHeader
          title="Order ticket"
          icon={<ShoppingBag color={colors.green} size={19} />}
        />

        <View style={styles.inputWrap}>
          <Text style={styles.inputLabel}>Budget (KES)</Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
            placeholder="10000"
            placeholderTextColor={colors.muted}
            style={styles.input}
          />
          <View style={styles.presetRow}>
            {AMOUNT_PRESETS.map((preset) => {
              const active = Number(amount.replace(/,/g, "")) === preset;
              return (
                <Pressable
                  key={preset}
                  onPress={() => setAmount(String(preset))}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      active && styles.presetChipTextActive,
                    ]}
                  >
                    {wholeCurrency.format(preset)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.breakdownCard}>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Affordable whole shares</Text>
            <Text style={styles.breakdownStrong} selectable>
              {orderBreakdown.wholeShares.toLocaleString("en-KE")} shares
            </Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Est. brokerage &amp; levies</Text>
            <Text style={styles.breakdownValue} selectable>
              {currency.format(orderBreakdown.fee)}
            </Text>
          </View>
          <View style={[styles.breakdownRow, styles.breakdownTotalRow]}>
            <Text style={styles.breakdownStrong}>Total settlement</Text>
            <Text
              style={[styles.breakdownStrong, { color: colors.green }]}
              selectable
            >
              {currency.format(orderBreakdown.totalCost)}
            </Text>
          </View>
        </View>

        <View style={styles.paymentGrid}>
          <PaymentOption
            active={paymentMethod === "mpesa"}
            icon={<Smartphone color={colors.green} size={20} />}
            label="M-Pesa"
            detail="Safaricom STK push"
            onPress={() => setPaymentMethod("mpesa")}
          />
          <PaymentOption
            active={paymentMethod === "bank"}
            icon={<Landmark color={colors.green} size={20} />}
            label="Bank rail"
            detail="EFT / Pesalink"
            onPress={() => setPaymentMethod("bank")}
          />
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && { opacity: 0.86 },
          ]}
          onPress={handleOrder}
        >
          <Text style={styles.primaryButtonText}>
            {user ? `Prepare ${quote.ticker} buy order` : "Sign in to place order"}
          </Text>
        </Pressable>
      </SurfaceCard>

      {/* Market Statistics Grid */}
      <SurfaceCard>
        <SectionHeader
          title="Session & valuation stats"
          icon={<Building2 color={colors.green} size={19} />}
        />
        <View style={styles.metricsGrid}>
          {fields.map(([label, value]) => (
            <View key={label} style={styles.metric}>
              <Text style={styles.metricLabel}>{label}</Text>
              <Text style={styles.metricValue} selectable>
                {value}
              </Text>
            </View>
          ))}
        </View>
      </SurfaceCard>

      {/* Company Profile */}
      <SurfaceCard>
        <SectionHeader
          title="Company profile"
          icon={<ShieldCheck color={colors.green} size={19} />}
        />
        <Text style={styles.profileText} selectable>
          {quote.profile || "No company profile published for this counter."}
        </Text>
        <View style={styles.scrapedRow}>
          <RefreshCw color={colors.muted} size={13} />
          <Text style={styles.scrapedText}>
            Snapshot{" "}
            {quote.scraped_at
              ? new Date(quote.scraped_at).toLocaleString("en-KE")
              : "recent"}
          </Text>
        </View>
      </SurfaceCard>
    </ScreenScroll>
  );
}

function PaymentOption({
  active,
  icon,
  label,
  detail,
  onPress,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  detail: string;
  onPress: () => void;
}) {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Pressable
      onPress={onPress}
      style={[styles.paymentOption, active && styles.paymentOptionActive]}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {icon}
        {active ? <CheckCircle2 color={colors.green} size={17} /> : null}
      </View>
      <Text style={styles.paymentLabel}>{label}</Text>
      <Text style={styles.paymentDetail}>{detail}</Text>
    </Pressable>
  );
}

function createStyles(colors: BrandTheme) {
  return StyleSheet.create({
    centered: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 14,
      padding: 24,
      backgroundColor: colors.cloud,
    },
    muted: {
      color: colors.slate,
      fontWeight: "600",
    },
    errorText: {
      color: colors.red,
      fontWeight: "700",
      textAlign: "center",
      maxWidth: 320,
    },
    rangeLabel: {
      color: colors.heroMuted,
      fontSize: 11,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    breakevenGrid: {
      flexDirection: "row",
      gap: 10,
    },
    breakevenTile: {
      flex: 1,
      padding: 13,
      gap: 3,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.field,
      borderWidth: 1,
      borderColor: colors.line,
    },
    breakevenTag: {
      color: colors.goldInk,
      fontSize: 10,
      fontWeight: "900",
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    breakevenShares: {
      color: colors.ink,
      fontSize: 16,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
      marginTop: 2,
    },
    breakevenKes: {
      color: colors.ink,
      fontSize: 13,
      fontWeight: "800",
      fontVariant: ["tabular-nums"],
    },
    breakevenNote: {
      color: colors.slate,
      fontSize: 11,
      fontWeight: "600",
      marginTop: 2,
    },
    inputWrap: {
      gap: 8,
    },
    inputLabel: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "800",
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 15,
      borderCurve: "continuous",
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 20,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
      color: colors.ink,
      backgroundColor: colors.field,
    },
    presetRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    presetChip: {
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: colors.field,
      borderWidth: 1,
      borderColor: colors.line,
    },
    presetChipActive: {
      backgroundColor: colors.forest,
      borderColor: colors.forest,
    },
    presetChipText: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "800",
      fontVariant: ["tabular-nums"],
    },
    presetChipTextActive: {
      color: colors.cream,
    },
    breakdownCard: {
      padding: 14,
      gap: 8,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.field,
    },
    breakdownRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    breakdownTotalRow: {
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.line,
    },
    breakdownLabel: {
      color: colors.slate,
      fontSize: 13,
      fontWeight: "600",
    },
    breakdownValue: {
      color: colors.ink,
      fontSize: 13,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    breakdownStrong: {
      color: colors.ink,
      fontSize: 14,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
    paymentGrid: {
      flexDirection: "row",
      gap: 10,
    },
    paymentOption: {
      flex: 1,
      gap: 6,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 16,
      borderCurve: "continuous",
      padding: 14,
      backgroundColor: colors.field,
    },
    paymentOptionActive: {
      borderColor: colors.green,
      backgroundColor: colors.mint,
    },
    paymentLabel: {
      color: colors.ink,
      fontWeight: "900",
      fontSize: 15,
    },
    paymentDetail: {
      color: colors.slate,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: "600",
    },
    primaryButton: {
      minHeight: 52,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.green,
      paddingHorizontal: 18,
    },
    primaryButtonText: {
      color: "#FFFFFF",
      fontSize: 15,
      fontWeight: "900",
    },
    metricsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
    },
    metric: {
      flexGrow: 1,
      flexBasis: "46%",
      borderRadius: 14,
      borderCurve: "continuous",
      padding: 12,
      gap: 4,
      backgroundColor: colors.field,
    },
    metricLabel: {
      color: colors.slate,
      fontSize: 11,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 0.3,
    },
    metricValue: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: "800",
      fontVariant: ["tabular-nums"],
    },
    profileText: {
      color: colors.ink,
      fontSize: 14,
      lineHeight: 22,
      fontWeight: "500",
    },
    scrapedRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    scrapedText: {
      color: colors.muted,
      fontSize: 12,
      fontWeight: "600",
    },
  });
}
