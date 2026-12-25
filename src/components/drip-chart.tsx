import { currency, formatCompactKes } from "@/constants/brand";
import { useBrandTheme } from "@/hooks/use-brand-theme";
import { type DripInputs, type DripPeriod, type DripTotals } from "@/services/drip";
import { useMemo, useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
} from "react-native-svg";

type ChartPoint = {
  label: string;
  period: number;
  year: number;
  dripValue: number;
  cashValue: number;
  shares: number;
};

export function DripGrowthChart({
  inputs,
  periods,
  totals,
}: {
  inputs: DripInputs;
  periods: DripPeriod[];
  totals: DripTotals;
}) {
  const { colors, isDark } = useBrandTheme();
  const { width: screenWidth } = useWindowDimensions();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const points = useMemo<ChartPoint[]>(() => {
    const initialValue = totals.initial_shares * inputs.price;
    const start: ChartPoint = {
      label: "Start",
      period: 0,
      year: 0,
      dripValue: initialValue,
      cashValue: initialValue,
      shares: totals.initial_shares,
    };

    const { list } = periods.reduce<{ sum: number; list: ChartPoint[] }>(
      (acc, p) => {
        const nextSum = acc.sum + p.net_dividend;
        const cashCounterfactual = totals.initial_shares * p.price + nextSum;
        return {
          sum: nextSum,
          list: [
            ...acc.list,
            {
              label:
                inputs.payments_per_year > 1
                  ? `Yr ${p.year} · P${p.payment_in_year}`
                  : `Year ${p.year}`,
              period: p.period,
              year: p.year,
              dripValue: p.portfolio_value,
              cashValue: cashCounterfactual,
              shares: p.shares_end,
            },
          ],
        };
      },
      { sum: 0, list: [] },
    );

    return [start, ...list];
  }, [inputs, periods, totals]);

  const activePoint =
    selectedIndex !== null && points[selectedIndex]
      ? points[selectedIndex]
      : points[points.length - 1];

  // Responsive SVG dimensions inside padded card
  const containerMax = Math.min(screenWidth - 74, 780);
  const chartWidth = Math.max(240, containerMax);
  const chartHeight = 190;
  const padTop = 16;
  const padBottom = 24;
  const padLeft = 6;
  const padRight = 6;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const allValues = points.flatMap((pt) => [pt.dripValue, pt.cashValue]);
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const spread = rawMax - rawMin;
  const minVal = spread > 0 ? Math.max(0, rawMin - spread * 0.12) : rawMin * 0.9;
  const maxVal = spread > 0 ? rawMax + spread * 0.12 : rawMax * 1.1 || 100;
  const valRange = Math.max(1, maxVal - minVal);

  const getX = (idx: number) =>
    padLeft + (points.length <= 1 ? 0 : (idx / (points.length - 1)) * plotW);
  const getY = (val: number) =>
    padTop + plotH - ((val - minVal) / valRange) * plotH;

  const dripLinePath = points
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(pt.dripValue).toFixed(1)}`)
    .join(" ");

  const dripAreaPath = `${dripLinePath} L ${getX(points.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const cashLinePath = points
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(pt.cashValue).toFixed(1)}`)
    .join(" ");

  const activeIdx =
    selectedIndex !== null && points[selectedIndex]
      ? selectedIndex
      : points.length - 1;
  const activeX = getX(activeIdx);
  const activeDripY = getY(activePoint.dripValue);
  const activeCashY = getY(activePoint.cashValue);

  // Pick up to 5 milestone pills for quick inspection
  const milestoneIndices = useMemo(() => {
    if (points.length <= 5) {
      return points.map((_, idx) => idx);
    }
    const last = points.length - 1;
    return Array.from(
      new Set([
        0,
        Math.round(last * 0.25),
        Math.round(last * 0.5),
        Math.round(last * 0.75),
        last,
      ]),
    );
  }, [points]);

  const activeDelta = activePoint.dripValue - activePoint.cashValue;
  const deltaPositive = activeDelta >= 0;

  return (
    <View style={{ gap: 14 }}>
      {/* Live inspected point readout */}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 10,
          padding: 12,
          borderRadius: 16,
          borderCurve: "continuous",
          backgroundColor: colors.field,
        }}
      >
        <View style={{ gap: 2 }}>
          <Text
            style={{
              color: colors.slate,
              fontSize: 11,
              fontWeight: "800",
              textTransform: "uppercase",
              letterSpacing: 0.6,
            }}
          >
            {activePoint.label} · {activePoint.shares.toLocaleString("en-KE", { maximumFractionDigits: 2 })} shares
          </Text>
          <Text
            selectable
            style={{
              color: colors.ink,
              fontSize: 20,
              fontWeight: "900",
              fontVariant: ["tabular-nums"],
            }}
          >
            {currency.format(activePoint.dripValue)}
          </Text>
        </View>

        <View style={{ alignItems: "flex-end", gap: 2 }}>
          <Text
            style={{
              color: colors.slate,
              fontSize: 12,
              fontWeight: "600",
              fontVariant: ["tabular-nums"],
            }}
          >
            Cash path: {currency.format(activePoint.cashValue)}
          </Text>
          <Text
            style={{
              color: deltaPositive ? colors.green : colors.red,
              fontSize: 13,
              fontWeight: "800",
              fontVariant: ["tabular-nums"],
            }}
          >
            {deltaPositive ? "+" : "-"}
            {currency.format(Math.abs(activeDelta))} DRIP edge
          </Text>
        </View>
      </View>

      {/* Chart Canvas */}
      <View style={{ alignItems: "center" }}>
        <View
          style={{
            width: chartWidth,
            position: "relative",
          }}
        >
          <Svg width={chartWidth} height={chartHeight}>
            <Defs>
              <LinearGradient id="dripFill" x1="0" y1="0" x2="0" y2="1">
                <Stop
                  offset="0%"
                  stopColor={colors.green}
                  stopOpacity={isDark ? "0.34" : "0.24"}
                />
                <Stop
                  offset="100%"
                  stopColor={colors.green}
                  stopOpacity="0.01"
                />
              </LinearGradient>
            </Defs>

            {/* Horizontal reference gridlines */}
            {[0, 0.5, 1].map((ratio) => {
              const y = padTop + plotH * ratio;
              return (
                <Line
                  key={ratio}
                  x1={padLeft}
                  y1={y}
                  x2={chartWidth - padRight}
                  y2={y}
                  stroke={colors.line}
                  strokeDasharray="3 4"
                  strokeWidth={1}
                />
              );
            })}

            {/* Active vertical guide */}
            <Line
              x1={activeX}
              y1={padTop}
              x2={activeX}
              y2={padTop + plotH}
              stroke={colors.gold}
              strokeWidth={1.5}
              strokeDasharray="3 3"
            />

            {/* Area & Curves */}
            <Path d={dripAreaPath} fill="url(#dripFill)" />
            <Path
              d={cashLinePath}
              fill="none"
              stroke={colors.gold}
              strokeWidth={2}
              strokeDasharray="5 4"
              strokeLinecap="round"
            />
            <Path
              d={dripLinePath}
              fill="none"
              stroke={colors.green}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Active Markers */}
            <Circle
              cx={activeX}
              cy={activeCashY}
              r={4.5}
              fill={colors.gold}
              stroke={colors.card}
              strokeWidth={2}
            />
            <Circle
              cx={activeX}
              cy={activeDripY}
              r={5.5}
              fill={colors.green}
              stroke={colors.card}
              strokeWidth={2.5}
            />
          </Svg>

          {/* Y-axis scale labels overlaid cleanly */}
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 2,
              right: 6,
            }}
          >
            <Text
              style={{
                color: colors.muted,
                fontSize: 10,
                fontWeight: "700",
                fontVariant: ["tabular-nums"],
              }}
            >
              {formatCompactKes(maxVal)}
            </Text>
          </View>
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              bottom: 6,
              left: 6,
            }}
          >
            <Text
              style={{
                color: colors.muted,
                fontSize: 10,
                fontWeight: "700",
                fontVariant: ["tabular-nums"],
              }}
            >
              {formatCompactKes(minVal)}
            </Text>
          </View>
        </View>
      </View>

      {/* Interactive milestone scrubber */}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 6,
          justifyContent: "space-between",
        }}
      >
        {milestoneIndices.map((idx) => {
          const pt = points[idx];
          const isSelected = activeIdx === idx;
          return (
            <Pressable
              key={pt.period}
              onPress={() => setSelectedIndex(idx)}
              style={{
                flex: 1,
                minWidth: 52,
                paddingVertical: 7,
                paddingHorizontal: 8,
                borderRadius: 10,
                borderCurve: "continuous",
                alignItems: "center",
                backgroundColor: isSelected ? colors.forest : colors.field,
                borderWidth: 1,
                borderColor: isSelected ? colors.forest : colors.line,
              }}
            >
              <Text
                style={{
                  color: isSelected ? colors.gold : colors.slate,
                  fontSize: 11,
                  fontWeight: "800",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {idx === 0 ? "Start" : `Y${pt.year}`}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Legend */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 18,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View
            style={{
              width: 14,
              height: 3.5,
              borderRadius: 99,
              backgroundColor: colors.green,
            }}
          />
          <Text style={{ color: colors.slate, fontSize: 12, fontWeight: "700" }}>
            DRIP reinvested
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View
            style={{
              width: 14,
              height: 3,
              borderRadius: 99,
              backgroundColor: colors.gold,
            }}
          />
          <Text style={{ color: colors.slate, fontSize: 12, fontWeight: "700" }}>
            Dividends kept as cash
          </Text>
        </View>
      </View>
    </View>
  );
}
