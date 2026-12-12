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
const categoryOf = (b) => (b.listCategoryKg != null ? Number(b.listCategoryKg) : b.tierMaxKg != null ? Number(b.tierMaxKg) : null);

// history: bookings that were agreed (any shape with the booking fields). -> { avg, count } or null (fewer than REF_MIN_TRIPS comparable trips).
function referenceFare(history, b) {
  if (![b.pickupLat, b.pickupLng, b.dropLat, b.dropLng].every(isNum)) return null;
  const cat = categoryOf(b);
  const close = (h) => [h.pickupLat, h.pickupLng, h.dropLat, h.dropLng].every(isNum)
    && haversineKm(b.pickupLat, b.pickupLng, h.pickupLat, h.pickupLng) <= REF_RADIUS_KM && haversineKm(b.dropLat, b.dropLng, h.dropLat, h.dropLng) <= REF_RADIUS_KM;
  const rows = (history || []).filter((h) => h && h.id !== b.id && h.fareAgreedAt && isNum(Number(h.fare)) && Number(h.fare) > 0 && h.status !== "Cancelled" && !h.fareDispute
    && !!h.returnTrip === !!b.returnTrip && categoryOf(h) === cat && close(h))
    .sort((x, y) => Number(y.fareAgreedAt) - Number(x.fareAgreedAt)).slice(0, REF_TRIPS);
  if (rows.length < REF_MIN_TRIPS) return null;
  return { avg: Math.round(rows.reduce((s, h) => s + Number(h.fare), 0) / rows.length), count: rows.length };
}

// -> "high" | "low" | null, and what it was compared with.
function fareFlag(fare, reference, systemFare) {
  const base = reference ? reference.avg : (isNum(Number(systemFare)) && Number(systemFare) > 0 ? Number(systemFare) : null);
  if (!base) return { flag: null, base: null, basis: null };
  const r = fare / base;
  return { flag: r > 1 + FLAG_RATIO ? "high" : r < 1 - FLAG_RATIO ? "low" : null, base, basis: reference ? "typical" : "system" };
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
  return { ok: true, fare, by: side, update: { fare, fareAgreedAt: now, fareEnteredBy: side, fareReference: reference ? reference.avg : null, fareReferenceCount: reference ? reference.count : 0, fareFlag: f.flag, fareFlagBase: f.base } };
}

function planReportWrongFare({ booking: b, callerPhone, now }) {
  if (!b) return { ok: false, reason: "not_found" };
  const side = sideOf(b, callerPhone);
  if (!side) return { ok: false, reason: "not_participant" };
  if (b.fareFlow !== "agree" || !b.fareAgreedAt) return { ok: false, reason: "no_agreed_fare" };
  if (b.fareDispute) return { ok: true, already: true };
  return { ok: true, update: { fareDispute: { by: side, at: now } } };
}

function register({ db, callerPhoneFromAuth, onCall, HttpsError }) {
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

module.exports = { MAX_FARE, REF_MIN_TRIPS, REF_TRIPS, REF_RADIUS_KM, FLAG_RATIO, parseFare, referenceFare, fareFlag, planSetFare, planReportWrongFare, register };
