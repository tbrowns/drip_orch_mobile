import {
  ChangePill,
  HeroCard,
  MarketBreadthStrip,
  ScreenScroll,
  SectionHeader,
  SurfaceCard,
  TickerBadge,
} from "@/components/ui";
import { brand, currency, formatCompact } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import {
  Announcement,
  Quote,
  fetchQuotes,
  fetchUpcomingDividends,
  getMemoryCachedQuotes,
  readCachedQuotes,
} from "@/services/market";
import { useAuthStore } from "@/store/authStore";
import { useWatchlistStore } from "@/store/watchlistStore";
import { Image } from "expo-image";
import { Link, router, type Href } from "expo-router";
import {
  ArrowRight,
  Bell,
  Calculator,
  CalendarDays,
  PiggyBank,
  RefreshCw,
  Scale,
  Star,
  TrendingUp,
  UserRound,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

export default function HomeScreen() {
  const { colors } = useBrandTheme();
  const user = useAuthStore((state) => state.user);
  const { tickers: watchlistTickers, hydrate: hydrateWatchlist } =
    useWatchlistStore();
  const initialCache = getMemoryCachedQuotes();

  const [quotes, setQuotes] = useState<Quote[]>(initialCache?.quotes ?? []);
  const [cachedAt, setCachedAt] = useState<string | null>(
    initialCache?.cachedAt ?? null,
  );
  const [isSyncingLive, setIsSyncingLive] = useState(!initialCache);
  const [dividends, setDividends] = useState<Announcement[]>([]);
  const [isLoading, setIsLoading] = useState(!initialCache);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [marketError, setMarketError] = useState<string | null>(null);

  const loadHomeData = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setIsSyncingLive(true);
    setMarketError(null);

    try {
      const [nextQuotes, nextDividends] = await Promise.all([
        fetchQuotes(),
        fetchUpcomingDividends().catch(() => [] as Announcement[]),
      ]);
      setQuotes(nextQuotes);
      setCachedAt(null);
      setDividends(nextDividends);
    } catch (err) {
      setMarketError(
        err instanceof Error ? err.message : "Unable to load market data",
      );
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

    Promise.all([
      fetchQuotes(),
      fetchUpcomingDividends().catch(() => [] as Announcement[]),
    ])
      .then(([nextQuotes, nextDividends]) => {
        if (isMounted) {
          setQuotes(nextQuotes);
          setCachedAt(null);
          setDividends(nextDividends);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setMarketError(
            err instanceof Error ? err.message : "Unable to load market data",
          );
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

  const portfolio = user?.portfolios?.[0];
  const holdingsValue =
    portfolio?.holdings?.reduce(
      (sum, holding) => sum + holding.shares_owned * holding.average_buy_price,
      0,
    ) ?? 0;
  const portfolioValue = (portfolio?.cash_balance ?? 0) + holdingsValue;

  const marketStats = useMemo(() => {
    let gainers = 0;
    let losers = 0;
    let unchanged = 0;
    let totalTurnover = 0;

    for (const q of quotes) {
      if (q.changePct > 0.004) gainers += 1;
      else if (q.changePct < -0.004) losers += 1;
      else unchanged += 1;
      totalTurnover += q.turnover ?? 0;
    }

    const topMovers = [...quotes]
      .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct))
      .slice(0, 4);

    const bestGainer = [...quotes].sort((a, b) => b.changePct - a.changePct)[0];
    const watchedQuotes = quotes.filter((q) =>
      watchlistTickers.includes(q.ticker),
    );

    return {
      gainers,
      losers,
      unchanged,
      totalTurnover,
      topMovers,
      bestGainer,
      watchedQuotes,
    };
  }, [quotes, watchlistTickers]);

  const firstName = user?.full_name?.split(" ")[0];
  const avatarUrl = user
    ? `https://ui-avatars.com/api/?name=${encodeURIComponent(
        user.full_name,
      )}&background=083A2F&color=F2B63D&bold=true`
    : null;

  return (
    <ScreenScroll
      includeTopInset
      refreshing={isRefreshing}
      onRefresh={() => loadHomeData(true)}
    >
      {/* Top Bar */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Image
            source={require("@/assets/images/icon.png")}
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
            }}
            contentFit="cover"
          />
          <View>
            <Text
              style={{
                color: colors.ink,
                fontSize: 19,
                fontWeight: "900",
                letterSpacing: -0.3,
              }}
            >
              {brand.name}
            </Text>
            <Text
              style={{
                color: colors.slate,
                fontSize: 11,
                fontWeight: "700",
                letterSpacing: 0.4,
                textTransform: "uppercase",
              }}
            >
              NSE · Kenya
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Link href="/dividends" asChild>
            <Pressable
              accessibilityLabel="Dividends"
              style={{
                width: 42,
                height: 42,
                borderRadius: 999,
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.line,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Bell color={colors.ink} size={19} />
              {dividends.length > 0 ? (
                <View
                  style={{
                    position: "absolute",
                    top: 9,
                    right: 10,
                    width: 7,
                    height: 7,
                    borderRadius: 99,
                    backgroundColor: colors.gold,
                  }}
                />
              ) : null}
            </Pressable>
          </Link>

          <Link href="/profile" asChild>
            <Pressable
              accessibilityLabel="Profile"
              style={{
                width: 42,
                height: 42,
                borderRadius: 999,
                backgroundColor: colors.field,
                borderWidth: 1,
                borderColor: colors.line,
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              {avatarUrl ? (
                <Image
                  source={{ uri: avatarUrl }}
                  style={{ width: 42, height: 42, borderRadius: 999 }}
                />
              ) : (
                <UserRound color={colors.slate} size={20} />
              )}
            </Pressable>
          </Link>
        </View>
      </View>

      {/* Wealth Hero */}
      <Animated.View entering={FadeInDown.duration(350)}>
        <HeroCard
          eyebrow={
            firstName ? `Habari, ${firstName}` : "Nairobi Securities Exchange"
          }
          title={
            user ? currency.format(portfolioValue) : "Compound in shillings."
          }
          subtitle={
            user
              ? (portfolio?.name ?? "Primary portfolio")
              : "Dividend reinvestment modeled for Kenyan tax and brokerage."
          }
        >
          {/* Embedded NSE Snapshot Strip */}
          <View
            style={{
              flexDirection: "row",
              gap: 10,
              marginTop: 4,
              padding: 12,
              borderRadius: 18,
              borderCurve: "continuous",
              backgroundColor: "rgba(0, 0, 0, 0.20)",
              borderWidth: 1,
              borderColor: colors.heroBorder,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={{
                  color: colors.heroSubtle,
                  fontSize: 11,
                  fontWeight: "700",
                }}
              >
                Equities
              </Text>
              <Text
                style={{
                  color: colors.cream,
                  fontSize: 16,
                  fontWeight: "900",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {quotes.length > 0 ? quotes.length : "—"}
              </Text>
            </View>

            <View style={{ width: 1, backgroundColor: colors.heroBorder }} />

            <View style={{ flex: 1.2, gap: 2 }}>
              <Text
                style={{
                  color: colors.heroSubtle,
                  fontSize: 11,
                  fontWeight: "700",
                }}
              >
                Top gainer
              </Text>
              <Text
                style={{
                  color: colors.gold,
                  fontSize: 15,
                  fontWeight: "900",
                  fontVariant: ["tabular-nums"],
                }}
                numberOfLines={1}
              >
                {marketStats.bestGainer
                  ? `${marketStats.bestGainer.ticker} +${marketStats.bestGainer.changePct.toFixed(1)}%`
                  : "—"}
              </Text>
            </View>

            <View style={{ width: 1, backgroundColor: colors.heroBorder }} />

            <View style={{ flex: 1.1, gap: 2 }}>
              <Text
                style={{
                  color: colors.heroSubtle,
                  fontSize: 11,
                  fontWeight: "700",
                }}
              >
                Turnover
              </Text>
              <Text
                style={{
                  color: colors.cream,
                  fontSize: 15,
                  fontWeight: "900",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {marketStats.totalTurnover > 0
                  ? `KES ${formatCompact(marketStats.totalTurnover)}`
                  : "—"}
              </Text>
            </View>
          </View>

          {/* Primary Hero Actions */}
          <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
            <Pressable
              onPress={() => router.push("/simulate")}
              style={({ pressed }) => ({
                flex: 1.15,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                minHeight: 48,
                borderRadius: 16,
                borderCurve: "continuous",
                backgroundColor: colors.gold,
                opacity: pressed ? 0.88 : 1,
              })}
            >
              <Calculator color="#06231D" size={18} />
              <Text
                style={{
                  color: "#06231D",
                  fontSize: 14,
                  fontWeight: "900",
                }}
              >
                Simulate DRIP
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push("/markets")}
              style={({ pressed }) => ({
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                minHeight: 48,
                borderRadius: 16,
                borderCurve: "continuous",
                backgroundColor: colors.heroIcon,
                borderWidth: 1,
                borderColor: colors.heroBorder,
                opacity: pressed ? 0.82 : 1,
              })}
            >
              <Text
                style={{
                  color: colors.cream,
                  fontSize: 14,
                  fontWeight: "800",
                }}
              >
                Markets
              </Text>
              <ArrowRight color={colors.cream} size={16} />
            </Pressable>
          </View>
        </HeroCard>
      </Animated.View>

      {/* Equal-Width Quick Actions */}
      <View style={{ flexDirection: "row", gap: 12 }}>
        <QuickActionCard
          title="Stock plans"
          detail="M-Pesa & bank schedules"
          icon={<PiggyBank color={colors.green} size={20} />}
          onPress={() => router.push("/plans")}
        />
        <QuickActionCard
          title="DRIP calculator"
          detail="5% WHT · KES 100 floor"
          icon={<Scale color={colors.goldInk} size={20} />}
          accent="gold"
          onPress={() => router.push("/simulate")}
        />
      </View>

      {/* Personal Watchlist Card (when user has starred stocks) */}
      {marketStats.watchedQuotes.length > 0 ? (
        <SurfaceCard>
          <SectionHeader
            title="Watchlist"
            icon={<Star color={colors.gold} fill={colors.gold} size={18} />}
            actionLabel="Manage"
            onAction={() => router.push("/markets")}
          />
          <View style={{ gap: 2 }}>
            {marketStats.watchedQuotes.slice(0, 5).map((quote, idx, arr) => (
              <MoverRow
                key={quote.ticker}
                quote={quote}
                isLast={idx === arr.length - 1}
              />
            ))}
          </View>
        </SurfaceCard>
      ) : null}

      {/* Market Pulse Section */}
      <SurfaceCard>
        <SectionHeader
          title="Market pulse"
          subtitle={
            cachedAt
              ? `Cached ${new Date(cachedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}${isSyncingLive ? " · Refreshing…" : ""}`
              : undefined
          }
          icon={<TrendingUp color={colors.green} size={19} />}
          actionLabel="View all"
          onAction={() => router.push("/markets")}
        />

        {quotes.length > 0 ? (
          <MarketBreadthStrip
            gainers={marketStats.gainers}
            unchanged={marketStats.unchanged}
            losers={marketStats.losers}
            colors={colors}
          />
        ) : null}

        {isLoading && quotes.length === 0 ? (
          <View style={{ paddingVertical: 24, alignItems: "center" }}>
            <ActivityIndicator color={colors.green} />
          </View>
        ) : marketError && quotes.length === 0 ? (
          <View
            style={{
              padding: 16,
              borderRadius: 16,
              borderCurve: "continuous",
              backgroundColor: colors.field,
              alignItems: "center",
              gap: 10,
            }}
          >
            <Text
              selectable
              style={{
                color: colors.slate,
                fontSize: 13,
                fontWeight: "600",
                textAlign: "center",
              }}
            >
              {marketError}
            </Text>
            <Pressable
              onPress={() => loadHomeData(false)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: colors.green,
              }}
            >
              <RefreshCw color="#FFFFFF" size={14} />
              <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 13 }}>
                Retry
              </Text>
            </Pressable>
          </View>
        ) : marketStats.topMovers.length === 0 ? (
          <Text style={{ color: colors.slate, fontWeight: "600" }}>
            No quotes available.
          </Text>
        ) : (
          <View style={{ gap: 2 }}>
            {marketStats.topMovers.map((quote, index) => (
              <MoverRow
                key={quote.ticker}
                quote={quote}
                isLast={index === marketStats.topMovers.length - 1}
              />
            ))}
          </View>
        )}
      </SurfaceCard>

      {/* Dividend Watch */}
      <SurfaceCard>
        <SectionHeader
          title="Upcoming dividends"
          icon={<CalendarDays color={colors.green} size={19} />}
          actionLabel="See all"
          onAction={() => router.push("/dividends")}
        />

        {dividends.length > 0 ? (
          <View style={{ gap: 10 }}>
            {dividends.slice(0, 2).map((dividend) => (
              <View
                key={`${dividend.ticker}-${dividend.date}`}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  padding: 12,
                  borderRadius: 16,
                  borderCurve: "continuous",
                  backgroundColor: colors.field,
                }}
              >
                <TickerBadge ticker={dividend.ticker} size={42} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={{
                      color: colors.ink,
                      fontSize: 15,
                      fontWeight: "800",
                    }}
                  >
                    {dividend.ticker}
                  </Text>
                  <Text
                    style={{
                      color: colors.slate,
                      fontSize: 12,
                      fontWeight: "600",
                    }}
                    numberOfLines={1}
                  >
                    {dividend.company} ·{" "}
                    {new Date(dividend.date).toLocaleDateString("en-KE")}
                  </Text>
                </View>
                <Text
                  style={{
                    color: colors.ink,
                    fontSize: 15,
                    fontWeight: "900",
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {dividend.amount_kes
                    ? currency.format(dividend.amount_kes)
                    : formatCompact(Number(dividend.dividend_type) || null)}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text
            style={{
              color: colors.slate,
              fontSize: 13,
              fontWeight: "600",
            }}
          >
            No upcoming dividend announcements.
          </Text>
        )}
      </SurfaceCard>
    </ScreenScroll>
  );
}

function QuickActionCard({
  title,
  detail,
  icon,
  accent = "mint",
  onPress,
}: {
  title: string;
  detail: string;
  icon: ReactNode;
  accent?: "mint" | "gold";
  onPress: () => void;
}) {
  const { colors } = useBrandTheme();
  const badgeBg = accent === "gold" ? colors.goldSoft : colors.mint;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        padding: 16,
        gap: 10,
        borderRadius: 22,
        borderCurve: "continuous",
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.line,
        boxShadow: colors.shadow,
        opacity: pressed ? 0.84 : 1,
      })}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 12,
          borderCurve: "continuous",
          backgroundColor: badgeBg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon}
      </View>

      <View style={{ gap: 2 }}>
        <Text
          style={{
            color: colors.ink,
            fontSize: 15,
            fontWeight: "800",
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            color: colors.slate,
            fontSize: 12,
            lineHeight: 16,
            fontWeight: "500",
          }}
        >
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

function MoverRow({ quote, isLast }: { quote: Quote; isLast: boolean }) {
  const { colors } = useBrandTheme();

  return (
    <Link href={`/stock/${quote.ticker}` as Href} asChild>
      <Pressable
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 12,
          borderBottomWidth: isLast ? 0 : 1,
          borderBottomColor: colors.lineSubtle,
        }}
      >
        <TickerBadge ticker={quote.ticker} size={42} />

        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text
              style={{
                color: colors.ink,
                fontSize: 15,
                fontWeight: "900",
              }}
            >
              {quote.ticker}
            </Text>
            {quote.dividendYieldPct ? (
              <View
                style={{
                  paddingHorizontal: 6,
                  paddingVertical: 1.5,
                  borderRadius: 6,
                  backgroundColor: colors.mint,
                }}
              >
                <Text
                  style={{
                    color: colors.green,
                    fontSize: 10,
                    fontWeight: "800",
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {quote.dividendYieldPct.toFixed(1)}% yld
                </Text>
              </View>
            ) : null}
          </View>
          <Text
            style={{
              color: colors.slate,
              fontSize: 13,
              fontWeight: "500",
            }}
            numberOfLines={1}
          >
            {quote.name}
          </Text>
        </View>

        <View style={{ alignItems: "flex-end", gap: 4 }}>
          <Text
            style={{
              color: colors.ink,
              fontSize: 15,
              fontWeight: "900",
              fontVariant: ["tabular-nums"],
            }}
          >
            {currency.format(quote.price)}
          </Text>
          <ChangePill changePct={quote.changePct} />
        </View>
      </Pressable>
    </Link>
  );
}
