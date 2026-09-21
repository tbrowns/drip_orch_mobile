/**
 * Single source of truth for the backend base URL.
 *
 * EXPO_PUBLIC_* values are inlined into the JS bundle at build time, so this is
 * public by design - it is a hostname, not a credential. Hard-coding the
 * deployed default means a fresh clone runs with no .env file at all; set
 * EXPO_PUBLIC_BACKEND_URL to point the app at a local FastAPI instance instead.
 */
export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_BACKEND_URL ?? "https://drip-orch.fastapicloud.dev"
).replace(/\/+$/, "");

/**
 * The deployment scales to zero, so a cold start can take over a minute while
 * the container boots and the NSE scraper warms its cache. Ten seconds - the
 * axios default this replaces - turned every first request into a failure.
 */
export const API_TIMEOUT_MS = 45_000;
