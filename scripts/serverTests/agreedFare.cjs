// Runs the REAL functions/agreedFare.js (rules + the two callables against a tiny fake Firestore) -- owner 2026-12-12 "agree the fare on a call". Every line must say "ok".
const A = require("../../functions/agreedFare.js");
let bad = 0;
const ok = (n, c) => { if (!c) bad++; console.log(`${c ? "ok  " : "FAIL"}  ${n}`); };

// --- pure rules
ok("parseFare accepts whole rupees 1..999999 and '3,000'", A.parseFare(3000) === 3000 && A.parseFare("3,000") === 3000 && A.parseFare("₹ 2500") === 2500 && A.parseFare(1) === 1 && A.parseFare(999999) === 999999);
ok("parseFare refuses 0, negative, decimals, huge, junk, empty", [0, -5, 12.5, 1000000, "abc", "", null, undefined, NaN].every((v) => A.parseFare(v) === null));
const P = { pickupLat: 18.62, pickupLng: 73.84, dropLat: 18.49, dropLng: 73.80 };
const hist = (fare, at, extra = {}) => ({ id: "h" + at, fare, fareAgreedAt: at, status: "Completed", listCategoryKg: 1200, returnTrip: false, ...P, ...extra });
const cur = { id: "now", listCategoryKg: 1200, returnTrip: false, ...P };
const five = [hist(2000, 1), hist(2200, 2), hist(2400, 3), hist(2600, 4), hist(2800, 5)];
ok("reference = average of the last 5 comparable trips", A.referenceFare([...five, hist(9000, 0)], cur).avg === 2400 && A.referenceFare([...five, hist(9000, 0)], cur).count === 5);
ok("reference uses only the NEWEST 5 (older ones are ignored)", A.referenceFare([hist(100, 0), ...five], cur).avg === 2400);
ok("fewer than 3 comparable trips = no reference", A.referenceFare([hist(2000, 1), hist(2200, 2)], cur) === null);
ok("a different category / a round trip / a far-away pickup / a disputed / a cancelled trip does not count",
  A.referenceFare([hist(2000, 1), hist(2200, 2), hist(2400, 3, { listCategoryKg: 2500 }), hist(2400, 4, { returnTrip: true }), hist(2400, 5, { pickupLat: 18.9 }), hist(2400, 6, { fareDispute: { by: "driver" } }), hist(2400, 7, { status: "Cancelled" })], cur) === null);
ok("flag: more than 40% above / below the typical fare; inside = none; without 3 trips the hidden system fare is the yardstick",
  A.fareFlag(3600, { avg: 2500, count: 5 }, 1100).flag === "high" && A.fareFlag(1400, { avg: 2500, count: 5 }, 1100).flag === "low" && A.fareFlag(2600, { avg: 2500, count: 5 }, 1100).flag === null
  && A.fareFlag(3450, null, 1100).flag === "high" && A.fareFlag(3450, null, 1100).basis === "system" && A.fareFlag(3450, null, null).flag === null);
const B = { fareFlow: "agree", status: "Ongoing", customerMobile: "9000000001", driverMobile: "9000000002", systemFare: 1100, fare: null, ...P, listCategoryKg: 1200 };
const plan = (o) => A.planSetFare({ booking: B, callerPhone: "+919000000002", fare: 3000, reference: null, now: 5, ...o });
ok("the DRIVER can enter the fare: fare set, entered by driver, flagged high vs the hidden system fare", plan().ok && plan().update.fare === 3000 && plan().by === "driver" && plan().update.fareEnteredBy === "driver" && plan().update.fareFlag === "high" && plan().update.fareAgreedAt === 5);
ok("the CUSTOMER can enter the fare too", plan({ callerPhone: "+919000000001" }).by === "customer");
ok("a stranger cannot", plan({ callerPhone: "+919111111111" }).reason === "not_participant");
ok("not before a driver accepted / not a non-agree booking / bad fare", plan({ booking: { ...B, status: "AwaitingDriver", driverMobile: null }, callerPhone: "+919000000001" }).reason === "no_driver_yet" && plan({ booking: { ...B, fareFlow: undefined } }).reason === "not_agreed_fare_booking" && plan({ fare: "x" }).reason === "bad_fare" && plan({ fare: 0 }).reason === "bad_fare");
ok("the FIRST entry wins: a second one changes nothing and reports who entered", (() => { const r = plan({ booking: { ...B, fare: 2500, fareAgreedAt: 1, fareEnteredBy: "customer" }, fare: 9999 }); return r.ok && r.already && r.fare === 2500 && r.by === "customer" && !r.update; })());
ok("wrong-fare report: only a participant, only after agreement, once", A.planReportWrongFare({ booking: { ...B, fareAgreedAt: 1, fare: 3000 }, callerPhone: "+919000000001", now: 9 }).update.fareDispute.by === "customer"
  && A.planReportWrongFare({ booking: B, callerPhone: "+919000000001", now: 9 }).reason === "no_agreed_fare" && A.planReportWrongFare({ booking: { ...B, fareAgreedAt: 1 }, callerPhone: "+919111111111", now: 9 }).reason === "not_participant"
  && A.planReportWrongFare({ booking: { ...B, fareAgreedAt: 1, fareDispute: { by: "driver" } }, callerPhone: "+919000000001", now: 9 }).already === true);


// --- Saved Routes: the automatic average of the newest 5 completed trips
const done = (id, fare, at, extra = {}) => ({ id, status: "Completed", fareFlow: "agree", fare, agreedFare: fare, tierMaxKg: 1200, listCategoryKg: 1200, returnTrip: false, completedAt: at, fareAgreedAt: at, distance: 22, pickup: "Wipro Circle, Hinjewadi", drop: "Karve Nagar, Pune", ...P, ...extra });
const cur2 = done("now", 3000, 100);
const hist5 = [done("t1", 2000, 1), done("t2", 2200, 2), done("t3", 2400, 3), done("t4", 2600, 4), done("t5", 2800, 5)];
const ap = (o) => A.planAutoRoute({ booking: cur2, history: hist5, rows: [], now: 777, settings: { marketAdjustPct: 10, dieselPricePerLitre: 101 }, ...o });
ok("auto route: average of the NEWEST 5 completed trips (this trip + 4 newest others: 3000, 2800, 2600, 2400, 2200 = 2600)", ap().ok && ap().avg === 2600 && ap().count === 5 && ap().doc.totalFare === 2600 && ap().doc.autoTripIds.join() === "now,t5,t4,t3,t2");
ok("auto row is a normal Saved Route: tier, coordinates, flat fare (no per-km extension), stamped with today's market % and diesel so it is not adjusted twice", (() => { const d = ap().doc; return d.auto === true && d.tierMaxKg === 1200 && d.zone === "in" && d.fix === 0 && d.per === 0 && d.manual === false && d.isReturn === false && d.pickupLat === P.pickupLat && d.marketAtSave === 10 && d.dieselAtSave === 101 && d.updatedAt === 777 && d.pickupName === "Wipro Circle, Hinjewadi" && d.estimatedKm === 22; })());
ok("auto route: fewer than 3 comparable trips = nothing saved", A.planAutoRoute({ booking: cur2, history: [done("t1", 2000, 1)], rows: [], now: 1, settings: {} }).reason === "not_enough_trips");
ok("auto route: round trips, disputed trips, another category and unfinished trips never count", A.planAutoRoute({ booking: { ...cur2, returnTrip: true }, history: hist5, rows: [], now: 1, settings: {} }).reason === "round_trip"
  && A.planAutoRoute({ booking: { ...cur2, fareDispute: { by: "driver" } }, history: hist5, rows: [], now: 1, settings: {} }).reason === "disputed"
  && A.planAutoRoute({ booking: cur2, history: [done("a", 1, 1, { tierMaxKg: 2500 }), done("b", 1, 2, { returnTrip: true }), done("c", 1, 3, { fareDispute: { by: "x" } }), done("d", 1, 4, { status: "Ongoing" })], rows: [], now: 1, settings: {} }).reason === "not_enough_trips"
  && A.planAutoRoute({ booking: { ...cur2, status: "Ongoing" }, history: hist5, rows: [], now: 1, settings: {} }).reason === "not_eligible");
ok("auto route: with 4+ trips a trip below half / above double their median is left out (a typo like Rs 30 or Rs 90000 does not poison the average)", (() => { const r = A.planAutoRoute({ booking: cur2, history: [done("t1", 30, 1), done("t2", 2200, 2), done("t3", 2400, 3), done("t4", 90000, 4)], rows: [], now: 1, settings: {} }); return r.ok && r.count === 3 && r.avg === Math.round((3000 + 2200 + 2400) / 3); })());
ok("auto route uses the fare WITHOUT the extra charges added at completion (old trips without agreedFare: fare - extraCharge)", A.agreedBase({ fare: 3500, extraCharge: 500 }) === 3000 && A.agreedBase({ agreedFare: 3000, fare: 3500, extraCharge: 500 }) === 3000 && A.agreedBase({ fare: null }) === null);
ok("auto route NEVER touches a hand-set Saved Route (any row without auto, same tier / zone, within the match radius)", A.planAutoRoute({ booking: cur2, history: hist5, rows: [{ id: "m1", tierMaxKg: 1200, zone: "in", ...P, manual: true, totalFare: 4000 }], now: 1, settings: {} }).reason === "hand_set_rate_exists");
ok("auto route: a hand-set rate of ANOTHER tier / zone / return state does not block it", A.planAutoRoute({ booking: cur2, history: hist5, rows: [{ id: "m1", tierMaxKg: 2500, zone: "in", ...P }, { id: "m2", tierMaxKg: 1200, zone: "out", ...P }, { id: "m3", tierMaxKg: 1200, zone: "in", isReturn: true, ...P }], now: 1, settings: {} }).ok);
ok("auto route refreshes ITS OWN row (same id, no duplicate) and a first save gets a stable id", (() => { const first = ap(); const again = ap({ rows: [{ id: first.id, ...first.doc }] }); return /^auto__1200__in__/.test(first.id) && again.ok && again.id === first.id; })());
// the trigger against the fake Firestore
async function autoTests() {
  const sets = [];
  const fake2 = { collection: (n) => ({ where: () => ({ limit: () => ({ async get() { return { docs: hist5.map((h) => ({ id: h.id, data: () => h })) }; } }) }), limit: () => ({ async get() { return { docs: [] }; } }), doc: (id) => ({ async get() { return { exists: true, data: () => ({ marketAdjustPct: 5, dieselPricePerLitre: 99 }) }; }, async set(d) { sets.push([n, id, d]); } }) }) };
  let handler = null; const f2 = A.register({ db: fake2, callerPhoneFromAuth: () => null, onCall: (o, fn) => fn, HttpsError: Error, onDocumentUpdated: (o, fn) => { handler = fn; return fn; } });
  const ev = (before, after) => ({ params: { bookingId: "now" }, data: { before: { data: () => before }, after: { data: () => after } } });
  await handler(ev({ ...cur2, status: "Ongoing" }, cur2));
  ok("trigger: Ongoing -> Completed writes ONE adminRouteFares row with the average", sets.length === 1 && sets[0][0] === "adminRouteFares" && sets[0][2].totalFare === 2600 && sets[0][2].marketAtSave === 5 && sets[0][2].dieselAtSave === 99);
  await handler(ev({ ...cur2, status: "Ongoing" }, { ...cur2, fareFlow: undefined })); await handler(ev(cur2, cur2)); await handler(ev({ ...cur2, status: "Ongoing" }, { ...cur2, status: "Cancelled" }));
  ok("trigger: a normal booking, a Completed -> Completed edit and a cancelled trip write nothing", sets.length === 1);
}

// --- the two callables against a fake Firestore
const store = new Map();
const mkDoc = (id) => ({ id, async get() { const d = store.get(id); return { exists: !!d, id, data: () => d }; } });
const fakeDb = {
  collection: () => ({ doc: mkDoc, where(f, op, v) { return { limit: () => ({ async get() { return { docs: [...store.entries()].filter(([, d]) => d[f] === v).map(([id, d]) => ({ id, data: () => d })) }; } }) }; } }),
  async runTransaction(fn) { return fn({ async get(ref) { return ref.get(); }, update(ref, u) { store.set(ref.id, { ...store.get(ref.id), ...u }); } }); },
};
const fns = A.register({ db: fakeDb, callerPhoneFromAuth: (t) => (t && t.phone) || null, onCall: (o, fn) => fn, HttpsError: class extends Error {} });
const call = (name, phone, data) => fns[name]({ auth: phone ? { token: { phone } } : null, data });
(async () => {
  await autoTests();
  store.set("b1", { ...B });
  for (let i = 0; i < 5; i++) store.set("old" + i, { ...hist(2000 + i * 200, i + 1), fareFlow: "agree" });
  const unauth = await call("setAgreedFare", null, { bookingId: "b1", fare: 3000 }).then(() => "no-error", (e) => String(e.message));
  ok("no login = refused", /unauthenticated/.test(unauth));
  const r1 = await call("setAgreedFare", "+919000000002", { bookingId: "b1", fare: "3,000" });
  ok("callable: driver enters 3000 -> stored, with the typical-fare reference of 5 trips (2400) and a 'high' flag (25% above is not high, so none)", r1.ok && r1.fare === 3000 && store.get("b1").fare === 3000 && store.get("b1").fareReference === 2400 && store.get("b1").fareReferenceCount === 5 && store.get("b1").fareFlag === null && store.get("b1").fareEnteredBy === "driver");
  const r2 = await call("setAgreedFare", "+919000000001", { bookingId: "b1", fare: 1234 });
  ok("callable: the customer's later entry changes nothing (first wins)", r2.ok && r2.already && store.get("b1").fare === 3000);
  store.set("b2", { ...B }); const r3 = await call("setAgreedFare", "+919000000001", { bookingId: "b2", fare: 6000 });
  ok("callable: a fare far above the typical fare is flagged high (the earlier agreed trip of the same route now counts too: (3000 + 2800 + 2600 + 2400 + 2200) / 5 = 2600)", r3.ok && store.get("b2").fareFlag === "high" && store.get("b2").fareReference === 2600);
  const d1 = await call("reportWrongFare", "+919000000001", { bookingId: "b1" });
  ok("callable: the customer reports a wrong fare -> fareDispute stored", d1.ok && store.get("b1").fareDispute.by === "customer");
  const d2 = await call("reportWrongFare", "+919222222222", { bookingId: "b1" });
  ok("callable: a stranger's report is refused", d2.ok === false && d2.reason === "not_participant");
  process.exit(bad ? 1 : 0);
})();
