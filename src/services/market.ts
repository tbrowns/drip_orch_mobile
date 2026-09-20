const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL ?? "";

export type Announcement = {
  ticker: string;
  company: string;
  dividend_type: number;
  date: string;
  amount_kes: number;
  event_type: string;
  description: string;
};

export type Quote = {
  ticker: string;
  name: string;
  sector?: string | null;
  price: number;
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

function normalizeQuote(raw: RawQuote): Quote {
  const previous = parseNumber(raw.previous);
  const open = parseNumber(raw.open);
  const average = parseNumber(raw.average);
  const price = parseNumber(raw.price) ?? average ?? open ?? previous ?? 0;
  const changePct =
    parseNumber(raw.change_pct) ??
    (previous && price ? ((price - previous) / previous) * 100 : 0);

  return {
    ticker: String(raw.ticker ?? "").trim(),
    name: String(raw.name ?? raw.ticker ?? "Unknown stock").trim(),
    sector: raw.sector ?? null,
    price,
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
    profile: raw.profile ?? null,
    error: raw.error ?? null,
    scraped_at: raw.scraped_at ?? null,
  };
}

async function requestJson<T>(path: string): Promise<T> {
  if (!API_URL) {
    throw new Error("Missing EXPO_PUBLIC_BACKEND_URL");
  }

  const response = await fetch(`${API_URL}${path}`);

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
