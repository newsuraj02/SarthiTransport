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
ok("flag: more than 40% above / below the typical fare; inside = none; without 3 trips the ESTIMATE midpoint is the yardstick",
  A.fareFlag(3600, { avg: 2500, count: 5 }, 1100).flag === "high" && A.fareFlag(1400, { avg: 2500, count: 5 }, 1100).flag === "low" && A.fareFlag(2600, { avg: 2500, count: 5 }, 1100).flag === null
  && A.fareFlag(3450, null, 1100).flag === "high" && A.fareFlag(3450, null, 1100).basis === "estimate" && A.fareFlag(3450, null, null).flag === null);
const B = { fareFlow: "agree", status: "Ongoing", customerMobile: "9000000001", driverMobile: "9000000002", estimate: { mid: 1100 }, fare: null, ...P, listCategoryKg: 1200 };
const plan = (o) => A.planSetFare({ booking: B, callerPhone: "+919000000002", fare: 3000, reference: null, now: 5, ...o });
ok("the DRIVER can enter the fare: fare set, entered by driver, flagged high vs the estimate midpoint", plan().ok && plan().update.fare === 3000 && plan().by === "driver" && plan().update.fareEnteredBy === "driver" && plan().update.fareFlag === "high" && plan().update.fareAgreedAt === 5);
ok("the CUSTOMER can enter the fare too", plan({ callerPhone: "+919000000001" }).by === "customer");
ok("a stranger cannot", plan({ callerPhone: "+919111111111" }).reason === "not_participant");
ok("not before a driver accepted / not a non-agree booking / bad fare", plan({ booking: { ...B, status: "AwaitingDriver", driverMobile: null }, callerPhone: "+919000000001" }).reason === "no_driver_yet" && plan({ booking: { ...B, fareFlow: undefined } }).reason === "not_agreed_fare_booking" && plan({ fare: "x" }).reason === "bad_fare" && plan({ fare: 0 }).reason === "bad_fare");
ok("the FIRST entry wins: a second one changes nothing and reports who entered", (() => { const r = plan({ booking: { ...B, fare: 2500, fareAgreedAt: 1, fareEnteredBy: "customer" }, fare: 9999 }); return r.ok && r.already && r.fare === 2500 && r.by === "customer" && !r.update; })());
ok("wrong-fare report: only a participant, only after agreement, once", A.planReportWrongFare({ booking: { ...B, fareAgreedAt: 1, fare: 3000 }, callerPhone: "+919000000001", now: 9 }).update.fareDispute.by === "customer"
  && A.planReportWrongFare({ booking: B, callerPhone: "+919000000001", now: 9 }).reason === "no_agreed_fare" && A.planReportWrongFare({ booking: { ...B, fareAgreedAt: 1 }, callerPhone: "+919111111111", now: 9 }).reason === "not_participant"
  && A.planReportWrongFare({ booking: { ...B, fareAgreedAt: 1, fareDispute: { by: "driver" } }, callerPhone: "+919000000001", now: 9 }).already === true);


ok("CALL FIRST: either side's Call tap is stamped once (fareCallAt / fareCallBy); a stranger / non-agree booking / no driver yet / after the fare is agreed changes nothing",
  A.planFareCall({ booking: B, callerPhone: "+919000000002", now: 7 }).update.fareCallBy === "driver" && A.planFareCall({ booking: B, callerPhone: "+919000000001", now: 7 }).update.fareCallAt === 7
  && A.planFareCall({ booking: { ...B, fareCallAt: 3 }, callerPhone: "+919000000001", now: 7 }).already === true && A.planFareCall({ booking: B, callerPhone: "+919111111111", now: 7 }).reason === "not_participant"
  && A.planFareCall({ booking: { ...B, fareFlow: undefined }, callerPhone: "+919000000001", now: 7 }).reason === "not_agreed_fare_booking" && A.planFareCall({ booking: { ...B, status: "AwaitingDriver", driverMobile: null }, callerPhone: "+919000000001", now: 7 }).reason === "no_driver_yet"
  && A.planFareCall({ booking: { ...B, fareAgreedAt: 1 }, callerPhone: "+919000000001", now: 7 }).already === true && A.planSetFare({ booking: B, callerPhone: "+919000000002", fare: 3000, reference: null, now: 5 }).ok === true);

// --- Saved Routes: the automatic average of the newest 5 completed trips
const done = (id, fare, at, extra = {}) => ({ id, status: "Completed", fareFlow: "agree", fare, agreedFare: fare, tierMaxKg: 1200, listCategoryKg: 1200, returnTrip: false, completedAt: at, fareAgreedAt: at, distance: 22, pickup: "Wipro Circle, Hinjewadi", drop: "Karve Nagar, Pune", ...P, ...extra });
const cur2 = done("now", 3000, 100);
const hist5 = [done("t1", 2000, 1), done("t2", 2200, 2), done("t3", 2400, 3), done("t4", 2600, 4), done("t5", 2800, 5)];
const ap = (o) => A.planRouteAverage({ booking: cur2, history: hist5, rows: [], now: 777, ...o });
ok("route average: average of the NEWEST 5 completed trips (this trip + 4 newest others: 3000, 2800, 2600, 2400, 2200 = 2600)", ap().ok && ap().avg === 2600 && ap().count === 5 && ap().doc.avgFare === 2600 && ap().doc.tripIds.join() === "now,t5,t4,t3,t2");
ok("route average row: tier, coordinates, names, km, average + lowest + highest + trip count, timestamps -- and NOTHING a fare engine could read as a saved rate (no totalFare / manual / zone / dieselAtSave / marketAtSave)", (() => { const d = ap().doc; return d.tierMaxKg === 1200 && d.avgFare === 2600 && d.minFare === 2200 && d.maxFare === 3000 && d.tripCount === 5 && d.pickupLat === P.pickupLat && d.updatedAt === 777 && d.createdAt === 777 && d.pickupName === "Wipro Circle, Hinjewadi" && d.estimatedKm === 22 && !("totalFare" in d) && !("manual" in d) && !("zone" in d) && !("dieselAtSave" in d) && !("marketAtSave" in d) && !("auto" in d); })());
ok("route average: fewer than 3 comparable trips = nothing saved", A.planRouteAverage({ booking: cur2, history: [done("t1", 2000, 1)], rows: [], now: 1 }).reason === "not_enough_trips");
ok("route average: round trips, disputed trips, another category and unfinished trips never count", A.planRouteAverage({ booking: { ...cur2, returnTrip: true }, history: hist5, rows: [], now: 1 }).reason === "round_trip"
  && A.planRouteAverage({ booking: { ...cur2, fareDispute: { by: "driver" } }, history: hist5, rows: [], now: 1 }).reason === "disputed"
  && A.planRouteAverage({ booking: cur2, history: [done("a", 1, 1, { tierMaxKg: 2500 }), done("b", 1, 2, { returnTrip: true }), done("c", 1, 3, { fareDispute: { by: "x" } }), done("d", 1, 4, { status: "Ongoing" })], rows: [], now: 1 }).reason === "not_enough_trips"
  && A.planRouteAverage({ booking: { ...cur2, status: "Ongoing" }, history: hist5, rows: [], now: 1 }).reason === "not_eligible");
ok("route average: with 4+ trips a trip below half / above double their median is left out (a typo like Rs 30 or Rs 90000 does not poison the average)", (() => { const r = A.planRouteAverage({ booking: cur2, history: [done("t1", 30, 1), done("t2", 2200, 2), done("t3", 2400, 3), done("t4", 90000, 4)], rows: [], now: 1 }); return r.ok && r.count === 3 && r.avg === Math.round((3000 + 2200 + 2400) / 3); })());
ok("route average uses the fare WITHOUT the extra charges added at completion (old trips without agreedFare: fare - extraCharge)", A.agreedBase({ fare: 3500, extraCharge: 500 }) === 3000 && A.agreedBase({ agreedFare: 3000, fare: 3500, extraCharge: 500 }) === 3000 && A.agreedBase({ fare: null }) === null);
ok("route average ignores the OLD Saved Routes entirely (a hand-set rate in adminRouteFares can never block it: that list is not even read)", A.planRouteAverage({ booking: cur2, history: hist5, rows: [{ id: "x", tierMaxKg: 2500, ...P }], now: 1 }).ok);
ok("route average refreshes ITS OWN row (same id, no duplicate, createdAt kept) and a first save gets a stable id; another category near the same places gets its own row", (() => { const first = ap(); const again = ap({ now: 999, rows: [{ id: first.id, ...first.doc }] }); const other = ap({ rows: [{ id: "z", ...first.doc, tierMaxKg: 2500 }] }); return /^route__1200__/.test(first.id) && again.ok && again.id === first.id && again.doc.createdAt === 777 && again.doc.updatedAt === 999 && other.id === first.id; })());

// --- Fare routes: EVERY agreed fare filed under one route row (owner 2026-12-13)
const agreed = (id, fare, at, extra = {}) => ({ id, fareFlow: "agree", fare, agreedFare: fare, fareAgreedAt: at, fareEnteredBy: "driver", tierMaxKg: 1200, listCategoryKg: 1200, returnTrip: false, pickup: "Wipro Circle, Hinjewadi", drop: "Karve Nagar, Pune", distance: 22, ...P, ...extra });
const f1 = A.planFareRouteEntry({ booking: agreed("b1", 3000, 100), rows: [], now: 500 });
ok("fare route: the FIRST agreed fare of a place pair creates a route row (names, coordinates, km, createdAt) holding that fare as an entry keyed by the booking id",
  f1.ok && f1.isNew && /^fr__/.test(f1.id) && f1.doc.pickupName === "Wipro Circle, Hinjewadi" && f1.doc.dropName === "Karve Nagar, Pune" && f1.doc.estimatedKm === 22 && f1.doc.createdAt === 500 && f1.doc.fares.b1.fare === 3000
  && f1.doc.fares.b1.by === "driver" && f1.doc.fares.b1.at === 100 && f1.doc.fares.b1.categoryKg === 1200 && f1.doc.fares.b1.returnTrip === false);
const row1 = { id: f1.id, ...f1.doc };
const f2 = A.planFareRouteEntry({ booking: agreed("b2", 3400, 200, { fareEnteredBy: "customer", pickupLat: 18.625, dropLat: 18.495, pickup: "Hinjewadi Phase 1", drop: "Karve Road" }), rows: [row1], now: 600 });
ok("fare route: a SIMILAR pickup / drop (within 3 km each) goes under the SAME row -- no new row, no names / createdAt overwritten, only this fare entry + updatedAt",
  f2.ok && !f2.isNew && f2.id === f1.id && f2.doc.fares.b2.fare === 3400 && f2.doc.fares.b2.by === "customer" && !("pickupName" in f2.doc) && !("createdAt" in f2.doc) && f2.doc.updatedAt === 600 && Object.keys(f2.doc.fares).length === 1);
ok("fare route: another category, a round trip or a different vehicle on the same places is just another fare UNDER the same row (the dropdown shows each with its category)",
  A.planFareRouteEntry({ booking: agreed("b3", 5200, 300, { tierMaxKg: 2500, listCategoryKg: 2500 }), rows: [row1], now: 1 }).id === f1.id && A.planFareRouteEntry({ booking: agreed("b4", 5600, 300, { returnTrip: true }), rows: [row1], now: 1 }).doc.fares.b4.returnTrip === true);
ok("fare route: a different pickup or drop (> 3 km) or the REVERSE direction is another route",
  A.planFareRouteEntry({ booking: agreed("b5", 3000, 300, { pickupLat: 18.70 }), rows: [row1], now: 1 }).isNew === true && A.planFareRouteEntry({ booking: agreed("b6", 3000, 300, { pickupLat: P.dropLat, pickupLng: P.dropLng, dropLat: P.pickupLat, dropLng: P.pickupLng }), rows: [row1], now: 1 }).isNew === true);
ok("fare route: the same booking filed twice is ONE entry (the map key is the booking id); an unagreed / normal booking, a missing fare or missing coordinates are refused",
  Object.keys({ ...row1.fares, ...A.planFareRouteEntry({ booking: agreed("b1", 3000, 100), rows: [row1], now: 9 }).doc.fares }).length === 1
  && A.planFareRouteEntry({ booking: { ...agreed("x", 3000, 1), fareAgreedAt: null }, rows: [], now: 1 }).reason === "not_agreed" && A.planFareRouteEntry({ booking: { ...agreed("x", 3000, 1), fareFlow: undefined }, rows: [], now: 1 }).reason === "not_agreed"
  && A.planFareRouteEntry({ booking: agreed("x", null, 1, { agreedFare: null }), rows: [], now: 1 }).reason === "no_fare" && A.planFareRouteEntry({ booking: agreed("x", 3000, 1, { pickupLat: null }), rows: [], now: 1 }).reason === "no_coordinates");
ok("fare route: the entry holds the fare WITHOUT the extra charges added at completion, and no personal data (no names, no mobiles)", (() => { const e = A.planFareRouteEntry({ booking: agreed("z", 3500, 1, { agreedFare: 3000, extraCharge: 500, customerName: "Asha", customerMobile: "9000000001", driverMobile: "9000000002" }), rows: [], now: 1 }).doc.fares.z; return e.fare === 3000 && !JSON.stringify(e).match(/Asha|9000000001|9000000002/); })());
async function fareRouteTests() {
  const writes = [];
  const fake3 = { collection: (n) => ({ limit: () => ({ async get() { return { docs: [] }; } }), doc: (id) => ({ async set(d, o) { writes.push([n, id, d, o]); } }) }) };
  let handler = null; A.register({ db: fake3, callerPhoneFromAuth: () => null, onCall: (o, fn) => fn, HttpsError: Error, onDocumentUpdated: (o, fn) => { if (/recordAgreedFareRoute/.test(String(fn))) handler = fn; return fn; } });
  const ev = (before, after) => ({ params: { bookingId: "b1" }, data: { before: { data: () => before }, after: { data: () => after } } });
  const pre = { ...agreed("b1", null, 1), fare: null, agreedFare: undefined, fareAgreedAt: undefined };
  await handler(ev(pre, agreed("b1", 3000, 100)));
  ok("trigger: the moment fareAgreedAt first appears the fare is filed ONCE with set(..., { merge: true }) under fareRoutes", writes.length === 1 && writes[0][0] === "fareRoutes" && writes[0][3] && writes[0][3].merge === true && writes[0][2].fares.b1.fare === 3000);
  await handler(ev(agreed("b1", 3000, 100), agreed("b1", 3000, 100, { fareDispute: { by: "customer" } }))); await handler(ev(pre, { ...agreed("b1", 3000, 100), fareFlow: undefined })); await handler(ev(pre, pre));
  ok("trigger: a later edit of an already agreed booking, a normal booking and an unagreed one file nothing", writes.length === 1);
}

// the trigger against the fake Firestore
async function autoTests() {
  const sets = [];
  const fake2 = { collection: (n) => ({ where: () => ({ limit: () => ({ async get() { return { docs: hist5.map((h) => ({ id: h.id, data: () => h })) }; } }) }), limit: () => ({ async get() { return { docs: [] }; } }), doc: (id) => ({ async get() { return { exists: true, data: () => ({ marketAdjustPct: 5, dieselPricePerLitre: 99 }) }; }, async set(d) { sets.push([n, id, d]); } }) }) };
  let handler = null; const f2 = A.register({ db: fake2, callerPhoneFromAuth: () => null, onCall: (o, fn) => fn, HttpsError: Error, onDocumentUpdated: (o, fn) => { if (/autoSaveAgreedRoute/.test(String(fn))) handler = fn; return fn; } });
  const ev = (before, after) => ({ params: { bookingId: "now" }, data: { before: { data: () => before }, after: { data: () => after } } });
  await handler(ev({ ...cur2, status: "Ongoing" }, cur2));
  ok("trigger: Ongoing -> Completed writes ONE routeAverages row with the average and never touches adminRouteFares", sets.length === 1 && sets[0][0] === "routeAverages" && sets[0][2].avgFare === 2600 && sets[0][2].tripCount === 5 && !sets.some((x) => x[0] === "adminRouteFares"));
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
  await fareRouteTests();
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
