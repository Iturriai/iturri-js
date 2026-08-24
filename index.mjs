// iturri — client for the Iturri verified market-data API.
// Every bar carries a quality flag; filter on it.
// Data and tooling only — never signals, predictions, or financial advice.

export const BASE_URL = "https://iturri.ai";

// membership token: setToken("...") or ITURRI_TOKEN env (node)
export let token = (typeof process !== "undefined" && process.env?.ITURRI_TOKEN) || null;
export const setToken = (t) => { token = t; };
const authHeaders = () => (token ? { authorization: `Bearer ${token}` } : {});
export const QUALITY = ["verified", "raw", "reconciled", "interpolated", "disputed", "outage"];

async function get(path, params) {
  const url = new URL(BASE_URL + path);
  for (const [k, v] of Object.entries(params ?? {}))
    if (v !== undefined && v !== null) url.searchParams.set(k, v);
  const r = await fetch(url, { headers: authHeaders() });
  if (r.status === 402)
    throw new Error("402 payment required — setToken()/ITURRI_TOKEN with a membership token from https://iturri.ai/subscribe, or pay per-call with an x402 client");
  if (!r.ok) throw new Error(`iturri api ${r.status}: ${(await r.json()).error ?? r.statusText}`);
  return r.json();
}

/** Full catalog: symbols, timeframes, ranges, pricing, quality legend. Free. */
export const catalog = () => get("/api/catalog");

/** Quality-flagged OHLCV rows. tf: "1h" | "1d" | "1d_raw" | "1d_split". */
export async function bars(symbol, tf, { start, end } = {}) {
  const r = await get("/api/bars", { symbol, tf, start, end });
  const { t, o, h, l, c, v, q } = r.data;
  return t.map((ts, i) => ({
    timestamp: new Date(ts * 1000), open: o[i], high: h[i], low: l[i],
    close: c[i], volume: v[i], quality: QUALITY[q[i]] ?? "raw",
  }));
}

/** Leakage-safe feature matrix rows (19 documented features + regime). */
export async function features(symbol, tf, { start, end } = {}) {
  const r = await get("/api/features", { symbol, tf, start, end });
  const { t, ...cols } = r.data;
  return t.map((ts, i) => ({
    timestamp: new Date(ts * 1000),
    ...Object.fromEntries(Object.entries(cols).map(([k, arr]) => [k, arr[i]])),
  }));
}

/** Funding settlement history from listing date. */
export const funding = (symbol, o = {}) => get("/api/funding", { symbol, ...o });
/** Open interest with quality flags (tf: 1h default | 5m archive-native). */
export const openInterest = (symbol, o = {}) => get("/api/oi", { symbol, ...o });
/** Positioning ratios @5m: top-trader + global long/short, taker vol ratio. */
export const longShort = (symbol, o = {}) => get("/api/long_short", { symbol, ...o });
/** Taker buy/sell imbalance + trade counts (tf: 1h|1d). */
export const orderflow = (symbol, o = {}) => get("/api/orderflow", { symbol, ...o });
/** Context series: fear_greed_1d, VIX_1d, DXY_1d, TNX_1d, DJI_1d. */
export const context = (series, o = {}) => get("/api/context", { series, ...o });
/** Curated events (FOMC w/ surprise, halvings, incidents). */
export const events = (o = {}) => get("/api/events", o);
/** Descriptive market-state label at or before a timestamp. */
export const regime = (symbol, timestamp) => get("/api/regime", { symbol, timestamp });
/** Data-quality report for a spec before you backtest on it. */
export const validate = (symbol, tf, o = {}) => get("/api/validate", { symbol, tf, ...o });

/** Signed download URLs: pack "crypto"|"equities", or "tokens" with a symbol. */
export async function bundle(pack, symbol) {
  const r = await fetch(BASE_URL + "/api/bundle", {
    method: "POST", headers: { "content-type": "application/json", ...authHeaders() },
    body: JSON.stringify({ pack, symbol }),
  });
  if (!r.ok) throw new Error(`iturri api ${r.status}`);
  const out = await r.json();
  out.signed_urls = (out.signed_urls ?? []).map((u) => BASE_URL + u);
  return out;
}
