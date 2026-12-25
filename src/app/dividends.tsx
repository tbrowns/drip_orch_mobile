import {
  HeroCard,
  ScreenScroll,
  SectionHeader,
  SurfaceCard,
  TickerBadge,
} from "@/components/ui";
import { currency, formatCompact, type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import {
  Announcement,
  fetchDividendHistory,
  fetchUpcomingDividends,
} from "@/services/market";
import { router } from "expo-router";
import {
  Calculator,
  CalendarDays,
  History,
  Info,
  ReceiptText,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

export default function DividendsScreen() {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [dividends, setDividends] = useState<Announcement[]>([]);
  const [history, setHistory] = useState<Announcement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDividends = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);
    try {
      const [upcoming, past] = await Promise.all([
        fetchUpcomingDividends(),
        fetchDividendHistory(),
      ]);
      setDividends(upcoming);
      setHistory(past);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load dividends");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    Promise.all([fetchUpcomingDividends(), fetchDividendHistory()])
      .then(([upcoming, past]) => {
        if (isMounted) {
          setDividends(upcoming);
          setHistory(past);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(
            err instanceof Error ? err.message : "Unable to load dividends",
          );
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
  }, []);

  return (
    <ScreenScroll
      refreshing={isRefreshing}
      onRefresh={() => loadDividends(true)}
    >
      <HeroCard
        eyebrow="Corporate actions · NSE"
        title="Dividends"
        subtitle="Upcoming book closures and recent NSE cash distributions."
        icon={<ReceiptText color={colors.gold} size={22} />}
        badge={
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>
              {dividends.length} upcoming
            </Text>
          </View>
        }
      />

      {isLoading ? (
        <SurfaceCard style={styles.emptyState}>
          <ActivityIndicator color={colors.green} size="large" />
        </SurfaceCard>
      ) : error ? (
        <SurfaceCard style={styles.emptyState}>
          <Text style={styles.errorText} selectable>
            {error}
          </Text>
          <Pressable
            onPress={() => loadDividends(false)}
            style={styles.ctaButton}
          >
            <Text style={styles.ctaButtonText}>Retry</Text>
          </Pressable>
        </SurfaceCard>
      ) : dividends.length === 0 ? (
        <SurfaceCard style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <CalendarDays color={colors.green} size={24} />
          </View>
          <Text style={styles.emptyTitle}>No upcoming dividends</Text>
          <Text style={styles.emptyCopy}>
            Announcements appear here as NSE boards declare payouts.
          </Text>
          <Pressable
            onPress={() => router.push("/simulate")}
            style={styles.ctaButton}
          >
            <Calculator color="#FFFFFF" size={16} />
            <Text style={styles.ctaButtonText}>Simulate DRIP</Text>
          </Pressable>
        </SurfaceCard>
      ) : (
        dividends.map((dividend, idx) => (
          <DividendCard
            key={`up-${dividend.ticker}-${dividend.date}-${idx}`}
            dividend={dividend}
          />
        ))
      )}

      {history.length > 0 ? (
        <SurfaceCard>
          <SectionHeader
            title="Recent dividend history"
            icon={<History color={colors.green} size={18} />}
          />
          <View style={{ gap: 10 }}>
            {history.slice(0, 15).map((item, idx) => (
              <View
                key={`hist-${item.ticker}-${item.date}-${idx}`}
                style={styles.historyRow}
              >
                <TickerBadge ticker={item.ticker} size={40} />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.cardTopRow}>
                    <Text style={styles.ticker}>{item.ticker}</Text>
                    <View style={styles.eventPill}>
                      <Text style={styles.eventPillText}>
                        {item.event_type}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.company} numberOfLines={1}>
                    {item.company} ·{" "}
                    {item.date
                      ? new Date(item.date).toLocaleDateString("en-KE")
                      : ""}
                  </Text>
                </View>
                <Text style={styles.amount} selectable>
                  {item.amount_kes > 0
                    ? currency.format(item.amount_kes)
                    : String(item.dividend_type ?? "—")}
                </Text>
              </View>
            ))}
          </View>
        </SurfaceCard>
      ) : null}

      <SurfaceCard>
        <SectionHeader
          title="Kenyan dividend rules"
          icon={<Info color={colors.green} size={18} />}
        />
        <View style={styles.ruleGrid}>
          <View style={styles.ruleBox}>
            <Text style={styles.ruleValue}>5% WHT</Text>
            <Text style={styles.ruleLabel}>East African residents</Text>
          </View>
          <View style={styles.ruleBox}>
            <Text style={styles.ruleValue}>15% WHT</Text>
            <Text style={styles.ruleLabel}>Non-residents (final tax)</Text>
          </View>
        </View>
      </SurfaceCard>
    </ScreenScroll>
  );
}

function DividendCard({ dividend }: { dividend: Announcement }) {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SurfaceCard style={styles.card}>
      <TickerBadge ticker={dividend.ticker} size={46} />
      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.cardTopRow}>
          <Text style={styles.ticker}>{dividend.ticker}</Text>
          <View style={styles.eventPill}>
            <Text style={styles.eventPillText}>{dividend.event_type}</Text>
          </View>
        </View>
        <Text style={styles.company}>{dividend.company}</Text>
        {dividend.description ? (
          <Text style={styles.description} selectable>
            {dividend.description}
          </Text>
        ) : null}
        <Text style={styles.date}>
          {new Date(dividend.date).toLocaleDateString("en-KE", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </Text>
      </View>
      <Text style={styles.amount} selectable>
        {dividend.amount_kes
          ? currency.format(dividend.amount_kes)
          : formatCompact(Number(dividend.dividend_type) || null)}
      </Text>
    </SurfaceCard>
  );
}

function createStyles(colors: BrandTheme) {
  return StyleSheet.create({
    countBadge: {
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: colors.heroIcon,
      borderWidth: 1,
      borderColor: colors.heroBorder,
    },
    countBadgeText: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
      fontVariant: ["tabular-nums"],
    },
    emptyState: {
      minHeight: 190,
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      padding: 24,
    },
    emptyIcon: {
      width: 48,
      height: 48,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.mint,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyTitle: {
      color: colors.ink,
      fontSize: 17,
      fontWeight: "900",
      textAlign: "center",
    },
    emptyCopy: {
      color: colors.slate,
      textAlign: "center",
      fontWeight: "500",
      lineHeight: 19,
      maxWidth: 320,
    },
    errorText: {
      color: colors.red,
      fontWeight: "800",
      textAlign: "center",
    },
    ctaButton: {
      marginTop: 4,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 999,
      backgroundColor: colors.green,
    },
    ctaButtonText: {
      color: "#FFFFFF",
      fontSize: 14,
      fontWeight: "800",
    },
    card: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 13,
      padding: 16,
    },
    historyRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 12,
      borderRadius: 14,
      borderCurve: "continuous",
      backgroundColor: colors.field,
    },
    cardTopRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    ticker: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: "900",
    },
    eventPill: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: colors.mint,
    },
    eventPillText: {
      color: colors.green,
      fontSize: 10,
      fontWeight: "800",
      textTransform: "uppercase",
    },
    company: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "600",
    },
    description: {
      color: colors.ink,
      marginTop: 3,
      lineHeight: 18,
      fontSize: 13,
      fontWeight: "500",
    },
    date: {
      color: colors.green,
      marginTop: 3,
      fontSize: 12,
      fontWeight: "800",
    },
    amount: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
    ruleGrid: {
      flexDirection: "row",
      gap: 10,
    },
    ruleBox: {
      flex: 1,
      padding: 13,
      borderRadius: 14,
      borderCurve: "continuous",
      backgroundColor: colors.field,
      gap: 3,
    },
    ruleValue: {
      color: colors.ink,
      fontSize: 17,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
    ruleLabel: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "600",
    },
  });
}
