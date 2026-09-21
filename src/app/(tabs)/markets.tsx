import { currency, formatCompact, type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { Quote, fetchQuotes } from "@/services/market";
import { Link } from "expo-router";
import type { Href } from "expo-router";
import {
  ArrowDownRight,
  ArrowUpRight,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const filters = ["All", "Gainers", "Losers"] as const;
type Filter = (typeof filters)[number];

export default function Markets() {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [search, setSearch] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<Filter>("All");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadQuotes() {
    setIsLoading(true);
    setError(null);
    try {
      setQuotes(await fetchQuotes());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load markets");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let isMounted = true;

    fetchQuotes()
      .then((nextQuotes) => {
        if (isMounted) {
          setQuotes(nextQuotes);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Unable to load markets");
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

  const filteredQuotes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return quotes.filter((quote) => {
      const matchesSearch =
        !query ||
        quote.ticker.toLowerCase().includes(query) ||
        quote.name.toLowerCase().includes(query) ||
        quote.sector?.toLowerCase().includes(query);

      if (!matchesSearch) {
        return false;
      }

      if (selectedFilter === "Gainers") {
        return quote.changePct > 0;
      }
      if (selectedFilter === "Losers") {
        return quote.changePct < 0;
      }
      return true;
    });
  }, [quotes, search, selectedFilter]);

  return (
    <View style={styles.screen}>
      <FlatList
        data={filteredQuotes}
        keyExtractor={(item) => item.ticker}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.headerStack}>
            <View style={styles.titleRow}>
              <View>
                <Text style={styles.eyebrow}>Nairobi Securities Exchange</Text>
                <Text style={styles.title}>Markets</Text>
                <Text style={styles.disclaimer}>
                  The NSE feed carries no last-traded price, so these are the
                  day&apos;s opening levels against the previous close.
                </Text>
              </View>
              <Pressable style={styles.refreshButton} onPress={loadQuotes}>
                <RefreshCw color={colors.ink} size={20} />
              </Pressable>
            </View>

            <View style={styles.searchBox}>
              <Search color={colors.slate} size={19} />
              <TextInput
                placeholder="Search ticker, company, or sector"
                value={search}
                onChangeText={setSearch}
                style={styles.searchInput}
                autoCapitalize="characters"
              />
            </View>

            <View style={styles.filterRow}>
              <View style={styles.filterIcon}>
                <SlidersHorizontal color={colors.green} size={18} />
              </View>
              {filters.map((filter) => {
                const isSelected = selectedFilter === filter;
                return (
                  <Pressable
                    key={filter}
                    onPress={() => setSelectedFilter(filter)}
                    style={[styles.filterPill, isSelected && styles.filterPillActive]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        isSelected && styles.filterTextActive,
                      ]}
                    >
                      {filter}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {isLoading ? (
              <ActivityIndicator color={colors.green} />
            ) : (
              <>
                <Text style={styles.emptyTitle}>
                  {error ? "Market data is unavailable" : "No stocks found"}
                </Text>
                <Text style={styles.emptyCopy} selectable>
                  {error ?? "Try a different search or filter."}
                </Text>
              </>
            )}
          </View>
        }
        renderItem={({ item }) => <MarketRow quote={item} />}
      />
    </View>
  );
}

function MarketRow({ quote }: { quote: Quote }) {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const positive = quote.changePct >= 0;

  return (
    <Link
      href={`/stock/${quote.ticker}` as Href}
      asChild
    >
      <Pressable style={styles.row}>
        <View style={styles.symbol}>
          <Text style={styles.symbolText}>{quote.ticker.slice(0, 2)}</Text>
        </View>
        <View style={styles.rowBody}>
          <View style={{ flex: 1 }}>
            <Text style={styles.ticker}>{quote.ticker}</Text>
            <Text style={styles.name} numberOfLines={1}>
              {quote.name}
            </Text>
            <Text style={styles.sector} numberOfLines={1}>
              {quote.sector ?? "NSE listed equity"}
            </Text>
          </View>
          <View style={styles.priceBlock}>
            <Text style={styles.price}>{currency.format(quote.price)}</Text>
            <View
              style={[
                styles.changePill,
                positive ? styles.positivePill : styles.negativePill,
              ]}
            >
              {positive ? (
                <ArrowUpRight color={colors.green} size={14} />
              ) : (
                <ArrowDownRight color={colors.red} size={14} />
              )}
              <Text style={[styles.changeText, !positive && styles.negativeText]}>
                {positive ? "+" : ""}
                {quote.changePct.toFixed(2)}%
              </Text>
            </View>
            <Text style={styles.volume}>Vol {formatCompact(quote.volume)}</Text>
          </View>
        </View>
      </Pressable>
    </Link>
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
    gap: 10,
    paddingBottom: 32,
  },
  headerStack: {
    gap: 14,
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  eyebrow: {
    color: colors.green,
    fontWeight: "900",
    fontSize: 12,
    textTransform: "uppercase",
  },
  disclaimer: {
    color: colors.slate,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
    marginTop: 4,
    maxWidth: 260,
  },
  title: {
    color: colors.ink,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: "900",
    letterSpacing: 0,
  },
  refreshButton: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBox: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    color: colors.ink,
    fontSize: 16,
    fontWeight: "700",
  },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  filterIcon: {
    width: 36,
    height: 36,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.mint,
  },
  filterPill: {
    minHeight: 36,
    borderRadius: 999,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  filterPillActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  filterText: {
    color: colors.slate,
    fontWeight: "800",
  },
  filterTextActive: {
    color: colors.cream,
  },
  emptyState: {
    minHeight: 240,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 20,
    padding: 24,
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
    fontWeight: "600",
  },
  row: {
    flexDirection: "row",
    gap: 12,
    minHeight: 104,
    padding: 14,
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
  },
  symbol: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.mint,
  },
  symbolText: {
    color: colors.green,
    fontWeight: "900",
  },
  rowBody: {
    flex: 1,
    flexDirection: "row",
    gap: 10,
  },
  ticker: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "900",
  },
  name: {
    color: colors.slate,
    fontWeight: "700",
    marginTop: 3,
  },
  sector: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 8,
  },
  priceBlock: {
    alignItems: "flex-end",
    gap: 5,
  },
  price: {
    color: colors.ink,
    fontWeight: "900",
  },
  changePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  positivePill: {
    backgroundColor: colors.positiveBg,
  },
  negativePill: {
    backgroundColor: colors.negativeBg,
  },
  changeText: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "900",
  },
  negativeText: {
    color: colors.red,
  },
  volume: {
    color: colors.slate,
    fontSize: 11,
    fontWeight: "800",
  },
  });
}
