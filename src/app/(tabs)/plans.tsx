import {
  HeroCard,
  ScreenScroll,
  SectionHeader,
  SurfaceCard,
  TickerBadge,
} from "@/components/ui";
import { currency, wholeCurrency, type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { DEFAULT_ASSUMPTIONS, brokerageFee, planPurchase } from "@/services/drip";
import {
  Quote,
  fetchQuotes,
  getMemoryCachedQuotes,
  readCachedQuotes,
} from "@/services/market";
import {
  createPlan,
  deletePlan,
  fetchPlans,
  togglePlanActive,
  type PlanFrequency,
  type PlanPaymentMethod,
  type StockPlan,
} from "@/services/plans";
import { useAuthStore } from "@/store/authStore";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Landmark,
  Pause,
  PiggyBank,
  Play,
  Smartphone,
  Trash2,
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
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

const FREQUENCIES: PlanFrequency[] = ["Weekly", "Monthly", "Quarterly"];
const AMOUNT_PRESETS = [2500, 5000, 10000, 20000];
const DAY_PRESETS = ["1", "5", "15", "28"];

export default function PlansScreen() {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const user = useAuthStore((state) => state.user);

  const initialCache = getMemoryCachedQuotes();
  const [stocks, setStocks] = useState<Quote[]>(initialCache?.quotes ?? []);
  const [isLoadingStocks, setIsLoadingStocks] = useState(!initialCache);
  const [selectedTicker, setSelectedTicker] = useState(
    initialCache?.quotes.find((q) =>
      ["SCOM", "EQTY", "KCB", "EABL"].includes(q.ticker),
    )?.ticker ||
      initialCache?.quotes[0]?.ticker ||
      "",
  );
  const [amount, setAmount] = useState("5000");
  const [frequency, setFrequency] = useState<PlanFrequency>("Monthly");
  const [day, setDay] = useState("5");
  const [paymentMethod, setPaymentMethod] =
    useState<PlanPaymentMethod>("M-Pesa");

  const [savedPlans, setSavedPlans] = useState<StockPlan[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let isMounted = true;

    fetchPlans(Boolean(user)).then((items) => {
      if (isMounted) {
        setSavedPlans(items);
      }
    });

    readCachedQuotes().then((cached) => {
      if (isMounted && cached) {
        setStocks((curr) => (curr.length > 0 ? curr : cached.quotes));
        setSelectedTicker((curr) => curr || cached.quotes[0]?.ticker || "");
        setIsLoadingStocks(false);
      }
    });

    fetchQuotes()
      .then((quotes) => {
        if (isMounted) {
          setStocks(quotes);
          setSelectedTicker((current) => {
            if (current) return current;
            const preferred = quotes.find((q) =>
              ["SCOM", "EQTY", "KCB", "EABL"].includes(q.ticker),
            );
            return preferred?.ticker || quotes[0]?.ticker || "";
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) {
          setIsLoadingStocks(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [user]);

  const selectedStock = useMemo(
    () => stocks.find((stock) => stock.ticker === selectedTicker),
    [stocks, selectedTicker],
  );

  const contributionMath = useMemo(() => {
    const budget = Number(amount.replace(/,/g, "")) || 0;
    const unitPrice = selectedStock?.price ?? 0;
    const planned =
      unitPrice > 0 && budget > 0
        ? planPurchase(budget, unitPrice, DEFAULT_ASSUMPTIONS)
        : null;
    const estFee = planned
      ? planned.fees
      : budget > 0
        ? brokerageFee(budget, DEFAULT_ASSUMPTIONS)
        : 0;
    const feePct = budget > 0 ? (estFee / budget) * 100 : 0;
    const wholeShares = planned?.shares ?? 0;

    return {
      budget,
      estFee,
      feePct,
      wholeShares,
      floorBinds: budget > 0 && budget < 4717,
    };
  }, [amount, selectedStock]);

  async function handleCreatePlan() {
    const tickerToUse = selectedStock?.ticker || selectedTicker;
    if (!tickerToUse || contributionMath.budget <= 0) {
      Alert.alert("Plan incomplete", "Choose a stock and contribution amount.");
      return;
    }

    setIsSaving(true);
    try {
      const created = await createPlan(
        {
          ticker: tickerToUse,
          amount_kes: contributionMath.budget,
          frequency,
          collection_day: Number(day) || 5,
          payment_method: paymentMethod,
        },
        Boolean(user),
      );
      setSavedPlans((prev) => [created, ...prev]);
    } catch (err) {
      Alert.alert(
        "Could not save plan",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleTogglePlan(plan: StockPlan) {
    try {
      const updated = await togglePlanActive(plan, Boolean(user));
      setSavedPlans((prev) =>
        prev.map((item) => (item.id === plan.id ? updated : item)),
      );
    } catch {
      // Ignore transient failure
    }
  }

  async function handleDeletePlan(plan: StockPlan) {
    try {
      await deletePlan(plan, Boolean(user));
      setSavedPlans((prev) => prev.filter((item) => item.id !== plan.id));
    } catch {
      // Ignore transient failure
    }
  }

  return (
    <ScreenScroll includeTopInset>
      <HeroCard
        eyebrow="Recurring investing"
        title="Stock plans"
        subtitle="Schedule recurring M-Pesa or bank purchases."
        icon={<PiggyBank color={colors.gold} size={22} />}
      />

      {/* Saved Plans List */}
      {savedPlans.length > 0 ? (
        <SurfaceCard>
          <SectionHeader title={`Saved plans (${savedPlans.length})`} />
          <View style={{ gap: 10 }}>
            {savedPlans.map((plan) => (
              <View
                key={plan.id}
                style={[
                  styles.savedPlanRow,
                  !plan.is_active && { opacity: 0.62 },
                ]}
              >
                <TickerBadge ticker={plan.ticker} size={40} />
                <View style={{ flex: 1, gap: 2 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 7,
                    }}
                  >
                    <Text style={styles.savedPlanTicker}>{plan.ticker}</Text>
                    <Text style={styles.savedPlanAmount}>
                      {wholeCurrency.format(plan.amount_kes)}
                    </Text>
                  </View>
                  <Text style={styles.savedPlanMeta}>
                    {plan.frequency} · Day {plan.collection_day} ·{" "}
                    {plan.payment_method}
                    {!plan.is_active ? " · Paused" : ""}
                  </Text>
                </View>

                <Pressable
                  onPress={() => handleTogglePlan(plan)}
                  hitSlop={6}
                  style={styles.iconActionBtn}
                >
                  {plan.is_active ? (
                    <Pause color={colors.slate} size={15} />
                  ) : (
                    <Play color={colors.green} size={15} />
                  )}
                </Pressable>

                <Pressable
                  onPress={() => handleDeletePlan(plan)}
                  hitSlop={6}
                  style={[
                    styles.iconActionBtn,
                    { backgroundColor: colors.negativeBg },
                  ]}
                >
                  <Trash2 color={colors.red} size={15} />
                </Pressable>
              </View>
            ))}
          </View>
        </SurfaceCard>
      ) : null}

      {/* Step 1: Stock Picker */}
      <SurfaceCard>
        <SectionHeader
          title="1. Target equity"
          subtitle={
            selectedStock
              ? `${selectedStock.name} · ${currency.format(selectedStock.price)}`
              : undefined
          }
        />

        {isLoadingStocks ? (
          <View style={{ paddingVertical: 14, alignItems: "center" }}>
            <ActivityIndicator color={colors.green} />
          </View>
        ) : stocks.length === 0 ? (
          <Text style={styles.mutedText}>
            Stocks appear once market quotes load.
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, paddingRight: 6 }}
          >
            {stocks.map((stock) => {
              const active = selectedTicker === stock.ticker;
              return (
                <Pressable
                  key={stock.ticker}
                  onPress={() => setSelectedTicker(stock.ticker)}
                  style={[
                    styles.stockCard,
                    active && styles.stockCardActive,
                  ]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <TickerBadge
                      ticker={stock.ticker}
                      size={34}
                      variant={active ? "gold" : "mint"}
                    />
                    {active ? (
                      <CheckCircle2 color={colors.gold} size={16} />
                    ) : null}
                  </View>
                  <Text
                    style={[
                      styles.stockTicker,
                      active && { color: colors.cream },
                    ]}
                  >
                    {stock.ticker}
                  </Text>
                  <Text
                    style={[
                      styles.stockPrice,
                      active && { color: colors.heroMuted },
                    ]}
                  >
                    {currency.format(stock.price)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </SurfaceCard>

      {/* Step 2: Contribution Amount */}
      <SurfaceCard>
        <SectionHeader title="2. Contribution" />

        <View style={{ gap: 10 }}>
          <Text style={styles.fieldLabel}>Amount per cycle (KES)</Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
            style={styles.input}
            placeholder="5000"
            placeholderTextColor={colors.muted}
          />
          <View style={styles.presetRow}>
            {AMOUNT_PRESETS.map((preset) => {
              const active = contributionMath.budget === preset;
              return (
                <Pressable
                  key={preset}
                  onPress={() => setAmount(String(preset))}
                  style={[
                    styles.presetChip,
                    active && styles.presetChipActive,
                  ]}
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

        <View style={styles.estimateBox}>
          <View style={styles.estimateRow}>
            <Text style={styles.estimateLabel}>Estimated whole shares</Text>
            <Text style={styles.estimateValue}>
              {selectedStock
                ? `~${contributionMath.wholeShares.toLocaleString("en-KE")} shares`
                : "Select stock"}
            </Text>
          </View>
          <View style={styles.estimateRow}>
            <Text style={styles.estimateLabel}>Brokerage &amp; levies</Text>
            <Text
              style={[
                styles.estimateValue,
                contributionMath.floorBinds && { color: colors.goldInk },
              ]}
            >
              {currency.format(contributionMath.estFee)} (
              {contributionMath.feePct.toFixed(2)}%)
            </Text>
          </View>
          {contributionMath.floorBinds ? (
            <View style={styles.floorTip}>
              <AlertCircle color={colors.goldInk} size={15} />
              <Text style={styles.floorTipText}>
                Below KES 4,717 the flat KES 100 fee floor binds. Contributions
                of KES 5,000+ keep fees at ~2.12%.
              </Text>
            </View>
          ) : null}
        </View>
      </SurfaceCard>

      {/* Step 3: Cadence & Rail */}
      <SurfaceCard>
        <SectionHeader title="3. Schedule & payment" />

        <View style={{ gap: 8 }}>
          <Text style={styles.fieldLabel}>Cadence</Text>
          <View style={styles.segment}>
            {FREQUENCIES.map((item) => {
              const active = frequency === item;
              return (
                <Pressable
                  key={item}
                  onPress={() => setFrequency(item)}
                  style={[styles.segmentItem, active && styles.segmentActive]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      active && styles.segmentTextActive,
                    ]}
                  >
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles.fieldLabel}>Collection day</Text>
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            <TextInput
              value={day}
              onChangeText={setDay}
              keyboardType="numeric"
              style={[styles.input, { width: 84, textAlign: "center" }]}
              placeholder="5"
              placeholderTextColor={colors.muted}
            />
            <View
              style={{
                flexDirection: "row",
                gap: 6,
                flex: 1,
                flexWrap: "wrap",
              }}
            >
              {DAY_PRESETS.map((d) => {
                const active = day === d;
                return (
                  <Pressable
                    key={d}
                    onPress={() => setDay(d)}
                    style={[
                      styles.presetChip,
                      active && styles.presetChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        active && styles.presetChipTextActive,
                      ]}
                    >
                      Day {d}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles.fieldLabel}>Funding rail</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Pressable
              onPress={() => setPaymentMethod("M-Pesa")}
              style={[
                styles.railCard,
                paymentMethod === "M-Pesa" && styles.railCardActive,
              ]}
            >
              <View style={styles.railTop}>
                <Smartphone color={colors.green} size={20} />
                {paymentMethod === "M-Pesa" ? (
                  <CheckCircle2 color={colors.green} size={16} />
                ) : null}
              </View>
              <Text style={styles.railTitle}>M-Pesa STK</Text>
              <Text style={styles.railDetail}>Prompt on collection day</Text>
            </Pressable>

            <Pressable
              onPress={() => setPaymentMethod("Bank")}
              style={[
                styles.railCard,
                paymentMethod === "Bank" && styles.railCardActive,
              ]}
            >
              <View style={styles.railTop}>
                <Landmark color={colors.green} size={20} />
                {paymentMethod === "Bank" ? (
                  <CheckCircle2 color={colors.green} size={16} />
                ) : null}
              </View>
              <Text style={styles.railTitle}>Bank order</Text>
              <Text style={styles.railDetail}>Standing EFT / Pesalink</Text>
            </Pressable>
          </View>
        </View>
      </SurfaceCard>

      {/* Summary Ticket */}
      <View style={styles.summaryTicket}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={styles.summaryIcon}>
            <CalendarClock color={colors.gold} size={20} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryTitle}>Plan summary</Text>
          </View>
        </View>

        <Text style={styles.summaryCopy}>
          Invest{" "}
          <Text style={{ color: colors.gold, fontWeight: "900" }}>
            {currency.format(contributionMath.budget)}
          </Text>{" "}
          {frequency.toLowerCase()} via {paymentMethod} into{" "}
          <Text style={{ color: colors.cream, fontWeight: "900" }}>
            {selectedStock?.ticker ?? (selectedTicker || "selected equity")}
          </Text>{" "}
          on day {day || "1"} (~{contributionMath.wholeShares} whole shares per
          cycle).
        </Text>

        <Pressable
          onPress={handleCreatePlan}
          disabled={isSaving}
          style={({ pressed }) => [
            styles.submitButton,
            pressed && { opacity: 0.88 },
          ]}
        >
          {isSaving ? (
            <ActivityIndicator color="#06231D" />
          ) : (
            <Text style={styles.submitButtonText}>Save plan</Text>
          )}
        </Pressable>
      </View>
    </ScreenScroll>
  );
}

function createStyles(colors: BrandTheme) {
  return StyleSheet.create({
    savedPlanRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 12,
      borderRadius: 15,
      borderCurve: "continuous",
      backgroundColor: colors.field,
    },
    savedPlanTicker: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: "900",
    },
    savedPlanAmount: {
      color: colors.green,
      fontSize: 13,
      fontWeight: "800",
      fontVariant: ["tabular-nums"],
    },
    savedPlanMeta: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "600",
    },
    iconActionBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.card,
      alignItems: "center",
      justifyContent: "center",
    },
    mutedText: {
      color: colors.slate,
      fontSize: 13,
      fontWeight: "600",
    },
    stockCard: {
      width: 118,
      padding: 12,
      gap: 6,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.field,
      borderWidth: 1,
      borderColor: colors.line,
    },
    stockCardActive: {
      backgroundColor: colors.forest,
      borderColor: colors.forest,
    },
    stockTicker: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: "900",
    },
    stockPrice: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    fieldLabel: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "800",
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 14,
      borderCurve: "continuous",
      paddingHorizontal: 14,
      paddingVertical: 12,
      color: colors.ink,
      backgroundColor: colors.field,
      fontSize: 18,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
    presetRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    presetChip: {
      paddingHorizontal: 12,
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
    estimateBox: {
      padding: 13,
      gap: 8,
      borderRadius: 15,
      borderCurve: "continuous",
      backgroundColor: colors.field,
    },
    estimateRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    estimateLabel: {
      color: colors.slate,
      fontSize: 13,
      fontWeight: "600",
    },
    estimateValue: {
      color: colors.ink,
      fontSize: 13,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
    floorTip: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      marginTop: 4,
      padding: 10,
      borderRadius: 12,
      backgroundColor: colors.goldSoft,
    },
    floorTipText: {
      flex: 1,
      color: colors.goldInk,
      fontSize: 12,
      lineHeight: 17,
      fontWeight: "600",
    },
    segment: {
      flexDirection: "row",
      gap: 6,
      padding: 4,
      borderRadius: 14,
      borderCurve: "continuous",
      backgroundColor: colors.field,
    },
    segmentItem: {
      flex: 1,
      minHeight: 40,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 11,
      borderCurve: "continuous",
    },
    segmentActive: {
      backgroundColor: colors.green,
    },
    segmentText: {
      color: colors.slate,
      fontSize: 13,
      fontWeight: "800",
    },
    segmentTextActive: {
      color: "#FFFFFF",
    },
    railCard: {
      flex: 1,
      padding: 14,
      gap: 5,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.field,
      borderWidth: 1,
      borderColor: colors.line,
    },
    railCardActive: {
      backgroundColor: colors.mint,
      borderColor: colors.green,
    },
    railTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    railTitle: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: "900",
    },
    railDetail: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "600",
    },
    summaryTicket: {
      padding: 20,
      gap: 14,
      borderRadius: 24,
      borderCurve: "continuous",
      backgroundColor: colors.forest,
      borderWidth: 1,
      borderColor: colors.heroBorder,
      boxShadow: colors.shadowHero,
    },
    summaryIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: colors.heroIcon,
      alignItems: "center",
      justifyContent: "center",
    },
    summaryTitle: {
      color: colors.cream,
      fontSize: 17,
      fontWeight: "900",
    },
    summaryCopy: {
      color: colors.heroMuted,
      fontSize: 14,
      lineHeight: 21,
      fontWeight: "500",
    },
    submitButton: {
      minHeight: 50,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.gold,
    },
    submitButtonText: {
      color: "#06231D",
      fontSize: 15,
      fontWeight: "900",
    },
  });
}
