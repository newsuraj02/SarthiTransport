// ESTIMATE FARE RANGE + DRIVER BID SIGNAL (owner 2026-12-29: "implement these estimate pricing system on Apna Transport app and make estimate signal to drivers to bid around this range";
// contract N142). It is an ESTIMATE, never a fixed / final / guaranteed fare: drivers still send their own fare, the customer chooses, and the customer pays the driver directly (no commission).
//
//   distance_km  = the whole-km trip distance the customer sees (tripKmRounded)
//   extra_km     = max(0, distance_km - 3)
//   estimate_mid = base_fare_up_to_3km + extra_km * per_km_after_3km
//   range_low    = round to nearest 10 of (estimate_mid * (1 + lowPct/100))     default lowPct  = -10
//   range_high   = round to nearest 10 of (estimate_mid * (1 + highPct/100))    default highPct = +20
//   a driver quote above range_high * (1 + warnPct/100) gets a SOFT warning (never blocked)       default warnPct = 30
//
// One row per CUSTOMER-LIST CATEGORY (key = the category's weight limit, the same `listCategoryKg` a booking carries; 999999 = "above 32000 kg"). The owner's 13-row list was mapped onto the app's
// 17 categories: 1250 kg -> 1200, 7000 -> 7500, 35000 -> "above 32000"; the rows the list did not have (1000, 12000, 18000, 32000) are INTERPOLATED between their neighbours and must be
// confirmed by the owner (Admin -> Rates -> Estimate rates; every number is editable without an app release and every change is logged).
// MIRRORED by functions/estimateFare.js (the server stamps the booking and tags every bid with it); scripts/serverTests/estimateFare.cjs + an invariant compare the two copies on random cases.
export const ESTIMATE_CATEGORY_KG = [500, 750, 1000, 1200, 1700, 2000, 2500, 4000, 7500, 10000, 12000, 16000, 18000, 20000, 25000, 32000, 999999];
// [category limit kg, base fare up to 3 km, per km after 3 km, confirmed by the owner?]
const DEFAULT_ROWS = [
  [500, 195, 16, true], [750, 245, 20, true], [1000, 315, 23, false], [1200, 370, 25, true], [1700, 460, 29, true], [2000, 650, 32, true], [2500, 760, 34, true], [4000, 1450, 40, true],
  [7500, 1450, 48, true], [10000, 1950, 55, true], [12000, 2165, 58, false], [16000, 2600, 65, true], [18000, 3000, 70, false], [20000, 3400, 75, true], [25000, 4200, 85, true],
  [32000, 4900, 99, false], [999999, 5200, 105, true],
];
export const DEFAULT_ESTIMATE_RATES = Object.freeze({
  lowPct: -10, highPct: 20, warnPct: 30,
  vehicles: DEFAULT_ROWS.map(([kg, base, perKm, confirmed]) => ({ kg, base, perKm, active: true, ...(confirmed ? {} : { toConfirm: true }) })),
});
const num = (x, d) => { const n = Number(x); return Number.isFinite(n) ? n : d; };
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const round10 = (n) => Math.round(n / 10) * 10;
// Any stored / typed config -> a complete, safe config (missing rows come from the defaults; numbers are clamped; nothing throws).
export function normalizeEstimateRates(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const have = new Map((Array.isArray(r.vehicles) ? r.vehicles : []).filter((v) => v && Number.isFinite(Number(v.kg))).map((v) => [Number(v.kg), v]));
  const vehicles = DEFAULT_ESTIMATE_RATES.vehicles.map((d) => {
    const v = have.get(d.kg);
    if (!v) return { ...d };
    const out = { kg: d.kg, base: clamp(Math.round(num(v.base, d.base)), 0, 999999), perKm: clamp(Math.round(num(v.perKm, d.perKm) * 100) / 100, 0, 99999), active: v.active !== false };
    if (v.toConfirm === true) out.toConfirm = true;
    return out;
  });
  return { lowPct: clamp(Math.round(num(r.lowPct, -10)), -90, 0), highPct: clamp(Math.round(num(r.highPct, 20)), 0, 300), warnPct: clamp(Math.round(num(r.warnPct, 30)), 0, 500), vehicles };
}
// The category limit (key) a booking belongs to: its `listCategoryKg`, snapped to a known key. null when unknown.
export function estimateKeyFor(categoryKg) {
  const kg = Number(categoryKg);
  if (!Number.isFinite(kg) || kg <= 0) return null;
  return ESTIMATE_CATEGORY_KG.includes(kg) ? kg : null;
}
// -> null (no estimate: unknown / inactive category, no distance) | { low, mid, high, base, perKm, distanceKm, categoryKg, lowPct, highPct, warnPct }
export function estimateFareRange({ rates, categoryKg, distanceKm }) {
  const key = estimateKeyFor(categoryKg);
  const km = Number(distanceKm);
  if (key == null || !Number.isFinite(km) || km <= 0) return null;
  const cfg = normalizeEstimateRates(rates);
  const row = cfg.vehicles.find((v) => v.kg === key);
  if (!row || !row.active) return null;
  const dist = Math.round(km); // the whole-km number every screen shows (ONE DISTANCE rule)
  const mid = Math.round(row.base + Math.max(0, dist - 3) * row.perKm);
  return { low: round10(mid * (1 + cfg.lowPct / 100)), mid, high: round10(mid * (1 + cfg.highPct / 100)), base: row.base, perKm: row.perKm, distanceKm: dist, categoryKg: key, lowPct: cfg.lowPct, highPct: cfg.highPct, warnPct: cfg.warnPct };
}
// A quote against the estimate: "below" (under the range), "within", "above" (over the range). null when there is no estimate or the fare is not a number.
export function estimateTag(estimate, fare) {
  const f = Number(fare);
  if (!estimate || !Number.isFinite(Number(estimate.low)) || !Number.isFinite(Number(estimate.high)) || !Number.isFinite(f) || f <= 0) return null;
  if (f < Number(estimate.low)) return "below";
  if (f > Number(estimate.high)) return "above";
  return "within";
}
// The fare above which a driver is gently warned (range_high * (1 + warnPct%)); a fare at or under it is never warned. null without an estimate.
export function estimateWarnLimit(estimate) {
  if (!estimate || !Number.isFinite(Number(estimate.high))) return null;
  const w = Number.isFinite(Number(estimate.warnPct)) ? Number(estimate.warnPct) : 30;
  return Math.round(Number(estimate.high) * (1 + w / 100));
}
export const estimateTooHigh = (estimate, fare) => { const lim = estimateWarnLimit(estimate); const f = Number(fare); return lim != null && Number.isFinite(f) && f > lim; };
// Quick fare chips for the driver: low / mid (nearest 10) / high.
export function estimateChips(estimate) {
  if (!estimate) return [];
  const vals = [Number(estimate.low), round10(Number(estimate.mid)), Number(estimate.high)].filter((n) => Number.isFinite(n) && n > 0);
  return [...new Set(vals)];
}
// What a booking carries (small, no rates): the snapshot drivers and the customer read.
export function estimateSnapshot(est) {
  return est ? { low: est.low, mid: est.mid, high: est.high, distanceKm: est.distanceKm, categoryKg: est.categoryKg, warnPct: est.warnPct } : null;
}

// The rates the app is using RIGHT NOW (settings/main.estimateRates, set once at the App root during render -- the same pattern as the agreed-fare / market switches, so no frozen screen needs a new prop).
let liveRates = null;
export function setLiveEstimateRates(raw) { liveRates = raw && typeof raw === "object" ? raw : null; }
// The estimate a screen shows for a picked category + the trip distance; null = show nothing (never blocks anything).
export function liveEstimate(categoryKg, distanceKm) { return estimateFareRange({ rates: liveRates, categoryKg, distanceKm }); }
