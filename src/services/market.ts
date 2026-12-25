import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE_URL } from "./config";
import {
  normalizeAnnouncement,
  normalizeDetailedQuote,
  normalizeQuoteList,
  parseQuotesCache,
  serializeQuotesCache,
  type Announcement,
  type CachedQuotesEnvelope,
  type DetailedQuote,
  type RawAnnouncement,
  type RawQuote,
  type Quote,
} from "./quote-normalizer";

export {
  PRICE_SOURCE_LABEL,
  normalizeAnnouncement,
  normalizeDetailedQuote,
  normalizeQuote,
  normalizeQuoteList,
  parseNumber,
  parseQuotesCache,
  repairText,
  serializeQuotesCache,
} from "./quote-normalizer";

export type {
  Announcement,
  CachedQuotesEnvelope,
  DetailedQuote,
  DividendSource,
  PriceSource,
  Quote,
  RawAnnouncement,
  RawQuote,
} from "./quote-normalizer";

const QUOTES_CACHE_KEY = "@mavuno/quotes_cache_v1";

let memoryCache: CachedQuotesEnvelope | null = null;

export function getMemoryCachedQuotes(): CachedQuotesEnvelope | null {
  return memoryCache;
}

export async function readCachedQuotes(): Promise<CachedQuotesEnvelope | null> {
  if (memoryCache) {
    return memoryCache;
  }
  try {
    const raw = await AsyncStorage.getItem(QUOTES_CACHE_KEY);
    const parsed = parseQuotesCache(raw);
    if (parsed) {
      memoryCache = parsed;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function writeCachedQuotes(quotes: Quote[]): Promise<void> {
  if (quotes.length === 0) {
    return;
  }
  const now = new Date();
  memoryCache = { cachedAt: now.toISOString(), quotes };
  try {
    await AsyncStorage.setItem(
      QUOTES_CACHE_KEY,
      serializeQuotesCache(quotes, now),
    );
  } catch {
    // Best-effort local cache; ignore storage quota errors.
  }
}

async function requestJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`);

  if (!response.ok) {
    throw new Error(`Request failed with HTTP ${response.status}`);
  }

  return response.json();
}

export async function fetchQuotes(): Promise<Quote[]> {
  const data = await requestJson<{ Quotes?: RawQuote[]; quotes?: RawQuote[] }>(
    "/quotes",
  );
  const rows = data.Quotes ?? data.quotes ?? [];
  const normalized = normalizeQuoteList(rows);
  await writeCachedQuotes(normalized);
  return normalized;
}

export async function fetchDetailedQuote(
  ticker: string,
): Promise<DetailedQuote> {
  const data = await requestJson<RawQuote>(
    `/detailed-quotes/${encodeURIComponent(ticker.trim().toUpperCase())}`,
  );
  return normalizeDetailedQuote(data);
}

export async function fetchUpcomingDividends(): Promise<Announcement[]> {
  const data = await requestJson<{
    Dividends?: RawAnnouncement[];
    dividends?: RawAnnouncement[];
  }>("/dividends/upcoming");

  return (data.Dividends ?? data.dividends ?? [])
    .map(normalizeAnnouncement)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

export async function fetchDividendHistory(
  ticker?: string,
): Promise<Announcement[]> {
  try {
    const query = ticker
      ? `?ticker=${encodeURIComponent(ticker.trim().toUpperCase())}`
      : "";
    const data = await requestJson<{
      Dividends?: RawAnnouncement[];
      dividends?: RawAnnouncement[];
    }>(`/dividends/history${query}`);

    return (data.Dividends ?? data.dividends ?? [])
      .map(normalizeAnnouncement)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  } catch {
    // Endpoint returns 404 before drip-orch redeployment; degrade gracefully.
    return [];
  }
}
