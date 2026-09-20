import { currency, formatCompact, type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { Announcement, fetchUpcomingDividends } from "@/services/market";
import { CalendarDays, ReceiptText } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

export default function DividendsScreen() {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [dividends, setDividends] = useState<Announcement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    fetchUpcomingDividends()
      .then((items) => {
        if (isMounted) {
          setDividends(items);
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
    <ScrollView
      style={styles.screen}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
    >
      <View style={styles.hero}>
        <ReceiptText color={colors.gold} size={30} />
        <Text style={styles.eyebrow}>Cash events</Text>
        <Text style={styles.title}>Dividends</Text>
        <Text style={styles.copy}>
          Keep an eye on upcoming distributions before shaping your next buy.
        </Text>
      </View>

      {isLoading ? (
        <View style={styles.emptyState}>
          <ActivityIndicator color={colors.green} />
        </View>
      ) : error ? (
        <View style={styles.emptyState}>
          <Text style={styles.errorText} selectable>
            {error}
          </Text>
        </View>
      ) : dividends.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>No dividend notices yet</Text>
          <Text style={styles.emptyCopy}>
            Announcements will appear here when the backend publishes them.
          </Text>
        </View>
      ) : (
        dividends.map((dividend) => (
          <View key={`${dividend.ticker}-${dividend.date}`} style={styles.card}>
            <View style={styles.iconWrap}>
              <CalendarDays color={colors.green} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.ticker}>{dividend.ticker}</Text>
              <Text style={styles.company}>{dividend.company}</Text>
              <Text style={styles.description} selectable>
                {dividend.description}
              </Text>
              <Text style={styles.date}>
                {new Date(dividend.date).toLocaleDateString()} ·{" "}
                {dividend.event_type}
              </Text>
            </View>
            <Text style={styles.amount}>
              {dividend.amount_kes
                ? currency.format(dividend.amount_kes)
                : formatCompact(dividend.dividend_type)}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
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
      gap: 12,
      paddingBottom: 36,
    },
    hero: {
      padding: 22,
      gap: 9,
      borderRadius: 26,
      backgroundColor: colors.forest,
      marginBottom: 4,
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
      letterSpacing: 0,
    },
    copy: {
      color: colors.heroMuted,
      lineHeight: 21,
      fontWeight: "600",
    },
    emptyState: {
      minHeight: 220,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      padding: 24,
      borderRadius: 22,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.line,
    },
    emptyTitle: {
      color: colors.ink,
      fontSize: 18,
      fontWeight: "900",
    },
    emptyCopy: {
      color: colors.slate,
      textAlign: "center",
      fontWeight: "700",
    },
    errorText: {
      color: colors.red,
      fontWeight: "800",
      textAlign: "center",
    },
    card: {
      flexDirection: "row",
      gap: 12,
      padding: 14,
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.line,
    },
    iconWrap: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.mint,
    },
    ticker: {
      color: colors.ink,
      fontSize: 16,
      fontWeight: "900",
    },
    company: {
      color: colors.slate,
      fontWeight: "700",
    },
    description: {
      color: colors.ink,
      marginTop: 7,
      lineHeight: 19,
      fontWeight: "600",
    },
    date: {
      color: colors.green,
      marginTop: 8,
      fontSize: 12,
      fontWeight: "900",
    },
    amount: {
      color: colors.ink,
      fontWeight: "900",
    },
  });
}
