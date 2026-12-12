/**
 * AGREED FARE (owner 2026-12-12: "keep the whole app pricing in background (not to be shown to customer and driver). I want a new screen in between Entering Drop and OTP with a call
 * button and Enter Fare on the Driver and Customer screen (anyone enters works and loads the OTP screen)"; disputes: "find a solution"; "average the 5 trips fare of the same / similar
 * location").
 *
 * How it works: while Admin has switched "Agreed fare" ON, a customer's booking is created with `fareFlow: "agree"`, `fare: null` (the app's own formula fare is kept in the background as
 * `systemFare`, never shown to the customer or the driver, not in the ring text). When a driver accepts, BOTH phones show the "agree the fare" screen. Either one enters the fare
 * (callable `setAgreedFare`, first one wins, inside a transaction): `fare` becomes the agreed number, `fareEnteredBy` / `fareAgreedAt` are stamped, and only then does the OTP step open
 * (`verifyPickupOtp` and the fleet trip link refuse an OTP before that). A booking made without `fareFlow` (older app, Admin-booked, switch off) behaves exactly as before.
 *
 * Disputes: every agreed fare is compared with (a) the average of the last 5 comparable trips (same category, pickup AND drop within 3 km, same one-way / round trip, not disputed;
 * at least 3 needed) and, with fewer, (b) the hidden system fare. More than 40% above or below = `fareFlag` "high" / "low", shown to Admin. The other person can tap "Wrong fare"
 * (`reportWrongFare`) which stamps `fareDispute` for Admin to call about. Nothing blocks the trip -- the owner chose "anyone enters, both move on".
 * SAVED ROUTES (owner 2026-12-12: "track these Agreed fare price in the Saved Route so that you can create an average of 5 and put it up in the database automatically"): when an agreed
 * trip is COMPLETED, `autoSaveAgreedRoute` takes the newest 5 completed, undisputed, one-way trips of the same category whose pickup AND drop are within 3 km of this one (at least 3; with 4+ a
 * trip below half / above double their median is left out), and writes their average as an `adminRouteFares` row marked `auto: true` -- the same Saved Routes the Admin Rate Calculator writes,
 * so it is read by the same fare table. A route the Admin has hand-priced (any row without `auto`) is NEVER touched; an auto row is only refreshed by this function, and editing it in the
 * calculator turns it into a normal hand-set row. Round trips and disputed trips are never counted. The stored `agreedFare` is the fare WITHOUT the halting / extra charges added at completion.
 * Everything here is pure (testable without Firebase) except `register`, which only reads / writes Firestore.
 */
const MAX_FARE = 999999;
const REF_MIN_TRIPS = 3, REF_TRIPS = 5, REF_RADIUS_KM = 3, FLAG_RATIO = 0.4;

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// "3,000" / "3000" / 3000 -> 3000; anything that is not a whole rupee amount between 1 and 999999 -> null.
function parseFare(v) {
  const n = typeof v === "string" ? Number(v.replace(/[,\s₹]/g, "")) : Number(v);
  return Number.isInteger(n) && n >= 1 && n <= MAX_FARE ? n : null;
}

const isNum = (x) => typeof x === "number" && Number.isFinite(x);
// The fare the two people agreed on, without the extra / halting charges that completeBooking adds onto `fare` at the end of the trip.
function agreedBase(b) {
  const a = Number(b && b.agreedFare); if (a > 0) return a;
  const f = Number(b && b.fare); if (!(f > 0)) return null;
  const base = Math.round(f - (Number(b.extraCharge) || 0));
  return base > 0 ? base : null;
}
const categoryOf = (b) => (b.listCategoryKg != null ? Number(b.listCategoryKg) : b.tierMaxKg != null ? Number(b.tierMaxKg) : null);

// history: bookings that were agreed (any shape with the booking fields). -> { avg, count } or null (fewer than REF_MIN_TRIPS comparable trips).
function referenceFare(history, b) {
  if (![b.pickupLat, b.pickupLng, b.dropLat, b.dropLng].every(isNum)) return null;
  const cat = categoryOf(b);
  const close = (h) => [h.pickupLat, h.pickupLng, h.dropLat, h.dropLng].every(isNum)
    && haversineKm(b.pickupLat, b.pickupLng, h.pickupLat, h.pickupLng) <= REF_RADIUS_KM && haversineKm(b.dropLat, b.dropLng, h.dropLat, h.dropLng) <= REF_RADIUS_KM;
  const rows = (history || []).filter((h) => h && h.id !== b.id && h.fareAgreedAt && agreedBase(h) != null && h.status !== "Cancelled" && !h.fareDispute
    && !!h.returnTrip === !!b.returnTrip && categoryOf(h) === cat && close(h))
    .sort((x, y) => Number(y.fareAgreedAt) - Number(x.fareAgreedAt)).slice(0, REF_TRIPS);
  if (rows.length < REF_MIN_TRIPS) return null;
  return { avg: Math.round(rows.reduce((s, h) => s + agreedBase(h), 0) / rows.length), count: rows.length };
}

// -> "high" | "low" | null, and what it was compared with.
function fareFlag(fare, reference, systemFare) {
  const base = reference ? reference.avg : (isNum(Number(systemFare)) && Number(systemFare) > 0 ? Number(systemFare) : null);
  if (!base) return { flag: null, base: null, basis: null };
  const r = fare / base;
  return { flag: r > 1 + FLAG_RATIO ? "high" : r < 1 - FLAG_RATIO ? "low" : null, base, basis: reference ? "typical" : "system" };
}

// ---- Saved Routes: the average of the newest 5 comparable completed trips -------------------------------------------------------------------------------------------------
const AUTO_MIN_TRIPS = 3, AUTO_TRIPS = 5, AUTO_ROUTE_MATCH_KM = 25, CITY_KM = 30;
const median = (a) => { const x = [...a].sort((p, q) => p - q), m = x.length >> 1; return x.length % 2 ? x[m] : (x[m - 1] + x[m]) / 2; };
// The same matching radius the app uses when it reads a saved route (src/App.jsx routeMatchRadiusKm): at least 25 km, 15% of the route's length, at most 60 km.
const matchRadiusKm = (b) => Math.min(60, Math.max(AUTO_ROUTE_MATCH_KM, haversineKm(b.pickupLat, b.pickupLng, b.dropLat, b.dropLng) * 0.15));
const rowNear = (r, b, radius) => [r.pickupLat, r.pickupLng, r.dropLat, r.dropLng].every(isNum) && haversineKm(b.pickupLat, b.pickupLng, r.pickupLat, r.pickupLng) <= radius && haversineKm(b.dropLat, b.dropLng, r.dropLat, r.dropLng) <= radius;
// history: bookings (with id); rows: the adminRouteFares documents (with id). -> { ok:false, reason } | { ok:true, id, doc, count, avg }
function planAutoRoute({ booking: b, history, rows, now, settings }) {
  if (!b || b.fareFlow !== "agree" || b.status !== "Completed") return { ok: false, reason: "not_eligible" };
  if (b.returnTrip) return { ok: false, reason: "round_trip" };
  if (b.fareDispute) return { ok: false, reason: "disputed" };
  if (agreedBase(b) == null) return { ok: false, reason: "no_fare" };
  if (![b.pickupLat, b.pickupLng, b.dropLat, b.dropLng].every(isNum)) return { ok: false, reason: "no_coordinates" };
  const tier = Number(b.tierMaxKg); if (!(tier > 0)) return { ok: false, reason: "no_tier" };
  const close = (h) => [h.pickupLat, h.pickupLng, h.dropLat, h.dropLng].every(isNum) && haversineKm(b.pickupLat, b.pickupLng, h.pickupLat, h.pickupLng) <= REF_RADIUS_KM && haversineKm(b.dropLat, b.dropLng, h.dropLat, h.dropLng) <= REF_RADIUS_KM;
  const seen = new Set();
  let cohort = [{ ...b }, ...(history || [])].filter((h) => { if (!h || seen.has(h.id)) return false; seen.add(h.id); return true; })
    .filter((h) => h.fareFlow === "agree" && h.status === "Completed" && !h.returnTrip && !h.fareDispute && agreedBase(h) != null && Number(h.tierMaxKg) === tier && close(h))
    .sort((x, y) => Number(y.completedAt || y.fareAgreedAt || 0) - Number(x.completedAt || x.fareAgreedAt || 0)).slice(0, AUTO_TRIPS);
  if (cohort.length >= 4) { const m = median(cohort.map(agreedBase)); cohort = cohort.filter((h) => agreedBase(h) >= m * 0.5 && agreedBase(h) <= m * 2); }
  if (cohort.length < AUTO_MIN_TRIPS) return { ok: false, reason: "not_enough_trips", have: cohort.length };
  const avg = Math.round(cohort.reduce((s, h) => s + agreedBase(h), 0) / cohort.length);
  const km = Number(b.distance);
  const zone = b.fareZone === "out" || b.fareZone === "in" ? b.fareZone : (km > CITY_KM ? "out" : "in");
  const radius = matchRadiusKm(b);
  const same = (rows || []).filter((r) => Number(r.tierMaxKg) === tier && (r.zone || "in") === zone && !r.isReturn && rowNear(r, b, radius));
  if (same.some((r) => !r.auto)) return { ok: false, reason: "hand_set_rate_exists" }; // a rate the Admin set by hand always wins and is never touched
  const existing = same.find((r) => r.auto);
  const id = existing ? existing.id : `auto__${tier}__${zone}__${Math.round(b.pickupLat * 30)}_${Math.round(b.pickupLng * 30)}__${Math.round(b.dropLat * 30)}_${Math.round(b.dropLng * 30)}`;
  const st = settings || {};
  const doc = {
    pickupName: String(b.pickup || "").trim(), dropName: String(b.drop || "").trim(),
    pickupKey: String(b.pickup || "").trim().toLowerCase().replace(/\s+/g, " "), dropKey: String(b.drop || "").trim().toLowerCase().replace(/\s+/g, " "),
    pickupLat: b.pickupLat, pickupLng: b.pickupLng, dropLat: b.dropLat, dropLng: b.dropLng,
    estimatedKm: isNum(km) ? km : null, tierMaxKg: tier, veh: `${tier} kg`, zone,
    fix: 0, per: 0, totalFare: avg, manual: false, rateBasis: "km", tons: null, perTon: null, isReturn: false, returnPct: null, driverEntry: null,
    dieselAtSave: isNum(Number(st.dieselPricePerLitre)) && Number(st.dieselPricePerLitre) > 0 ? Number(st.dieselPricePerLitre) : 98,
    marketAtSave: isNum(Number(st.marketAdjustPct)) ? Math.round(Number(st.marketAdjustPct)) : 0,
    updatedAt: now,
    auto: true, autoCount: cohort.length, autoTripIds: cohort.map((h) => h.id),
  };
  return { ok: true, id, doc, count: cohort.length, avg };
}

const sideOf = (b, phone) => (phone === `+91${b.customerMobile}` ? "customer" : phone === `+91${b.driverMobile}` ? "driver" : null);

// The rule for entering the fare. `reference` is looked up by the caller (a failed lookup = null). -> { ok:false, reason } | { ok:true, already:true, fare, by } | { ok:true, update, fare, by }
function planSetFare({ booking: b, callerPhone, fare: rawFare, reference, now }) {
  if (!b) return { ok: false, reason: "not_found" };
  const side = sideOf(b, callerPhone);
  if (!side) return { ok: false, reason: "not_participant" };
  if (b.fareFlow !== "agree") return { ok: false, reason: "not_agreed_fare_booking" };
  if (b.fareAgreedAt) return { ok: true, already: true, fare: b.fare, by: b.fareEnteredBy || null };
  if (b.status !== "Ongoing" || !b.driverMobile) return { ok: false, reason: "no_driver_yet" };
  const fare = parseFare(rawFare);
  if (fare == null) return { ok: false, reason: "bad_fare" };
  const f = fareFlag(fare, reference, b.systemFare);
  return { ok: true, fare, by: side, update: { fare, agreedFare: fare, fareAgreedAt: now, fareEnteredBy: side, fareReference: reference ? reference.avg : null, fareReferenceCount: reference ? reference.count : 0, fareFlag: f.flag, fareFlagBase: f.base } };
}

function planReportWrongFare({ booking: b, callerPhone, now }) {
  if (!b) return { ok: false, reason: "not_found" };
  const side = sideOf(b, callerPhone);
  if (!side) return { ok: false, reason: "not_participant" };
  if (b.fareFlow !== "agree" || !b.fareAgreedAt) return { ok: false, reason: "no_agreed_fare" };
  if (b.fareDispute) return { ok: true, already: true };
  return { ok: true, update: { fareDispute: { by: side, at: now } } };
}

function register({ db, callerPhoneFromAuth, onCall, HttpsError, onDocumentUpdated }) {
  const out = {};
  const need = (request) => { const phone = callerPhoneFromAuth(request.auth && request.auth.token); if (!phone) throw new HttpsError("unauthenticated", "Sign in required."); return phone; };
  const loadHistory = async () => {
    try { const s = await db.collection("bookings").where("fareFlow", "==", "agree").limit(500).get(); return s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((h) => h.fareAgreedAt); }
    catch (e) { console.error("[setAgreedFare] reference lookup failed:", e.message); return []; }
  };
  out.setAgreedFare = onCall({ region: "asia-south1" }, async (request) => {
    const phone = need(request);
    const { bookingId, fare } = request.data || {};
    if (!bookingId || typeof bookingId !== "string") throw new HttpsError("invalid-argument", "bookingId is required.");
    const ref = db.collection("bookings").doc(bookingId);
    const first = await ref.get();
    if (!first.exists) return { ok: false, reason: "not_found" };
    const history = await loadHistory();
    const reference = referenceFare(history, { id: bookingId, ...first.data() });
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const plan = planSetFare({ booking: snap.exists ? snap.data() : null, callerPhone: phone, fare, reference, now: Date.now() });
      if (plan.ok && plan.update) tx.update(ref, plan.update);
      return plan.ok ? { ok: true, fare: plan.fare, by: plan.by, ...(plan.already ? { already: true } : {}) } : { ok: false, reason: plan.reason };
    });
  });
  // SAVED ROUTES: the moment an agreed-fare trip is Completed, refresh the automatic average for its route (see the header). Never throws; a failure only logs.
  if (onDocumentUpdated) out.autoSaveAgreedRoute = onDocumentUpdated({ document: "bookings/{bookingId}", region: "asia-south1" }, async (event) => {
    try {
      const before = event.data && event.data.before && event.data.before.data(), after = event.data && event.data.after && event.data.after.data();
      if (!before || !after || before.status === "Completed" || after.status !== "Completed" || after.fareFlow !== "agree") return;
      const booking = { id: event.params.bookingId, ...after };
      const hs = await db.collection("bookings").where("fareFlow", "==", "agree").limit(500).get();
      const history = hs.docs.map((d) => ({ id: d.id, ...d.data() })).filter((h) => h.status === "Completed");
      const rows = (await db.collection("adminRouteFares").limit(3000).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
      const sSnap = await db.collection("settings").doc("main").get();
      const plan = planAutoRoute({ booking, history, rows, now: Date.now(), settings: sSnap.exists ? sSnap.data() : {} });
      if (!plan.ok) { console.log(`[autoSaveAgreedRoute] ${booking.id}: ${plan.reason}${plan.have != null ? ` (${plan.have} comparable trips)` : ""}`); return; }
      await db.collection("adminRouteFares").doc(plan.id).set(plan.doc);
      console.log(`[autoSaveAgreedRoute] ${booking.id}: saved route ${plan.id} = ${plan.avg} (average of ${plan.count} agreed fares)`);
    } catch (e) { console.error("[autoSaveAgreedRoute]", e.message); }
  });
  out.reportWrongFare = onCall({ region: "asia-south1" }, async (request) => {
    const phone = need(request);
    const { bookingId } = request.data || {};
    if (!bookingId || typeof bookingId !== "string") throw new HttpsError("invalid-argument", "bookingId is required.");
    const ref = db.collection("bookings").doc(bookingId);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const plan = planReportWrongFare({ booking: snap.exists ? snap.data() : null, callerPhone: phone, now: Date.now() });
      if (plan.ok && plan.update) tx.update(ref, plan.update);
      return plan.ok ? { ok: true } : { ok: false, reason: plan.reason };
    });
  });
  return out;
}

module.exports = { agreedBase, planAutoRoute, AUTO_MIN_TRIPS, AUTO_TRIPS, MAX_FARE, REF_MIN_TRIPS, REF_TRIPS, REF_RADIUS_KM, FLAG_RATIO, parseFare, referenceFare, fareFlag, planSetFare, planReportWrongFare, register };
