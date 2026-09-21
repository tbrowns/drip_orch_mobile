import { currency, formatCompact, type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import {
  DetailedQuote,
  PRICE_SOURCE_LABEL,
  fetchDetailedQuote,
} from "@/services/market";
import { useAuthStore } from "@/store/authStore";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Landmark,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from "lucide-react-native";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type PaymentMethod = "mpesa" | "bank";

export default function StockDetailsScreen() {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const params = useLocalSearchParams<{ ticker: string }>();
  const ticker = Array.isArray(params.ticker) ? params.ticker[0] : params.ticker;
  const user = useAuthStore((state) => state.user);
  const [quote, setQuote] = useState<DetailedQuote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [amount, setAmount] = useState("1000");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("mpesa");

  useEffect(() => {
    let isMounted = true;

    async function loadQuote() {
      if (!ticker) {
        return;
      }

      setIsLoading(true);
      setError(null);
      try {
        const nextQuote = await fetchDetailedQuote(ticker);
        if (isMounted) {
          setQuote(nextQuote);
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Unable to load quote");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadQuote();

    return () => {
      isMounted = false;
    };
  }, [ticker]);

  const orderEstimate = useMemo(() => {
    const cash = Number(amount);
    if (!quote || !Number.isFinite(cash) || cash <= 0 || quote.price <= 0) {
      return 0;
    }
    return cash / quote.price;
  }, [amount, quote]);

  function handleOrder() {
    if (!quote) {
      return;
    }

    if (!user) {
      Alert.alert(
        "Create your Mavuno account",
        "You can browse quotes freely. Sign in when you are ready to place live orders.",
        [
          { text: "Keep browsing", style: "cancel" },
          { text: "Login", onPress: () => router.push("/login") },
        ],
      );
      return;
    }

    Alert.alert(
      "Order prepared",
      `${currency.format(Number(amount) || 0)} for ${quote.ticker} via ${
        paymentMethod === "mpesa" ? "M-Pesa" : "bank transfer"
      }.`,
    );
  }

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.green} size="large" />
        <Text style={styles.muted}>Loading detailed quote...</Text>
      </View>
    );
  }

  if (error || !quote) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText} selectable>
          {error ?? "Quote not found"}
        </Text>
        <Pressable style={styles.primaryButton} onPress={() => router.back()}>
          <Text style={styles.primaryButtonText}>Back to markets</Text>
        </Pressable>
      </View>
    );
  }

  const isUp = quote.changePct >= 0;
  const fields = [
    ["Previous", quote.previous ? currency.format(quote.previous) : "-"],
    ["Open", quote.open ? currency.format(quote.open) : "-"],
    ["Average", quote.average ? currency.format(quote.average) : "-"],
    ["Deals", formatCompact(quote.deals)],
    ["Volume", formatCompact(quote.volume)],
    ["Turnover", quote.turnover ? currency.format(quote.turnover) : "-"],
    ["Day range", quote.day_range ?? "-"],
    ["52-week range", quote.week_52_range ?? "-"],
    ["Average volume", formatCompact(quote.average_volume)],
    ["Beta", quote.beta?.toFixed(2) ?? "-"],
    ["Shares issued", formatCompact(quote.shares_issued)],
    ["Year end", quote.year_end ?? "-"],
    ["Par value", quote.par_value ? currency.format(quote.par_value) : "-"],
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
    >
      <View style={styles.hero}>
        <View style={styles.rowBetween}>
          <View style={styles.symbolBadge}>
            <Text style={styles.symbolBadgeText}>{quote.ticker.slice(0, 2)}</Text>
          </View>
          <View style={[styles.changePill, isUp ? styles.upPill : styles.downPill]}>
            {isUp ? (
              <ArrowUpRight color={colors.green} size={16} />
            ) : (
              <ArrowDownRight color={colors.red} size={16} />
            )}
            <Text style={[styles.changeText, !isUp && styles.downText]}>
              {quote.changePct.toFixed(2)}%
            </Text>
          </View>
        </View>

        <Text style={styles.ticker}>{quote.ticker}</Text>
        <Text style={styles.company} selectable>
          {quote.name}
        </Text>
        <Text style={styles.price} selectable>
          {currency.format(quote.price)}
        </Text>
        <Text style={styles.priceSource}>
          {PRICE_SOURCE_LABEL[quote.priceSource]}
          {quote.scraped_at
            ? ` · scraped ${new Date(quote.scraped_at).toLocaleString()}`
            : ""}
        </Text>
        <Text style={styles.sector}>{quote.sector ?? "Nairobi Securities Exchange"}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Order ticket</Text>
        <View style={styles.inputWrap}>
          <Text style={styles.inputLabel}>Amount</Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
            placeholder="Amount in KES"
            style={styles.input}
          />
        </View>
        <Text style={styles.estimate} selectable>
          Estimated shares: {orderEstimate.toFixed(4)}
        </Text>

        <View style={styles.paymentGrid}>
          <PaymentOption
            active={paymentMethod === "mpesa"}
            icon={<Smartphone color={colors.green} size={20} />}
            label="M-Pesa"
            detail="STK push to your phone"
            onPress={() => setPaymentMethod("mpesa")}
          />
          <PaymentOption
            active={paymentMethod === "bank"}
            icon={<Landmark color={colors.green} size={20} />}
            label="Bank"
            detail="Transfer from bank account"
            onPress={() => setPaymentMethod("bank")}
          />
        </View>

        <Pressable style={styles.primaryButton} onPress={handleOrder}>
          <Text style={styles.primaryButtonText}>
            {user ? "Prepare buy order" : "Login to place order"}
          </Text>
        </Pressable>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Building2 color={colors.forest} size={20} />
          <Text style={styles.sectionTitle}>Quote details</Text>
        </View>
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
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <ShieldCheck color={colors.forest} size={20} />
          <Text style={styles.sectionTitle}>Company profile</Text>
        </View>
        <Text style={styles.profileText} selectable>
          {quote.profile || "No company profile is available for this ticker yet."}
        </Text>
        <View style={styles.scrapedRow}>
          <RefreshCw color={colors.slate} size={14} />
          <Text style={styles.scrapedText}>
            Updated {quote.scraped_at ? new Date(quote.scraped_at).toLocaleString() : "recently"}
          </Text>
        </View>
      </View>
    </ScrollView>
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
      {icon}
      <Text style={styles.paymentLabel}>{label}</Text>
      <Text style={styles.paymentDetail}>{detail}</Text>
    </Pressable>
  );
}

function createStyles(colors: BrandTheme) {
  return StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.cloud,
  },
  content: {
    padding: 18,
    gap: 16,
    paddingBottom: 36,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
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
  },
  hero: {
    backgroundColor: colors.forest,
    borderRadius: 24,
    padding: 22,
    gap: 8,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  symbolBadge: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.gold,
  },
  symbolBadgeText: {
    color: colors.ink,
    fontWeight: "900",
    fontSize: 18,
  },
  changePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.card,
  },
  upPill: {
    backgroundColor: colors.positiveBg,
  },
  downPill: {
    backgroundColor: colors.negativeBg,
  },
  changeText: {
    color: colors.green,
    fontWeight: "800",
  },
  downText: {
    color: colors.red,
  },
  ticker: {
    color: colors.cream,
    fontSize: 40,
    fontWeight: "900",
    letterSpacing: 0,
  },
  company: {
    color: colors.cream,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700",
  },
  price: {
    color: colors.gold,
    fontSize: 30,
    fontWeight: "900",
    marginTop: 8,
  },
  priceSource: {
    color: colors.heroMuted,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2,
  },
  sector: {
    color: colors.heroMuted,
    fontWeight: "700",
  },
  section: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: colors.line,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "900",
  },
  inputWrap: {
    gap: 8,
  },
  inputLabel: {
    color: colors.slate,
    fontWeight: "800",
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 18,
    fontWeight: "800",
    color: colors.ink,
    backgroundColor: colors.field,
  },
  estimate: {
    color: colors.slate,
    fontWeight: "700",
  },
  paymentGrid: {
    flexDirection: "row",
    gap: 10,
  },
  paymentOption: {
    flex: 1,
    minHeight: 108,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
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
    fontSize: 16,
  },
  paymentDetail: {
    color: colors.slate,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
  },
  primaryButton: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: colors.green,
    paddingHorizontal: 18,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  metric: {
    width: "48%",
    minHeight: 74,
    borderRadius: 14,
    padding: 12,
    backgroundColor: colors.field,
  },
  metricLabel: {
    color: colors.slate,
    fontSize: 12,
    fontWeight: "800",
  },
  metricValue: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "900",
    marginTop: 6,
  },
  profileText: {
    color: colors.ink,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "600",
  },
  scrapedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  scrapedText: {
    color: colors.slate,
    fontSize: 12,
    fontWeight: "700",
  },
  });
}
