// Runs the REAL `expireUnmatchedBookings` (functions/index.js) against a tiny fake Firestore -- no Firebase, no network (owner 2026-12-24: a booking nobody took within
// 1 hour is marked Cancelled and KEPT -- rides are never deleted; before that, 2026-11-25, it was deleted). Every line must say "ok"; the exit code is 1 otherwise. verifyInvariants.mjs runs this file.
const Module = require("module");
const path = require("path");
const store = {};
const deletes = []; // every delete the code under test attempts (must stay empty)
const col = (n) => (store[n] ||= new Map());
const STAMP = { __ts: true };
const makeQuery = (name, filters = []) => ({
  where(f, op, v) { return makeQuery(name, [...filters, [f, v]]); },
  async get() { const docs = [...col(name).entries()].filter(([, d]) => filters.every(([f, v]) => d[f] === v)).map(([id, d]) => ({ id, data: () => d, exists: true, ref: { __col: name, id } })); return { docs, size: docs.length, empty: !docs.length, forEach: (fn) => docs.forEach(fn) }; },
});
const fakeDb = {
  collection: (name) => ({ ...makeQuery(name), doc: (id) => ({ id, __col: name, async get() { const d = col(name).get(id); return { exists: !!d, id, data: () => d }; }, async set(d) { col(name).set(id, d); }, async update(p) { col(name).set(id, { ...col(name).get(id), ...p }); }, async delete() { col(name).delete(id); } }) }),
  batch: () => { const ops = []; return { delete(ref) { ops.push(["d", ref]); }, set() {}, update(ref, p) { ops.push(["u", ref, p]); }, async commit() { ops.forEach(([k, r, p]) => { if (k === "d") deletes.push(r); else col(r.__col).set(r.id, { ...col(r.__col).get(r.id), ...p }); }); } }; },
};
const real = Module._load;
Module._load = function (req, parent, isMain) {
  if (req === "firebase-functions/v2/https") return { onCall: (o, fn) => fn, onRequest: (o, fn) => fn, HttpsError: class extends Error {} };
  if (req === "firebase-functions/v2/firestore") return { onDocumentCreated: () => ({}), onDocumentUpdated: () => ({}), onDocumentWritten: () => ({}) };
  if (req === "firebase-functions/v2/scheduler") return { onSchedule: (o, fn) => fn };
  if (req === "firebase-functions/params") return { defineSecret: () => ({ value: () => "x" }) };
  if (req === "firebase-admin/app") return { initializeApp: () => ({}) };
  if (req === "firebase-admin/firestore") return { getFirestore: () => fakeDb, FieldValue: { serverTimestamp: () => STAMP, increment: (n) => n, arrayUnion: (...a) => a, delete: () => null }, Timestamp: { fromMillis: (m) => ({ toMillis: () => m }) } };
  if (req.startsWith("firebase-") || req.startsWith("@google-cloud")) return new Proxy(function () {}, { get: (t, k) => (k === "then" ? undefined : () => ({})), apply: () => ({}) });
  return real.apply(this, arguments);
};
const fns = require(path.join(__dirname, "../../functions/index.js"));
let bad = 0;
const ok = (n, c) => { if (!c) bad++; console.log(`${c ? "ok  " : "FAIL"}  ${n}`); };
const ts = (msAgo) => ({ toMillis: () => Date.now() - msAgo });
const MIN = 60 * 1000;
(async () => {
  ok("the scheduled function exists, and the old deleting one is gone", typeof fns.expireUnmatchedBookings === "function" && fns.deleteUnmatchedBookings === undefined && fns.adminDeleteBookings === undefined);
  const B = col("bookings");
  B.set("cur-old", { status: "AwaitingDriver", createdAt: ts(61 * MIN), customerName: "A" });                                  // Current, 61 min -> Cancelled
  B.set("cur-new", { status: "AwaitingDriver", createdAt: ts(59 * MIN) });                                                      // 59 min -> untouched
  B.set("adv-old", { status: "AwaitingDriver", createdAt: ts(3 * 60 * MIN), scheduledFor: "2026-11-27 08:00" });                // Advance, 3 h -> Cancelled
  B.set("ret-old", { status: "AwaitingDriver", createdAt: ts(2 * 60 * MIN), returnTrip: true });                                // Current Return -> Cancelled
  B.set("advret-old", { status: "AwaitingDriver", createdAt: ts(90 * MIN), returnTrip: true, scheduledFor: "2026-11-28 08:00" }); // Advance Return -> Cancelled
  B.set("accepted", { status: "Ongoing", createdAt: ts(5 * 60 * MIN), driverName: "Ravi", driverMobile: "9000000001" });       // somebody took it -> untouched
  B.set("accepted-adv", { status: "Ongoing", createdAt: ts(9 * 60 * MIN), scheduledFor: "2026-11-27 08:00", driverMobile: "9000000002" });
  B.set("done", { status: "Completed", createdAt: ts(30 * 60 * MIN) });
  B.set("cancelled", { status: "Cancelled", createdAt: ts(30 * 60 * MIN) });
  B.set("no-time", { status: "AwaitingDriver" });                                                                              // age unknown -> untouched
  B.set("legacy-accepted-at", { status: "AwaitingDriver", acceptedAt: ts(75 * MIN) });                                         // acceptedAt only -> Cancelled
  B.set("offer-waiting", { status: "AwaitingDriver", createdAt: ts(5 * 60 * MIN), pendingDriverName: "Sunil" });                // a driver's offer is waiting -> untouched
  B.set("fleet-taken", { status: "AwaitingDriver", createdAt: ts(5 * 60 * MIN), fleetVehicleId: "FV1" });                      // fleet vehicle on it -> untouched
  B.set("quoted-old", { status: "AwaitingDriver", createdAt: ts(2 * 60 * MIN), bidding: true, bidCount: 2, firstBidAt: 1 });    // quotes but no pick -> Cancelled, quotes kept
  col("ringDeliveries").set("cur-old_9000000003", { bookingId: "cur-old", driverMobile: "9000000003" });
  col("bookingBids").set("quoted-old__9000000004", { bookingId: "quoted-old", driverMobile: "9000000004", fare: 900 });
  const before = B.size, snapshot = JSON.stringify([...B.entries()].filter(([id]) => ["cur-new", "accepted", "accepted-adv", "done", "cancelled", "no-time", "offer-waiting", "fleet-taken"].includes(id)));
  await fns.expireUnmatchedBookings();
  const cancelledNow = (id) => B.get(id) && B.get(id).status === "Cancelled" && B.get(id).cancelReason === "expired_no_driver" && B.get(id).cancelledBy === "system-expiry" && B.get(id).expiredAt > 0 && B.get(id).cancelledAt === STAMP;
  ok("Current, over 1 hour with nobody -> Cancelled (reason expired_no_driver)", cancelledNow("cur-old"));
  ok("Advance, over 1 hour with nobody -> Cancelled", cancelledNow("adv-old"));
  ok("Current Return, over 1 hour with nobody -> Cancelled", cancelledNow("ret-old"));
  ok("Advance Return, over 1 hour with nobody -> Cancelled", cancelledNow("advret-old"));
  ok("an old open booking that only has acceptedAt (its creation time) -> Cancelled", cancelledNow("legacy-accepted-at"));
  ok("an old request that got quotes but no pick -> Cancelled, its quotes stay", cancelledNow("quoted-old") && col("bookingBids").has("quoted-old__9000000004"));
  ok("NOTHING IS DELETED: every booking is still there and no delete was attempted", B.size === before && deletes.length === 0);
  ok("the ring leftovers stay with their booking", col("ringDeliveries").has("cur-old_9000000003"));
  ok("59 minutes old, a driver's accepted trip (Current and Advance), Completed / Cancelled history, no timestamp, a waiting offer, a fleet vehicle -> all untouched", JSON.stringify([...B.entries()].filter(([id]) => ["cur-new", "accepted", "accepted-adv", "done", "cancelled", "no-time", "offer-waiting", "fleet-taken"].includes(id))) === snapshot);
  const again = JSON.stringify([...B.entries()]);
  await fns.expireUnmatchedBookings(); // a second run changes nothing
  ok("a second run changes nothing more", JSON.stringify([...B.entries()]) === again && deletes.length === 0);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
