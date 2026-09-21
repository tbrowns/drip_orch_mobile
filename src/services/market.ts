import { API_BASE_URL } from "./config";

export type Announcement = {
  ticker: string;
  company: string;
  dividend_type: number;
  date: string;
  amount_kes: number;
  event_type: string;
  description: string;
};

/**
 * Which field the displayed price actually came from. The NSE scraper does not
 * publish a last-traded price on /quotes - only previous close, open, and (on
 * the detailed endpoint) the day's average - so the UI has to say what it is
 * showing rather than call an opening price "the price".
 */
export type PriceSource = "last" | "average" | "open" | "previous" | "none";

export const PRICE_SOURCE_LABEL: Record<PriceSource, string> = {
  last: "Last traded",
  average: "Average today",
  open: "Opening price",
  previous: "Previous close",
  none: "No price",
};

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
};

type RawQuote = Partial<DetailedQuote> & {
  price?: number | string | null;
  change_pct?: number | string | null;
};

function parseNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "string") {
    const cleaned = value.trim().replace(/,/g, "");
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

/**
 * Pick the most meaningful price the payload actually carries, and report
 * which one it was. /quotes currently ships no `price` field at all, so in
 * practice list rows show the opening price and say so.
 */
function pickPrice(
  last: number | null,
  average: number | null,
  open: number | null,
  previous: number | null,
): [number, PriceSource] {
  if (last) return [last, "last"];
  if (average) return [average, "average"];
  if (open) return [open, "open"];
  if (previous) return [previous, "previous"];
  return [0, "none"];
}

/**
 * The upstream scraper stores UTF-8 that was decoded as cp1252 somewhere up the
 * chain, so company profiles arrive full of "Kenya\u00e2\u20ac\u2122s" where "Kenya's" belongs.
 * Repairing the handful of sequences that actually occur is cheaper and safer
 * than reaching for TextDecoder, which is not guaranteed on every React Native
 * engine. The table is written as escapes so it survives an editor or a linter
 * that would otherwise normalise the control characters away.
 */
const MOJIBAKE: [string, string][] = [
  ["\u00e2\u20ac\u2122", "\u2019"], // right single quote
  ["\u00e2\u20ac\u02dc", "\u2018"], // left single quote
  ["\u00e2\u20ac\u0153", "\u201c"], // left double quote
  ["\u00e2\u20ac\u009d", "\u201d"], // right double quote
  ["\u00e2\u20ac\u009c", "\u201c"], // left double quote, control-char variant
  ["\u00e2\u20ac\u201d", "\u2014"], // em dash
  ["\u00e2\u20ac\u201c", "\u2013"], // en dash
  ["\u00e2\u20ac\u00a6", "\u2026"], // ellipsis
  ["\u00e2\u20ac\u00a2", "\u2022"], // bullet
  ["\u00c2\u00a0", " "], // non-breaking space
];

export function repairMojibake(value: string): string {
  if (!value.includes("\u00e2") && !value.includes("\u00c2")) {
    return value;
  }
  let out = value;
  for (const [from, to] of MOJIBAKE) {
    out = out.split(from).join(to);
  }
  return out.split("\u00c2").join("");
}

function normalizeQuote(raw: RawQuote): Quote {
  const previous = parseNumber(raw.previous);
  const open = parseNumber(raw.open);
  const average = parseNumber(raw.average);
  const last = parseNumber(raw.price);

  const [price, priceSource] = pickPrice(last, average, open, previous);
  const changePct =
    parseNumber(raw.change_pct) ??
    (previous && price ? ((price - previous) / previous) * 100 : 0);

  return {
    ticker: String(raw.ticker ?? "").trim(),
    name: repairMojibake(String(raw.name ?? raw.ticker ?? "Unknown stock").trim()),
    sector: raw.sector ?? null,
    price,
    priceSource,
    previous,
    open,
    average,
    volume: parseNumber(raw.volume),
    turnover: parseNumber(raw.turnover),
    changePct,
  };
}

function normalizeDetailedQuote(raw: RawQuote): DetailedQuote {
  return {
    ...normalizeQuote(raw),
    deals: parseNumber(raw.deals),
    day_range: raw.day_range ?? null,
    week_52_range: raw.week_52_range ?? null,
    average_volume: parseNumber(raw.average_volume),
    beta: parseNumber(raw.beta),
    shares_issued: parseNumber(raw.shares_issued),
    year_end: raw.year_end ?? null,
    par_value: parseNumber(raw.par_value),
    profile: raw.profile ? repairMojibake(raw.profile) : null,
    error: raw.error ?? null,
    scraped_at: raw.scraped_at ?? null,
  };
}

async function requestJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`);

  if (!response.ok) {
    throw new Error(`Request failed with HTTP ${response.status}`);
  }

  return response.json();
}

export async function fetchQuotes() {
  const data = await requestJson<{ Quotes?: RawQuote[]; quotes?: RawQuote[] }>(
    "/quotes",
  );
  const rows = data.Quotes ?? data.quotes ?? [];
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

export async function fetchDetailedQuote(ticker: string) {
  const data = await requestJson<RawQuote>(
    `/detailed-quotes/${encodeURIComponent(ticker)}`,
  );
  return normalizeDetailedQuote(data);
}

export async function fetchUpcomingDividends() {
  const data = await requestJson<{
    Dividends?: Announcement[];
    dividends?: Announcement[];
  }>("/dividends/upcoming");

  return (data.Dividends ?? data.dividends ?? []).sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );
}
