import {
  ChangePill,
  MAX_CONTENT_WIDTH,
  MarketBreadthStrip,
  SurfaceCard,
  TickerBadge,
} from "@/components/ui";
import { currency, formatCompact, type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import {
  Quote,
  fetchQuotes,
  getMemoryCachedQuotes,
  readCachedQuotes,
} from "@/services/market";
import { useWatchlistStore } from "@/store/watchlistStore";
import { Link, type Href } from "expo-router";
import { ArrowUpDown, RefreshCw, Search, Star, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const FILTERS = ["All", "Watchlist", "Gainers", "Losers", "Yielders"] as const;
type Filter = (typeof FILTERS)[number];

const SORTS = [
  { key: "ticker", label: "A–Z" },
  { key: "yield", label: "Top yield" },
  { key: "move", label: "Top move" },
  { key: "turnover", label: "Turnover" },
] as const;
type SortKey = (typeof SORTS)[number]["key"];

export default function Markets() {
  const { colors } = useBrandTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const {
    tickers: watchlistTickers,
    toggle: toggleWatchlist,
    hydrate: hydrateWatchlist,
  } = useWatchlistStore();

  const initialCache = getMemoryCachedQuotes();
  const [quotes, setQuotes] = useState<Quote[]>(initialCache?.quotes ?? []);
  const [cachedAt, setCachedAt] = useState<string | null>(
    initialCache?.cachedAt ?? null,
  );
  const [isSyncingLive, setIsSyncingLive] = useState(!initialCache);
  const [search, setSearch] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<Filter>("All");
  const [selectedSector, setSelectedSector] = useState<string>("All sectors");
  const [sortBy, setSortBy] = useState<SortKey>("ticker");
  const [isLoading, setIsLoading] = useState(!initialCache);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadQuotes = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setIsSyncingLive(true);
    setError(null);
    try {
      setQuotes(await fetchQuotes());
      setCachedAt(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load markets");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
      setIsSyncingLive(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    hydrateWatchlist();

    readCachedQuotes().then((cached) => {
      if (isMounted && cached) {
        setQuotes((current) => (current.length > 0 ? current : cached.quotes));
        setCachedAt((current) => current ?? cached.cachedAt);
        setIsLoading(false);
      }
    });

    fetchQuotes()
      .then((nextQuotes) => {
        if (isMounted) {
          setQuotes(nextQuotes);
          setCachedAt(null);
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
          setIsSyncingLive(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [hydrateWatchlist]);

  const { sectors, counts } = useMemo(() => {
    const sectorSet = new Set<string>();
    let gainers = 0;
    let losers = 0;
    let unchanged = 0;

    for (const q of quotes) {
      if (q.sector) {
        sectorSet.add(q.sector);
      }
      if (q.changePct > 0.004) gainers += 1;
      else if (q.changePct < -0.004) losers += 1;
      else unchanged += 1;
    }

    return {
      sectors: ["All sectors", ...Array.from(sectorSet).sort()],
      counts: { gainers, losers, unchanged },
    };
  }, [quotes]);

  const filteredQuotes = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matching = quotes.filter((quote) => {
      const matchesSearch =
        !query ||
        quote.ticker.toLowerCase().includes(query) ||
        quote.name.toLowerCase().includes(query) ||
        quote.sector?.toLowerCase().includes(query);

      if (!matchesSearch) {
        return false;
      }

      if (
        selectedSector !== "All sectors" &&
        (quote.sector ?? "") !== selectedSector
      ) {
        return false;
      }

      if (selectedFilter === "Watchlist") {
        return watchlistTickers.includes(quote.ticker);
      }
      if (selectedFilter === "Gainers") {
        return quote.changePct > 0.004;
      }
      if (selectedFilter === "Losers") {
        return quote.changePct < -0.004;
      }
      if (selectedFilter === "Yielders") {
        return (quote.dividendYieldPct ?? 0) > 0;
      }
      return true;
    });

    return [...matching].sort((a, b) => {
      if (sortBy === "yield") {
        return (b.dividendYieldPct ?? 0) - (a.dividendYieldPct ?? 0);
      }
      if (sortBy === "move") {
        return Math.abs(b.changePct) - Math.abs(a.changePct);
      }
      if (sortBy === "turnover") {
        return (b.turnover ?? 0) - (a.turnover ?? 0);
      }
      return a.ticker.localeCompare(b.ticker);
    });
  }, [
    quotes,
    search,
    selectedFilter,
    selectedSector,
    sortBy,
    watchlistTickers,
  ]);

  return (
    <View style={styles.screen}>
      <FlatList
        data={filteredQuotes}
        keyExtractor={(item) => item.ticker}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadQuotes(true)}
            tintColor={colors.green}
            colors={[colors.green]}
          />
        }
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top + 10, 18) },
        ]}
        ListHeaderComponent={
          <View style={styles.centeredWrap}>
            <View style={styles.headerStack}>
              <View style={styles.titleRow}>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.eyebrowRow}>
                    <View
                      style={[
                        styles.liveDot,
                        cachedAt && { backgroundColor: colors.gold },
                      ]}
                    />
                    <Text style={styles.eyebrow}>
                      Nairobi Securities Exchange
                    </Text>
                  </View>
                  <Text style={styles.title}>Markets</Text>
                  {quotes.length > 0 ? (
                    <Text style={styles.disclaimer}>
                      {quotes.length} listed equities
                      {cachedAt
                        ? ` · Cached ${new Date(cachedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}${isSyncingLive ? " (refreshing…)" : ""}`
                        : ""}
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.refreshButton,
                    pressed && { opacity: 0.72 },
                  ]}
                  onPress={() => loadQuotes(true)}
                >
                  {isRefreshing || isSyncingLive ? (
                    <ActivityIndicator color={colors.green} size="small" />
                  ) : (
                    <RefreshCw color={colors.ink} size={19} />
                  )}
                </Pressable>
              </View>

              {quotes.length > 0 ? (
                <SurfaceCard style={{ padding: 14, gap: 10 }}>
                  <MarketBreadthStrip
                    gainers={counts.gainers}
                    unchanged={counts.unchanged}
                    losers={counts.losers}
                    colors={colors}
                  />
                </SurfaceCard>
              ) : null}

              <View style={styles.searchBox}>
                <Search color={colors.slate} size={18} />
                <TextInput
                  placeholder="Search ticker, company, or sector"
                  placeholderTextColor={colors.muted}
                  value={search}
                  onChangeText={setSearch}
                  style={styles.searchInput}
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
                {search.length > 0 ? (
                  <Pressable
                    onPress={() => setSearch("")}
                    hitSlop={10}
                    style={styles.clearBtn}
                  >
                    <X color={colors.slate} size={15} />
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.controlsRow}>
                <View style={styles.filterGroup}>
                  {FILTERS.map((filter) => {
                    const isSelected = selectedFilter === filter;
                    return (
                      <Pressable
                        key={filter}
                        onPress={() => setSelectedFilter(filter)}
                        style={[
                          styles.filterPill,
                          isSelected && styles.filterPillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterText,
                            isSelected && styles.filterTextActive,
                          ]}
                        >
                          {filter === "Watchlist" && watchlistTickers.length > 0
                            ? `Watchlist (${watchlistTickers.length})`
                            : filter}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Pressable
                  onPress={() => {
                    const idx = SORTS.findIndex((s) => s.key === sortBy);
                    setSortBy(SORTS[(idx + 1) % SORTS.length].key);
                  }}
                  style={styles.sortPill}
                >
                  <ArrowUpDown color={colors.green} size={14} />
                  <Text style={styles.sortText}>
                    {SORTS.find((s) => s.key === sortBy)?.label}
                  </Text>
                </Pressable>
              </View>

              {sectors.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingRight: 8 }}
                >
                  {sectors.map((sector) => {
                    const active = selectedSector === sector;
                    return (
                      <Pressable
                        key={sector}
                        onPress={() => setSelectedSector(sector)}
                        style={[
                          styles.sectorChip,
                          active && styles.sectorChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.sectorChipText,
                            active && styles.sectorChipTextActive,
                          ]}
                        >
                          {sector}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.centeredWrap}>
            <View style={styles.emptyState}>
              {isLoading ? (
                <>
                  <ActivityIndicator color={colors.green} size="large" />
                  <Text style={styles.emptyCopy}>Loading NSE quotes...</Text>
                </>
              ) : selectedFilter === "Watchlist" &&
                watchlistTickers.length === 0 ? (
                <>
                  <Star color={colors.gold} size={28} />
                  <Text style={styles.emptyTitle}>Watchlist is empty</Text>
                  <Text style={styles.emptyCopy}>
                    Tap the star on any stock to pin it here.
                  </Text>
                </>
              ) : (
                <>
                  <Text style={styles.emptyTitle}>
                    {error ? "Market data unavailable" : "No matching equities"}
                  </Text>
                  <Text style={styles.emptyCopy} selectable>
                    {error ?? "Try another search or filter."}
                  </Text>
                  <Pressable
                    onPress={() => {
                      if (error) {
                        loadQuotes(false);
                      } else {
                        setSearch("");
                        setSelectedFilter("All");
                        setSelectedSector("All sectors");
                      }
                    }}
                    style={styles.retryButton}
                  >
                    <Text style={styles.retryButtonText}>
                      {error ? "Retry" : "Reset filters"}
                    </Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.centeredWrap}>
            <MarketRow
              quote={item}
              starred={watchlistTickers.includes(item.ticker)}
              onToggleStar={() => toggleWatchlist(item.ticker)}
            />
          </View>
        )}
      />
    </View>
  );
}

function MarketRow({
  quote,
  starred,
  onToggleStar,
}: {
  quote: Quote;
  starred: boolean;
  onToggleStar: () => void;
}) {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.row}>
      <Link href={`/stock/${quote.ticker}` as Href} asChild>
        <Pressable style={styles.rowMainPressable}>
          <TickerBadge ticker={quote.ticker} size={46} />

          <View style={styles.rowBody}>
            <View style={{ flex: 1, gap: 3 }}>
              <View style={styles.tickerLine}>
                <Text style={styles.ticker}>{quote.ticker}</Text>
                {quote.dividendYieldPct ? (
                  <View style={styles.yieldTag}>
                    <Text style={styles.yieldTagText}>
                      {quote.dividendYieldPct.toFixed(1)}% yld
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.name} numberOfLines={1}>
                {quote.name}
              </Text>
              <Text style={styles.sectorText} numberOfLines={1}>
                {quote.sector ?? "NSE listed equity"}
              </Text>
            </View>

            <View style={styles.priceBlock}>
              <Text style={styles.price} selectable>
                {currency.format(quote.price)}
              </Text>
              <ChangePill changePct={quote.changePct} />
              <Text style={styles.volumeText}>
                Vol {formatCompact(quote.volume)}
              </Text>
            </View>
          </View>
        </Pressable>
      </Link>

      <Pressable
        onPress={onToggleStar}
        hitSlop={10}
        accessibilityLabel={`Watchlist ${quote.ticker}`}
        style={({ pressed }) => [
          styles.starBtn,
          pressed && { opacity: 0.7 },
        ]}
      >
        <Star
          size={18}
          color={starred ? colors.gold : colors.muted}
          fill={starred ? colors.gold : "transparent"}
        />
      </Pressable>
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
      paddingHorizontal: 18,
      gap: 10,
      paddingBottom: 38,
    },
    centeredWrap: {
      width: "100%",
      maxWidth: MAX_CONTENT_WIDTH,
      alignSelf: "center",
    },
    headerStack: {
      gap: 14,
      marginBottom: 6,
    },
    titleRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 12,
    },
    eyebrowRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    liveDot: {
      width: 7,
      height: 7,
      borderRadius: 999,
      backgroundColor: colors.green,
    },
    eyebrow: {
      color: colors.green,
      fontWeight: "800",
      fontSize: 11,
      letterSpacing: 0.8,
      textTransform: "uppercase",
    },
    title: {
      color: colors.ink,
      fontSize: 32,
      lineHeight: 38,
      fontWeight: "900",
      letterSpacing: -0.5,
    },
    disclaimer: {
      color: colors.slate,
      fontSize: 13,
      fontWeight: "500",
      lineHeight: 18,
    },
    refreshButton: {
      width: 44,
      height: 44,
      borderRadius: 15,
      borderCurve: "continuous",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.line,
      alignItems: "center",
      justifyContent: "center",
      boxShadow: colors.shadow,
    },
    searchBox: {
      minHeight: 50,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.card,
      paddingHorizontal: 14,
      boxShadow: colors.shadow,
    },
    searchInput: {
      flex: 1,
      color: colors.ink,
      fontSize: 15,
      fontWeight: "600",
      paddingVertical: 10,
    },
    clearBtn: {
      width: 26,
      height: 26,
      borderRadius: 999,
      backgroundColor: colors.field,
      alignItems: "center",
      justifyContent: "center",
    },
    controlsRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 8,
    },
    filterGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flexWrap: "wrap",
    },
    filterPill: {
      minHeight: 34,
      borderRadius: 999,
      paddingHorizontal: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.line,
    },
    filterPillActive: {
      backgroundColor: colors.forest,
      borderColor: colors.forest,
    },
    filterText: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "800",
    },
    filterTextActive: {
      color: colors.cream,
    },
    sortPill: {
      minHeight: 34,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: colors.mint,
      borderWidth: 1,
      borderColor: colors.mintBorder,
    },
    sortText: {
      color: colors.green,
      fontSize: 12,
      fontWeight: "800",
    },
    sectorChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 10,
      borderCurve: "continuous",
      backgroundColor: colors.field,
      borderWidth: 1,
      borderColor: colors.line,
    },
    sectorChipActive: {
      backgroundColor: colors.goldSoft,
      borderColor: colors.gold,
    },
    sectorChipText: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "700",
    },
    sectorChipTextActive: {
      color: colors.goldInk,
      fontWeight: "800",
    },
    emptyState: {
      minHeight: 240,
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
      borderRadius: 22,
      borderCurve: "continuous",
      padding: 26,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.line,
      boxShadow: colors.shadow,
    },
    emptyTitle: {
      color: colors.ink,
      fontSize: 18,
      fontWeight: "900",
      textAlign: "center",
    },
    emptyCopy: {
      color: colors.slate,
      textAlign: "center",
      fontWeight: "500",
      lineHeight: 20,
      maxWidth: 340,
    },
    retryButton: {
      marginTop: 4,
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 999,
      backgroundColor: colors.green,
    },
    retryButtonText: {
      color: "#FFFFFF",
      fontWeight: "800",
      fontSize: 14,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingLeft: 14,
      paddingRight: 10,
      paddingVertical: 13,
      backgroundColor: colors.card,
      borderRadius: 20,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.line,
      boxShadow: colors.shadow,
    },
    rowMainPressable: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    rowBody: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    tickerLine: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
    },
    ticker: {
      color: colors.ink,
      fontSize: 16,
      fontWeight: "900",
      letterSpacing: 0.2,
    },
    yieldTag: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: colors.mint,
    },
    yieldTagText: {
      color: colors.green,
      fontSize: 10,
      fontWeight: "800",
      fontVariant: ["tabular-nums"],
    },
    sectorTag: {
      maxWidth: 140,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: colors.field,
    },
    sectorTagText: {
      color: colors.slate,
      fontSize: 10,
      fontWeight: "700",
    },
    name: {
      color: colors.slate,
      fontSize: 13,
      fontWeight: "600",
    },
    sectorText: {
      color: colors.green,
      fontSize: 12,
      fontWeight: "700",
      marginTop: 2,
    },
    priceBlock: {
      alignItems: "flex-end",
      gap: 5,
    },
    price: {
      color: colors.ink,
      fontSize: 16,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
    volumeText: {
      color: colors.slate,
      fontSize: 11,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    starBtn: {
      width: 32,
      height: 32,
      borderRadius: 999,
      alignItems: "center",
      justifyContent: "center",
    },
  });
}
