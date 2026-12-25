import {
  HeroCard,
  ScreenScroll,
  SectionHeader,
  SurfaceCard,
  TickerBadge,
} from "@/components/ui";
import { currency, type BrandTheme } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import {
  Quote,
  fetchQuotes,
  getMemoryCachedQuotes,
  readCachedQuotes,
} from "@/services/market";
import {
  readLocalPortfolio,
  removeHolding,
  saveCashBalance,
  upsertHolding,
  type LocalPortfolioState,
} from "@/services/portfolio";
import { PortfolioHolding, useAuthStore } from "@/store/authStore";
import { Link, router, type Href } from "expo-router";
import {
  BadgeCheck,
  BriefcaseBusiness,
  Calculator,
  Landmark,
  Pencil,
  Plus,
  ShieldCheck,
  Smartphone,
  Trash2,
  WalletCards,
  X,
} from "lucide-react-native";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export default function Portfolio() {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { user, refreshUser } = useAuthStore();

  const [localPortfolio, setLocalPortfolio] = useState<LocalPortfolioState>({
    name: "My portfolio",
    cash_balance: 0,
    holdings: [],
  });
  const [quotes, setQuotes] = useState<Quote[]>(
    getMemoryCachedQuotes()?.quotes ?? [],
  );

  // Add / Edit Holding form state
  const [showHoldingForm, setShowHoldingForm] = useState(false);
  const [formTicker, setFormTicker] = useState("");
  const [formShares, setFormShares] = useState("");
  const [formAvgPrice, setFormAvgPrice] = useState("");
  const [formMode, setFormMode] = useState<"set" | "add">("set");
  const [isSavingHolding, setIsSavingHolding] = useState(false);

  // Cash balance editor
  const [showCashEditor, setShowCashEditor] = useState(false);
  const [cashInput, setCashInput] = useState("");
  const [isSavingCash, setIsSavingCash] = useState(false);

  useEffect(() => {
    let isMounted = true;

    readLocalPortfolio().then((local) => {
      if (isMounted) {
        setLocalPortfolio(local);
      }
    });

    readCachedQuotes().then((cached) => {
      if (isMounted && cached) {
        setQuotes((current) => (current.length > 0 ? current : cached.quotes));
      }
    });

    fetchQuotes()
      .then((fresh) => {
        if (isMounted) {
          setQuotes(fresh);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const quoteMap = useMemo(() => {
    const map = new Map<string, Quote>();
    for (const q of quotes) {
      map.set(q.ticker, q);
    }
    return map;
  }, [quotes]);

  const serverPortfolio = user?.portfolios?.[0];
  const hasServerHoldings = (serverPortfolio?.holdings?.length ?? 0) > 0;
  const holdings = useMemo<PortfolioHolding[]>(
    () =>
      hasServerHoldings
        ? (serverPortfolio?.holdings ?? [])
        : localPortfolio.holdings,
    [hasServerHoldings, serverPortfolio?.holdings, localPortfolio.holdings],
  );
  const cashBalance =
    serverPortfolio && (serverPortfolio.cash_balance > 0 || hasServerHoldings)
      ? serverPortfolio.cash_balance
      : localPortfolio.cash_balance;

  const { costValue, marketValue } = useMemo(() => {
    let cost = 0;
    let market = 0;
    for (const h of holdings) {
      const hCost = h.shares_owned * h.average_buy_price;
      const livePrice = quoteMap.get(h.ticker)?.price ?? h.average_buy_price;
      cost += hCost;
      market += h.shares_owned * (livePrice > 0 ? livePrice : h.average_buy_price);
    }
    return { costValue: cost, marketValue: market };
  }, [holdings, quoteMap]);

  const totalValue = cashBalance + marketValue;
  const unrealizedPnl = marketValue - costValue;
  const equityPct =
    totalValue > 0 ? Math.round((marketValue / totalValue) * 100) : 0;
  const cashPct = totalValue > 0 ? 100 - equityPct : 0;

  function handleTickerInput(text: string) {
    const cleaned = text.toUpperCase().replace(/[^A-Z0-9.\-&]/g, "");
    setFormTicker(cleaned);
    const matched = quoteMap.get(cleaned);
    if (matched && matched.price > 0 && !formAvgPrice) {
      setFormAvgPrice(String(matched.price));
    }
  }

  async function handleSaveHolding() {
    const symbol = formTicker.trim().toUpperCase();
    const sharesNum = Number(formShares.replace(/,/g, ""));
    const avgNum = Number(formAvgPrice.replace(/,/g, ""));

    if (!symbol || !Number.isFinite(sharesNum) || sharesNum <= 0) {
      Alert.alert("Invalid position", "Enter a valid NSE ticker and share count.");
      return;
    }
    if (!Number.isFinite(avgNum) || avgNum <= 0) {
      Alert.alert("Invalid buy price", "Enter a positive average buy price in KES.");
      return;
    }

    setIsSavingHolding(true);
    try {
      const result = await upsertHolding(
        {
          ticker: symbol,
          shares_owned: sharesNum,
          average_buy_price: avgNum,
          mode: formMode,
        },
        Boolean(user),
      );
      if (result.source === "backend") {
        await refreshUser();
      } else {
        setLocalPortfolio(await readLocalPortfolio());
      }
      setFormTicker("");
      setFormShares("");
      setFormAvgPrice("");
      setShowHoldingForm(false);
    } catch (err) {
      Alert.alert(
        "Could not save holding",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setIsSavingHolding(false);
    }
  }

  async function handleDeleteHolding(holding: PortfolioHolding) {
    try {
      await removeHolding(holding.id, Boolean(user) && hasServerHoldings);
      if (user && hasServerHoldings) {
        await refreshUser();
      }
      setLocalPortfolio(await readLocalPortfolio());
    } catch (err) {
      Alert.alert(
        "Could not remove holding",
        err instanceof Error ? err.message : "Please try again.",
      );
    }
  }

  async function handleSaveCash() {
    const parsed = Number(cashInput.replace(/,/g, ""));
    if (!Number.isFinite(parsed) || parsed < 0) {
      Alert.alert("Invalid amount", "Enter a non-negative KES cash balance.");
      return;
    }

    setIsSavingCash(true);
    try {
      const res = await saveCashBalance(parsed, Boolean(user));
      if (res.source === "backend") {
        await refreshUser();
      } else {
        setLocalPortfolio(await readLocalPortfolio());
      }
      setShowCashEditor(false);
    } catch (err) {
      Alert.alert(
        "Could not update cash",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setIsSavingCash(false);
    }
  }

  return (
    <ScreenScroll includeTopInset>
      <HeroCard
        eyebrow="Portfolio"
        title={
          user
            ? (serverPortfolio?.name ?? "My portfolio")
            : localPortfolio.name
        }
        subtitle="Holdings, cash balance, and payment rails."
        icon={<WalletCards color={colors.gold} size={22} />}
      >
        <View style={styles.heroValuationBox}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-end",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <View style={{ gap: 2 }}>
              <Text style={styles.heroValuationLabel}>Total value</Text>
              <Text style={styles.heroValuationAmount} selectable>
                {currency.format(totalValue)}
              </Text>
            </View>
            {holdings.length > 0 && Math.abs(unrealizedPnl) >= 0.01 ? (
              <Text
                style={{
                  color:
                    unrealizedPnl >= 0 ? colors.greenBright : "#FCA5A5",
                  fontSize: 13,
                  fontWeight: "800",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {unrealizedPnl >= 0 ? "+" : "-"}
                {currency.format(Math.abs(unrealizedPnl))} unrealized
              </Text>
            ) : null}
          </View>

          {totalValue > 0 ? (
            <View style={{ gap: 6, marginTop: 4 }}>
              <View style={styles.allocTrack}>
                {marketValue > 0 ? (
                  <View
                    style={{
                      flex: marketValue,
                      backgroundColor: colors.greenBright,
                      borderRadius: 99,
                    }}
                  />
                ) : null}
                {cashBalance > 0 ? (
                  <View
                    style={{
                      flex: cashBalance,
                      backgroundColor: colors.gold,
                      borderRadius: 99,
                    }}
                  />
                ) : null}
              </View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text style={styles.allocLegend}>Equities {equityPct}%</Text>
                <Text style={styles.allocLegend}>Cash {cashPct}%</Text>
              </View>
            </View>
          ) : null}
        </View>
      </HeroCard>

      {/* Equal 50/50 Stat Cards */}
      <View style={{ flexDirection: "row", gap: 12 }}>
        <StatCard
          label="Cash"
          value={currency.format(cashBalance)}
          accent="gold"
          onEdit={() => {
            setCashInput(String(cashBalance));
            setShowCashEditor((v) => !v);
          }}
        />
        <StatCard
          label="Equities"
          value={currency.format(marketValue)}
          accent="green"
        />
      </View>

      {/* Inline Cash Balance Editor */}
      {showCashEditor ? (
        <SurfaceCard>
          <SectionHeader
            title="Cash balance (KES)"
            right={
              <Pressable onPress={() => setShowCashEditor(false)} hitSlop={8}>
                <X color={colors.slate} size={18} />
              </Pressable>
            }
          />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <TextInput
              value={cashInput}
              onChangeText={setCashInput}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.muted}
              style={[styles.input, { flex: 1 }]}
            />
            <Pressable
              onPress={handleSaveCash}
              disabled={isSavingCash}
              style={styles.saveSmallBtn}
            >
              {isSavingCash ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.saveSmallBtnText}>Save</Text>
              )}
            </Pressable>
          </View>
        </SurfaceCard>
      ) : null}

      {/* Holdings CRUD Card */}
      <SurfaceCard>
        <SectionHeader
          title="Equity holdings"
          icon={<BriefcaseBusiness color={colors.green} size={19} />}
          right={
            <Pressable
              onPress={() => setShowHoldingForm((v) => !v)}
              style={styles.addBtn}
            >
              {showHoldingForm ? (
                <X color="#FFFFFF" size={15} />
              ) : (
                <Plus color="#FFFFFF" size={15} />
              )}
              <Text style={styles.addBtnText}>
                {showHoldingForm ? "Close" : "Add holding"}
              </Text>
            </Pressable>
          }
        />

        {showHoldingForm ? (
          <View style={styles.formBox}>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={styles.fieldLabel}>Ticker</Text>
                <TextInput
                  value={formTicker}
                  onChangeText={handleTickerInput}
                  placeholder="SCOM"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={styles.fieldLabel}>Shares</Text>
                <TextInput
                  value={formShares}
                  onChangeText={setFormShares}
                  keyboardType="decimal-pad"
                  placeholder="1000"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-end" }}>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={styles.fieldLabel}>Avg buy price (KES)</Text>
                <TextInput
                  value={formAvgPrice}
                  onChangeText={setFormAvgPrice}
                  keyboardType="decimal-pad"
                  placeholder="18.50"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>

              <View style={styles.modeToggle}>
                <Pressable
                  onPress={() => setFormMode("set")}
                  style={[
                    styles.modeBtn,
                    formMode === "set" && styles.modeBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.modeBtnText,
                      formMode === "set" && styles.modeBtnTextActive,
                    ]}
                  >
                    Set
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setFormMode("add")}
                  style={[
                    styles.modeBtn,
                    formMode === "add" && styles.modeBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.modeBtnText,
                      formMode === "add" && styles.modeBtnTextActive,
                    ]}
                  >
                    +Lot
                  </Text>
                </Pressable>
              </View>
            </View>

            <Pressable
              onPress={handleSaveHolding}
              disabled={isSavingHolding}
              style={styles.saveHoldingBtn}
            >
              {isSavingHolding ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveHoldingBtnText}>Save position</Text>
              )}
            </Pressable>
          </View>
        ) : null}

        {holdings.length === 0 ? (
          <View style={styles.emptyHoldings}>
            <Text style={styles.emptyHoldingsTitle}>No holdings added yet</Text>
            <Text style={styles.emptyHoldingsCopy}>
              Tap &ldquo;Add holding&rdquo; above to track your NSE positions
              and project dividend compounding.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 2 }}>
            {holdings.map((holding, idx) => (
              <HoldingRow
                key={holding.id ?? holding.ticker}
                holding={holding}
                liveQuote={quoteMap.get(holding.ticker)}
                isLast={idx === holdings.length - 1}
                onEdit={() => {
                  setFormTicker(holding.ticker);
                  setFormShares(String(holding.shares_owned));
                  setFormAvgPrice(String(holding.average_buy_price));
                  setFormMode("set");
                  setShowHoldingForm(true);
                }}
                onDelete={() => handleDeleteHolding(holding)}
              />
            ))}
          </View>
        )}
      </SurfaceCard>

      {!user ? (
        <SurfaceCard style={{ gap: 12 }}>
          <SectionHeader
            title="Sync across devices"
            subtitle="Sign in to back up holdings, payment rails, and CDS status."
          />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Pressable
              onPress={() => router.push("/login")}
              style={({ pressed }) => [
                styles.guestBtnPrimary,
                pressed && { opacity: 0.86 },
              ]}
            >
              <Text style={styles.guestBtnPrimaryText}>Sign in</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push("/signup")}
              style={({ pressed }) => [
                styles.guestBtnSecondary,
                pressed && { opacity: 0.86 },
              ]}
            >
              <Text style={styles.guestBtnSecondaryText}>Create account</Text>
            </Pressable>
          </View>
        </SurfaceCard>
      ) : (
        <>
          <SurfaceCard>
            <SectionHeader title="Funding & payout rails" />
            <View style={{ gap: 10 }}>
              {user.payment_methods?.length ? (
                user.payment_methods.map((method) => {
                  const isMpesa = method.method_type
                    .toLowerCase()
                    .includes("mpesa");
                  return (
                    <View key={method.id} style={styles.railRow}>
                      <View style={styles.railIcon}>
                        {isMpesa ? (
                          <Smartphone color={colors.green} size={20} />
                        ) : (
                          <Landmark color={colors.green} size={20} />
                        )}
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.railTitle}>
                          {method.method_type}
                        </Text>
                        <Text style={styles.railDetail}>
                          {method.phone_number ??
                            method.account_number ??
                            "Connected"}
                        </Text>
                      </View>
                      {method.is_verified ? (
                        <View style={styles.verifiedBadge}>
                          <BadgeCheck color={colors.green} size={15} />
                          <Text style={styles.verifiedText}>Verified</Text>
                        </View>
                      ) : null}
                    </View>
                  );
                })
              ) : (
                <>
                  <PaymentRail
                    icon={<Smartphone color={colors.green} size={20} />}
                    title="M-Pesa STK push"
                    detail="Safaricom number for KES deposits."
                  />
                  <PaymentRail
                    icon={<Landmark color={colors.green} size={20} />}
                    title="Bank settlement"
                    detail="Kenyan bank account for EFT & dividends."
                  />
                </>
              )}
            </View>
          </SurfaceCard>

          <SurfaceCard>
            <SectionHeader
              title="CDSC account"
              icon={<ShieldCheck color={colors.green} size={19} />}
            />
            <View style={styles.cdsBox}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.railTitle}>
                  {user.cds_accounts?.[0]
                    ? `CDS ${user.cds_accounts[0].cds_number}`
                    : "No CDS account linked"}
                </Text>
                <Text style={styles.railDetail}>
                  {user.cds_accounts?.[0]
                    ? `Status: ${user.cds_accounts[0].status}`
                    : "Link a Central Depository number for NSE settlement."}
                </Text>
              </View>
            </View>
          </SurfaceCard>
        </>
      )}
    </ScreenScroll>
  );
}

function StatCard({
  label,
  value,
  accent,
  onEdit,
}: {
  label: string;
  value: string;
  accent: "gold" | "green";
  onEdit?: () => void;
}) {
  const { colors } = useBrandTheme();

  return (
    <SurfaceCard style={{ flex: 1, padding: 16, gap: 6 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 99,
              backgroundColor: accent === "gold" ? colors.gold : colors.green,
            }}
          />
          <Text
            style={{
              color: colors.slate,
              fontSize: 12,
              fontWeight: "800",
              textTransform: "uppercase",
              letterSpacing: 0.3,
            }}
          >
            {label}
          </Text>
        </View>
        {onEdit ? (
          <Pressable onPress={onEdit} hitSlop={8}>
            <Pencil color={colors.slate} size={14} />
          </Pressable>
        ) : null}
      </View>
      <Text
        selectable
        style={{
          color: colors.ink,
          fontWeight: "900",
          fontSize: 18,
          fontVariant: ["tabular-nums"],
        }}
      >
        {value}
      </Text>
    </SurfaceCard>
  );
}

function HoldingRow({
  holding,
  liveQuote,
  isLast,
  onEdit,
  onDelete,
}: {
  holding: PortfolioHolding;
  liveQuote?: Quote;
  isLast: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { colors } = useBrandTheme();
  const unitPrice =
    liveQuote && liveQuote.price > 0
      ? liveQuote.price
      : holding.average_buy_price;
  const value = holding.shares_owned * unitPrice;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 12,
        borderBottomWidth: isLast ? 0 : 1,
        borderBottomColor: colors.lineSubtle,
      }}
    >
      <Link href={`/stock/${holding.ticker}` as Href} asChild>
        <Pressable
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}
        >
          <TickerBadge ticker={holding.ticker} size={42} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              style={{ color: colors.ink, fontWeight: "900", fontSize: 15 }}
            >
              {holding.ticker}
            </Text>
            <Text
              style={{
                color: colors.slate,
                fontSize: 12,
                fontWeight: "600",
                fontVariant: ["tabular-nums"],
              }}
            >
              {holding.shares_owned.toLocaleString("en-KE", {
                maximumFractionDigits: 2,
              })}{" "}
              sh · avg {currency.format(holding.average_buy_price)}
            </Text>
          </View>
          <Text
            selectable
            style={{
              color: colors.ink,
              fontWeight: "900",
              fontSize: 15,
              fontVariant: ["tabular-nums"],
            }}
          >
            {currency.format(value)}
          </Text>
        </Pressable>
      </Link>

      <Pressable
        onPress={() =>
          router.push({
            pathname: "/simulate",
            params: {
              ticker: holding.ticker,
              price: String(unitPrice),
              dps: liveQuote?.trailingDividend
                ? String(liveQuote.trailingDividend)
                : undefined,
            },
          })
        }
        hitSlop={6}
        style={{
          width: 30,
          height: 30,
          borderRadius: 9,
          backgroundColor: colors.mint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Calculator color={colors.green} size={14} />
      </Pressable>

      <Pressable
        onPress={onEdit}
        hitSlop={6}
        style={{
          width: 30,
          height: 30,
          borderRadius: 9,
          backgroundColor: colors.field,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Pencil color={colors.slate} size={13} />
      </Pressable>

      <Pressable
        onPress={onDelete}
        hitSlop={6}
        style={{
          width: 30,
          height: 30,
          borderRadius: 9,
          backgroundColor: colors.negativeBg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Trash2 color={colors.red} size={13} />
      </Pressable>
    </View>
  );
}

function PaymentRail({
  icon,
  title,
  detail,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
}) {
  const { colors } = useBrandTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.railRow}>
      <View style={styles.railIcon}>{icon}</View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.railTitle}>{title}</Text>
        <Text style={styles.railDetail}>{detail}</Text>
      </View>
    </View>
  );
}

function createStyles(colors: BrandTheme) {
  return StyleSheet.create({
    heroValuationBox: {
      padding: 14,
      gap: 6,
      marginTop: 4,
      borderRadius: 18,
      borderCurve: "continuous",
      backgroundColor: "rgba(0, 0, 0, 0.20)",
      borderWidth: 1,
      borderColor: colors.heroBorder,
    },
    heroValuationLabel: {
      color: colors.heroSubtle,
      fontSize: 11,
      fontWeight: "800",
      textTransform: "uppercase",
      letterSpacing: 0.6,
    },
    heroValuationAmount: {
      color: colors.gold,
      fontSize: 30,
      lineHeight: 36,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
    allocTrack: {
      flexDirection: "row",
      height: 6,
      borderRadius: 99,
      overflow: "hidden",
      gap: 3,
      backgroundColor: "rgba(255, 255, 255, 0.14)",
    },
    allocLegend: {
      color: colors.heroMuted,
      fontSize: 11,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    addBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: colors.green,
    },
    addBtnText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "800",
    },
    formBox: {
      padding: 14,
      gap: 12,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.field,
      borderWidth: 1,
      borderColor: colors.line,
    },
    fieldLabel: {
      color: colors.slate,
      fontSize: 11,
      fontWeight: "800",
      textTransform: "uppercase",
    },
    input: {
      minHeight: 44,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 12,
      borderCurve: "continuous",
      paddingHorizontal: 12,
      paddingVertical: 9,
      backgroundColor: colors.card,
      color: colors.ink,
      fontSize: 15,
      fontWeight: "800",
      fontVariant: ["tabular-nums"],
    },
    modeToggle: {
      flexDirection: "row",
      padding: 3,
      borderRadius: 12,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.line,
      height: 44,
      alignItems: "center",
    },
    modeBtn: {
      paddingHorizontal: 11,
      height: 36,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
    },
    modeBtnActive: {
      backgroundColor: colors.forest,
    },
    modeBtnText: {
      color: colors.slate,
      fontSize: 12,
      fontWeight: "800",
    },
    modeBtnTextActive: {
      color: colors.cream,
    },
    saveHoldingBtn: {
      minHeight: 46,
      borderRadius: 13,
      borderCurve: "continuous",
      backgroundColor: colors.green,
      alignItems: "center",
      justifyContent: "center",
    },
    saveHoldingBtnText: {
      color: "#FFFFFF",
      fontSize: 14,
      fontWeight: "900",
    },
    saveSmallBtn: {
      paddingHorizontal: 18,
      borderRadius: 12,
      backgroundColor: colors.green,
      alignItems: "center",
      justifyContent: "center",
    },
    saveSmallBtnText: {
      color: "#FFFFFF",
      fontWeight: "800",
      fontSize: 14,
    },
    emptyHoldings: {
      padding: 16,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.field,
      gap: 4,
    },
    emptyHoldingsTitle: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: "800",
    },
    emptyHoldingsCopy: {
      color: colors.slate,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: "500",
    },
    railRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 13,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.field,
    },
    railIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      borderCurve: "continuous",
      backgroundColor: colors.mint,
      alignItems: "center",
      justifyContent: "center",
    },
    railTitle: {
      color: colors.ink,
      fontSize: 14,
      fontWeight: "800",
    },
    railDetail: {
      color: colors.slate,
      fontSize: 12,
      lineHeight: 17,
      fontWeight: "500",
    },
    verifiedBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: colors.positiveBg,
    },
    verifiedText: {
      color: colors.green,
      fontSize: 11,
      fontWeight: "800",
    },
    cdsBox: {
      flexDirection: "row",
      alignItems: "center",
      padding: 14,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.field,
    },
    guestBtnPrimary: {
      flex: 1,
      minHeight: 46,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 14,
      borderCurve: "continuous",
      backgroundColor: colors.green,
    },
    guestBtnPrimaryText: {
      color: "#FFFFFF",
      fontSize: 14,
      fontWeight: "900",
    },
    guestBtnSecondary: {
      flex: 1,
      minHeight: 46,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 14,
      borderCurve: "continuous",
      backgroundColor: colors.mint,
      borderWidth: 1,
      borderColor: colors.mintBorder,
    },
    guestBtnSecondaryText: {
      color: colors.green,
      fontSize: 14,
      fontWeight: "900",
    },
  });
}
