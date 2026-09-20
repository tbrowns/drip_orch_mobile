import { brand, currency, formatCompact } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import {
  Announcement,
  Quote,
  fetchQuotes,
  fetchUpcomingDividends,
} from "@/services/market";
import { useAuthStore } from "@/store/authStore";
import { Button, Column, Host, Row, ScrollView, Spacer, Text } from "@expo/ui";
import { Image } from "expo-image";
import type { Href } from "expo-router";
import { Link } from "expo-router";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  Landmark,
  Smartphone,
} from "lucide-react-native";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function HomeScreen() {
  const { colors } = useBrandTheme();
  const user = useAuthStore((state) => state.user);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [dividends, setDividends] = useState<Announcement[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadHomeData() {
      try {
        const [nextQuotes, nextDividends] = await Promise.all([
          fetchQuotes(),
          fetchUpcomingDividends(),
        ]);
        if (isMounted) {
          setQuotes(nextQuotes);
          setDividends(nextDividends);
        }
      } catch (err) {
        console.error("loadHomeData error", err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadHomeData();

    return () => {
      isMounted = false;
    };
  }, []);

  const portfolio = user?.portfolios?.[0];
  const portfolioValue =
    portfolio?.cash_balance ??
    portfolio?.holdings?.reduce(
      (sum, holding) => sum + holding.shares_owned * holding.average_buy_price,
      0,
    ) ??
    0;
  const topMovers = useMemo(
    () =>
      [...quotes]
        .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct))
        .slice(0, 3),
    [quotes],
  );
  const firstName = user?.full_name?.split(" ")[0] ?? "Investor";
  const avatarUrl = user
    ? `https://ui-avatars.com/api/?name=${encodeURIComponent(
        user.full_name,
      )}&background=111827&color=F6C456`
    : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.cloud }}>
      <Host style={{ flex: 1, backgroundColor: colors.cloud }}>
        <ScrollView style={{ backgroundColor: colors.cloud }}>
          <HomeContent
            firstName={firstName}
            avatarUrl={avatarUrl}
            user={user}
            portfolioValue={portfolioValue}
            topMovers={topMovers}
            dividends={dividends}
            isLoading={isLoading}
          />
        </ScrollView>
      </Host>
    </SafeAreaView>
  );
}

function HomeContent({
  firstName,
  avatarUrl,
  portfolioValue,
  topMovers,
  dividends,
  isLoading,
  user,
}: {
  firstName: string;
  avatarUrl: string | null;
  portfolioValue: number;
  topMovers: Quote[];
  dividends: Announcement[];
  isLoading: boolean;
  user: any;
}) {
  const { colors } = useBrandTheme();

  return (
    <Column spacing={12} style={{ padding: 20, paddingBottom: 12 }}>
      {/* Header */}
      <Row alignment="center" spacing={16}>
        <Link href="../profile" asChild>
          <Button
            onPress={() => {}}
            style={{
              width: 48,
              height: 48,
              borderRadius: 8,
              padding: 0,
              backgroundColor: colors.card,
            }}
          >
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={{ width: 48, height: 48, borderRadius: 8 }}
              />
            ) : (
              <Column
                alignment="center"
                style={{
                  width: 48,
                  height: 48,
                  backgroundColor: colors.forest,
                  borderRadius: 8,
                }}
              >
                <Text textStyle={{ color: colors.gold, fontWeight: "900" }}>
                  M
                </Text>
              </Column>
            )}
          </Button>
        </Link>
        <Spacer flexible />
        <Row
          alignment="center"
          spacing={8}
          style={{
            height: 44,
            width: 44,
            backgroundColor: colors.card,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: colors.line,
            padding: 8,
          }}
        >
          <Bell color={colors.ink} size={21} />
        </Row>
      </Row>

      {/* Hero Section */}
      <Column
        spacing={8}
        style={{
          backgroundColor: colors.forest,
          borderRadius: 24,
          padding: 16,
        }}
      >
        <Row alignment="center">
          <Column spacing={0}>
            <Text textStyle={{ color: colors.heroSubtle, fontWeight: "900" }}>
              {`Good day, ${firstName}`}
            </Text>
            <Text
              textStyle={{
                color: colors.cream,
                fontWeight: "900",
                fontSize: 32,
              }}
            >
              {brand.name}
            </Text>
          </Column>
          <Spacer flexible />
          <Row
            alignment="center"
            spacing={0}
            style={{
              backgroundColor: colors.heroIcon,
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderWidth: 1,
              borderColor: colors.line,
            }}
          >
            <Text textStyle={{ color: colors.gold, fontWeight: "900" }}>
              {user ? "Live" : "Guest"}
            </Text>
          </Row>
        </Row>

        <Text textStyle={{ color: colors.heroMuted, fontWeight: "600" }}>
          {brand.tagline}
        </Text>

        <Row alignment="center" spacing={12}>
          <Column>
            <Text textStyle={{ color: colors.heroSubtle, fontWeight: "900" }}>
              Portfolio value
            </Text>
            <Text
              textStyle={{
                color: colors.gold,
                fontWeight: "900",
                fontSize: 24,
              }}
            >
              {currency.format(portfolioValue)}
            </Text>
          </Column>
          <Spacer flexible />
          <Link href="/markets" asChild>
            <Button
              variant="filled"
              style={{
                backgroundColor: colors.gold,
                borderRadius: 16,
                paddingHorizontal: 14,
                paddingVertical: 10,
              }}
              onPress={() => {}}
            >
              <Row alignment="center" spacing={8}>
                <Text textStyle={{ color: colors.ink, fontWeight: "900" }}>
                  Buy
                </Text>
                <ArrowRight color={colors.ink} size={17} />
              </Row>
            </Button>
          </Link>
        </Row>
      </Column>

      {/* Quick Cards */}
      <Row spacing={12}>
        <QuickCard
          title="M-Pesa"
          detail="STK-ready deposits."
          icon={<Smartphone size={22} />}
        />
        <QuickCard
          title="Bank"
          detail="Transfers and settlement."
          icon={<Landmark size={22} />}
        />
      </Row>

      {/* Market Section */}
      <Row alignment="center">
        <Text
          textStyle={{ color: colors.ink, fontWeight: "900", fontSize: 18 }}
        >
          Market pulse
        </Text>
        <Spacer flexible />
        <Link href="/markets" asChild>
          <Button
            variant="text"
            label="View all"
            style={{ padding: 0 }}
            onPress={() => {}}
          />
        </Link>
      </Row>

      <Column
        spacing={0}
        style={{
          height: 160,
          backgroundColor: colors.card,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: colors.line,
        }}
      >
        {isLoading ? (
          <Column
            alignment="center"
            style={{ height: 160, backgroundColor: colors.card }}
          >
            <ActivityIndicator color={colors.green} />
          </Column>
        ) : topMovers.length === 0 ? (
          <Text textStyle={{ color: colors.slate }} style={{ padding: 16 }}>
            Market data is not available yet.
          </Text>
        ) : (
          topMovers.map((quote) => (
            <QuoteRow key={quote.ticker} quote={quote} />
          ))
        )}
      </Column>

      {/* Dividend Section */}
      <Row alignment="center">
        <Text
          textStyle={{ color: colors.ink, fontWeight: "900", fontSize: 18 }}
        >
          Next dividend
        </Text>
        <Spacer flexible />
        <Link href="../dividends" asChild>
          <Button
            variant="text"
            label="See all"
            style={{ padding: 0 }}
            onPress={() => {}}
          />
        </Link>
      </Row>

      <Column spacing={0}>
        {dividends.slice(0, 1).map((dividend) => (
          <Row
            key={`${dividend.ticker}-${dividend.date}`}
            alignment="center"
            spacing={12}
            style={{
              backgroundColor: colors.card,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: colors.line,
              padding: 14,
            }}
          >
            <Column
              alignment="center"
              style={{
                width: 40,
                height: 40,
                backgroundColor: colors.mint,
                borderRadius: 16,
              }}
            >
              <CalendarDays color={colors.green} size={18} />
            </Column>
            <Column spacing={0}>
              <Text textStyle={{ color: colors.ink, fontWeight: "900" }}>
                {dividend.ticker}
              </Text>
              <Text textStyle={{ color: colors.slate, fontWeight: "600" }}>
                {dividend.company}
              </Text>
            </Column>
            <Spacer flexible />
            <Text textStyle={{ color: colors.ink, fontWeight: "900" }}>
              {dividend.amount_kes
                ? currency.format(dividend.amount_kes)
                : formatCompact(dividend.dividend_type)}
            </Text>
          </Row>
        ))}
        {!isLoading && dividends.length === 0 ? (
          <Text textStyle={{ color: colors.slate }} style={{ padding: 16 }}>
            No announced dividends right now.
          </Text>
        ) : null}
      </Column>

      {/* Guest Panel */}
      {!user ? (
        <Row
          alignment="center"
          spacing={12}
          style={{
            backgroundColor: colors.guestBg,
            borderRadius: 24,
            padding: 14,
          }}
        >
          <ChartNoAxesCombined color={colors.gold} size={24} />
          <Column spacing={0}>
            <Text
              textStyle={{
                color: colors.cream,
                fontWeight: "900",
                fontSize: 16,
              }}
            >
              Explore before you commit.
            </Text>
            <Text textStyle={{ color: colors.heroMuted, fontWeight: "600" }}>
              Sign in when you are ready to save plans or place an order.
            </Text>
          </Column>
        </Row>
      ) : null}
    </Column>
  );
}

function QuickCard({
  title,
  detail,
  icon,
}: {
  title: string;
  detail: string;
  icon: ReactNode;
}) {
  const { colors } = useBrandTheme();

  return (
    <Column
      spacing={6}
      style={{
        width: undefined,
        height: 104,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: 16,
        padding: 14,
      }}
    >
      <Row>{icon}</Row>
      <Text textStyle={{ color: colors.ink, fontWeight: "900", fontSize: 16 }}>
        {title}
      </Text>
      <Text textStyle={{ color: colors.slate, fontWeight: "600" }}>
        {detail}
      </Text>
    </Column>
  );
}

function QuoteRow({ quote }: { quote: Quote }) {
  const { colors } = useBrandTheme();
  const positive = quote.changePct >= 0;

  return (
    <Link href={`/stock/${quote.ticker}` as Href} asChild>
      <Button
        onPress={() => {}}
        style={{
          width: undefined,
          backgroundColor: "transparent",
          borderRadius: 0,
          padding: 0,
          borderWidth: 1,
          borderColor: colors.line,
        }}
      >
        <Row
          alignment="center"
          spacing={12}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 12,
          }}
        >
          <Column
            alignment="center"
            style={{
              width: 36,
              height: 36,
              backgroundColor: colors.mint,
              borderRadius: 16,
            }}
          >
            <Text textStyle={{ fontWeight: "900", color: colors.green }}>
              {quote.ticker.slice(0, 2)}
            </Text>
          </Column>
          <Column spacing={0}>
            <Text textStyle={{ fontWeight: "900", color: colors.ink }}>
              {quote.ticker}
            </Text>
            <Text textStyle={{ fontWeight: "600", color: colors.slate }}>
              {quote.name}
            </Text>
          </Column>
          <Spacer flexible />
          <Column alignment="center" spacing={0}>
            <Text textStyle={{ fontWeight: "900", color: colors.ink }}>
              {currency.format(quote.price)}
            </Text>
            <Text
              textStyle={{
                fontWeight: "900",
                color: positive ? colors.green : colors.red,
              }}
            >
              {`${positive ? "+" : ""}${quote.changePct.toFixed(2)}%`}
            </Text>
          </Column>
        </Row>
      </Button>
    </Link>
  );
}
