/**
 * ESTIMATE FARE RANGE + DRIVER BID SIGNAL (owner 2026-12-29; contract N142). MIRROR of src/estimateFare.js -- change both together (scripts/serverTests/estimateFare.cjs and an invariant compare them on random cases).
 *
 * It is an ESTIMATE, never a fixed / final / guaranteed fare. mid = base up to 3 km + (km - 3) x per-km after 3 km (whole km, the number the customer sees); the range is mid -10 % .. +20 % rounded to the
 * nearest 10; a driver quote more than 30 % above the top of the range gets a soft warning (never blocked). One row per customer-list category (key = the `listCategoryKg` a booking carries, 999999 =
 * "above 32000 kg"); the rates live in settings/main.estimateRates (Admin edits them, no app release) and fall back to the defaults below.
 *
 * `register` adds ONE trigger: `stampBookingEstimate` writes `bookings/{id}.estimate` (the snapshot drivers and the customer read) the moment a booking is created, from the booking's own `distance` and
 * `listCategoryKg` and the CURRENT rates -- so the range a driver sees is computed by the server, not by whatever the customer's phone wrote. It never throws and never touches any other field.
 */
const ESTIMATE_CATEGORY_KG = [500, 750, 1000, 1200, 1700, 2000, 2500, 4000, 7500, 10000, 12000, 16000, 18000, 20000, 25000, 32000, 999999];
const DEFAULT_ROWS = [
  [500, 195, 16, true], [750, 245, 20, true], [1000, 315, 23, false], [1200, 370, 25, true], [1700, 460, 29, true], [2000, 650, 32, true], [2500, 760, 34, true], [4000, 1450, 40, true],
  [7500, 1450, 48, true], [10000, 1950, 55, true], [12000, 2165, 58, false], [16000, 2600, 65, true], [18000, 3000, 70, false], [20000, 3400, 75, true], [25000, 4200, 85, true],
  [32000, 4900, 99, false], [999999, 5200, 105, true],
];
const DEFAULT_ESTIMATE_RATES = Object.freeze({
  lowPct: -10, highPct: 20, warnPct: 30,
  vehicles: DEFAULT_ROWS.map(([kg, base, perKm, confirmed]) => ({ kg, base, perKm, active: true, ...(confirmed ? {} : { toConfirm: true }) })),
});
const num = (x, d) => { const n = Number(x); return Number.isFinite(n) ? n : d; };
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const round10 = (n) => Math.round(n / 10) * 10;
function normalizeEstimateRates(raw) {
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
function estimateKeyFor(categoryKg) {
  const kg = Number(categoryKg);
  if (!Number.isFinite(kg) || kg <= 0) return null;
  return ESTIMATE_CATEGORY_KG.includes(kg) ? kg : null;
}
function estimateFareRange({ rates, categoryKg, distanceKm }) {
  const key = estimateKeyFor(categoryKg);
  const km = Number(distanceKm);
  if (key == null || !Number.isFinite(km) || km <= 0) return null;
  const cfg = normalizeEstimateRates(rates);
  const row = cfg.vehicles.find((v) => v.kg === key);
  if (!row || !row.active) return null;
  const dist = Math.round(km);
  const mid = Math.round(row.base + Math.max(0, dist - 3) * row.perKm);
  return { low: round10(mid * (1 + cfg.lowPct / 100)), mid, high: round10(mid * (1 + cfg.highPct / 100)), base: row.base, perKm: row.perKm, distanceKm: dist, categoryKg: key, lowPct: cfg.lowPct, highPct: cfg.highPct, warnPct: cfg.warnPct };
}
function estimateTag(estimate, fare) {
  const f = Number(fare);
  if (!estimate || !Number.isFinite(Number(estimate.low)) || !Number.isFinite(Number(estimate.high)) || !Number.isFinite(f) || f <= 0) return null;
  if (f < Number(estimate.low)) return "below";
  if (f > Number(estimate.high)) return "above";
  return "within";
}
function estimateWarnLimit(estimate) {
  if (!estimate || !Number.isFinite(Number(estimate.high))) return null;
  const w = Number.isFinite(Number(estimate.warnPct)) ? Number(estimate.warnPct) : 30;
  return Math.round(Number(estimate.high) * (1 + w / 100));
}
function estimateSnapshot(est) {
  return est ? { low: est.low, mid: est.mid, high: est.high, distanceKm: est.distanceKm, categoryKg: est.categoryKg, warnPct: est.warnPct } : null;
}
// What a bid document records for calibration (owner 2026-12-29: "save estimate_low, estimate_mid, estimate_high, distance_km, vehicle_type, quoted_fare, accepted on every quote").
// `accepted` is the bid's own status (open -> accepted / lost), so it is not repeated here.
function bidEstimateFields(booking, fare) {
  const e = booking && booking.estimate;
  if (!e || !Number.isFinite(Number(e.low)) || !Number.isFinite(Number(e.high))) return {};
  return { estimateLow: Number(e.low), estimateMid: Number(e.mid), estimateHigh: Number(e.high), estimateDistanceKm: Number(e.distanceKm) || null, estimateCategoryKg: Number(e.categoryKg) || null, estimateTag: estimateTag(e, fare) };
}
// -> { write: boolean, estimate } : what the stamp trigger should do for a freshly created booking.
function planEstimateStamp({ booking, rates }) {
  if (!booking) return { write: false, estimate: null };
  const est = estimateSnapshot(estimateFareRange({ rates, categoryKg: booking.listCategoryKg, distanceKm: (Number(booking.distance) || 0) * (booking.returnTrip === true ? 2 : 1) }));
  const had = booking.estimate == null ? null : booking.estimate;
  if (JSON.stringify(est) === JSON.stringify(had)) return { write: false, estimate: est };
  if (est == null && had == null) return { write: false, estimate: null };
  return { write: true, estimate: est };
}
function register({ db, onDocumentCreated }) {
  const out = {};
  if (onDocumentCreated) out.stampBookingEstimate = onDocumentCreated({ document: "bookings/{bookingId}", region: "asia-south1" }, async (event) => {
    try {
      const booking = event.data && event.data.data();
      if (!booking) return;
      const s = await db.collection("settings").doc("main").get();
      const rates = s.exists ? (s.data() || {}).estimateRates : null;
      const plan = planEstimateStamp({ booking, rates });
      if (plan.write) await event.data.ref.update({ estimate: plan.estimate });
    } catch (e) { console.error("[stampBookingEstimate]", e.message); }
  });
  return out;
}
module.exports = { ESTIMATE_CATEGORY_KG, DEFAULT_ESTIMATE_RATES, normalizeEstimateRates, estimateKeyFor, estimateFareRange, estimateTag, estimateWarnLimit, estimateSnapshot, bidEstimateFields, planEstimateStamp, register };
