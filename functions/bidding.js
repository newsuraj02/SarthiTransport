/**
 * BIDDING (owner 2026-12-15: "Customer enters pickup, chooses vehicle category and then drop and clicks book now. This creates a new load on the drivers' main page with the customer name,
 * pickup, drop and a box to enter the fare for bidding and a send button ... the customer sees the bids as they come in and accepts whichever works ... then it proceeds to the OTP";
 * answers: transporters bid too (with the vehicle they pick), Advance bookings bid too, once the customer picks a bid the driver is assigned (no refusal)).
 *
 * How it works. A customer booking made while bidding is ON carries `bidding: true` (and `fareFlow: "agree"`, `fare: null`, the hidden `systemFare`). The ring goes out exactly as before
 * (functions/index.js onDirectRequestBroadcast + the later rounds), but an Accept no longer claims the load: a driver sends a BID = one fare, stored in `bookingBids/{bookingId}__{driverMobile}`
 * by the callable `submitBid` (the same rule that decides who is rung -- tripLock.evaluateNewLoadDriver -- is checked again, without the "app is open" condition because the app being open is
 * exactly when a driver bids). Only the customer of the booking, the bidding driver and Admin can read a bid (firestore.rules), so drivers never see each other's quotes.
 * The customer picks ONE bid: `acceptBid` (a transaction) re-checks the driver, assigns him (status Ongoing, driver / vehicle / fleet fields exactly like the old client-side claim), writes the
 * fare through the SAME rule the agreed-fare flow uses (agreedFare.planSetFare, so the fare comparison / Saved Routes keep working) and rings the winner. `issuePickupOtp` then makes the OTP as
 * always, and `verifyPickupOtp` already allows it because `fareAgreedAt` is set. So a ride can never start without a fare: the fare is fixed in the same write that assigns the driver.
 * Everything here is pure (testable without Firebase) except `register`.
 */
const { evaluateNewLoadDriver } = require("./tripLock");
const { parseFare, planSetFare, referenceFare } = require("./agreedFare");

const BID_COLLECTION = "bookingBids";
const bidDocId = (bookingId, driverMobile) => `${bookingId}__${driverMobile}`;
// Same walking-pace rule as the app's etaMinutes: road km = straight km x 1.3 at 25 km/h.
const etaMinutes = (km) => Math.max(1, Math.round((km * 1.3 / 25) * 60));
const isNum = (x) => typeof x === "number" && Number.isFinite(x);
const mobileOf = (phone) => { const m = /^\+91(\d{10})$/.exec(String(phone || "")); return m ? m[1] : null; };

// A driver (or a transporter with the vehicle he picked) sends a fare for an open bidding load.
// ctx: { mine, fleetMine(vehicleId), hasLoadConflict, notificationLockHours, haversineKm }. fleetVehicle: the fleetVehicles doc (with id) the transporter bids with; fleetPrivate: its private doc.
// -> { ok:false, reason } | { ok:true, id, doc }
function planSubmitBid({ booking: b, driver, driverMobile, fare: rawFare, fleetVehicle, fleetPrivate, ctx, now }) {
  if (!b) return { ok: false, reason: "not_found" };
  if (b.bidding !== true) return { ok: false, reason: "not_a_bidding_load" };
  if (b.status !== "AwaitingDriver" || b.driverMobile || b.pendingDriverName) return { ok: false, reason: "load_taken" };
  if (!driver) return { ok: false, reason: "no_driver" };
  const fare = parseFare(rawFare);
  if (fare == null) return { ok: false, reason: "bad_fare" };
  const isFleet = !!driver.fleetOwner;
  let vehicle = null;
  if (isFleet) {
    if (!fleetVehicle) return { ok: false, reason: "vehicle_required" };
    if (fleetVehicle.ownerMobile !== driverMobile || fleetVehicle.kyc !== "Approved" || fleetVehicle.active === false) return { ok: false, reason: "vehicle_not_allowed" };
    vehicle = fleetVehicle;
  }
  // The same rule that rings a driver (duty on, KYC approved, not blocked, not declined, category, radius, not busy) -- without "app is open", which only decides whether the PUSH is sent.
  const verdict = evaluateNewLoadDriver(driver, b, {
    extended: Number(b.escalatedTierIndex) || 0, mine: ctx.mine || [], hasLoadConflict: ctx.hasLoadConflict, notificationLockHours: ctx.notificationLockHours, haversineKm: ctx.haversineKm,
    isAppOpen: () => false, fleetVehicles: vehicle ? [vehicle] : [], fleetMine: ctx.fleetMine,
  });
  if (!verdict.ok) return { ok: false, reason: "not_eligible", detail: verdict.reason };
  // ADMIN RANG ONE PERSON (owner 2026-12-16): only he may bid, and a transporter only with the one vehicle Admin picked.
  if (b.adminRing === true) {
    if (String(b.adminRingMobile || "") !== String(driverMobile)) return { ok: false, reason: "not_eligible", detail: "Admin sent this request to another driver" };
    if (b.adminRingFleetVehicleId && (!vehicle || vehicle.id !== b.adminRingFleetVehicleId)) return { ok: false, reason: "vehicle_not_allowed" };
  }
  const loc = driver.lastKnownLocation;
  let km = null;
  if (!isFleet && loc && isNum(loc.lat) && isNum(loc.lng) && isNum(b.pickupLat) && isNum(b.pickupLng)) km = ctx.haversineKm(loc.lat, loc.lng, b.pickupLat, b.pickupLng);
  const spec = driver.vehicleSpec || {};
  const doc = {
    bookingId: b.id, customerMobile: String(b.customerMobile || ""), driverMobile, status: "open", fare,
    driverName: isFleet ? String((fleetPrivate && fleetPrivate.driverName) || driver.name || "") : String(driver.name || ""),
    vehicle: isFleet ? String(vehicle.vehicleName || "fleet") : String(spec.type || ""),
    vehicleCapacityKg: isFleet ? Number(vehicle.capacityKg) || null : Number(spec.capacityKg) || null,
    vehicleNumber: isFleet ? String((fleetPrivate && fleetPrivate.vehicleNumber) || "") || null : String(spec.vehicleNumber || "") || null,
    distanceKm: km == null ? null : Math.round(km * 10) / 10, etaMin: km == null ? null : etaMinutes(km),
    ...(isFleet ? { fleetVehicleId: vehicle.id, ownerName: String(driver.name || "") } : {}),
    updatedAt: now,
  };
  return { ok: true, id: bidDocId(b.id, driverMobile), doc, fare };
}

// The customer picks one bid. bid: the bookingBids doc; driver: that driver's profile; fleetVehicle / fleetPrivate for a transporter's bid; reference: the typical-fare lookup of setAgreedFare.
// -> { ok:false, reason } | { ok:true, bookingUpdate, bidUpdate, fare, driverMobile }
// byAdmin (owner 2026-12-16): Admin picks the bid instead of the customer -- ONLY on a request Admin itself sent (`adminRing`), never on a customer's own booking.
function planAcceptBid({ booking: b, bid, driver, customerPhone, byAdmin = false, fleetVehicle, fleetPrivate, ctx, reference, now }) {
  if (!b) return { ok: false, reason: "not_found" };
  if (byAdmin) { if (b.adminRing !== true) return { ok: false, reason: "not_admin_request" }; }
  else if (customerPhone !== `+91${b.customerMobile}`) return { ok: false, reason: "not_customer" };
  if (b.bidding !== true) return { ok: false, reason: "not_a_bidding_load" };
  if (b.status !== "AwaitingDriver" || b.driverMobile || b.pendingDriverName) return { ok: false, reason: "load_taken" };
  if (!bid || bid.bookingId !== b.id || bid.status !== "open") return { ok: false, reason: "bid_gone" };
  if (!driver || driver.kyc !== "Approved" || driver.blacklisted || !driver.online) return { ok: false, reason: "driver_unavailable" };
  const driverMobile = bid.driverMobile;
  const isFleet = !!bid.fleetVehicleId;
  if (isFleet && (!fleetVehicle || fleetVehicle.ownerMobile !== driverMobile || fleetVehicle.kyc !== "Approved" || fleetVehicle.active === false || !fleetPrivate)) return { ok: false, reason: "driver_unavailable" };
  const cap = isFleet ? Number(fleetVehicle.capacityKg) || 0 : Number(driver.vehicleSpec && driver.vehicleSpec.capacityKg) || 0;
  const mine = isFleet ? (ctx.fleetMine ? ctx.fleetMine(fleetVehicle.id) : []) : (ctx.mine || []);
  if (ctx.hasLoadConflict(b, mine, ctx.notificationLockHours(cap))) return { ok: false, reason: "driver_busy" };
  const after = { ...b, status: "Ongoing", driverMobile };
  const fareUpdate = planSetFare({ booking: after, callerPhone: `+91${driverMobile}`, fare: bid.fare, reference, now });
  if (!fareUpdate.ok || !fareUpdate.update) return { ok: false, reason: fareUpdate.reason || "bad_fare" };
  const bookingUpdate = {
    status: "Ongoing", driverMobile, progress: 0, bidAcceptedAt: now, bidCount: 0,
    driverName: isFleet ? fleetPrivate.driverName || bid.driverName : bid.driverName || driver.name,
    vehicle: isFleet ? fleetVehicle.vehicleName || bid.vehicle || null : (driver.vehicleSpec && driver.vehicleSpec.type) || bid.vehicle || null,
    ...(isFleet ? { fleetBooking: true, fleetVehicleId: fleetVehicle.id, fleetDriverName: fleetPrivate.driverName || null, fleetDriverMobile: fleetPrivate.driverMobile || null, fleetVehicleNumber: fleetPrivate.vehicleNumber || null, ownerName: driver.name || null } : {}),
    ...fareUpdate.update, fareSource: "bid",
  };
  return { ok: true, bookingUpdate, bidUpdate: { status: "accepted", acceptedAt: now }, fare: fareUpdate.fare, driverMobile };
}

// The ring text the winner's full-screen ring shows (the installed ring screen has pickup / drop / weight only, so the news goes into the weight text like every other extra line).
function wonRingLoad(load, fare) { return { ...load, fare, bidWon: true }; }

function register({ db, callerPhoneFromAuth, onCall, HttpsError, helpers, notifyWinner }) {
  const out = {};
  const need = (request) => { const phone = callerPhoneFromAuth(request.auth && request.auth.token); if (!phone) throw new HttpsError("unauthenticated", "Sign in required."); return phone; };
  const ongoingOf = async (field, value) => {
    const s = await db.collection("bookings").where(field, "==", value).get();
    return s.docs.map((d) => d.data()).filter((x) => x && x.status === "Ongoing");
  };
  const ctxFor = async (driverMobile, fleetVehicleId) => {
    const mine = driverMobile ? await ongoingOf("driverMobile", driverMobile) : [];
    const fleetRows = fleetVehicleId ? await ongoingOf("fleetVehicleId", fleetVehicleId) : [];
    return { mine, fleetMine: (id) => (id === fleetVehicleId ? fleetRows : []), hasLoadConflict: helpers.hasLoadConflict, notificationLockHours: helpers.notificationLockHours, haversineKm: helpers.haversineKm };
  };
  const loadFleet = async (vehicleId) => {
    if (!vehicleId) return { fleetVehicle: null, fleetPrivate: null };
    const [v, p] = await Promise.all([db.collection("fleetVehicles").doc(vehicleId).get(), db.collection("fleetVehiclePrivate").doc(vehicleId).get()]);
    return { fleetVehicle: v.exists ? { id: vehicleId, ...v.data() } : null, fleetPrivate: p.exists ? p.data() : null };
  };
  // Keeps `bookings.bidCount` (the number of open bids) right: the escalation job stops widening the ring once somebody has bid, and the Admin / customer screens read it.
  const recount = async (bookingId) => {
    const s = await db.collection(BID_COLLECTION).where("bookingId", "==", bookingId).get();
    const n = s.docs.filter((d) => d.data().status === "open").length;
    await db.collection("bookings").doc(bookingId).update({ bidCount: n }).catch((e) => console.error("[bidding] bidCount", e.message));
    return n;
  };
  out.submitBid = onCall({ region: "asia-south1" }, async (request) => {
    const phone = need(request);
    const driverMobile = mobileOf(phone);
    const { bookingId, fare, fleetVehicleId } = request.data || {};
    if (!driverMobile) throw new HttpsError("permission-denied", "Sign in as a driver.");
    if (!bookingId || typeof bookingId !== "string") throw new HttpsError("invalid-argument", "bookingId is required.");
    const [bSnap, dSnap] = await Promise.all([db.collection("bookings").doc(bookingId).get(), db.collection("drivers").doc(driverMobile).get()]);
    if (!bSnap.exists) return { ok: false, reason: "not_found" };
    const { fleetVehicle, fleetPrivate } = await loadFleet(typeof fleetVehicleId === "string" ? fleetVehicleId : null);
    const ctx = await ctxFor(driverMobile, fleetVehicle && fleetVehicle.id);
    const plan = planSubmitBid({ booking: { id: bookingId, ...bSnap.data() }, driver: dSnap.exists ? dSnap.data() : null, driverMobile, fare, fleetVehicle, fleetPrivate, ctx, now: Date.now() });
    if (!plan.ok) return { ok: false, reason: plan.reason, ...(plan.detail ? { detail: plan.detail } : {}) };
    const ref = db.collection(BID_COLLECTION).doc(plan.id);
    const existing = await ref.get();
    const doc = existing.exists && existing.data().createdAt ? { ...plan.doc, createdAt: existing.data().createdAt } : { ...plan.doc, createdAt: Date.now() };
    await ref.set(doc);
    await recount(bookingId);
    return { ok: true, fare: plan.fare };
  });
  out.withdrawBid = onCall({ region: "asia-south1" }, async (request) => {
    const phone = need(request);
    const driverMobile = mobileOf(phone);
    const { bookingId } = request.data || {};
    if (!driverMobile || !bookingId || typeof bookingId !== "string") throw new HttpsError("invalid-argument", "bookingId is required.");
    const ref = db.collection(BID_COLLECTION).doc(bidDocId(bookingId, driverMobile));
    const snap = await ref.get();
    if (!snap.exists || snap.data().status !== "open") return { ok: true, already: true };
    await ref.update({ status: "withdrawn", updatedAt: Date.now() });
    await recount(bookingId);
    return { ok: true };
  });
  // One implementation for both pickers: the CUSTOMER (acceptBid) and, on a request Admin sent itself, ADMIN (adminAcceptBid).
  const acceptCore = async (data, phone, byAdmin) => {
    const { bookingId, driverMobile } = data || {};
    if (!bookingId || typeof bookingId !== "string" || !driverMobile || typeof driverMobile !== "string") throw new HttpsError("invalid-argument", "bookingId and driverMobile are required.");
    const bRef = db.collection("bookings").doc(bookingId), bidRef = db.collection(BID_COLLECTION).doc(bidDocId(bookingId, driverMobile)), dRef = db.collection("drivers").doc(driverMobile);
    const [bSnap0, bidSnap0] = await Promise.all([bRef.get(), bidRef.get()]);
    if (!bSnap0.exists) return { ok: false, reason: "not_found" };
    const { fleetVehicle, fleetPrivate } = await loadFleet(bidSnap0.exists ? bidSnap0.data().fleetVehicleId : null);
    const ctx = await ctxFor(driverMobile, fleetVehicle && fleetVehicle.id);
    let reference = null;
    try {
      const hs = await db.collection("bookings").where("fareFlow", "==", "agree").limit(500).get();
      reference = referenceFare(hs.docs.map((d) => ({ id: d.id, ...d.data() })).filter((h) => h.fareAgreedAt), { id: bookingId, ...bSnap0.data() });
    } catch (e) { console.error("[acceptBid] reference lookup failed:", e.message); }
    const result = await db.runTransaction(async (tx) => {
      const [bSnap, bidSnap, dSnap] = await Promise.all([tx.get(bRef), tx.get(bidRef), tx.get(dRef)]);
      const plan = planAcceptBid({ booking: bSnap.exists ? { id: bookingId, ...bSnap.data() } : null, bid: bidSnap.exists ? bidSnap.data() : null, driver: dSnap.exists ? dSnap.data() : null, customerPhone: phone, byAdmin, fleetVehicle, fleetPrivate, ctx, reference, now: Date.now() });
      if (!plan.ok) return plan;
      tx.update(bRef, plan.bookingUpdate);
      tx.update(bidRef, plan.bidUpdate);
      return { ...plan, load: { id: bookingId, ...bSnap.data() } };
    });
    if (!result.ok) return { ok: false, reason: result.reason };
    // The other bidders lose; the winner is notified. Never throws: the assignment above is already saved.
    try {
      const rest = await db.collection(BID_COLLECTION).where("bookingId", "==", bookingId).get();
      await Promise.all(rest.docs.filter((d) => d.id !== bidRef.id && d.data().status === "open").map((d) => db.collection(BID_COLLECTION).doc(d.id).update({ status: "lost", updatedAt: Date.now() })));
    } catch (e) { console.error("[acceptBid] marking the other bids", e.message); }
    try { await notifyWinner(result.driverMobile, wonRingLoad(result.load, result.fare), bookingId); } catch (e) { console.error("[acceptBid] ring", e.message); }
    return { ok: true, fare: result.fare, driverMobile: result.driverMobile };
  };
  out.acceptBid = onCall({ region: "asia-south1" }, async (request) => acceptCore(request.data, need(request), false));
  out.adminAcceptBid = onCall({ region: "asia-south1" }, async (request) => {
    if (!request.auth || request.auth.token?.admin !== true) throw new HttpsError("permission-denied", "Admin access required.");
    return acceptCore(request.data, null, true);
  });
  return out;
}

module.exports = { BID_COLLECTION, bidDocId, etaMinutes, planSubmitBid, planAcceptBid, wonRingLoad, register };
