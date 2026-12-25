/**
 * Reference trailing 12-month gross dividends per share (KES) for NSE dividend
 * payers. Used as a client-side fallback when the backend quote payload does
 * not carry `trailing_dividend` yet (e.g. before redeploying drip-orch or when
 * an equity's last announcement aged out of the scraper calendar).
 *
 * Server-supplied `trailing_dividend` values always take precedence over this map.
 */
export const NSE_TRAILING_DIVIDENDS_KES: Readonly<Record<string, number>> = {
  ABSA: 1.75,
  BAT: 50.0,
  BKG: 4.2,
  BOC: 6.05,
  BRIT: 0.5,
  CARB: 1.7,
  CIC: 0.13,
  COOP: 1.5,
  CTUM: 0.6,
  DTK: 7.0,
  EABL: 7.0,
  EQTY: 4.25,
  IMH: 3.0,
  JUB: 14.3,
  KAPU: 4.0,
  KCB: 3.0,
  KEGN: 0.65,
  KNRE: 0.3,
  KPLC: 0.7,
  KUKZ: 10.0,
  LIMT: 1.0,
  NCBA: 4.75,
  NMG: 1.5,
  SASN: 1.5,
  SBIC: 30.7,
  SCBK: 45.0,
  SCOM: 1.2,
  TOTL: 1.92,
  UMME: 2.0,
  WTBK: 35.0,
};

export function lookupFallbackTrailingDividend(
  ticker?: string | null,
): number | null {
  if (!ticker) {
    return null;
  }
  const symbol = ticker.trim().toUpperCase();
  const value = NSE_TRAILING_DIVIDENDS_KES[symbol];
  return typeof value === "number" && value > 0 ? value : null;
}
