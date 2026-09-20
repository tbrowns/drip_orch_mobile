import { currency } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { PortfolioHolding, useAuthStore } from "@/store/authStore";
import { Button, Column, Host, Row, ScrollView, Spacer, Text } from "@expo/ui";
import { router } from "expo-router";
import {
  BadgeCheck,
  Landmark,
  LockKeyhole,
  Smartphone,
  WalletCards,
} from "lucide-react-native";
import { type ReactNode } from "react";

export default function Portfolio() {
  const { colors } = useBrandTheme();
  const { user } = useAuthStore();
  const portfolio = user?.portfolios?.[0];
  const holdings = portfolio?.holdings ?? [];
  const holdingsValue = holdings.reduce(
    (sum, holding) => sum + holding.shares_owned * holding.average_buy_price,
    0,
  );
  const cashBalance = portfolio?.cash_balance ?? 0;
  const totalValue = cashBalance + holdingsValue;

  return (
    <Host style={{ flex: 1, backgroundColor: colors.cloud }}>
      <ScrollView style={{ backgroundColor: colors.cloud }}>
        <Column spacing={12} style={{ padding: 18, paddingBottom: 36 }}>
          <Column
            spacing={6}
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
              <WalletCards color={colors.gold} size={30} />
            </Column>
            <Text textStyle={{ color: colors.heroSubtle, fontWeight: "900" }}>
              PORTFOLIO
            </Text>
            <Text
              textStyle={{
                color: colors.cream,
                fontWeight: "900",
                fontSize: 34,
              }}
            >
              {user ? (portfolio?.name ?? "My portfolio") : "Your vault"}
            </Text>
            <Text textStyle={{ color: colors.heroMuted, fontWeight: "600" }}>
              {user
                ? "Track cash, holdings, payment rails, and CDS readiness."
                : "Sign in when you want Mavuno to remember your holdings and payment setup."}
            </Text>
            <Text
              textStyle={{
                color: colors.gold,
                fontWeight: "900",
                fontSize: 28,
              }}
            >
              {currency.format(totalValue)}
            </Text>
          </Column>

          {!user ? (
            <GuestPortfolio />
          ) : (
            <>
              <Row spacing={12}>
                <StatCard label="Cash" value={currency.format(cashBalance)} />
                <StatCard
                  label="Holdings"
                  value={currency.format(holdingsValue)}
                />
              </Row>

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
                  textStyle={{
                    color: colors.ink,
                    fontWeight: "900",
                    fontSize: 18,
                  }}
                >
                  Holdings
                </Text>
                {holdings.length === 0 ? (
                  <Text textStyle={{ color: colors.slate, fontWeight: "700" }}>
                    No holdings in this portfolio yet.
                  </Text>
                ) : (
                  holdings.map((holding) => (
                    <HoldingRow
                      key={holding.id ?? holding.ticker}
                      holding={holding}
                    />
                  ))
                )}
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
                  textStyle={{
                    color: colors.ink,
                    fontWeight: "900",
                    fontSize: 18,
                  }}
                >
                  Payment methods
                </Text>
                <Column spacing={10}>
                  {user.payment_methods?.length ? (
                    user.payment_methods.map((method) => (
                      <Row
                        key={method.id}
                        alignment="center"
                        spacing={12}
                        style={{
                          padding: 14,
                          borderRadius: 16,
                          backgroundColor: colors.field,
                          borderWidth: 1,
                          borderColor: colors.line,
                        }}
                      >
                        {method.method_type.toLowerCase().includes("mpesa") ? (
                          <Smartphone color={colors.green} size={21} />
                        ) : (
                          <Landmark color={colors.green} size={21} />
                        )}
                        <Column spacing={0}>
                          <Text
                            textStyle={{ color: colors.ink, fontWeight: "900" }}
                          >
                            {method.method_type}
                          </Text>
                          <Text
                            textStyle={{
                              color: colors.slate,
                              fontWeight: "700",
                            }}
                          >
                            {method.phone_number ??
                              method.account_number ??
                              "Payment source connected"}
                          </Text>
                        </Column>
                        <Spacer flexible />
                        {method.is_verified ? (
                          <BadgeCheck color={colors.green} size={20} />
                        ) : null}
                      </Row>
                    ))
                  ) : (
                    <>
                      <PaymentRail
                        icon={<Smartphone color={colors.green} size={22} />}
                        title="M-Pesa"
                        detail="Use your Safaricom number for STK push deposits."
                      />
                      <PaymentRail
                        icon={<Landmark color={colors.green} size={22} />}
                        title="Bank"
                        detail="Add a bank account for transfers and settlements."
                      />
                    </>
                  )}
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
                  textStyle={{
                    color: colors.ink,
                    fontWeight: "900",
                    fontSize: 18,
                  }}
                >
                  CDS readiness
                </Text>
                <Text textStyle={{ color: colors.slate, fontWeight: "700" }}>
                  {user.cds_accounts?.[0]
                    ? `${user.cds_accounts[0].cds_number} is ${user.cds_accounts[0].status}.`
                    : "No CDS account is linked yet."}
                </Text>
              </Column>
            </>
          )}
        </Column>
      </ScrollView>
    </Host>
  );
}

function GuestPortfolio() {
  const { colors } = useBrandTheme();

  return (
    <Column
      spacing={13}
      style={{
        padding: 20,
        borderRadius: 22,
        backgroundColor: colors.guestBg,
      }}
    >
      <LockKeyhole color={colors.gold} size={26} />
      <Text
        textStyle={{ color: colors.cream, fontWeight: "900", fontSize: 20 }}
      >
        Portfolio is optional until it matters.
      </Text>
      <Text textStyle={{ color: colors.heroMuted, fontWeight: "600" }}>
        You can browse markets and shape plans without logging in. Sign in to
        save holdings, payment methods, and CDS progress.
      </Text>
      <Row spacing={10}>
        <Button
          variant="filled"
          label="Login"
          style={{
            backgroundColor: colors.green,
            borderRadius: 16,
            paddingVertical: 13,
          }}
          onPress={() => router.push("/login")}
        />
        <Button
          variant="filled"
          label="Create account"
          style={{
            backgroundColor: colors.cream,
            borderRadius: 16,
            paddingVertical: 13,
          }}
          onPress={() => router.push("/signup")}
        />
      </Row>
    </Column>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  const { colors } = useBrandTheme();

  return (
    <Column
      spacing={5}
      style={{
        padding: 16,
        borderRadius: 18,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.line,
      }}
    >
      <Text textStyle={{ color: colors.slate, fontWeight: "800" }}>
        {label}
      </Text>
      <Text textStyle={{ color: colors.ink, fontWeight: "900", fontSize: 18 }}>
        {value}
      </Text>
    </Column>
  );
}

function HoldingRow({ holding }: { holding: PortfolioHolding }) {
  const { colors } = useBrandTheme();
  const value = holding.shares_owned * holding.average_buy_price;

  return (
    <Row
      alignment="center"
      spacing={12}
      style={{
        height: 68,
        borderWidth: 1,
        borderColor: colors.line,
        paddingTop: 12,
      }}
    >
      <Column
        alignment="center"
        style={{
          width: 42,
          height: 42,
          borderRadius: 14,
          backgroundColor: colors.mint,
        }}
      >
        <Text textStyle={{ color: colors.green, fontWeight: "900" }}>
          {holding.ticker.slice(0, 2)}
        </Text>
      </Column>
      <Column spacing={0}>
        <Text
          textStyle={{ color: colors.ink, fontWeight: "900", fontSize: 16 }}
        >
          {holding.ticker}
        </Text>
        <Text textStyle={{ color: colors.slate, fontWeight: "700" }}>
          {`${holding.shares_owned.toFixed(4)} shares at ${currency.format(holding.average_buy_price)}`}
        </Text>
      </Column>
      <Spacer flexible />
      <Text textStyle={{ color: colors.ink, fontWeight: "900" }}>
        {currency.format(value)}
      </Text>
    </Row>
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

  return (
    <Row
      alignment="center"
      spacing={12}
      style={{
        padding: 14,
        borderRadius: 16,
        backgroundColor: colors.field,
        borderWidth: 1,
        borderColor: colors.line,
      }}
    >
      {icon}
      <Column spacing={0}>
        <Text textStyle={{ color: colors.ink, fontWeight: "900" }}>
          {title}
        </Text>
        <Text textStyle={{ color: colors.slate, fontWeight: "700" }}>
          {detail}
        </Text>
      </Column>
    </Row>
  );
}
