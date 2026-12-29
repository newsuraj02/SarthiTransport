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
const { bidEstimateFields } = require("./estimateFare"); // ESTIMATE (owner 2026-12-29, N142): every quote records the estimate it was made against

const BID_COLLECTION = "bookingBids";
const bidDocId = (bookingId, driverMobile) => `${bookingId}__${driverMobile}`;
// Same walking-pace rule as the app's etaMinutes: road km = straight km x 1.3 at 25 km/h.
const etaMinutes = (km) => Math.max(1, Math.round((km * 1.3 / 25) * 60));
const isNum = (x) => typeof x === "number" && Number.isFinite(x);
const mobileOf = (phone) => { const m = /^\+91(\d{10})$/.exec(String(phone || "")); return m ? m[1] : null; };

// AUTO-BOOK (owner 2026-12-17: "the waiting screen will only be present for 2 minutes; once the clock hits 2 minutes it auto-books"; "reduce the distance too from pickup").
// The clock starts at the FIRST fare (`firstBidAt`, written by submitBid). Two minutes later the server books for the customer: among the bids whose driver is within AUTO_BOOK_MAX_ETA_MIN minutes
// of the pickup (about 10 km straight line by etaMinutes) the CHEAPEST wins (tie: nearer, then earlier); if nobody is that close, the NEAREST bid wins (tie: cheaper); if no bid has a known distance
// (transporter vehicles carry no phone location) the cheapest wins. Only a customer's own Current booking: an Advance booking and a request Admin sent keep a manual choice.
const AUTO_BOOK_AFTER_MS = 2 * 60 * 1000;
const AUTO_BOOK_MAX_ETA_MIN = 30;
// "Can't find a driver" notice: every ring round is done (escalatedTierIndex >= rounds) and this long has passed since the request, with nobody having bid. Rounds fire at about 2 / 4 / 6 minutes.
const NO_DRIVER_AFTER_MS = 8 * 60 * 1000;
const bidEta = (x) => (x && x.etaMin != null && Number.isFinite(Number(x.etaMin)) ? Number(x.etaMin) : null);
function pickAutoBid(bids) {
  const open = (bids || []).filter((x) => x && x.status === "open" && Number.isFinite(Number(x.fare)));
  if (!open.length) return null;
  const cheapest = (a, b) => (Number(a.fare) - Number(b.fare)) || ((bidEta(a) == null ? 9999 : bidEta(a)) - (bidEta(b) == null ? 9999 : bidEta(b))) || (Number(a.createdAt || 0) - Number(b.createdAt || 0));
  const near = open.filter((x) => bidEta(x) != null && bidEta(x) <= AUTO_BOOK_MAX_ETA_MIN);
  if (near.length) return near.sort(cheapest)[0];
  const known = open.filter((x) => bidEta(x) != null);
  if (known.length) return known.sort((a, b) => (bidEta(a) - bidEta(b)) || (Number(a.fare) - Number(b.fare)))[0];
  return open.sort(cheapest)[0];
}
// -> { ok:false, reason } | { ok:true, bid }
function planAutoBook({ booking: b, bids, now }) {
  if (!b) return { ok: false, reason: "not_found" };
  if (b.bidding !== true) return { ok: false, reason: "not_a_bidding_load" };
  if (b.status !== "AwaitingDriver" || b.driverMobile || b.pendingDriverName) return { ok: false, reason: "load_taken" };
  if (b.adminRing === true) return { ok: false, reason: "admin_request" };
  if (b.scheduledFor) return { ok: false, reason: "advance" };
  const first = Number(b.firstBidAt);
  if (!Number.isFinite(first) || first <= 0) return { ok: false, reason: "no_bids_yet" };
  if (now - first < AUTO_BOOK_AFTER_MS) return { ok: false, reason: "too_early" };
  const bid = pickAutoBid(bids);
  return bid ? { ok: true, bid } : { ok: false, reason: "no_open_bid" };
}
const msOf = (t) => (t && typeof t.toMillis === "function" ? t.toMillis() : Number.isFinite(Number(t)) ? Number(t) : null);
// A bidding request nobody bid on although every ring round has run: tell the customer once.
function needsNoDriverNotice(b, now, rounds) {
  if (!b || b.bidding !== true || b.status !== "AwaitingDriver" || b.driverMobile || b.adminRing === true) return false;
  if (b.noDriverNoticeAt || b.firstBidAt || Number(b.bidCount) > 0) return false;
  if ((Number(b.escalatedTierIndex) || 0) < rounds) return false;
  const created = msOf(b.createdAt);
  return created != null && now - created >= NO_DRIVER_AFTER_MS;
}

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
    ...bidEstimateFields(b, fare),
    updatedAt: now,
  };
  return { ok: true, id: bidDocId(b.id, driverMobile), doc, fare };
}

// The customer picks one bid. bid: the bookingBids doc; driver: that driver's profile; fleetVehicle / fleetPrivate for a transporter's bid; reference: the typical-fare lookup of setAgreedFare.
// -> { ok:false, reason } | { ok:true, bookingUpdate, bidUpdate, fare, driverMobile }
// bySystem (owner 2026-12-17): the server picks (auto-book after 2 minutes), never on an Admin request or an Advance booking.
// byAdmin (owner 2026-12-16): Admin picks the bid instead of the customer -- ONLY on a request Admin itself sent (`adminRing`), never on a customer's own booking.
function planAcceptBid({ booking: b, bid, driver, customerPhone, byAdmin = false, bySystem = false, fleetVehicle, fleetPrivate, ctx, reference, now }) {
  if (!b) return { ok: false, reason: "not_found" };
  if (byAdmin) { if (b.adminRing !== true) return { ok: false, reason: "not_admin_request" }; }
  else if (bySystem) { if (b.adminRing === true || b.scheduledFor) return { ok: false, reason: "not_customer" }; } // the server's own auto-book (owner 2026-12-17): never on an Admin request or an Advance booking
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
    ...fareUpdate.update, fareSource: "bid", ...(bySystem ? { autoBooked: true } : {}),
  };
  return { ok: true, bookingUpdate, bidUpdate: { status: "accepted", acceptedAt: now }, fare: fareUpdate.fare, driverMobile };
}

// The ring text the winner's full-screen ring shows (the installed ring screen has pickup / drop / weight only, so the news goes into the weight text like every other extra line).
function wonRingLoad(load, fare) { return { ...load, fare, bidWon: true }; }

function register({ db, callerPhoneFromAuth, onCall, HttpsError, helpers, notifyWinner, notifyNoDriver = async () => {}, ringRounds = 2 }) {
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
    // The auto-book clock starts at the FIRST fare (owner 2026-12-17).
    if (!bSnap.data().firstBidAt) await db.collection("bookings").doc(bookingId).update({ firstBidAt: Date.now() }).catch((e) => console.error("[bidding] firstBidAt", e.message));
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
  const acceptCore = async (data, phone, byAdmin, bySystem = false) => {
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
      const plan = planAcceptBid({ booking: bSnap.exists ? { id: bookingId, ...bSnap.data() } : null, bid: bidSnap.exists ? bidSnap.data() : null, driver: dSnap.exists ? dSnap.data() : null, customerPhone: phone, byAdmin, bySystem, fleetVehicle, fleetPrivate, ctx, reference, now: Date.now() });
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
  // AUTO-BOOK (owner 2026-12-17). Books the best bid once the clock (2 minutes from the first fare) has run out. A bid whose driver turned unavailable / busy meanwhile is taken out and the next best is tried.
  const autoBookCore = async (bookingId, now) => {
    const bSnap = await db.collection("bookings").doc(bookingId).get();
    if (!bSnap.exists) return { ok: false, reason: "not_found" };
    const b = { id: bookingId, ...bSnap.data() };
    const bidSnap = await db.collection(BID_COLLECTION).where("bookingId", "==", bookingId).get();
    let bids = bidSnap.docs.map((d) => d.data()).filter((x) => x && x.status === "open");
    for (let i = 0; i <= bids.length + 1; i++) {
      const plan = planAutoBook({ booking: b, bids, now });
      if (!plan.ok) return { ok: false, reason: plan.reason };
      const r = await acceptCore({ bookingId, driverMobile: plan.bid.driverMobile }, null, false, true);
      if (r.ok) return { ...r, auto: true };
      if (r.reason === "driver_unavailable" || r.reason === "driver_busy" || r.reason === "bid_gone" || r.reason === "bad_fare") {
        await db.collection(BID_COLLECTION).doc(bidDocId(bookingId, plan.bid.driverMobile)).update({ status: "unavailable", updatedAt: Date.now() }).catch(() => {});
        bids = bids.filter((x) => x.driverMobile !== plan.bid.driverMobile);
        await recount(bookingId);
        continue;
      }
      return r;
    }
    return { ok: false, reason: "no_open_bid" };
  };
  // The customer's own open app calls this the moment its clock hits zero; the server re-checks the clock itself, so it can never book early.
  out.autoBookNow = onCall({ region: "asia-south1" }, async (request) => {
    const phone = need(request);
    const { bookingId } = request.data || {};
    if (!bookingId || typeof bookingId !== "string") throw new HttpsError("invalid-argument", "bookingId is required.");
    const bSnap = await db.collection("bookings").doc(bookingId).get();
    if (!bSnap.exists) return { ok: false, reason: "not_found" };
    if (phone !== `+91${bSnap.data().customerMobile}`) return { ok: false, reason: "not_customer" };
    return autoBookCore(bookingId, Date.now());
  });
  // The once-a-minute pass (index.js `bidSweep`): books every bidding request whose 2 minutes are up, and tells a customer once when every ring round is done and nobody bid.
  out.__sweep = async (now = Date.now()) => {
    const snap = await db.collection("bookings").where("status", "==", "AwaitingDriver").get();
    const result = { booked: [], noDriver: [] };
    for (const d of snap.docs) {
      const b = d.data();
      if (!b || b.bidding !== true) continue;
      try {
        if (b.firstBidAt && b.adminRing !== true && !b.scheduledFor && now - Number(b.firstBidAt) >= AUTO_BOOK_AFTER_MS) {
          const r = await autoBookCore(d.id, now);
          if (r.ok) result.booked.push(d.id);
        } else if (needsNoDriverNotice(b, now, ringRounds)) {
          const claimed = await db.runTransaction(async (tx) => {
            const cur = await tx.get(db.collection("bookings").doc(d.id));
            if (!cur.exists || !needsNoDriverNotice(cur.data(), now, ringRounds)) return false;
            tx.update(db.collection("bookings").doc(d.id), { noDriverNoticeAt: now });
            return true;
          });
          if (claimed) { result.noDriver.push(d.id); await notifyNoDriver({ id: d.id, ...b }); }
        }
      } catch (e) { console.error("[bidSweep]", d.id, e.message); }
    }
    return result;
  };
  out.__autoBookCore = autoBookCore;
  return out;
}

module.exports = {
  AUTO_BOOK_AFTER_MS, AUTO_BOOK_MAX_ETA_MIN, NO_DRIVER_AFTER_MS, pickAutoBid, planAutoBook, needsNoDriverNotice, BID_COLLECTION, bidDocId, etaMinutes, planSubmitBid, planAcceptBid, wonRingLoad, register };
