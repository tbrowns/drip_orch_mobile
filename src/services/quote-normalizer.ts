import {
  DEFAULT_ASSUMPTIONS,
  computeBreakEvenLots,
  type BreakEvenLots,
} from "./drip-engine.ts";
import { lookupFallbackTrailingDividend } from "./nse-dividends.ts";

export type Announcement = {
  ticker: string;
  company: string;
  dividend_type: number | string | null;
  date: string;
  amount_kes: number;
  event_type: string;
  description: string;
};

export type PriceSource = "last" | "average" | "open" | "previous" | "none";

export const PRICE_SOURCE_LABEL: Record<PriceSource, string> = {
  last: "Last traded",
  average: "Average today",
  open: "Opening price",
  previous: "Previous close",
  none: "No price",
};

export type DividendSource = "backend" | "reference" | "none";

export type Quote = {
  ticker: string;
  name: string;
  sector?: string | null;
  price: number;
  priceSource: PriceSource;
  previous?: number | null;
  open?: number | null;
  average?: number | null;
  volume?: number | null;
  turnover?: number | null;
  changePct: number;
  trailingDividend: number | null;
  dividendYieldPct: number | null;
  dividendSource: DividendSource;
};

export type DetailedQuote = Quote & {
  deals?: number | null;
  day_range?: string | null;
  week_52_range?: string | null;
  average_volume?: number | null;
  beta?: number | null;
  shares_issued?: number | null;
  year_end?: string | null;
  par_value?: number | null;
  profile?: string | null;
  error?: string | null;
  scraped_at?: string | null;
  breakeven: BreakEvenLots | null;
};

export type RawQuote = {
  ticker?: string | null;
  name?: string | null;
  sector?: string | null;
  price?: number | string | null;
  previous?: number | string | null;
  open?: number | string | null;
  average?: number | string | null;
  volume?: number | string | null;
  turnover?: number | string | null;
  change_pct?: number | string | null;
  deals?: number | string | null;
  day_range?: string | null;
  week_52_range?: string | null;
  average_volume?: number | string | null;
  beta?: number | string | null;
  shares_issued?: number | string | null;
  year_end?: string | null;
  par_value?: number | string | null;
  profile?: string | null;
  error?: string | null;
  scraped_at?: string | null;
  trailing_dividend?: number | string | null;
  dividend_yield_pct?: number | string | null;
  breakeven?: BreakEvenLots | null;
};

export type RawAnnouncement = {
  ticker?: string | null;
  company?: string | null;
  dividend_type?: number | string | null;
  date?: string | null;
  amount_kes?: number | string | null;
  event_type?: string | null;
  description?: string | null;
};

const MOJIBAKE_PAIRS: readonly [string, string][] = [
  ["â€™", "’"],
  ["â€˜", "‘"],
  ["â€œ", "“"],
  ["â€\u009d", "”"],
  ["â€“", "–"],
  ["â€”", "—"],
  ["Â ", " "],
];

export function repairText(value?: string | null): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  let out = String(value);
  for (const [broken, fixed] of MOJIBAKE_PAIRS) {
    if (out.includes(broken)) {
      out = out.split(broken).join(fixed);
    }
  }
  return out.trim();
}

export function parseNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "string") {
    const cleaned = value.trim().replace(/^KES\s+/i, "").replace(/,/g, "");
    if (!cleaned || cleaned === "-") {
      return null;
    }

    const suffix = cleaned.at(-1)?.toUpperCase();
    const multipliers: Record<string, number> = {
      K: 1_000,
      M: 1_000_000,
      B: 1_000_000_000,
    };
    const multiplier = suffix ? multipliers[suffix] : undefined;
    const numericPart = multiplier ? cleaned.slice(0, -1) : cleaned;
    const parsed = Number(numericPart);
    return Number.isFinite(parsed) ? parsed * (multiplier ?? 1) : null;
  }

  return null;
}

function pickPrice(
  last: number | null,
  average: number | null,
  open: number | null,
  previous: number | null,
): [number, PriceSource] {
  if (last && last > 0) return [last, "last"];
  if (average && average > 0) return [average, "average"];
  if (open && open > 0) return [open, "open"];
  if (previous && previous > 0) return [previous, "previous"];
  return [0, "none"];
}

export function normalizeQuote(raw: RawQuote): Quote {
  const ticker = String(raw.ticker ?? "")
    .trim()
    .toUpperCase();
  const previous = parseNumber(raw.previous);
  const open = parseNumber(raw.open);
  const average = parseNumber(raw.average);
  const last = parseNumber(raw.price);

  const [price, priceSource] = pickPrice(last, average, open, previous);
  const changePct =
    parseNumber(raw.change_pct) ??
    (previous && price ? ((price - previous) / previous) * 100 : 0);

  const serverDps = parseNumber(raw.trailing_dividend);
  const fallbackDps = lookupFallbackTrailingDividend(ticker);
  const trailingDividend =
    serverDps && serverDps > 0
      ? serverDps
      : fallbackDps && fallbackDps > 0
        ? fallbackDps
        : null;

  const dividendSource: DividendSource =
    serverDps && serverDps > 0
      ? "backend"
      : fallbackDps && fallbackDps > 0
        ? "reference"
        : "none";

  const dividendYieldPct =
    parseNumber(raw.dividend_yield_pct) ??
    (trailingDividend && price > 0
      ? Math.round((trailingDividend / price) * 10000) / 100
      : null);

  return {
    ticker,
    name: repairText(raw.name ?? ticker) || "Unknown stock",
    sector: repairText(raw.sector),
    price,
    priceSource,
    previous,
    open,
    average,
    volume: parseNumber(raw.volume),
    turnover: parseNumber(raw.turnover),
    changePct,
    trailingDividend,
    dividendYieldPct,
    dividendSource,
  };
}

export function normalizeDetailedQuote(raw: RawQuote): DetailedQuote {
  const base = normalizeQuote(raw);
  const breakeven =
    raw.breakeven ??
    (base.trailingDividend && base.price > 0
      ? computeBreakEvenLots(
          base.price,
          base.trailingDividend,
          1,
          DEFAULT_ASSUMPTIONS,
        )
      : null);

  return {
    ...base,
    deals: parseNumber(raw.deals),
    day_range: repairText(raw.day_range),
    week_52_range: repairText(raw.week_52_range),
    average_volume: parseNumber(raw.average_volume),
    beta: parseNumber(raw.beta),
    shares_issued: parseNumber(raw.shares_issued),
    year_end: repairText(raw.year_end),
    par_value: parseNumber(raw.par_value),
    profile: repairText(raw.profile),
    error: raw.error ?? null,
    scraped_at: raw.scraped_at ?? null,
    breakeven,
  };
}

export function normalizeQuoteList(rows: RawQuote[]): Quote[] {
  const seen = new Set<string>();
  return rows
    .map(normalizeQuote)
    .filter((quote) => {
      if (!quote.ticker || seen.has(quote.ticker)) {
        return false;
      }
      seen.add(quote.ticker);
      return true;
    })
    .sort((a, b) => a.ticker.localeCompare(b.ticker));
}

export function normalizeAnnouncement(raw: RawAnnouncement): Announcement {
  return {
    ticker: String(raw.ticker ?? "")
      .trim()
      .toUpperCase(),
    company: repairText(raw.company ?? raw.ticker) || "NSE issuer",
    dividend_type: raw.dividend_type ?? null,
    date: String(raw.date ?? ""),
    amount_kes: parseNumber(raw.amount_kes) ?? 0,
    event_type: repairText(raw.event_type) || "Dividend",
    description: repairText(raw.description) || "",
  };
}

export type CachedQuotesEnvelope = {
  cachedAt: string;
  quotes: Quote[];
};

export function serializeQuotesCache(
  quotes: Quote[],
  now: Date = new Date(),
): string {
  const payload: CachedQuotesEnvelope = {
    cachedAt: now.toISOString(),
    quotes,
  };
  return JSON.stringify(payload);
}

export function parseQuotesCache(raw: string | null): CachedQuotesEnvelope | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<CachedQuotesEnvelope>;
    if (
      typeof parsed?.cachedAt === "string" &&
      Array.isArray(parsed?.quotes) &&
      parsed.quotes.length > 0
    ) {
      return {
        cachedAt: parsed.cachedAt,
        quotes: parsed.quotes,
      };
    }
    return null;
  } catch {
    return null;
  }
}
