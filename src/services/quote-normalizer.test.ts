import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  normalizeAnnouncement,
  normalizeDetailedQuote,
  normalizeQuote,
  normalizeQuoteList,
  parseNumber,
  parseQuotesCache,
  repairText,
  serializeQuotesCache,
} from "./quote-normalizer.ts";

describe("parseNumber & repairText", () => {
  it("parses formatted NSE volume, turnover, and KES strings", () => {
    assert.equal(parseNumber("33,138"), 33_138);
    assert.equal(parseNumber("3.39M"), 3_390_000);
    assert.equal(parseNumber("1.5K"), 1_500);
    assert.equal(parseNumber("2B"), 2_000_000_000);
    assert.equal(parseNumber("KES 1.75"), 1.75);
    assert.equal(parseNumber("-"), null);
    assert.equal(parseNumber(""), null);
    assert.equal(parseNumber(null), null);
  });

  it("repairs common UTF-8 / Windows-1252 mojibake in scraped company profiles", () => {
    assert.equal(
      repairText("Kenyaâ€™s largest mobile operator â€“ Safaricom"),
      "Kenya’s largest mobile operator – Safaricom",
    );
    assert.equal(repairText(null), null);
  });
});

describe("normalizeQuote & normalizeDetailedQuote", () => {
  it("picks the best price source and computes percentage change against previous close", () => {
    const q = normalizeQuote({
      ticker: "scom",
      name: "Safaricom Plc",
      previous: 19.5,
      open: 20.0,
      volume: "1.2M",
      turnover: "24M",
    });

    assert.equal(q.ticker, "SCOM");
    assert.equal(q.price, 20.0);
    assert.equal(q.priceSource, "open");
    assert.ok(Math.abs(q.changePct - ((20 - 19.5) / 19.5) * 100) < 1e-6);
    // Falls back to bundled NSE trailing DPS reference when backend omits trailing_dividend
    assert.equal(q.trailingDividend, 1.2);
    assert.equal(q.dividendSource, "reference");
    assert.equal(q.dividendYieldPct, 6.0);
  });

  it("prefers server-supplied trailing_dividend over client fallback", () => {
    const detail = normalizeDetailedQuote({
      ticker: "SCOM",
      name: "Safaricom Plc",
      previous: 20.0,
      average: 20.0,
      trailing_dividend: 1.4,
      dividend_yield_pct: 7.0,
      profile: "East Africaâ€™s telecom leader",
    });

    assert.equal(detail.trailingDividend, 1.4);
    assert.equal(detail.dividendSource, "backend");
    assert.equal(detail.dividendYieldPct, 7.0);
    assert.equal(detail.profile, "East Africa’s telecom leader");
    assert.ok(detail.breakeven !== null);
    assert.ok(detail.breakeven.min_shares_to_reinvest > 0);
  });

  it("deduplicates and sorts quote lists alphabetically", () => {
    const list = normalizeQuoteList([
      { ticker: "KCB", previous: 35 },
      { ticker: "ABSA", previous: 15 },
      { ticker: "KCB", previous: 99 },
      { ticker: "   ", previous: 10 },
    ]);
    assert.deepEqual(
      list.map((q) => q.ticker),
      ["ABSA", "KCB"],
    );
    assert.equal(list[1].price, 35);
  });

  it("normalizes scraped dividend announcements safely", () => {
    const ann = normalizeAnnouncement({
      ticker: "eqty",
      company: "Equity Group",
      amount_kes: "KES 4.25",
      date: "2026-06-30",
      event_type: "Book closure",
    });
    assert.equal(ann.ticker, "EQTY");
    assert.equal(ann.amount_kes, 4.25);
  });
});

describe("cold-start quote cache serialization", () => {
  it("round-trips valid quote snapshots and rejects empty or corrupt payloads", () => {
    const quotes = normalizeQuoteList([{ ticker: "EQTY", open: 48, previous: 47 }]);
    const now = new Date("2026-12-25T09:00:00.000Z");
    const serialized = serializeQuotesCache(quotes, now);
    const parsed = parseQuotesCache(serialized);

    assert.ok(parsed !== null);
    assert.equal(parsed.cachedAt, "2026-12-25T09:00:00.000Z");
    assert.equal(parsed.quotes.length, 1);
    assert.equal(parsed.quotes[0].ticker, "EQTY");

    assert.equal(parseQuotesCache(null), null);
    assert.equal(parseQuotesCache("{not-json"), null);
    assert.equal(
      parseQuotesCache(JSON.stringify({ cachedAt: now.toISOString(), quotes: [] })),
      null,
    );
  });
});
