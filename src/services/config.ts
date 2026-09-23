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
 * The deployment scales to zero, so the first request after idle has to wait
 * for the container to boot. A cold start was measured at 89 seconds, so the
 * timeout has to clear that with room to spare - the previous 45s value was
 * justified by that same measurement and still failed every cold request.
 *
 * A warm request returns in well under a second, so this only ever matters for
 * the first call after idle.
 */
export const API_TIMEOUT_MS = 120_000;
