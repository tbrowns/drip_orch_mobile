import { currency, type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import {
  DEFAULT_ASSUMPTIONS,
  DRIP_LIMITS,
  NON_RESIDENT_WHT_RATE,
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
import { router } from "expo-router";
import {
  Calculator,
  ChevronDown,
  ChevronUp,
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

  // Position
  const [ticker, setTicker] = useState("");
  const [sharesHeld, setSharesHeld] = useState("1000");
  const [price, setPrice] = useState("");
  const [dividend, setDividend] = useState("");
  const [quoteName, setQuoteName] = useState<string | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  // Horizon
  const [years, setYears] = useState<number>(DRIP_LIMITS.defaultYears);
  const [yearsText, setYearsText] = useState(String(DRIP_LIMITS.defaultYears));
  const [payments, setPayments] = useState<PaymentsPerYear>(1);

  // Assumptions (percent inputs are human-friendly: "2.12" means 0.0212)
  const [showAssumptions, setShowAssumptions] = useState(false);
  const [priceGrowth, setPriceGrowth] = useState("0");
  const [dividendGrowth, setDividendGrowth] = useState("0");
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

  // Upcoming dividend notices are only a hint; the backend resolves the DPS itself.
  useEffect(() => {
    let cancelled = false;
    fetchUpcomingDividends()
      .then((items) => {
        if (!cancelled) {
          setAnnouncements(items);
        }
      })
      .catch(() => {
        // Hint only; ignore failures.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Prefill the price from /detailed-quotes/{ticker} once the user stops typing.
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

  // No login gate: /drip/simulate is not deployed, so this falls through to the
  // on-device engine, which needs no token. Signing in only adds the backend path.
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

  return (
    <ScrollView
      style={styles.screen}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <Calculator color={colors.gold} size={30} />
        </View>
        <Text style={styles.eyebrow}>Dividend reinvestment</Text>
        <Text style={styles.title}>DRIP simulator</Text>
        <Text style={styles.heroCopy}>
          See how reinvesting NSE dividends compounds a position after
          withholding tax and brokerage, versus simply collecting the cash.
        </Text>
      </View>

      {!user ? (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Simulations run on your Mavuno account. Fill in the form, then log
            in to run it.
          </Text>
          <Pressable
            style={styles.noticeButton}
            onPress={() => router.push("/login")}
          >
            <Text style={styles.noticeButtonText}>Login</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Position */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Position</Text>

        <View style={styles.field}>
          <Text style={styles.label}>Ticker (optional)</Text>
          <View style={styles.inputRow}>
            <TextInput
              value={ticker}
              onChangeText={handleTickerChange}
              placeholder="SCOM"
              placeholderTextColor="#8A9892"
              autoCapitalize="characters"
              autoCorrect={false}
              style={[styles.input, styles.inputGrow]}
            />
            {quoteLoading ? (
              <ActivityIndicator color={colors.green} />
            ) : null}
          </View>
          {quoteName ? (
            <Text style={styles.hintStrong}>{quoteName}</Text>
          ) : quoteError ? (
            <Text style={styles.hintError}>{quoteError}</Text>
          ) : (
            <Text style={styles.hint}>
              With a ticker the server uses its stored NSE price and dividend
              record. Leave blank to enter both values yourself.
            </Text>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Shares held</Text>
          <TextInput
            value={sharesHeld}
            onChangeText={setSharesHeld}
            keyboardType="number-pad"
            placeholder="1000"
            placeholderTextColor="#8A9892"
            style={styles.input}
          />
        </View>
      </View>

      {/* Price and dividend */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Price and dividend</Text>

        <View style={styles.fieldRow}>
          <View style={[styles.field, styles.fieldHalf]}>
            <Text style={styles.label}>Price (KES)</Text>
            <TextInput
              value={price}
              onChangeText={setPrice}
              keyboardType="decimal-pad"
              placeholder={ticker ? "From quote" : "20.00"}
              placeholderTextColor="#8A9892"
              style={styles.input}
            />
          </View>
          <View style={[styles.field, styles.fieldHalf]}>
            <Text style={styles.label}>Dividend / share (KES, yearly)</Text>
            <TextInput
              value={dividend}
              onChangeText={setDividend}
              keyboardType="decimal-pad"
              placeholder={ticker ? "From server" : "1.50"}
              placeholderTextColor="#8A9892"
              style={styles.input}
            />
          </View>
        </View>
        <Text style={styles.hint}>
          {ticker
            ? "Price is prefilled from the latest NSE quote. The dividend lookup is not deployed yet, so enter the gross annual dividend per share yourself."
            : "Gross annual dividend per share, before withholding tax."}
        </Text>
        {tickerAnnouncements.length > 0 ? (
          <View style={styles.announcementBox}>
            <Text style={styles.hintStrong}>Recent notices for {ticker}</Text>
            {tickerAnnouncements.map((item) => (
              <Text
                key={`${item.ticker}-${item.date}-${item.event_type}`}
                style={styles.hint}
              >
                {currency.format(item.amount_kes)} · {item.event_type} ·{" "}
                {new Date(item.date).toLocaleDateString()}
              </Text>
            ))}
          </View>
        ) : null}
      </View>

      {/* Horizon */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Horizon</Text>

        <View style={styles.field}>
          <Text style={styles.label}>Years (1–40)</Text>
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
                    {preset}y
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Payments per year</Text>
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
      </View>

      {/* Assumptions */}
      <View style={styles.section}>
        <Pressable
          style={styles.sectionToggle}
          onPress={() => setShowAssumptions((value) => !value)}
        >
          <Text style={styles.sectionTitle}>Assumptions</Text>
          {showAssumptions ? (
            <ChevronUp color={colors.slate} size={20} />
          ) : (
            <ChevronDown color={colors.slate} size={20} />
          )}
        </Pressable>
        <Text style={styles.hint}>
          {isResident ? "5%" : "15%"} withholding tax ·{" "}
          {percent.format(parseNumberInput(brokerage) ?? 2.12)}% brokerage (min
          KES {wholeKes.format(parseNumberInput(minBrokerage) ?? 100)}) ·{" "}
          {reinvestLeftover ? "leftover cash carried" : "leftover paid out"}
        </Text>

        {showAssumptions ? (
          <>
            <View style={styles.field}>
              <Text style={styles.label}>Withholding tax</Text>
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
                    Resident 5%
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
                    Non-resident 15%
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
                  placeholderTextColor="#8A9892"
                  style={styles.input}
                />
              </View>
              <View style={[styles.field, styles.fieldHalf]}>
                <Text style={styles.label}>Minimum brokerage (KES)</Text>
                <TextInput
                  value={minBrokerage}
                  onChangeText={setMinBrokerage}
                  keyboardType="decimal-pad"
                  placeholder="100"
                  placeholderTextColor="#8A9892"
                  style={styles.input}
                />
              </View>
            </View>
            <Text style={styles.hint}>
              2.12% approximates the all-in cost of a small NSE buy (commission,
              VAT, NSE, CMA, CDSC and ICF levies). Set the minimum to 0 to
              disable it.
            </Text>

            <View style={styles.fieldRow}>
              <View style={[styles.field, styles.fieldHalf]}>
                <Text style={styles.label}>Price growth (% / year)</Text>
                <TextInput
                  value={priceGrowth}
                  onChangeText={setPriceGrowth}
                  keyboardType="numbers-and-punctuation"
                  placeholder="0"
                  placeholderTextColor="#8A9892"
                  style={styles.input}
                />
              </View>
              <View style={[styles.field, styles.fieldHalf]}>
                <Text style={styles.label}>Dividend growth (% / year)</Text>
                <TextInput
                  value={dividendGrowth}
                  onChangeText={setDividendGrowth}
                  keyboardType="numbers-and-punctuation"
                  placeholder="0"
                  placeholderTextColor="#8A9892"
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={styles.switchTitle}>Carry leftover cash</Text>
                <Text style={styles.hint}>
                  Off pays out cash that cannot buy a whole share.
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
                <Text style={styles.switchTitle}>Allow fractional shares</Text>
                <Text style={styles.hint}>
                  The NSE trades whole shares only; on is hypothetical.
                </Text>
              </View>
              <Switch
                value={allowFractional}
                onValueChange={setAllowFractional}
                trackColor={{ true: colors.green, false: colors.line }}
              />
            </View>
          </>
        ) : null}
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText} selectable>
            {error}
          </Text>
        </View>
      ) : null}

      <Pressable
        style={[styles.primaryButton, isSubmitting && styles.buttonDisabled]}
        onPress={handleSimulate}
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.primaryButtonText}>Run simulation</Text>
        )}
      </Pressable>

      {result ? <SimulationResults result={result} /> : null}

      {/* Whole-portfolio projection */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <WalletCards color={colors.forest} size={20} />
          <Text style={styles.sectionTitle}>Your portfolio</Text>
        </View>
        <Text style={styles.hint}>
          Project every holding in your first Mavuno portfolio with the horizon
          and assumptions above.
        </Text>
        {portfolioError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText} selectable>
              {portfolioError}
            </Text>
          </View>
        ) : null}
        <Pressable
          style={[
            styles.secondaryButton,
            portfolioLoading && styles.buttonDisabled,
          ]}
          onPress={handleProjectPortfolio}
          disabled={portfolioLoading}
        >
          {portfolioLoading ? (
            <ActivityIndicator color={colors.ink} />
          ) : (
            <Text style={styles.secondaryButtonText}>
              {user ? "Project my portfolio" : "Login to project portfolio"}
            </Text>
          )}
        </Pressable>
        {portfolio ? <PortfolioResults projection={portfolio} /> : null}
      </View>
    </ScrollView>
  );
}

function SimulationResults({ result }: { result: DripSimulation }) {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { inputs, totals, periods } = result;
  const gainPositive = totals.reinvestment_gain >= 0;
  const multiplePayments = inputs.payments_per_year > 1;

  return (
    <>
      <View style={styles.headline}>
        <View style={styles.sectionHeader}>
          <TrendingUp color={colors.green} size={20} />
          <Text style={styles.headlineEyebrow}>
            After {inputs.years} {inputs.years === 1 ? "year" : "years"}
          </Text>
        </View>
        <Text style={styles.headlineLabel}>Ending value with reinvestment</Text>
        <Text style={styles.headlineValue} selectable>
          {currency.format(totals.ending_value)}
        </Text>
        <Text style={styles.headlineCompare}>
          vs {currency.format(totals.vs_no_reinvest_value)} without
          reinvesting
        </Text>
        <Text
          style={[
            styles.headlineGain,
            { color: gainPositive ? colors.green : colors.red },
          ]}
        >
          {signedMoney(totals.reinvestment_gain)} (
          {signedPct(totals.reinvestment_gain_pct)})
        </Text>

        <View style={styles.statGrid}>
          <StatTile
            label="Shares"
            value={`${shares.format(totals.initial_shares)} → ${shares.format(totals.shares_end)}`}
            detail={`+${shares.format(totals.shares_bought)} bought`}
          />
          <StatTile
            label="Net dividends"
            value={currency.format(totals.total_net_dividends)}
            detail={`${currency.format(totals.total_gross_dividends)} gross`}
          />
          <StatTile
            label="Tax paid"
            value={currency.format(totals.total_tax_paid)}
            detail={`${percent.format(result.assumptions.withholding_tax_rate * 100)}% withholding`}
          />
          <StatTile
            label="Fees paid"
            value={currency.format(totals.total_fees_paid)}
            detail={`${percent.format(result.assumptions.brokerage_rate * 100)}% brokerage`}
          />
        </View>

        <Text style={styles.hint}>
          {totals.cash_paid_out > 0
            ? `${currency.format(totals.cash_paid_out)} paid out as cash. `
            : ""}
          {currency.format(totals.cash_carried_end)} uninvested at the end.
          Ending price {currency.format(totals.ending_price)}.
        </Text>

        <Text style={styles.sourceNote}>
          {result.source === "device"
            ? "Computed on this device. The backend's /drip routes are not deployed yet, so the app runs the same model locally."
            : "Computed by the Mavuno backend."}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Inputs used</Text>
        <Text style={styles.inputsLine}>
          {inputs.ticker
            ? `${inputs.ticker}${inputs.name ? ` · ${inputs.name}` : ""}`
            : "Explicit values"}
        </Text>
        <Text style={styles.hint}>
          Price {currency.format(inputs.price)} ({inputs.price_source}) ·
          Dividend {currency.format(inputs.dividend_per_share_annual)} per share
          per year ({inputs.dividend_source}) · Yield{" "}
          {percent.format(inputs.annual_dividend_yield_pct)}% gross,{" "}
          {percent.format(inputs.net_dividend_yield_pct)}% net
          {inputs.quote_scraped_at
            ? ` · Quote ${new Date(inputs.quote_scraped_at).toLocaleDateString()}`
            : ""}
        </Text>
        {inputs.dividend_events_used.length > 0 ? (
          <View style={styles.announcementBox}>
            <Text style={styles.hintStrong}>Dividend events used</Text>
            {inputs.dividend_events_used.map((event) => (
              <Text
                key={`${event.date}-${event.dividend_type}-${event.amount}`}
                style={styles.hint}
              >
                {currency.format(event.amount)} · {event.dividend_type} ·{" "}
                {event.date}
              </Text>
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Period by period</Text>
        <View style={[styles.tableRow, styles.tableHeader]}>
          <Text style={[styles.tableHead, styles.colYear]}>
            {multiplePayments ? "Yr.pay" : "Year"}
          </Text>
          <Text style={[styles.tableHead, styles.colNum]}>Shares</Text>
          <Text style={[styles.tableHead, styles.colNum]}>Net div</Text>
          <Text style={[styles.tableHead, styles.colFees]}>Fees</Text>
          <Text style={[styles.tableHead, styles.colValue]}>Value</Text>
        </View>
        {periods.map((period) => (
          <View key={period.period} style={styles.tableRow}>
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
            <Text style={[styles.tableCell, styles.tableCellStrong, styles.colValue]}>
              {wholeKes.format(period.portfolio_value)}
            </Text>
          </View>
        ))}
        <Text style={styles.hint}>
          Amounts in KES. Shares end is the holding after that payment is
          reinvested; value is shares × price plus carried cash.
        </Text>
      </View>
    </>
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

      {projection.skipped.length > 0 ? (
        <View style={styles.announcementBox}>
          <Text style={styles.hintStrong}>Skipped</Text>
          {projection.skipped.map((item) => (
            <Text key={item.ticker} style={styles.hint}>
              {item.ticker} ({shares.format(item.shares_held)} shares):{" "}
              {item.reason}
            </Text>
          ))}
        </View>
      ) : null}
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
    screen: {
      flex: 1,
      backgroundColor: colors.cloud,
    },
    content: {
      padding: 18,
      gap: 14,
      paddingBottom: 40,
    },
    hero: {
      padding: 22,
      gap: 9,
      borderRadius: 26,
      backgroundColor: colors.forest,
    },
    heroIcon: {
      width: 54,
      height: 54,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 18,
      backgroundColor: colors.heroIcon,
    },
    eyebrow: {
      color: colors.heroSubtle,
      fontSize: 12,
      fontWeight: "900",
      textTransform: "uppercase",
    },
    title: {
      color: colors.cream,
      fontSize: 34,
      lineHeight: 38,
      fontWeight: "900",
    },
    heroCopy: {
      color: colors.heroMuted,
      lineHeight: 21,
      fontWeight: "600",
    },
    notice: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
      borderRadius: 18,
      backgroundColor: colors.guestBg,
    },
    noticeText: {
      flex: 1,
      color: colors.heroMuted,
      fontWeight: "600",
      lineHeight: 19,
    },
    noticeButton: {
      minHeight: 40,
      paddingHorizontal: 16,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 12,
      backgroundColor: colors.gold,
    },
    noticeButtonText: {
      color: "#082B24",
      fontWeight: "900",
    },
    section: {
      padding: 18,
      gap: 12,
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.line,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    sectionToggle: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sectionTitle: {
      color: colors.ink,
      fontSize: 18,
      fontWeight: "900",
    },
    field: {
      gap: 8,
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
      fontWeight: "900",
    },
    input: {
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      fontWeight: "800",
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
      fontSize: 13,
      lineHeight: 18,
      fontWeight: "600",
    },
    sourceNote: {
      color: colors.slate,
      fontSize: 12,
      lineHeight: 17,
      fontWeight: "600",
      fontStyle: "italic",
      marginTop: 8,
    },
    hintStrong: {
      color: colors.ink,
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
    },
    chipRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    chip: {
      minHeight: 34,
      paddingHorizontal: 14,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.card,
    },
    chipActive: {
      backgroundColor: colors.ink,
      borderColor: colors.ink,
    },
    chipText: {
      color: colors.slate,
      fontWeight: "800",
    },
    chipTextActive: {
      color: colors.cream,
    },
    segment: {
      flexDirection: "row",
      gap: 6,
      padding: 4,
      borderRadius: 14,
      backgroundColor: colors.field,
    },
    segmentItem: {
      flex: 1,
      minHeight: 40,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 11,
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
      padding: 12,
      borderRadius: 14,
      backgroundColor: colors.negativeBg,
    },
    errorText: {
      color: colors.red,
      fontWeight: "800",
    },
    primaryButton: {
      minHeight: 54,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
      backgroundColor: colors.green,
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
      backgroundColor: colors.mint,
    },
    secondaryButtonText: {
      color: colors.ink,
      fontWeight: "900",
    },
    buttonDisabled: {
      opacity: 0.65,
    },
    headline: {
      padding: 18,
      gap: 6,
      borderRadius: 20,
      backgroundColor: colors.mint,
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
    },
    headlineLabel: {
      color: colors.slate,
      fontWeight: "800",
    },
    headlineValue: {
      color: colors.ink,
      fontSize: 30,
      lineHeight: 36,
      fontWeight: "900",
    },
    headlineCompare: {
      color: colors.ink,
      fontWeight: "700",
    },
    headlineGain: {
      fontSize: 16,
      fontWeight: "900",
    },
    statGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 8,
    },
    statTile: {
      flexGrow: 1,
      flexBasis: "45%",
      padding: 12,
      gap: 2,
      borderRadius: 14,
      backgroundColor: colors.card,
    },
    statLabel: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "800",
    },
    statValue: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: "900",
    },
    statDetail: {
      color: colors.slate,
      fontSize: 12,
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
      minHeight: 34,
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    tableHeader: {
      borderBottomWidth: 2,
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
    },
    positionGain: {
      fontSize: 12,
      fontWeight: "900",
    },
  });
}
