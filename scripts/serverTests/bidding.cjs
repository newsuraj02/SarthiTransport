// Runs the REAL functions/bidding.js (the pure rules + the three callables against a tiny fake Firestore) -- owner 2026-12-15 "bidding: drivers send a fare, the customer picks a bid, then the OTP".
// Every line must say "ok"; the exit code is 1 otherwise. verifyInvariants.mjs runs this file ("BIDDING").
const B = require("../../functions/bidding.js");
const { planSetFare } = require("../../functions/agreedFare.js");
let bad = 0;
const ok = (n, c) => { if (!c) bad++; console.log(`${c ? "ok  " : "FAIL"}  ${n}`); };

const rad = (d) => (d * Math.PI) / 180;
const haversineKm = (a, b, c, d) => { const R = 6371, x = rad(c - a), y = rad(d - b); const h = Math.sin(x / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(y / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const hasLoadConflict = (load, mine) => (mine || []).length > 0; // any running trip = busy (the real rule is windowed; this test only needs busy / free)
const helpers = { hasLoadConflict, notificationLockHours: () => 0, haversineKm };

const booking = (o = {}) => ({ id: "B1", bidding: true, fareFlow: "agree", fare: null, systemFare: 2000, status: "AwaitingDriver", customerMobile: "8000000001", customerName: "Ravi", pickup: "Hinjewadi", drop: "Hadapsar",
  pickupLat: 18.59, pickupLng: 73.74, dropLat: 18.5, dropLng: 73.93, distance: 22, listCategoryKg: 1200, tierMaxKg: 1200, weight: 1200, ...o });
const driver = (o = {}) => ({ name: "Suresh", online: true, kyc: "Approved", blacklisted: false, vehicleSpec: { type: "Pickup", capacityKg: 1200, vehicleNumber: "MH12AB1234" }, lastKnownLocation: { lat: 18.6, lng: 73.75 }, ...o });
const ctx = (o = {}) => ({ mine: [], fleetMine: () => [], hasLoadConflict, notificationLockHours: () => 0, haversineKm, ...o });
const sub = (o = {}) => B.planSubmitBid({ booking: booking(), driver: driver(), driverMobile: "9000000001", fare: 2500, ctx: ctx(), now: 5, ...o });

// --- submit rules
const s = sub();
ok("an eligible driver's bid is stored with his fare, name, vehicle, number, km and minutes away", s.ok && s.doc.fare === 2500 && s.doc.driverName === "Suresh" && s.doc.vehicle === "Pickup" && s.doc.vehicleNumber === "MH12AB1234" && s.doc.status === "open" && s.doc.distanceKm > 0 && s.doc.etaMin >= 1 && s.id === "B1__9000000001");
ok("the fare must be a whole rupee amount 1..999999 (0, negative, decimals, junk, huge are refused)", [0, -5, 12.5, "abc", "", null, 1000000].every((f) => sub({ fare: f }).reason === "bad_fare") && sub({ fare: "3,000" }).doc.fare === 3000);
ok("only an open bidding load takes a bid (an ordinary / taken / cancelled / assigned load does not)", sub({ booking: booking({ bidding: false }) }).reason === "not_a_bidding_load" && sub({ booking: booking({ status: "Ongoing" }) }).reason === "load_taken"
  && sub({ booking: booking({ driverMobile: "9111111111" }) }).reason === "load_taken" && sub({ booking: null }).reason === "not_found");
ok("the ring's own rule applies: off duty, KYC not approved, blocked, declined, wrong category, outside 15 km, on a trip are all refused",
  [sub({ driver: driver({ online: false }) }), sub({ driver: driver({ kyc: "Pending" }) }), sub({ driver: driver({ blacklisted: true }) }), sub({ booking: booking({ declinedBy: ["Suresh"] }) }),
    sub({ driver: driver({ vehicleSpec: { type: "Truck", capacityKg: 7500 } }) }), sub({ driver: driver({ lastKnownLocation: { lat: 19.5, lng: 73.0 } }) }), sub({ ctx: ctx({ mine: [{ status: "Ongoing" }] }) })].every((r) => r.reason === "not_eligible"));
ok("the app being OPEN on screen does NOT stop a bid (that only decides whether a push is sent)", sub({ driver: driver({ appForegroundAt: { toMillis: () => Date.now() } }) }).ok);
ok("a bid after the ring widened to the next category is accepted from that category (escalatedTierIndex 1), and not before", sub({ driver: driver({ vehicleSpec: { type: "Pickup 8ft", capacityKg: 1700 } }) }).reason === "not_eligible"
  && sub({ booking: booking({ escalatedTierIndex: 2 }), driver: driver({ vehicleSpec: { type: "Pickup 8ft", capacityKg: 1700 } }) }).ok);
const fv = { id: "V1", ownerMobile: "9000000001", kyc: "Approved", active: true, capacityKg: 1200, vehicleName: "Pickup" };
const fp = { driverName: "Raju", driverMobile: "8111111111", vehicleNumber: "MH14XY9999" };
const fleetSub = (o = {}) => sub({ driver: driver({ fleetOwner: true, vehicleSpec: undefined, lastKnownLocation: null }), fleetVehicle: fv, fleetPrivate: fp, ...o });
ok("a transporter bids WITH a vehicle: the bid carries that vehicle, its number, its driver and the owner (no km: a fleet vehicle has no phone location)", fleetSub().ok && fleetSub().doc.fleetVehicleId === "V1" && fleetSub().doc.driverName === "Raju" && fleetSub().doc.vehicleNumber === "MH14XY9999" && fleetSub().doc.ownerName === "Suresh" && fleetSub().doc.etaMin === null);
ok("a transporter must pick one of HIS OWN approved vehicles", fleetSub({ fleetVehicle: null }).reason === "vehicle_required" && fleetSub({ fleetVehicle: { ...fv, ownerMobile: "9222222222" } }).reason === "vehicle_not_allowed"
  && fleetSub({ fleetVehicle: { ...fv, kyc: "Pending" } }).reason === "vehicle_not_allowed" && fleetSub({ ctx: ctx({ fleetMine: () => [{ status: "Ongoing" }] }) }).reason === "not_eligible");

// --- accept rules
const bid = (o = {}) => ({ bookingId: "B1", driverMobile: "9000000001", status: "open", fare: 2500, driverName: "Suresh", vehicle: "Pickup", ...o });
const acc = (o = {}) => B.planAcceptBid({ booking: booking(), bid: bid(), driver: driver(), customerPhone: "+918000000001", ctx: ctx(), reference: null, now: 9, ...o });
const a = acc();
ok("the customer's pick assigns the driver AND fixes the fare in one update (Ongoing, driver, vehicle, fare, fareAgreedAt, fareFlow stays agree)", a.ok && a.bookingUpdate.status === "Ongoing" && a.bookingUpdate.driverMobile === "9000000001" && a.bookingUpdate.driverName === "Suresh" && a.bookingUpdate.fare === 2500 && a.bookingUpdate.agreedFare === 2500
  && a.bookingUpdate.fareAgreedAt === 9 && a.bookingUpdate.fareSource === "bid" && a.bookingUpdate.vehicle === "Pickup" && a.bookingUpdate.bidCount === 0 && a.bidUpdate.status === "accepted");
ok("the fare written is the SAME update the agreed-fare rule makes (flag / reference fields kept, so Admin's comparison and Saved Routes still work)", (() => { const p = planSetFare({ booking: { ...booking(), status: "Ongoing", driverMobile: "9000000001" }, callerPhone: "+919000000001", fare: 2500, reference: null, now: 9 }).update; return Object.keys(p).every((k) => a.bookingUpdate[k] === p[k]); })());
ok("only the booking's own customer can pick; a stranger, the driver himself, Admin-less callers are refused", acc({ customerPhone: "+919111111111" }).reason === "not_customer" && acc({ customerPhone: "+919000000001" }).reason === "not_customer");
ok("nothing is picked from a taken / cancelled / non-bidding load, a gone bid or a bid of another booking", acc({ booking: booking({ status: "Ongoing", driverMobile: "9111111111" }) }).reason === "load_taken" && acc({ booking: booking({ bidding: false }) }).reason === "not_a_bidding_load"
  && acc({ bid: bid({ status: "withdrawn" }) }).reason === "bid_gone" && acc({ bid: bid({ bookingId: "B2" }) }).reason === "bid_gone" && acc({ bid: null }).reason === "bid_gone");
ok("a driver who went off duty / got blocked / is no longer approved / got busy meanwhile cannot be picked", acc({ driver: driver({ online: false }) }).reason === "driver_unavailable" && acc({ driver: driver({ blacklisted: true }) }).reason === "driver_unavailable"
  && acc({ driver: driver({ kyc: "Pending" }) }).reason === "driver_unavailable" && acc({ ctx: ctx({ mine: [{ status: "Ongoing" }] }) }).reason === "driver_busy");
const fa = B.planAcceptBid({ booking: booking(), bid: bid({ fleetVehicleId: "V1", driverName: "Raju" }), driver: driver({ fleetOwner: true }), customerPhone: "+918000000001", fleetVehicle: fv, fleetPrivate: fp, ctx: ctx(), reference: null, now: 9 });
ok("a transporter's bid assigns the OWNER's account with the vehicle: fleet booking, vehicle id / number, the real driver's name and mobile, owner name", fa.ok && fa.bookingUpdate.driverMobile === "9000000001" && fa.bookingUpdate.fleetBooking === true && fa.bookingUpdate.fleetVehicleId === "V1"
  && fa.bookingUpdate.fleetDriverName === "Raju" && fa.bookingUpdate.fleetDriverMobile === "8111111111" && fa.bookingUpdate.fleetVehicleNumber === "MH14XY9999" && fa.bookingUpdate.driverName === "Raju" && fa.bookingUpdate.ownerName === "Suresh");

// --- ADMIN SENDS A REQUEST (owner 2026-12-16): only the person Admin sent it to may bid (a transporter only with the ONE vehicle), and ADMIN picks the bid -- never on a customer's own booking
const ar = (o = {}) => booking({ adminRing: true, adminRingMobile: "9000000001", ...o });
ok("a request Admin sent to ONE driver takes his bid, and nobody else's", sub({ booking: ar() }).ok && sub({ booking: ar({ adminRingMobile: "9000000002" }) }).reason === "not_eligible");
const arf = (o = {}) => ar({ adminRingFleetVehicleId: "V1", ...o });
ok("a request Admin sent for ONE transporter vehicle takes a bid only WITH that vehicle", fleetSub({ booking: arf() }).ok && fleetSub({ booking: arf({ adminRingFleetVehicleId: "V9" }) }).reason === "vehicle_not_allowed");
ok("Admin may pick a bid on a request Admin sent (no customer phone needed) and the fare is fixed in the same write", acc({ booking: ar(), customerPhone: null, byAdmin: true }).ok && acc({ booking: ar(), customerPhone: null, byAdmin: true }).bookingUpdate.fare === 2500);
ok("Admin can NOT pick a bid on a customer's own booking (the customer chooses there)", acc({ booking: booking(), customerPhone: null, byAdmin: true }).reason === "not_admin_request");
ok("the customer can still pick a bid on a request Admin sent (if he has the app) and a stranger cannot", acc({ booking: ar() }).ok && acc({ booking: ar(), customerPhone: "+919999999999" }).reason === "not_customer");

// --- AUTO-BOOK (owner 2026-12-17): 2 minutes after the FIRST fare the server books; cheapest among drivers within 30 minutes, else the nearest, else (no distances) the cheapest
const ob = (mob, fare, eta, o = {}) => ({ bookingId: "B1", driverMobile: mob, status: "open", fare, etaMin: eta, driverName: mob, createdAt: 1, ...o });
ok("auto-pick: the CHEAPEST bid among drivers within 30 minutes wins, even when a dearer one is nearer", B.pickAutoBid([ob("1", 3000, 5), ob("2", 2200, 28), ob("3", 1800, 55)]).driverMobile === "2");
ok("auto-pick: a tie on fare goes to the nearer driver, then to the earlier bid", B.pickAutoBid([ob("1", 2000, 20), ob("2", 2000, 9)]).driverMobile === "2" && B.pickAutoBid([ob("1", 2000, 9, { createdAt: 5 }), ob("2", 2000, 9, { createdAt: 3 })]).driverMobile === "2");
ok("auto-pick: nobody within 30 minutes -> the NEAREST wins (not the cheapest), a tie on distance goes to the cheaper", B.pickAutoBid([ob("1", 1500, 70), ob("2", 4000, 40), ob("3", 3500, 40)]).driverMobile === "3");
ok("auto-pick: transporter bids carry no distance -- a near driver beats a cheaper transporter; with no distances at all the cheapest wins", B.pickAutoBid([ob("1", 1000, null), ob("2", 2500, 12)]).driverMobile === "2" && B.pickAutoBid([ob("1", 2000, null), ob("2", 1700, null)]).driverMobile === "2");
ok("auto-pick: only OPEN bids count (withdrawn / lost / unavailable are ignored); nothing open = nothing", B.pickAutoBid([ob("1", 1000, 5, { status: "withdrawn" }), ob("2", 2000, 8)]).driverMobile === "2" && B.pickAutoBid([ob("1", 1000, 5, { status: "lost" })]) === null && B.pickAutoBid([]) === null);
const T0 = 1_000_000;
const ab = (o = {}, bids = [ob("1", 2000, 10)], now = T0 + 120000) => B.planAutoBook({ booking: booking({ firstBidAt: T0, ...o }), bids, now });
ok("auto-book waits until 2 minutes after the FIRST fare (not before, exactly then)", ab({}, undefined, T0 + 119999).reason === "too_early" && ab().ok && ab({}, undefined, T0 + 500000).ok);
ok("auto-book never happens without a first fare, on an Advance booking, on a request Admin sent, or on a taken / non-bidding load", ab({ firstBidAt: undefined }).reason === "no_bids_yet" && ab({ scheduledFor: "2099-01-01 08:00" }).reason === "advance" && ab({ adminRing: true }).reason === "admin_request"
  && ab({ status: "Ongoing", driverMobile: "9" }).reason === "load_taken" && ab({ bidding: false }).reason === "not_a_bidding_load" && ab({}, []).reason === "no_open_bid");
ok("the server's pick is refused on an Advance booking or an Admin request even if called directly", acc({ booking: booking({ scheduledFor: "2099-01-01 08:00" }), customerPhone: null, bySystem: true }).reason === "not_customer" && acc({ booking: ar(), customerPhone: null, bySystem: true }).reason === "not_customer");
const sysAcc = acc({ customerPhone: null, bySystem: true });
ok("a server pick assigns the driver AND fixes the fare like a customer's pick, and marks the booking auto-booked", sysAcc.ok && sysAcc.bookingUpdate.status === "Ongoing" && sysAcc.bookingUpdate.driverMobile === "9000000001" && sysAcc.bookingUpdate.fare === 2500 && sysAcc.bookingUpdate.autoBooked === true && sysAcc.bookingUpdate.fareSource === "bid" && !acc().bookingUpdate.autoBooked);
const nd = (o = {}, now = 10 * 60000) => B.needsNoDriverNotice(booking({ escalatedTierIndex: 2, createdAt: 0, ...o }), now, 2);
ok("'can't find a driver' is due only when every ring round is done, 8 minutes have passed and NOBODY bid", nd() === true && nd({ escalatedTierIndex: 1 }) === false && nd({}, 7 * 60000) === false && nd({ firstBidAt: 5 }) === false && nd({ bidCount: 1 }) === false
  && nd({ noDriverNoticeAt: 5 }) === false && nd({ adminRing: true }) === false && nd({ status: "Ongoing", driverMobile: "9" }) === false && nd({ bidding: false }) === false && nd({ createdAt: { toMillis: () => 0 } }) === true && nd({ createdAt: undefined }) === false);

// --- the three callables against a tiny fake Firestore
const store = {};
const col = (n) => (store[n] ||= new Map());
class HttpsError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const query = (name, f = []) => ({ where(k, op, v) { return query(name, [...f, [k, v]]); }, limit() { return query(name, f); },
  async get() { const docs = [...col(name).entries()].filter(([, d]) => f.every(([k, v]) => d[k] === v)).map(([id, d]) => ({ id, data: () => d, exists: true })); return { docs, size: docs.length, empty: !docs.length }; } });
const db = { collection: (name) => ({ ...query(name), doc: (id) => ({ id, async get() { const d = col(name).get(id); return { exists: !!d, id, data: () => d }; }, async set(d) { col(name).set(id, d); }, async update(p) { col(name).set(id, { ...col(name).get(id), ...p }); } }) }),
  async runTransaction(fn) { return fn({ async get(ref) { return ref.get(); }, update(ref, p) { ref.update(p); } }); } };
const rings = [];
const noDriverTold = [];
const fns = B.register({ db, callerPhoneFromAuth: (t) => (t && t.phone) || null, onCall: (o, fn) => fn, HttpsError, helpers, notifyWinner: async (m, load, id) => { rings.push({ m, id, fare: load.fare, won: load.bidWon }); }, notifyNoDriver: async (b) => { noDriverTold.push(b.id); }, ringRounds: 2 });
const as = (phone, data) => ({ auth: { token: { phone } }, data });
const seed = () => { Object.keys(store).forEach((k) => store[k].clear()); col("bookings").set("B1", booking()); delete col("bookings").get("B1").id; col("drivers").set("9000000001", driver()); col("drivers").set("9000000002", driver({ name: "Mahesh", lastKnownLocation: { lat: 18.61, lng: 73.76 } })); rings.length = 0; };
(async () => {
  seed();
  const r1 = await fns.submitBid(as("+919000000001", { bookingId: "B1", fare: 2600 }));
  const r2 = await fns.submitBid(as("+919000000002", { bookingId: "B1", fare: 2300 }));
  ok("two drivers each bid; the booking's open-bid count is 2", r1.ok && r2.ok && col("bookingBids").size === 2 && col("bookings").get("B1").bidCount === 2);
  const r3 = await fns.submitBid(as("+919000000001", { bookingId: "B1", fare: 2400 }));
  ok("a driver changing his bid REPLACES it (one document per driver, the latest fare), the count stays 2", r3.ok && col("bookingBids").size === 2 && col("bookingBids").get("B1__9000000001").fare === 2400 && col("bookings").get("B1").bidCount === 2);
  await fns.withdrawBid(as("+919000000002", { bookingId: "B1" }));
  ok("withdrawing takes the bid out of the count", col("bookingBids").get("B1__9000000002").status === "withdrawn" && col("bookings").get("B1").bidCount === 1);
  await fns.submitBid(as("+919000000002", { bookingId: "B1", fare: 2200 }));
  ok("a withdrawn driver can bid again", col("bookingBids").get("B1__9000000002").status === "open" && col("bookings").get("B1").bidCount === 2);
  const refused = await fns.submitBid(as("+919000000003", { bookingId: "B1", fare: 2000 }));
  ok("an unknown driver profile gets nothing stored", refused.ok === false && col("bookingBids").size === 2);
  let threw = null; try { await fns.submitBid({ auth: null, data: { bookingId: "B1", fare: 1 } }); } catch (e) { threw = e.code; }
  ok("no login = unauthenticated", threw === "unauthenticated");
  const wrong = await fns.acceptBid(as("+919999999999", { bookingId: "B1", driverMobile: "9000000002" }));
  ok("a stranger cannot pick a bid and nothing changes", wrong.reason === "not_customer" && col("bookings").get("B1").status === "AwaitingDriver" && rings.length === 0);
  const won = await fns.acceptBid(as("+918000000001", { bookingId: "B1", driverMobile: "9000000002" }));
  const bk = col("bookings").get("B1");
  ok("the customer picks Mahesh's 2200: booking Ongoing with Mahesh, the fare 2200 FIXED in the same write (fareAgreedAt set), fare source bid", won.ok && won.fare === 2200 && bk.status === "Ongoing" && bk.driverMobile === "9000000002" && bk.fare === 2200 && !!bk.fareAgreedAt && bk.fareSource === "bid");
  ok("the picked bid is accepted, every other open bid is marked lost", col("bookingBids").get("B1__9000000002").status === "accepted" && col("bookingBids").get("B1__9000000001").status === "lost");
  ok("the winner is told once (a quiet notification, no ring), with the accepted fare", rings.length === 1 && rings[0].m === "9000000002" && rings[0].fare === 2200 && rings[0].won === true);
  // A picked bid is an agreed fare like any other: it is filed in fareRoutes and counts toward the 5-trip average in routeAverages (owner 2026-12-15: "these route fare details are saved ... averaging 5 trips").
  const AF = require("../../functions/agreedFare.js");
  const picked = { id: "B1", ...col("bookings").get("B1") };
  const filed = AF.planFareRouteEntry({ booking: picked, rows: [], now: 9 });
  ok("a picked bid is FILED under its route in fareRoutes (fare 2200, entered by the driver)", filed.ok && filed.doc.fares.B1.fare === 2200 && filed.doc.fares.B1.by === "driver" && filed.isNew);
  const done = (id, fare, at) => ({ ...picked, id, status: "Completed", fare, agreedFare: fare, fareAgreedAt: at, completedAt: at });
  const hist = [done("B1", 2200, 10), done("H2", 2000, 9), done("H3", 2400, 8), done("H4", 2600, 7), done("H5", 1800, 6), done("H6", 9999, 1)];
  const avg = AF.planRouteAverage({ booking: hist[0], history: hist.slice(1), rows: [], now: 20 });
  ok("completed bid trips on similar routes are AVERAGED over the newest 5 (2200, 2000, 2400, 2600, 1800 = 2200; the older 9999 is not used)", avg.ok && avg.count === 5 && avg.avg === 2200);
  const again = await fns.acceptBid(as("+918000000001", { bookingId: "B1", driverMobile: "9000000001" }));
  ok("a second pick is refused (the load is taken) and nobody else is rung or assigned", again.reason === "load_taken" && col("bookings").get("B1").driverMobile === "9000000002" && rings.length === 1);
  const late = await fns.submitBid(as("+919000000001", { bookingId: "B1", fare: 1000 }));
  ok("a late bid on a taken load is refused", late.reason === "load_taken");
  // --- adminAcceptBid against the fake Firestore
  seed();
  col("bookings").set("A1", { ...booking(), adminRing: true, adminRingMobile: "9000000001", adminBooked: true });
  delete col("bookings").get("A1").id;
  const other = await fns.submitBid(as("+919000000002", { bookingId: "A1", fare: 1000 }));
  ok("another driver's bid on a request Admin sent to someone else is refused and stores nothing", other.reason === "not_eligible" && col("bookingBids").size === 0);
  const mine = await fns.submitBid(as("+919000000001", { bookingId: "A1", fare: 2100 }));
  ok("the driver Admin sent it to can bid", mine.ok && col("bookingBids").get("A1__9000000001").fare === 2100 && col("bookings").get("A1").bidCount === 1);
  let t2 = null; try { await fns.adminAcceptBid({ auth: { token: {} }, data: { bookingId: "A1", driverMobile: "9000000001" } }); } catch (e) { t2 = e.code; }
  ok("a non-admin cannot use adminAcceptBid", t2 === "permission-denied" && col("bookings").get("A1").status === "AwaitingDriver");
  const custReq = await fns.adminAcceptBid({ auth: { token: { admin: true } }, data: { bookingId: "B1", driverMobile: "9000000001" } });
  ok("Admin cannot pick a bid on a customer's own booking", custReq.reason === "not_admin_request" && col("bookings").get("B1").status === "AwaitingDriver");
  const pre = rings.length;
  const adm = await fns.adminAcceptBid({ auth: { token: { admin: true } }, data: { bookingId: "A1", driverMobile: "9000000001" } });
  const ab = col("bookings").get("A1");
  ok("Admin picks his 2100: booking Ongoing with him, fare 2100 fixed in the same write, bid accepted, he is told once", adm.ok && ab.status === "Ongoing" && ab.driverMobile === "9000000001" && ab.fare === 2100 && ab.fareAgreedAt && col("bookingBids").get("A1__9000000001").status === "accepted" && rings.length === pre + 1);

  // --- AUTO-BOOK against the fake Firestore
  seed();
  const T = Date.now();
  await fns.submitBid(as("+919000000001", { bookingId: "B1", fare: 2600 }));
  ok("the first fare starts the clock (firstBidAt is stored once, a later fare does not move it)", typeof col("bookings").get("B1").firstBidAt === "number");
  const first = col("bookings").get("B1").firstBidAt;
  await fns.submitBid(as("+919000000002", { bookingId: "B1", fare: 2300 }));
  ok("a second fare keeps the SAME clock", col("bookings").get("B1").firstBidAt === first);
  const early = await fns.__sweep(first + 60000);
  ok("one minute in, the sweep books nothing", early.booked.length === 0 && col("bookings").get("B1").status === "AwaitingDriver");
  const tooEarly = await fns.autoBookNow(as("+918000000001", { bookingId: "B1" }));
  ok("the customer's app cannot book early (the server checks the clock itself)", tooEarly.reason === "too_early" && col("bookings").get("B1").status === "AwaitingDriver");
  const stranger = await fns.autoBookNow(as("+919999999999", { bookingId: "B1" }));
  ok("a stranger cannot trigger it", stranger.reason === "not_customer");
  const before = rings.length;
  const swept = await fns.__sweep(first + 125000);
  const auto = col("bookings").get("B1");
  ok("two minutes after the first fare the sweep books the best bid (Mahesh 2300: cheaper, both near): Ongoing, fare fixed, autoBooked, the winner told once", swept.booked.length === 1 && auto.status === "Ongoing" && auto.driverMobile === "9000000002" && auto.fare === 2300 && auto.fareAgreedAt && auto.autoBooked === true && rings.length === before + 1 && rings[before].m === "9000000002");
  ok("the other bid is marked lost", col("bookingBids").get("B1__9000000001").status === "lost" && col("bookingBids").get("B1__9000000002").status === "accepted");
  const again2 = await fns.__sweep(first + 400000);
  ok("a booked request is never booked twice", again2.booked.length === 0 && rings.length === before + 1);
  // the app-triggered path
  seed();
  await fns.submitBid(as("+919000000001", { bookingId: "B1", fare: 2600 }));
  const f2 = col("bookings").get("B1").firstBidAt;
  col("bookings").get("B1").firstBidAt = Date.now() - 121000;
  const viaApp = await fns.autoBookNow(as("+918000000001", { bookingId: "B1" }));
  ok("the customer's own app books it at the mark (autoBookNow) with the only bid", viaApp.ok && col("bookings").get("B1").status === "Ongoing" && col("bookings").get("B1").driverMobile === "9000000001" && col("bookings").get("B1").autoBooked === true && f2 > 0);
  // a bid whose driver went off duty is skipped and the next best is booked
  seed();
  await fns.submitBid(as("+919000000001", { bookingId: "B1", fare: 2600 }));
  await fns.submitBid(as("+919000000002", { bookingId: "B1", fare: 2000 }));
  col("drivers").get("9000000002").online = false;
  const t3 = col("bookings").get("B1").firstBidAt;
  const skip = await fns.__sweep(t3 + 130000);
  ok("a cheaper driver who went off duty is skipped (his bid is set aside) and the next best is booked", skip.booked.length === 1 && col("bookings").get("B1").driverMobile === "9000000001" && col("bookingBids").get("B1__9000000002").status === "unavailable");
  // Advance + Admin request: never auto
  seed();
  col("bookings").set("V1", { ...booking(), scheduledFor: "2099-01-01 08:00" }); delete col("bookings").get("V1").id;
  await fns.submitBid(as("+919000000001", { bookingId: "V1", fare: 2600 }));
  const adv = await fns.__sweep(col("bookings").get("V1").firstBidAt + 600000);
  ok("an Advance booking is never auto-booked", adv.booked.length === 0 && col("bookings").get("V1").status === "AwaitingDriver");
  // can't find a driver
  seed();
  col("bookings").get("B1").escalatedTierIndex = 2; col("bookings").get("B1").createdAt = 0;
  const nn = await fns.__sweep(9 * 60000);
  ok("every ring round done, 8+ minutes, no bids: the customer is told ONCE and the request stays open", nn.noDriver.length === 1 && noDriverTold.length === 1 && col("bookings").get("B1").noDriverNoticeAt && col("bookings").get("B1").status === "AwaitingDriver");
  await fns.__sweep(11 * 60000);
  ok("and not told again on the next pass", noDriverTold.length === 1);
  seed();
  col("bookings").get("B1").escalatedTierIndex = 1; col("bookings").get("B1").createdAt = 0;
  const notYet = await fns.__sweep(9 * 60000);
  ok("while ring rounds are still to come nobody is told 'no driver'", notYet.noDriver.length === 0 && noDriverTold.length === 1);

  console.log(bad ? "\nSOME CHECKS FAILED" : "\nall ok");
  process.exit(bad ? 1 : 0);
})();
