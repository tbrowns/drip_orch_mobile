import { DripGrowthChart } from "@/components/drip-chart";
import {
  HeroCard,
  ScreenScroll,
  SectionHeader,
  SurfaceCard,
} from "@/components/ui";
import { currency, type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import {
  DEFAULT_ASSUMPTIONS,
  DRIP_LIMITS,
  NON_RESIDENT_WHT_RATE,
  computeBreakEvenLots,
  describeDripError,
  fetchPortfolioProjection,
  simulateDrip,
  type DripPortfolioProjection,
  type DripSimulateRequest,
  type DripSimulation,
  type PaymentsPerYear,
} from "@/services/drip";
import {
  fetchDetailedQuote,
  fetchUpcomingDividends,
  type Announcement,
} from "@/services/market";
import { useAuthStore } from "@/store/authStore";
import { router, useLocalSearchParams } from "expo-router";
import {
  AlertTriangle,
  Calculator,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  TrendingUp,
  WalletCards,
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

const YEAR_PRESETS = [1, 5, 10, 20, 40];

const PAYMENT_OPTIONS: { value: PaymentsPerYear; label: string }[] = [
  { value: 1, label: "Annual" },
  { value: 2, label: "Semi-annual" },
  { value: 4, label: "Quarterly" },
];

type ScenarioPreset = {
  id: string;
  label: string;
  subtitle: string;
  ticker: string;
  shares: string;
  price: string;
  dps: string;
  years: number;
  payments: PaymentsPerYear;
  priceGrowth: string;
  divGrowth: string;
};

const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: "scom",
    label: "SCOM · 10y",
    subtitle: "5,000 sh · KES 1.20 DPS",
    ticker: "SCOM",
    shares: "5000",
    price: "18.50",
    dps: "1.20",
    years: 10,
    payments: 2,
    priceGrowth: "4",
    divGrowth: "3",
  },
  {
    id: "eqty",
    label: "EQTY · 15y",
    subtitle: "2,000 sh · KES 4.00 DPS",
    ticker: "EQTY",
    shares: "2000",
    price: "48.00",
    dps: "4.00",
    years: 15,
    payments: 1,
    priceGrowth: "5",
    divGrowth: "5",
  },
  {
    id: "eabl",
    label: "EABL · 10y",
    subtitle: "500 sh · KES 7.00 DPS",
    ticker: "EABL",
    shares: "500",
    price: "175.00",
    dps: "7.00",
    years: 10,
    payments: 2,
    priceGrowth: "4",
    divGrowth: "4",
  },
  {
    id: "floor",
    label: "KES 100 floor test",
    subtitle: "Small lot where fee binds",
    ticker: "",
    shares: "1000",
    price: "35.30",
    dps: "1.20",
    years: 1,
    payments: 1,
    priceGrowth: "0",
    divGrowth: "0",
  },
];

const wholeKes = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });
const shares = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("en-KE", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

type ParsedAssumptions = {
  priceGrowthRate: number;
  dividendGrowthRate: number;
  withholdingTaxRate: number;
  brokerageRate: number;
  minBrokerageKes: number;
};

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function parseNumberInput(value: string): number | null {
  const trimmed = value.trim().replace(/,/g, "");
  if (!trimmed) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function signedMoney(value: number) {
  return `${value < 0 ? "-" : "+"}${currency.format(Math.abs(value))}`;
}

function signedPct(value: number) {
  return `${value < 0 ? "-" : "+"}${percent.format(Math.abs(value))}%`;
}

export default function SimulateScreen() {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const user = useAuthStore((state) => state.user);
  const params = useLocalSearchParams<{
    ticker?: string;
    price?: string;
    dps?: string;
  }>();

  const incomingTicker = (
    Array.isArray(params.ticker) ? params.ticker[0] : params.ticker
  )
    ?.toUpperCase()
    .replace(/[^A-Z0-9.\-&]/g, "");
  const incomingPrice = Array.isArray(params.price)
    ? params.price[0]
    : params.price;
  const incomingDps = Array.isArray(params.dps) ? params.dps[0] : params.dps;
  const paramKey = `${incomingTicker ?? ""}:${incomingPrice ?? ""}:${incomingDps ?? ""}`;

  // Position
  const [appliedParamKey, setAppliedParamKey] = useState(paramKey);
  const [ticker, setTicker] = useState(incomingTicker ?? "");
  const [sharesHeld, setSharesHeld] = useState("2000");
  const [price, setPrice] = useState(
    incomingPrice && Number(incomingPrice) > 0 ? incomingPrice : "48.00",
  );
  const [dividend, setDividend] = useState(
    incomingDps && Number(incomingDps) >= 0 ? incomingDps : "4.00",
  );
  const [quoteName, setQuoteName] = useState<string | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(
    Boolean(incomingTicker && incomingTicker.length >= 2),
  );
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  if (paramKey !== appliedParamKey) {
    setAppliedParamKey(paramKey);
    if (incomingTicker) {
      setTicker(incomingTicker);
      setQuoteName(null);
      setQuoteError(null);
      setQuoteLoading(incomingTicker.length >= 2);
    }
    if (incomingPrice && Number(incomingPrice) > 0) {
      setPrice(incomingPrice);
    }
    if (incomingDps && Number(incomingDps) >= 0) {
      setDividend(incomingDps);
    }
  }

  // Horizon
  const [years, setYears] = useState<number>(DRIP_LIMITS.defaultYears);
  const [yearsText, setYearsText] = useState(String(DRIP_LIMITS.defaultYears));
  const [payments, setPayments] = useState<PaymentsPerYear>(1);

  // Assumptions
  const [showAssumptions, setShowAssumptions] = useState(false);
  const [priceGrowth, setPriceGrowth] = useState("4");
  const [dividendGrowth, setDividendGrowth] = useState("4");
  const [isResident, setIsResident] = useState(true);
  const [brokerage, setBrokerage] = useState(
    String(DEFAULT_ASSUMPTIONS.brokerage_rate * 100),
  );
  const [minBrokerage, setMinBrokerage] = useState(
    String(DEFAULT_ASSUMPTIONS.min_brokerage_kes),
  );
  const [reinvestLeftover, setReinvestLeftover] = useState(
    DEFAULT_ASSUMPTIONS.reinvest_leftover,
  );
  const [allowFractional, setAllowFractional] = useState(
    DEFAULT_ASSUMPTIONS.allow_fractional_shares,
  );

  // Results
  const [result, setResult] = useState<DripSimulation | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [portfolio, setPortfolio] = useState<DripPortfolioProjection | null>(
    null,
  );
  const [portfolioLoading, setPortfolioLoading] = useState(false);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchUpcomingDividends()
      .then((items) => {
        if (!cancelled) {
          setAnnouncements(items);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const symbol = ticker.trim();
    if (symbol.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const quote = await fetchDetailedQuote(symbol);
        if (cancelled) {
          return;
        }
        setQuoteName(quote.name);
        if (quote.price > 0) {
          setPrice(String(quote.price));
        }
        if (quote.trailingDividend && quote.trailingDividend > 0) {
          setDividend(String(quote.trailingDividend));
        }
        setQuoteError(null);
      } catch (err) {
        if (cancelled) {
          return;
        }
        setQuoteName(null);
        setQuoteError(
          err instanceof Error ? err.message : "Could not look up that ticker",
        );
      } finally {
        if (!cancelled) {
          setQuoteLoading(false);
        }
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ticker]);

  const tickerAnnouncements = useMemo(() => {
    const symbol = ticker.trim();
    if (!symbol) {
      return [];
    }
    return announcements
      .filter((item) => item.ticker === symbol && item.amount_kes > 0)
      .slice(0, 3);
  }, [announcements, ticker]);

  function applyPreset(preset: ScenarioPreset) {
    setTicker(preset.ticker);
    setQuoteName(null);
    setQuoteError(null);
    setQuoteLoading(preset.ticker.length >= 2);
    setSharesHeld(preset.shares);
    setPrice(preset.price);
    setDividend(preset.dps);
    applyYears(preset.years);
    setPayments(preset.payments);
    setPriceGrowth(preset.priceGrowth);
    setDividendGrowth(preset.divGrowth);
    setError(null);
  }

  function handleTickerChange(text: string) {
    const symbol = text.toUpperCase().replace(/[^A-Z0-9.\-&]/g, "");
    setTicker(symbol);
    setQuoteName(null);
    setQuoteError(null);
    setQuoteLoading(symbol.length >= 2);
  }

  function applyYears(next: number) {
    const clamped = Math.min(
      DRIP_LIMITS.maxYears,
      Math.max(DRIP_LIMITS.minYears, Math.round(next)),
    );
    setYears(clamped);
    setYearsText(String(clamped));
  }

  function handleYearsText(text: string) {
    setYearsText(text);
    const parsed = parseNumberInput(text);
    if (
      parsed !== null &&
      parsed >= DRIP_LIMITS.minYears &&
      parsed <= DRIP_LIMITS.maxYears
    ) {
      setYears(Math.round(parsed));
    }
  }

  function parseAssumptions(): Parsed<ParsedAssumptions> {
    const priceGrowthPct = parseNumberInput(priceGrowth) ?? 0;
    const dividendGrowthPct = parseNumberInput(dividendGrowth) ?? 0;
    const brokeragePct =
      parseNumberInput(brokerage) ?? DEFAULT_ASSUMPTIONS.brokerage_rate * 100;
    const minBrokerageKes =
      parseNumberInput(minBrokerage) ?? DEFAULT_ASSUMPTIONS.min_brokerage_kes;

    const priceGrowthRate = priceGrowthPct / 100;
    const dividendGrowthRate = dividendGrowthPct / 100;
    const brokerageRate = brokeragePct / 100;

    if (priceGrowthRate <= -1 || priceGrowthRate > 1) {
      return {
        ok: false,
        error: "Price growth must be between -99% and 100% per year.",
      };
    }
    if (dividendGrowthRate <= -1 || dividendGrowthRate > 1) {
      return {
        ok: false,
        error: "Dividend growth must be between -99% and 100% per year.",
      };
    }
    if (brokerageRate < 0 || brokerageRate >= 1) {
      return { ok: false, error: "Brokerage must be between 0% and 99%." };
    }
    if (minBrokerageKes < 0) {
      return { ok: false, error: "Minimum brokerage cannot be negative." };
    }

    return {
      ok: true,
      value: {
        priceGrowthRate,
        dividendGrowthRate,
        withholdingTaxRate: isResident
          ? DEFAULT_ASSUMPTIONS.withholding_tax_rate
          : NON_RESIDENT_WHT_RATE,
        brokerageRate,
        minBrokerageKes,
      },
    };
  }

  function buildRequest(): Parsed<DripSimulateRequest> {
    const symbol = ticker.trim();
    const sharesValue = parseNumberInput(sharesHeld);
    const priceValue = parseNumberInput(price);
    const dividendValue = parseNumberInput(dividend);

    if (
      sharesValue === null ||
      !Number.isInteger(sharesValue) ||
      sharesValue < DRIP_LIMITS.minShares
    ) {
      return {
        ok: false,
        error: "Shares held must be a whole number of at least 1.",
      };
    }
    if (!symbol && (priceValue === null || dividendValue === null)) {
      return {
        ok: false,
        error:
          "Enter a ticker, or give both a price and an annual dividend per share.",
      };
    }
    if (priceValue !== null && priceValue <= 0) {
      return { ok: false, error: "Price must be greater than zero." };
    }
    if (dividendValue !== null && dividendValue < 0) {
      return { ok: false, error: "Dividend per share cannot be negative." };
    }
    if (years < DRIP_LIMITS.minYears || years > DRIP_LIMITS.maxYears) {
      return {
        ok: false,
        error: `Years must be between ${DRIP_LIMITS.minYears} and ${DRIP_LIMITS.maxYears}.`,
      };
    }

    const assumptions = parseAssumptions();
    if (!assumptions.ok) {
      return assumptions;
    }

    const body: DripSimulateRequest = {
      shares_held: sharesValue,
      years,
      payments_per_year: payments,
      price_growth_rate: assumptions.value.priceGrowthRate,
      dividend_growth_rate: assumptions.value.dividendGrowthRate,
      assumptions: {
        withholding_tax_rate: assumptions.value.withholdingTaxRate,
        brokerage_rate: assumptions.value.brokerageRate,
        min_brokerage_kes: assumptions.value.minBrokerageKes,
        allow_fractional_shares: allowFractional,
        reinvest_leftover: reinvestLeftover,
      },
    };
    if (symbol) {
      body.ticker = symbol;
    }
    if (priceValue !== null) {
      body.price = priceValue;
    }
    if (dividendValue !== null) {
      body.dividend_per_share = dividendValue;
    }

    return { ok: true, value: body };
  }

  async function handleUnauthorized() {
    await useAuthStore.getState().logout();
    router.push("/login");
  }

  async function handleSimulate() {
    const request = buildRequest();
    if (!request.ok) {
      setError(request.error);
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      setResult(await simulateDrip(request.value));
    } catch (err) {
      const info = describeDripError(err);
      if (info.status === 401) {
        setError("Your session has expired. Please log in again.");
        await handleUnauthorized();
      } else {
        setError(info.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleProjectPortfolio() {
    if (!user) {
      router.push("/login");
      return;
    }

    const assumptions = parseAssumptions();
    if (!assumptions.ok) {
      setPortfolioError(assumptions.error);
      return;
    }

    setPortfolioLoading(true);
    setPortfolioError(null);
    try {
      setPortfolio(
        await fetchPortfolioProjection({
          years,
          payments_per_year: payments,
          price_growth_rate: assumptions.value.priceGrowthRate,
          dividend_growth_rate: assumptions.value.dividendGrowthRate,
          withholding_tax_rate: assumptions.value.withholdingTaxRate,
          brokerage_rate: assumptions.value.brokerageRate,
          min_brokerage_kes: assumptions.value.minBrokerageKes,
          include_periods: false,
        }),
      );
    } catch (err) {
      const info = describeDripError(err);
      if (info.status === 401) {
        setPortfolioError("Your session has expired. Please log in again.");
        await handleUnauthorized();
      } else {
        setPortfolio(null);
        setPortfolioError(info.message);
      }
    } finally {
      setPortfolioLoading(false);
    }
  }

  const estInitialValue =
    (parseNumberInput(sharesHeld) ?? 0) * (parseNumberInput(price) ?? 0);
  const estGrossYield =
    (parseNumberInput(price) ?? 0) > 0
      ? (((parseNumberInput(dividend) ?? 0) / (parseNumberInput(price) ?? 1)) *
          100)
      : 0;

  return (
    <ScreenScroll includeTopInset>
      <HeroCard
        eyebrow="NSE dividend compounding"
        title="DRIP simulator"
        subtitle="Project dividend reinvestment net of Kenyan tax and brokerage."
        icon={<Calculator color={colors.gold} size={22} />}
      >
        <View style={styles.heroSummaryRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.heroMetricLabel}>Starting stake</Text>
            <Text style={styles.heroMetricValue}>
              {estInitialValue > 0 ? currency.format(estInitialValue) : "—"}
            </Text>
          </View>
          <View style={styles.heroDivider} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.heroMetricLabel}>Headline yield</Text>
            <Text style={[styles.heroMetricValue, { color: colors.gold }]}>
              {estGrossYield > 0 ? `${percent.format(estGrossYield)}%` : "—"}
            </Text>
          </View>
          <View style={styles.heroDivider} />
          <View style={{ flex: 0.9, gap: 2 }}>
            <Text style={styles.heroMetricLabel}>Horizon</Text>
            <Text style={styles.heroMetricValue}>{years} yrs</Text>
          </View>
        </View>
      </HeroCard>

      {/* One-Tap Quick Scenarios */}
      <View style={{ gap: 8 }}>
        <Text style={styles.stripTitle}>Quick NSE scenarios</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10, paddingRight: 8 }}
        >
          {SCENARIO_PRESETS.map((preset) => (
            <Pressable
              key={preset.id}
              onPress={() => applyPreset(preset)}
              style={({ pressed }) => [
                styles.scenarioCard,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={styles.scenarioTitle}>{preset.label}</Text>
              <Text style={styles.scenarioSub}>{preset.subtitle}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Position & Valuation */}
      <SurfaceCard>
        <SectionHeader title="Position & payout" />

        <View style={styles.fieldRow}>
          <View style={[styles.field, { flex: 1.1 }]}>
            <Text style={styles.label}>Ticker (optional)</Text>
            <View style={styles.inputRow}>
              <TextInput
                value={ticker}
                onChangeText={handleTickerChange}
                placeholder="SCOM"
                placeholderTextColor={colors.muted}
                autoCapitalize="characters"
                autoCorrect={false}
                style={[styles.input, styles.inputGrow]}
              />
              {quoteLoading ? (
                <ActivityIndicator color={colors.green} />
              ) : null}
            </View>
          </View>

          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>Shares held</Text>
            <TextInput
              value={sharesHeld}
              onChangeText={setSharesHeld}
              keyboardType="number-pad"
              placeholder="1000"
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
          </View>
        </View>

        {quoteName ? (
          <Text style={styles.hintStrong}>Loaded quote: {quoteName}</Text>
        ) : quoteError ? (
          <Text style={styles.hintError}>{quoteError}</Text>
        ) : null}

        <View style={styles.fieldRow}>
          <View style={[styles.field, styles.fieldHalf]}>
            <Text style={styles.label}>Share price (KES)</Text>
            <TextInput
              value={price}
              onChangeText={setPrice}
              keyboardType="decimal-pad"
              placeholder="20.00"
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
          </View>
          <View style={[styles.field, styles.fieldHalf]}>
            <Text style={styles.label}>Annual DPS (KES)</Text>
            <TextInput
              value={dividend}
              onChangeText={setDividend}
              keyboardType="decimal-pad"
              placeholder="1.50"
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
          </View>
        </View>

        {tickerAnnouncements.length > 0 ? (
          <View style={styles.announcementBox}>
            <Text style={styles.hintStrong}>Recent notices for {ticker}</Text>
            {tickerAnnouncements.map((item) => (
              <Text
                key={`${item.ticker}-${item.date}-${item.event_type}`}
                style={styles.hint}
              >
                {currency.format(item.amount_kes)} · {item.event_type} ·{" "}
                {new Date(item.date).toLocaleDateString("en-KE")}
              </Text>
            ))}
          </View>
        ) : null}
      </SurfaceCard>

      {/* Horizon */}
      <SurfaceCard>
        <SectionHeader title="Horizon" />

        <View style={styles.field}>
          <View style={styles.stepperRow}>
            <Pressable
              style={styles.stepperButton}
              onPress={() => applyYears(years - 1)}
              disabled={years <= DRIP_LIMITS.minYears}
            >
              <Text style={styles.stepperButtonText}>−</Text>
            </Pressable>
            <TextInput
              value={yearsText}
              onChangeText={handleYearsText}
              onBlur={() => applyYears(parseNumberInput(yearsText) ?? years)}
              keyboardType="number-pad"
              style={[styles.input, styles.stepperInput]}
            />
            <Pressable
              style={styles.stepperButton}
              onPress={() => applyYears(years + 1)}
              disabled={years >= DRIP_LIMITS.maxYears}
            >
              <Text style={styles.stepperButtonText}>+</Text>
            </Pressable>
          </View>

          <View style={styles.chipRow}>
            {YEAR_PRESETS.map((preset) => {
              const active = years === preset;
              return (
                <Pressable
                  key={preset}
                  onPress={() => applyYears(preset)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {preset} {preset === 1 ? "yr" : "yrs"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Dividend distributions per year</Text>
          <View style={styles.segment}>
            {PAYMENT_OPTIONS.map((option) => {
              const active = payments === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => setPayments(option.value)}
                  style={[styles.segmentItem, active && styles.segmentActive]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      active && styles.segmentTextActive,
                    ]}
                  >
                    {option.value}× {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </SurfaceCard>

      {/* Kenyan Tax & Brokerage Assumptions */}
      <SurfaceCard>
        <Pressable
          style={styles.sectionToggle}
          onPress={() => setShowAssumptions((value) => !value)}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <SlidersHorizontal color={colors.green} size={18} />
            <Text style={styles.sectionTitle}>Tax, fees &amp; growth rules</Text>
          </View>
          {showAssumptions ? (
            <ChevronUp color={colors.slate} size={20} />
          ) : (
            <ChevronDown color={colors.slate} size={20} />
          )}
        </Pressable>

        <View style={styles.assumptionPills}>
          <View style={styles.assumptionBadge}>
            <Text style={styles.assumptionBadgeText}>
              {isResident ? "5% Resident WHT" : "15% Non-resident WHT"}
            </Text>
          </View>
          <View style={styles.assumptionBadge}>
            <Text style={styles.assumptionBadgeText}>
              {percent.format(parseNumberInput(brokerage) ?? 2.12)}% fee (min KES{" "}
              {wholeKes.format(parseNumberInput(minBrokerage) ?? 100)})
            </Text>
          </View>
          <View style={styles.assumptionBadge}>
            <Text style={styles.assumptionBadgeText}>
              {parseNumberInput(priceGrowth) ?? 0}% price /{" "}
              {parseNumberInput(dividendGrowth) ?? 0}% DPS growth
            </Text>
          </View>
        </View>

        {showAssumptions ? (
          <View style={{ gap: 14, paddingTop: 4 }}>
            <View style={styles.field}>
              <Text style={styles.label}>Withholding tax residency</Text>
              <View style={styles.segment}>
                <Pressable
                  onPress={() => setIsResident(true)}
                  style={[styles.segmentItem, isResident && styles.segmentActive]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      isResident && styles.segmentTextActive,
                    ]}
                  >
                    Resident (5%)
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setIsResident(false)}
                  style={[
                    styles.segmentItem,
                    !isResident && styles.segmentActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      !isResident && styles.segmentTextActive,
                    ]}
                  >
                    Non-resident (15%)
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.fieldRow}>
              <View style={[styles.field, styles.fieldHalf]}>
                <Text style={styles.label}>Brokerage (% per buy)</Text>
                <TextInput
                  value={brokerage}
                  onChangeText={setBrokerage}
                  keyboardType="decimal-pad"
                  placeholder="2.12"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>
              <View style={[styles.field, styles.fieldHalf]}>
                <Text style={styles.label}>Fee floor (KES)</Text>
                <TextInput
                  value={minBrokerage}
                  onChangeText={setMinBrokerage}
                  keyboardType="decimal-pad"
                  placeholder="100"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.fieldRow}>
              <View style={[styles.field, styles.fieldHalf]}>
                <Text style={styles.label}>Price growth (% / yr)</Text>
                <TextInput
                  value={priceGrowth}
                  onChangeText={setPriceGrowth}
                  keyboardType="numbers-and-punctuation"
                  placeholder="0"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>
              <View style={[styles.field, styles.fieldHalf]}>
                <Text style={styles.label}>Dividend growth (% / yr)</Text>
                <TextInput
                  value={dividendGrowth}
                  onChangeText={setDividendGrowth}
                  keyboardType="numbers-and-punctuation"
                  placeholder="0"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={styles.switchTitle}>Carry leftover cash</Text>
                <Text style={styles.hint}>
                  Roll uninvested shillings forward to the next payout.
                </Text>
              </View>
              <Switch
                value={reinvestLeftover}
                onValueChange={setReinvestLeftover}
                trackColor={{ true: colors.green, false: colors.line }}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={styles.switchTitle}>
                  Hypothetical fractional shares
                </Text>
                <Text style={styles.hint}>
                  NSE trades whole shares only; toggle on to compare friction.
                </Text>
              </View>
              <Switch
                value={allowFractional}
                onValueChange={setAllowFractional}
                trackColor={{ true: colors.green, false: colors.line }}
              />
            </View>
          </View>
        ) : null}
      </SurfaceCard>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText} selectable>
            {error}
          </Text>
        </View>
      ) : null}

      <Pressable
        style={({ pressed }) => [
          styles.primaryButton,
          isSubmitting && styles.buttonDisabled,
          pressed && { opacity: 0.88 },
        ]}
        onPress={handleSimulate}
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Calculator color="#FFFFFF" size={18} />
            <Text style={styles.primaryButtonText}>Run DRIP projection</Text>
          </>
        )}
      </Pressable>

      {result ? <SimulationResults result={result} /> : null}

      {/* Whole-portfolio projection */}
      <SurfaceCard>
        <SectionHeader
          title="Portfolio projection"
          icon={<WalletCards color={colors.green} size={19} />}
        />
        {portfolioError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText} selectable>
              {portfolioError}
            </Text>
          </View>
        ) : null}
        <Pressable
          style={({ pressed }) => [
            styles.secondaryButton,
            portfolioLoading && styles.buttonDisabled,
            pressed && { opacity: 0.82 },
          ]}
          onPress={handleProjectPortfolio}
          disabled={portfolioLoading}
        >
          {portfolioLoading ? (
            <ActivityIndicator color={colors.ink} />
          ) : (
            <Text style={styles.secondaryButtonText}>
              {user ? "Project my portfolio" : "Sign in to project portfolio"}
            </Text>
          )}
        </Pressable>
        {portfolio ? <PortfolioResults projection={portfolio} /> : null}
      </SurfaceCard>
    </ScreenScroll>
  );
}

function SimulationResults({ result }: { result: DripSimulation }) {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [showAllRows, setShowAllRows] = useState(false);
  const { inputs, totals, periods } = result;
  const gainPositive = totals.reinvestment_gain >= 0;
  const multiplePayments = inputs.payments_per_year > 1;
  const breakeven = computeBreakEvenLots(
    inputs.price,
    inputs.dividend_per_share_annual,
    inputs.payments_per_year,
    result.assumptions,
  );

  const visiblePeriods =
    showAllRows || periods.length <= 12 ? periods : periods.slice(0, 10);

  return (
    <View style={{ gap: 16 }}>
      {/* Headline Outcome Card */}
      <SurfaceCard
        style={{
          borderColor: gainPositive ? colors.mintBorder : colors.gold,
          borderWidth: 1.5,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <TrendingUp
              color={gainPositive ? colors.green : colors.goldInk}
              size={18}
            />
            <Text style={styles.headlineEyebrow}>
              {inputs.years}-year outcome
            </Text>
          </View>
          <View style={styles.sourcePill}>
            <Text style={styles.sourcePillText}>
              {result.source === "device" ? "On-device engine" : "Server model"}
            </Text>
          </View>
        </View>

        <View style={{ gap: 4 }}>
          <Text style={styles.headlineLabel}>Ending value with DRIP</Text>
          <Text style={styles.headlineValue} selectable>
            {currency.format(totals.ending_value)}
          </Text>
          <Text style={styles.headlineCompare}>
            vs {currency.format(totals.vs_no_reinvest_value)} keeping dividends
            as cash
          </Text>
        </View>

        <View
          style={[
            styles.gainBanner,
            {
              backgroundColor: gainPositive
                ? colors.positiveBg
                : colors.goldSoft,
            },
          ]}
        >
          {!gainPositive ? (
            <AlertTriangle color={colors.goldInk} size={18} />
          ) : null}
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              style={[
                styles.headlineGain,
                { color: gainPositive ? colors.green : colors.goldInk },
              ]}
              selectable
            >
              {signedMoney(totals.reinvestment_gain)} (
              {signedPct(totals.reinvestment_gain_pct)}) from reinvesting
            </Text>
            {!gainPositive ? (
              <Text style={{ color: colors.goldInk, fontSize: 12, fontWeight: "600" }}>
                Brokerage minimum fees outweighed compounding on this lot size.
              </Text>
            ) : null}
          </View>
        </View>

        {/* Interactive SVG Chart */}
        <DripGrowthChart
          inputs={inputs}
          periods={periods}
          totals={totals}
        />

        {/* 2x2 Summary Metrics */}
        <View style={styles.statGrid}>
          <StatTile
            label="Share count"
            value={`${shares.format(totals.initial_shares)} → ${shares.format(totals.shares_end)}`}
            detail={`+${shares.format(totals.shares_bought)} accumulated`}
          />
          <StatTile
            label="Net dividends"
            value={currency.format(totals.total_net_dividends)}
            detail={`${currency.format(totals.total_gross_dividends)} gross`}
          />
          <StatTile
            label="Withholding tax"
            value={currency.format(totals.total_tax_paid)}
            detail={`${percent.format(result.assumptions.withholding_tax_rate * 100)}% KRA WHT`}
          />
          <StatTile
            label="Brokerage paid"
            value={currency.format(totals.total_fees_paid)}
            detail={`${percent.format(result.assumptions.brokerage_rate * 100)}% · min KES ${wholeKes.format(result.assumptions.min_brokerage_kes)}`}
          />
          {breakeven ? (
            <>
              <StatTile
                label="Min lot to compound"
                value={`${wholeKes.format(breakeven.min_shares_to_reinvest)} shares`}
                detail={currency.format(breakeven.min_position_kes)}
              />
              <StatTile
                label="2.12% efficient lot"
                value={`${wholeKes.format(breakeven.efficient_shares_threshold)} shares`}
                detail={currency.format(breakeven.efficient_position_kes)}
              />
            </>
          ) : null}
        </View>

        <Text style={styles.hint}>
          {totals.cash_paid_out > 0
            ? `${currency.format(totals.cash_paid_out)} paid out as cash. `
            : ""}
          {currency.format(totals.cash_carried_end)} leftover cash at end ·
          Ending share price {currency.format(totals.ending_price)}.
        </Text>
      </SurfaceCard>

      {/* Inputs Used */}
      <SurfaceCard>
        <SectionHeader title="Model parameters" />
        <Text style={styles.inputsLine}>
          {inputs.ticker
            ? `${inputs.ticker}${inputs.name ? ` · ${inputs.name}` : ""}`
            : "Custom shilling position"}
        </Text>
        <Text style={styles.hint}>
          Start price {currency.format(inputs.price)} ({inputs.price_source}) ·
          Annual DPS {currency.format(inputs.dividend_per_share_annual)} (
          {inputs.dividend_source}) · Yield{" "}
          {percent.format(inputs.annual_dividend_yield_pct)}% gross /{" "}
          {percent.format(inputs.net_dividend_yield_pct)}% net
        </Text>
      </SurfaceCard>

      {/* Period-by-Period Ledger */}
      <SurfaceCard>
        <SectionHeader
          title="Period-by-period ledger"
          subtitle={`${periods.length} dividend ${periods.length === 1 ? "event" : "events"} modeled`}
        />
        <View style={[styles.tableRow, styles.tableHeader]}>
          <Text style={[styles.tableHead, styles.colYear]}>
            {multiplePayments ? "Yr.P" : "Year"}
          </Text>
          <Text style={[styles.tableHead, styles.colNum]}>Shares</Text>
          <Text style={[styles.tableHead, styles.colNum]}>Net div</Text>
          <Text style={[styles.tableHead, styles.colFees]}>Fees</Text>
          <Text style={[styles.tableHead, styles.colValue]}>Value</Text>
        </View>
        {visiblePeriods.map((period, idx) => (
          <View
            key={period.period}
            style={[
              styles.tableRow,
              idx % 2 === 1 && { backgroundColor: colors.field },
            ]}
          >
            <Text style={[styles.tableCell, styles.colYear]}>
              {multiplePayments
                ? `${period.year}.${period.payment_in_year}`
                : String(period.year)}
            </Text>
            <Text style={[styles.tableCell, styles.colNum]}>
              {shares.format(period.shares_end)}
            </Text>
            <Text style={[styles.tableCell, styles.colNum]}>
              {wholeKes.format(period.net_dividend)}
            </Text>
            <Text style={[styles.tableCell, styles.colFees]}>
              {wholeKes.format(period.fees)}
            </Text>
            <Text
              style={[
                styles.tableCell,
                styles.tableCellStrong,
                styles.colValue,
              ]}
            >
              {wholeKes.format(period.portfolio_value)}
            </Text>
          </View>
        ))}

        {periods.length > 12 ? (
          <Pressable
            onPress={() => setShowAllRows((prev) => !prev)}
            style={styles.expandRowsBtn}
          >
            <Text style={styles.expandRowsText}>
              {showAllRows
                ? "Collapse to first 10 periods"
                : `Show all ${periods.length} periods`}
            </Text>
          </Pressable>
        ) : null}

        <Text style={styles.hint}>
          All figures in KES. Value equals ending shares × share price plus
          carried cash balance.
        </Text>
      </SurfaceCard>
    </View>
  );
}

function PortfolioResults({
  projection,
}: {
  projection: DripPortfolioProjection;
}) {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { aggregate } = projection;
  const gainPositive = aggregate.reinvestment_gain >= 0;

  return (
    <View style={styles.portfolioResults}>
      <Text style={styles.inputsLine}>
        {projection.portfolio_name} · {aggregate.positions}{" "}
        {aggregate.positions === 1 ? "position" : "positions"} ·{" "}
        {projection.years} {projection.years === 1 ? "year" : "years"}
      </Text>
      <View style={styles.headlineCompact}>
        <Text style={styles.headlineLabel}>Ending value with reinvestment</Text>
        <Text style={styles.headlineValue} selectable>
          {currency.format(aggregate.ending_value)}
        </Text>
        <Text style={styles.headlineCompare}>
          vs {currency.format(aggregate.vs_no_reinvest_value)} without
          reinvesting · from {currency.format(aggregate.initial_value)} today
        </Text>
        <Text
          style={[
            styles.headlineGain,
            { color: gainPositive ? colors.green : colors.red },
          ]}
        >
          {signedMoney(aggregate.reinvestment_gain)}
        </Text>
        <View style={styles.statGrid}>
          <StatTile
            label="Net dividends"
            value={currency.format(aggregate.total_net_dividends)}
          />
          <StatTile
            label="Tax paid"
            value={currency.format(aggregate.total_tax_paid)}
          />
          <StatTile
            label="Fees paid"
            value={currency.format(aggregate.total_fees_paid)}
          />
        </View>
      </View>

      {projection.positions.map((position) => {
        const positive = position.totals.reinvestment_gain >= 0;
        return (
          <View key={position.ticker} style={styles.positionRow}>
            <View style={styles.positionBody}>
              <Text style={styles.positionTicker}>{position.ticker}</Text>
              <Text style={styles.hint} numberOfLines={1}>
                {position.name}
              </Text>
              <Text style={styles.hint}>
                {shares.format(position.totals.initial_shares)} →{" "}
                {shares.format(position.totals.shares_end)} shares
              </Text>
            </View>
            <View style={styles.positionNumbers}>
              <Text style={styles.positionValue}>
                {currency.format(position.totals.ending_value)}
              </Text>
              <Text
                style={[
                  styles.positionGain,
                  { color: positive ? colors.green : colors.red },
                ]}
              >
                {signedMoney(position.totals.reinvestment_gain)}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function StatTile({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.statTile}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} selectable>
        {value}
      </Text>
      {detail ? <Text style={styles.statDetail}>{detail}</Text> : null}
    </View>
  );
}

function createStyles(colors: BrandTheme) {
  return StyleSheet.create({
    engineBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: colors.heroIcon,
      borderWidth: 1,
      borderColor: colors.heroBorder,
    },
    engineBadgeText: {
      color: colors.cream,
      fontSize: 11,
      fontWeight: "800",
    },
    heroSummaryRow: {
      flexDirection: "row",
      gap: 10,
      marginTop: 4,
      padding: 12,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: "rgba(0, 0, 0, 0.20)",
      borderWidth: 1,
      borderColor: colors.heroBorder,
    },
    heroDivider: {
      width: 1,
      backgroundColor: colors.heroBorder,
    },
    heroMetricLabel: {
      color: colors.heroSubtle,
      fontSize: 11,
      fontWeight: "700",
    },
    heroMetricValue: {
      color: colors.cream,
      fontSize: 15,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
    stripTitle: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "800",
      textTransform: "uppercase",
      letterSpacing: 0.6,
    },
    scenarioCard: {
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.line,
      gap: 2,
      boxShadow: colors.shadow,
    },
    scenarioTitle: {
      color: colors.ink,
      fontSize: 14,
      fontWeight: "900",
    },
    scenarioSub: {
      color: colors.slate,
      fontSize: 11,
      fontWeight: "600",
      fontVariant: ["tabular-nums"],
    },
    sectionToggle: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sectionTitle: {
      color: colors.ink,
      fontSize: 18,
      fontWeight: "800",
    },
    assumptionPills: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
    },
    assumptionBadge: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: colors.field,
    },
    assumptionBadgeText: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    field: {
      gap: 7,
    },
    fieldRow: {
      flexDirection: "row",
      gap: 10,
    },
    fieldHalf: {
      flex: 1,
    },
    label: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "800",
    },
    input: {
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 14,
      borderCurve: "continuous",
      paddingHorizontal: 14,
      paddingVertical: 11,
      fontSize: 16,
      fontWeight: "800",
      fontVariant: ["tabular-nums"],
      color: colors.ink,
      backgroundColor: colors.field,
    },
    inputRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    inputGrow: {
      flex: 1,
    },
    hint: {
      color: colors.slate,
      fontSize: 12,
      lineHeight: 18,
      fontWeight: "500",
    },
    hintStrong: {
      color: colors.green,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: "800",
    },
    hintError: {
      color: colors.red,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: "700",
    },
    announcementBox: {
      gap: 4,
      padding: 12,
      borderRadius: 14,
      backgroundColor: colors.field,
    },
    stepperRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    stepperButton: {
      width: 48,
      height: 48,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 14,
      borderCurve: "continuous",
      backgroundColor: colors.mint,
    },
    stepperButtonText: {
      color: colors.green,
      fontSize: 22,
      fontWeight: "900",
    },
    stepperInput: {
      flex: 1,
      textAlign: "center",
      fontSize: 18,
    },
    chipRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    chip: {
      flex: 1,
      minWidth: 54,
      minHeight: 34,
      paddingHorizontal: 10,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.field,
    },
    chipActive: {
      backgroundColor: colors.forest,
      borderColor: colors.forest,
    },
    chipText: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "800",
      fontVariant: ["tabular-nums"],
    },
    chipTextActive: {
      color: colors.cream,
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
      paddingHorizontal: 6,
    },
    segmentActive: {
      backgroundColor: colors.green,
    },
    segmentText: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "800",
      textAlign: "center",
    },
    segmentTextActive: {
      color: "#FFFFFF",
    },
    switchRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    switchCopy: {
      flex: 1,
      gap: 2,
    },
    switchTitle: {
      color: colors.ink,
      fontWeight: "800",
    },
    errorBox: {
      padding: 13,
      borderRadius: 14,
      backgroundColor: colors.negativeBg,
    },
    errorText: {
      color: colors.red,
      fontWeight: "800",
    },
    primaryButton: {
      minHeight: 54,
      flexDirection: "row",
      gap: 9,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 18,
      borderCurve: "continuous",
      backgroundColor: colors.green,
      boxShadow: colors.shadow,
    },
    primaryButtonText: {
      color: "#FFFFFF",
      fontSize: 16,
      fontWeight: "900",
    },
    secondaryButton: {
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 14,
      borderCurve: "continuous",
      backgroundColor: colors.mint,
      borderWidth: 1,
      borderColor: colors.mintBorder,
    },
    secondaryButtonText: {
      color: colors.green,
      fontWeight: "900",
    },
    buttonDisabled: {
      opacity: 0.65,
    },
    headlineCompact: {
      gap: 6,
      padding: 14,
      borderRadius: 16,
      backgroundColor: colors.mint,
    },
    headlineEyebrow: {
      color: colors.green,
      fontSize: 12,
      fontWeight: "900",
      textTransform: "uppercase",
      letterSpacing: 0.6,
    },
    sourcePill: {
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: colors.field,
    },
    sourcePillText: {
      color: colors.slate,
      fontSize: 11,
      fontWeight: "700",
    },
    headlineLabel: {
      color: colors.slate,
      fontSize: 13,
      fontWeight: "700",
    },
    headlineValue: {
      color: colors.ink,
      fontSize: 32,
      lineHeight: 38,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
    headlineCompare: {
      color: colors.slate,
      fontSize: 13,
      fontWeight: "600",
      fontVariant: ["tabular-nums"],
    },
    gainBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 12,
      borderRadius: 14,
      borderCurve: "continuous",
    },
    headlineGain: {
      fontSize: 15,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
    statGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    statTile: {
      flexGrow: 1,
      flexBasis: "46%",
      padding: 12,
      gap: 3,
      borderRadius: 14,
      borderCurve: "continuous",
      backgroundColor: colors.field,
    },
    statLabel: {
      color: colors.slate,
      fontSize: 11,
      fontWeight: "800",
      textTransform: "uppercase",
      letterSpacing: 0.3,
    },
    statValue: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
    statDetail: {
      color: colors.slate,
      fontSize: 11,
      fontWeight: "600",
    },
    inputsLine: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: "900",
    },
    tableRow: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 36,
      paddingVertical: 7,
      paddingHorizontal: 6,
      borderRadius: 8,
    },
    tableHeader: {
      borderBottomWidth: 1.5,
      borderBottomColor: colors.line,
      borderRadius: 0,
    },
    tableHead: {
      color: colors.slate,
      fontSize: 11,
      fontWeight: "900",
      textTransform: "uppercase",
    },
    tableCell: {
      color: colors.ink,
      fontSize: 13,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    tableCellStrong: {
      fontWeight: "900",
    },
    colYear: {
      flex: 0.8,
    },
    colNum: {
      flex: 1.2,
      textAlign: "right",
    },
    colFees: {
      flex: 0.9,
      textAlign: "right",
    },
    colValue: {
      flex: 1.4,
      textAlign: "right",
    },
    expandRowsBtn: {
      alignSelf: "center",
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: colors.mint,
    },
    expandRowsText: {
      color: colors.green,
      fontSize: 13,
      fontWeight: "800",
    },
    portfolioResults: {
      gap: 10,
    },
    positionRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    positionBody: {
      flex: 1,
      gap: 2,
    },
    positionTicker: {
      color: colors.ink,
      fontSize: 16,
      fontWeight: "900",
    },
    positionNumbers: {
      alignItems: "flex-end",
      gap: 2,
    },
    positionValue: {
      color: colors.ink,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
    positionGain: {
      fontSize: 12,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
  });
}
