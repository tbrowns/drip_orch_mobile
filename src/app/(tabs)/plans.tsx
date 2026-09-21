import { currency } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { Quote, fetchQuotes } from "@/services/market";
import { useAuthStore } from "@/store/authStore";
import { Button, Column, Host, Row, ScrollView, Text } from "@expo/ui";
import { router } from "expo-router";
import { CalendarClock, PiggyBank } from "lucide-react-native";
import { useEffect, useState, useMemo } from "react";
import { Alert, TextInput } from "react-native";

type Frequency = "Weekly" | "Monthly" | "Quarterly";
type PaymentMethod = "M-Pesa" | "Bank";

const frequencies: Frequency[] = ["Monthly", "Weekly", "Quarterly"];
const paymentMethods: PaymentMethod[] = ["M-Pesa", "Bank"];

export default function PlansScreen() {
  const { colors } = useBrandTheme();
  const user = useAuthStore((state) => state.user);
  const [stocks, setStocks] = useState<Quote[]>([]);
  const [selectedTicker, setSelectedTicker] = useState("");
  const [amount, setAmount] = useState("5000");
  const [frequency, setFrequency] = useState<Frequency>("Monthly");
  const [day, setDay] = useState("5");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("M-Pesa");

  useEffect(() => {
    let isMounted = true;

    fetchQuotes()
      .then((quotes) => {
        if (isMounted) {
          setStocks(quotes);
          setSelectedTicker((current) => current || quotes[0]?.ticker || "");
        }
      })
      .catch((err) => console.error("Plans quotes error", err));

    return () => {
      isMounted = false;
    };
  }, []);

  const selectedStock = useMemo(
    () => stocks.find((stock) => stock.ticker === selectedTicker),
    [stocks, selectedTicker],
  );
  const sharesEstimate =
    selectedStock && Number(amount) > 0 && selectedStock.price > 0
      ? Number(amount) / selectedStock.price
      : 0;

  function handleCreatePlan() {
    if (!selectedStock || !amount) {
      Alert.alert("Plan incomplete", "Choose a stock and amount first.");
      return;
    }

    // This screen is a design preview. The backend has no plans endpoint yet,
    // so nothing is persisted and the copy says so rather than implying an
    // order was placed.
    if (!user) {
      Alert.alert(
        "Preview only",
        "Recurring plans are not built yet. Log in to see the rest of the app in the meantime.",
        [
          { text: "Keep editing", style: "cancel" },
          { text: "Login", onPress: () => router.push("/login") },
        ],
      );
      return;
    }

    Alert.alert(
      "Preview only - nothing saved",
      `This is what a ${frequency.toLowerCase()} ${paymentMethod} order of ${currency.format(Number(amount) || 0)} into ${selectedStock.ticker} would look like. Recurring plans need a backend endpoint that does not exist yet.`,
    );
  }

  return (
    <Host style={{ flex: 1, backgroundColor: colors.cloud }}>
      <ScrollView style={{ backgroundColor: colors.cloud }}>
        <Column spacing={18} style={{ padding: 18, paddingBottom: 36 }}>
          <Column
            spacing={9}
            style={{
              padding: 22,
              borderRadius: 26,
              backgroundColor: colors.forest,
            }}
          >
            <Column
              alignment="center"
              style={{
                width: 54,
                height: 54,
                borderRadius: 18,
                backgroundColor: colors.heroIcon,
              }}
            >
              <PiggyBank color={colors.gold} size={30} />
            </Column>
            <Text
              textStyle={{
                color: colors.heroSubtle,
                fontWeight: "900",
                fontSize: 12,
              }}
            >
              Recurring investing · design preview
            </Text>
            <Text
              textStyle={{
                color: colors.cream,
                fontWeight: "900",
                fontSize: 34,
              }}
            >
              Build a stock plan
            </Text>
            <Text
              textStyle={{
                color: colors.heroMuted,
                fontWeight: "600",
                lineHeight: 21,
              }}
            >
              Pick an NSE stock, set a Kenyan shilling amount, then choose how
              the money should be collected.
            </Text>
          </Column>

          <Column
            spacing={14}
            style={{
              padding: 18,
              borderRadius: 20,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.line,
            }}
          >
            <Text
              textStyle={{ color: colors.ink, fontWeight: "900", fontSize: 18 }}
            >
              Choose stock
            </Text>
            <ScrollView direction="horizontal" showsIndicators={false}>
              <Row spacing={8}>
                {stocks.map((stock) => {
                  const active = selectedTicker === stock.ticker;
                  return (
                    <Button
                      key={stock.ticker}
                      variant="filled"
                      label={stock.ticker}
                      onPress={() => setSelectedTicker(stock.ticker)}
                      style={{
                        backgroundColor: active ? colors.green : colors.field,
                        borderRadius: 12,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                      }}
                    />
                  );
                })}
              </Row>
            </ScrollView>
            {stocks.length === 0 ? (
              <Text textStyle={{ color: colors.slate, fontWeight: "700" }}>
                Stocks will appear when market data loads.
              </Text>
            ) : null}
          </Column>

          <Column
            spacing={14}
            style={{
              padding: 18,
              borderRadius: 20,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.line,
            }}
          >
            <Text
              textStyle={{ color: colors.ink, fontWeight: "900", fontSize: 18 }}
            >
              Contribution
            </Text>
            <Column spacing={6}>
              <Text textStyle={{ color: colors.ink, fontWeight: "900" }}>
                Amount in KES
              </Text>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                style={{
                  borderWidth: 1,
                  borderColor: colors.line,
                  borderRadius: 12,
                  padding: 12,
                  color: colors.ink,
                  fontSize: 16,
                }}
                placeholder="5000"
                placeholderTextColor={colors.slate}
              />
            </Column>
            <Text textStyle={{ color: colors.slate, fontWeight: "700" }}>
              {`Estimated ${sharesEstimate.toFixed(4)} shares per contribution.`}
            </Text>
          </Column>

          <Column
            spacing={14}
            style={{
              padding: 18,
              borderRadius: 20,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.line,
            }}
          >
            <Text
              textStyle={{ color: colors.ink, fontWeight: "900", fontSize: 18 }}
            >
              Schedule
            </Text>
            <Row spacing={8}>
              {frequencies.map((item) => (
                <Button
                  key={item}
                  variant="filled"
                  label={item}
                  onPress={() => setFrequency(item)}
                  style={{
                    backgroundColor:
                      frequency === item ? colors.green : colors.field,
                    borderRadius: 12,
                  }}
                />
              ))}
            </Row>
            <Column spacing={6}>
              <Text textStyle={{ color: colors.ink, fontWeight: "900" }}>
                Collection day
              </Text>
              <TextInput
                value={day}
                onChangeText={setDay}
                keyboardType="numeric"
                style={{
                  borderWidth: 1,
                  borderColor: colors.line,
                  borderRadius: 12,
                  padding: 12,
                  color: colors.ink,
                  fontSize: 16,
                }}
                placeholder="5"
                placeholderTextColor={colors.slate}
              />
            </Column>
          </Column>

          <Column
            spacing={14}
            style={{
              padding: 18,
              borderRadius: 20,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.line,
            }}
          >
            <Text
              textStyle={{ color: colors.ink, fontWeight: "900", fontSize: 18 }}
            >
              Payment source
            </Text>
            <Column spacing={8}>
              {paymentMethods.map((method) => (
                <Button
                  key={method}
                  variant="filled"
                  label={method}
                  onPress={() => setPaymentMethod(method)}
                  style={{
                    backgroundColor:
                      paymentMethod === method ? colors.green : colors.field,
                    borderRadius: 12,
                  }}
                />
              ))}
            </Column>
          </Column>

          <Column
            spacing={12}
            style={{
              padding: 18,
              borderRadius: 20,
              backgroundColor: colors.mint,
            }}
          >
            <Row alignment="center" spacing={12}>
              <CalendarClock color={colors.gold} size={22} />
              <Text
                textStyle={{
                  color: colors.ink,
                  fontWeight: "900",
                  fontSize: 18,
                }}
              >
                Plan summary
              </Text>
            </Row>
            <Text textStyle={{ color: colors.heroMuted, fontWeight: "600" }}>
              {`${frequency} ${paymentMethod} contribution of ${currency.format(Number(amount) || 0)} into ${selectedStock?.ticker ?? "a selected stock"} around day ${day || "1"}.`}
            </Text>
            <Button
              variant="filled"
              label={user ? "Create plan" : "Login to save plan"}
              onPress={handleCreatePlan}
              style={{
                backgroundColor: colors.green,
                borderRadius: 16,
              }}
            />
          </Column>
        </Column>
      </ScrollView>
    </Host>
  );
}
