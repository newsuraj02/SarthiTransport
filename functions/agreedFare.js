/**
 * AGREED FARE (owner 2026-12-12: "keep the whole app pricing in background (not to be shown to customer and driver). I want a new screen in between Entering Drop and OTP with a call
 * button and Enter Fare on the Driver and Customer screen (anyone enters works and loads the OTP screen)"; disputes: "find a solution"; "average the 5 trips fare of the same / similar
 * location").
 *
 * How it works: a customer's booking is created with `fareFlow: "agree"`, `fare: null` (there is no formula fare any more -- owner 2026-12-29 -- the only price on a
 * booking is the stamped ESTIMATE range, `bookings.estimate`). When a driver accepts, BOTH phones show the "agree the fare" screen. Either one enters the fare
 * (callable `setAgreedFare`, first one wins, inside a transaction): `fare` becomes the agreed number, `fareEnteredBy` / `fareAgreedAt` are stamped, and only then does the OTP step open
 * (`verifyPickupOtp` and the fleet trip link refuse an OTP before that). A booking made without `fareFlow` (an older booking) behaves exactly as before.
 *
 * Disputes: every agreed fare is compared with (a) the average of the last 5 comparable trips (same category, pickup AND drop within 3 km, same one-way / round trip, not disputed;
 * at least 3 needed) and, with fewer, (b) the hidden system fare. More than 40% above or below = `fareFlag` "high" / "low", shown to Admin. The other person can tap "Wrong fare"
 * (`reportWrongFare`) which stamps `fareDispute` for Admin to call about. Nothing blocks the trip -- the owner chose "anyone enters, both move on".
 * SAVED ROUTES -- the NEW list (owner 2026-12-13: "Create a new Saved Route (Admin) to save the route fare prices that we are going to fetch from the bookings and average those to save the rate
 * in database"; the old Rate Calculator / Saved Rates / Diesel / Set Fare were put in the background and must not affect any fare): when an agreed trip is COMPLETED,
 * `autoSaveAgreedRoute` takes the newest 5 completed, undisputed, one-way trips of the same category whose pickup AND drop are within 3 km of this one (at least 3; with 4+ a trip below half /
 * above double their median is left out) and writes their average into `routeAverages` (one row per route + category, refreshed by every new trip). `routeAverages` is READ ONLY information
 * for Admin: nothing in the fare engine reads it, it never touches any fare table (there is none). Round trips and disputed trips are never counted. The stored `agreedFare` is the fare WITHOUT the
 * halting / extra charges added at completion.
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
// owner 2026-12-29: with no comparable trips the fare is judged against the ESTIMATE midpoint (the only price in the app), not the deleted hidden formula.
function fareFlag(fare, reference, estimateMid) {
  const base = reference ? reference.avg : (isNum(Number(estimateMid)) && Number(estimateMid) > 0 ? Number(estimateMid) : null);
  if (!base) return { flag: null, base: null, basis: null };
  const r = fare / base;
  return { flag: r > 1 + FLAG_RATIO ? "high" : r < 1 - FLAG_RATIO ? "low" : null, base, basis: reference ? "typical" : "estimate" };
}

// ---- Saved Routes (new list): the average of the newest 5 comparable completed trips -----------------------------------------------------------------------------------------
const AUTO_MIN_TRIPS = 3, AUTO_TRIPS = 5;
const median = (a) => { const x = [...a].sort((p, q) => p - q), m = x.length >> 1; return x.length % 2 ? x[m] : (x[m - 1] + x[m]) / 2; };
// history: bookings (with id); rows: the existing routeAverages documents (with id). -> { ok:false, reason } | { ok:true, id, doc, count, avg }
function planRouteAverage({ booking: b, history, rows, now }) {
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
  const fares = cohort.map(agreedBase);
  const avg = Math.round(fares.reduce((s, f) => s + f, 0) / fares.length);
  const km = Number(b.distance);
  const existing = (rows || []).find((r) => Number(r.tierMaxKg) === tier && close(r));
  const id = existing ? existing.id : `route__${tier}__${Math.round(b.pickupLat * 30)}_${Math.round(b.pickupLng * 30)}__${Math.round(b.dropLat * 30)}_${Math.round(b.dropLng * 30)}`;
  const doc = {
    pickupName: String(b.pickup || "").trim(), dropName: String(b.drop || "").trim(),
    pickupLat: b.pickupLat, pickupLng: b.pickupLng, dropLat: b.dropLat, dropLng: b.dropLng,
    estimatedKm: isNum(km) ? km : null, tierMaxKg: tier,
    avgFare: avg, minFare: Math.min(...fares), maxFare: Math.max(...fares), tripCount: cohort.length, tripIds: cohort.map((h) => h.id),
    createdAt: existing && existing.createdAt ? existing.createdAt : now, updatedAt: now,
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
  const f = fareFlag(fare, reference, b.estimate && b.estimate.mid);
  return { ok: true, fare, by: side, update: { fare, agreedFare: fare, fareAgreedAt: now, fareEnteredBy: side, fareReference: reference ? reference.avg : null, fareReferenceCount: reference ? reference.count : 0, fareFlag: f.flag, fareFlagBase: f.base } };
}

// ---- Fare routes (owner 2026-12-13: "a separate saved route for the new fare system which grasps every fare price entered during the booking ... a single entry for same / similar
// pickup drop location and under it the different prices applied, under the dropdown") --------------------------------------------------------------------------------------------
// The moment two people agree a fare (`fareAgreedAt` first appears), `recordAgreedFareRoute` files that fare under ONE route row in `fareRoutes`: a route = pickup AND drop each within 3 km
// of the row's own pickup / drop (the same direction; the reverse trip is another route). EVERY agreed fare is kept, one entry per booking (the map key is the booking id, so a re-run
// never duplicates): fare, category, who entered it, when, round trip or not. Nothing in the fare engine reads `fareRoutes` -- it is a record for Admin, like `routeAverages`.
// rows: the existing fareRoutes documents (with id). -> { ok:false, reason } | { ok:true, id, isNew, doc } where `doc` is meant for set(doc, { merge: true }): a new row gets its names /
// coordinates / createdAt, an existing row only gets its `fares.<bookingId>` entry and `updatedAt` (its first wording is never overwritten).
function planFareRouteEntry({ booking: b, rows, now }) {
  if (!b || !b.id || b.fareFlow !== "agree" || !b.fareAgreedAt) return { ok: false, reason: "not_agreed" };
  const fare = agreedBase(b);
  if (fare == null) return { ok: false, reason: "no_fare" };
  if (![b.pickupLat, b.pickupLng, b.dropLat, b.dropLng].every(isNum)) return { ok: false, reason: "no_coordinates" };
  const near = (r) => [r.pickupLat, r.pickupLng, r.dropLat, r.dropLng].every(isNum)
    && haversineKm(b.pickupLat, b.pickupLng, r.pickupLat, r.pickupLng) <= REF_RADIUS_KM && haversineKm(b.dropLat, b.dropLng, r.dropLat, r.dropLng) <= REF_RADIUS_KM;
  const existing = (rows || []).filter(near).sort((x, y) => (haversineKm(b.pickupLat, b.pickupLng, x.pickupLat, x.pickupLng) + haversineKm(b.dropLat, b.dropLng, x.dropLat, x.dropLng))
    - (haversineKm(b.pickupLat, b.pickupLng, y.pickupLat, y.pickupLng) + haversineKm(b.dropLat, b.dropLng, y.dropLat, y.dropLng)))[0] || null;
  const id = existing ? existing.id : `fr__${Math.round(b.pickupLat * 30)}_${Math.round(b.pickupLng * 30)}__${Math.round(b.dropLat * 30)}_${Math.round(b.dropLng * 30)}`;
  const km = Number(b.distance);
  const entry = {
    fare, tierMaxKg: isNum(Number(b.tierMaxKg)) && Number(b.tierMaxKg) > 0 ? Number(b.tierMaxKg) : null, categoryKg: categoryOf(b),
    by: b.fareEnteredBy === "customer" ? "customer" : "driver", at: Number(b.fareAgreedAt) || now, returnTrip: !!b.returnTrip, adminBooked: !!b.adminBooked,
  };
  const doc = { updatedAt: now, fares: { [b.id]: entry } };
  if (!existing) Object.assign(doc, {
    pickupName: String(b.pickup || "").trim(), dropName: String(b.drop || "").trim(), pickupLat: b.pickupLat, pickupLng: b.pickupLng, dropLat: b.dropLat, dropLng: b.dropLng,
    estimatedKm: isNum(km) ? km : null, createdAt: now,
  });
  return { ok: true, id, isNew: !existing, doc };
}

// CALL FIRST (owner 2026-12-13): the fare box on the agreed-fare screen stays locked until the customer OR the driver has tapped the Call button. The tap is stamped on the booking (`fareCallAt` /
// `fareCallBy`) so BOTH phones unlock; the first tap wins. Display gate only -- setAgreedFare does not refuse an entry without it (an old app must never be stuck).
function planFareCall({ booking: b, callerPhone, now }) {
  if (!b) return { ok: false, reason: "not_found" };
  const side = sideOf(b, callerPhone);
  if (!side) return { ok: false, reason: "not_participant" };
  if (b.fareFlow !== "agree") return { ok: false, reason: "not_agreed_fare_booking" };
  if (b.fareAgreedAt || b.fareCallAt) return { ok: true, already: true };
  if (b.status !== "Ongoing" || !b.driverMobile) return { ok: false, reason: "no_driver_yet" };
  return { ok: true, update: { fareCallAt: now, fareCallBy: side } };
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
  // SAVED ROUTES (new list): the moment an agreed-fare trip is Completed, refresh the average for its route in `routeAverages` (see the header). Never throws; a failure only logs.
  if (onDocumentUpdated) out.autoSaveAgreedRoute = onDocumentUpdated({ document: "bookings/{bookingId}", region: "asia-south1" }, async (event) => {
    try {
      const before = event.data && event.data.before && event.data.before.data(), after = event.data && event.data.after && event.data.after.data();
      if (!before || !after || before.status === "Completed" || after.status !== "Completed" || after.fareFlow !== "agree") return;
      const booking = { id: event.params.bookingId, ...after };
      const hs = await db.collection("bookings").where("fareFlow", "==", "agree").limit(500).get();
      const history = hs.docs.map((d) => ({ id: d.id, ...d.data() })).filter((h) => h.status === "Completed");
      const rows = (await db.collection("routeAverages").limit(3000).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
      const plan = planRouteAverage({ booking, history, rows, now: Date.now() });
      if (!plan.ok) { console.log(`[autoSaveAgreedRoute] ${booking.id}: ${plan.reason}${plan.have != null ? ` (${plan.have} comparable trips)` : ""}`); return; }
      await db.collection("routeAverages").doc(plan.id).set(plan.doc);
      console.log(`[autoSaveAgreedRoute] ${booking.id}: route average ${plan.id} = ${plan.avg} (average of ${plan.count} agreed fares)`);
    } catch (e) { console.error("[autoSaveAgreedRoute]", e.message); }
  });
  // FARE ROUTES: file every newly agreed fare under its route row (see planFareRouteEntry). Fires once per booking, when `fareAgreedAt` first appears. Never throws; a failure only logs.
  if (onDocumentUpdated) out.recordAgreedFareRoute = onDocumentUpdated({ document: "bookings/{bookingId}", region: "asia-south1" }, async (event) => {
    try {
      const before = event.data && event.data.before && event.data.before.data(), after = event.data && event.data.after && event.data.after.data();
      if (!before || !after || before.fareAgreedAt || !after.fareAgreedAt || after.fareFlow !== "agree") return;
      const booking = { id: event.params.bookingId, ...after };
      const rows = (await db.collection("fareRoutes").limit(3000).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
      const plan = planFareRouteEntry({ booking, rows, now: Date.now() });
      if (!plan.ok) { console.log(`[recordAgreedFareRoute] ${booking.id}: ${plan.reason}`); return; }
      await db.collection("fareRoutes").doc(plan.id).set(plan.doc, { merge: true });
      console.log(`[recordAgreedFareRoute] ${booking.id}: filed under ${plan.isNew ? "NEW " : ""}route ${plan.id}`);
    } catch (e) { console.error("[recordAgreedFareRoute]", e.message); }
  });
  out.markFareCall = onCall({ region: "asia-south1" }, async (request) => {
    const phone = need(request);
    const { bookingId } = request.data || {};
    if (!bookingId || typeof bookingId !== "string") throw new HttpsError("invalid-argument", "bookingId is required.");
    const ref = db.collection("bookings").doc(bookingId);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const plan = planFareCall({ booking: snap.exists ? snap.data() : null, callerPhone: phone, now: Date.now() });
      if (plan.ok && plan.update) tx.update(ref, plan.update);
      return plan.ok ? { ok: true } : { ok: false, reason: plan.reason };
    });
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

module.exports = { agreedBase, planRouteAverage, AUTO_MIN_TRIPS, AUTO_TRIPS, MAX_FARE, REF_MIN_TRIPS, REF_TRIPS, REF_RADIUS_KM, FLAG_RATIO, parseFare, referenceFare, fareFlag, planSetFare, planFareCall, planFareRouteEntry, planReportWrongFare, register };
