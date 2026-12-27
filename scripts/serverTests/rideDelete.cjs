// Runs the REAL deleteBookingsCascade (functions/rideDelete.js) and the adminDeleteAllRides callable against a tiny fake Firestore + Storage (owner 2026-11-25 / 2026-12-27: deleting a ride must remove it everywhere, not just the entry; the ONLY callable is "delete all"). Every line must say "ok"; the exit code is 1 otherwise. verifyInvariants.mjs runs this file.
const Module = require("module");
const path = require("path");
const store = {};
const col = (n) => (store[n] ||= new Map());
const STAMP = { __ts: true };
const files = new Set();
const mkRef = (name, id) => ({ __col: name, id, path: `${name}/${id}`, async get() { const d = col(name).get(id); return { exists: !!d, id, data: () => d }; }, async set(d) { col(name).set(id, d); }, async delete() { col(name).delete(id); } });
const mkQuery = (name, filters = []) => ({
  where(f, op, v) { return mkQuery(name, [...filters, [f, v]]); },
  async get() { const docs = [...col(name).entries()].filter(([, d]) => filters.every(([f, v]) => d[f] === v)).map(([id, d]) => ({ id, data: () => d, ref: mkRef(name, id) })); return { docs, size: docs.length, empty: !docs.length, forEach: (fn) => docs.forEach(fn) }; },
});
const fakeDb = {
  collection: (name) => ({ ...mkQuery(name), doc: (id) => mkRef(name, id), async add(d) { col(name).set('auto' + col(name).size, d); } }),
  batch: () => { const ops = []; return { delete(r) { ops.push(r); }, set() {}, update() {}, async commit() { ops.forEach((r) => col(r.__col).delete(r.id)); } }; },
};
const fakeBucket = { async deleteFiles({ prefix }) { [...files].filter((f) => f.startsWith(prefix)).forEach((f) => files.delete(f)); } };
const real = Module._load;
Module._load = function (req) {
  if (req === "firebase-functions/v2/https") return { onCall: (o, fn) => fn, onRequest: (o, fn) => fn, HttpsError: class extends Error { constructor(c, m) { super(m); this.code = c; } } };
  if (req === "firebase-functions/v2/firestore") return { onDocumentCreated: () => ({}), onDocumentUpdated: () => ({}), onDocumentWritten: () => ({}) };
  if (req === "firebase-functions/v2/scheduler") return { onSchedule: (o, fn) => fn };
  if (req === "firebase-functions/params") return { defineSecret: () => ({ value: () => "x" }) };
  if (req === "firebase-admin/app") return { initializeApp: () => ({}) };
  if (req === "firebase-admin/firestore") return { getFirestore: () => fakeDb, FieldValue: { serverTimestamp: () => STAMP, increment: (n) => n, arrayUnion: (...a) => a, delete: () => null }, Timestamp: { fromMillis: (m) => ({ toMillis: () => m }) } };
  if (req === "firebase-admin/auth") return { getAuth: () => { const nf = async () => { const x = new Error("nf"); x.code = "auth/user-not-found"; throw x; }; return { getUserByEmail: nf, getUserByPhoneNumber: nf, revokeRefreshTokens: async () => {}, deleteUser: async () => {} }; } };
  if (req === "firebase-admin/storage") return { getStorage: () => ({ bucket: () => fakeBucket }) };
  if (req.startsWith("firebase-") || req.startsWith("@google-cloud")) return new Proxy(function () {}, { get: (t, k) => (k === "then" ? undefined : () => ({})), apply: () => ({}) });
  return real.apply(this, arguments);
};
const fns = require(path.join(__dirname, "../../functions/index.js"));
const { deleteBookingsCascade } = require(path.join(__dirname, "../../functions/rideDelete.js"));
let bad = 0;
const ok = (n, c) => { if (!c) bad++; console.log(`${c ? "ok  " : "FAIL"}  ${n}`); };
const seed = () => {
  Object.keys(store).forEach((k) => delete store[k]); files.clear();
  const B = col("bookings");
  B.set("done", { status: "Completed", driverName: "Ravi" }); B.set("cancel", { status: "Cancelled" }); B.set("run", { status: "Ongoing", driverName: "Sunil" }); B.set("open", { status: "AwaitingDriver" }); B.set("done2", { status: "Completed", driverName: "Ravi" });
  ["done", "cancel", "run", "open", "done2"].forEach((id) => col("bookingOtps").set(id, { otp: "1" }));
  col("bookingExtras").set("x1", { bookingId: "done", amount: 100 }); col("bookingExtras").set("x2", { bookingId: "run", amount: 50 });
  col("ringDeliveries").set("open_9", { bookingId: "open" }); col("ringDeliveries").set("done_9", { bookingId: "done" });
  ["bookings/done/documents/bill.pdf", "bookings/run/documents/eway.pdf", "bookings/done2/documents/inv.pdf", "adminExports/keep.csv"].forEach((f) => files.add(f));
  col("customerFlow").set("f-booked", { booked: true, stage: "booked" }); col("customerFlow").set("f-open", { booked: false, stage: "drop" });
  col("alerts").set("a1", { type: "x" }); col("drivers").set("9111", { name: "Ravi", wallet: 500 });
};
const call = (data, admin = true) => fns.adminDeleteAllRides({ auth: { uid: "admin1", token: admin ? { admin: true } : {} }, data });
(async () => {
  ok("the callable exists and the old per-ride / by-mode callable does not", typeof fns.adminDeleteAllRides === "function" && fns.adminDeleteBookings === undefined);
  seed(); let r = await deleteBookingsCascade({ db: fakeDb, bucket: fakeBucket, mode: "all", ids: null });
  ok("all: every ride of every status is gone, running trips and open requests included", col("bookings").size === 0 && r.deleted === 5);
  ok("all: pickup OTPs, extras, ring receipts and every bill under bookings/ are gone", col("bookingOtps").size === 0 && col("bookingExtras").size === 0 && col("ringDeliveries").size === 0 && ![...files].some((f) => f.startsWith("bookings/")));
  ok("all: the Booked customer-activity tries go, the not-booked ones stay", !col("customerFlow").has("f-booked") && col("customerFlow").has("f-open"));
  ok("nothing else is touched: driver profile / wallet, alerts, other Storage files", col("drivers").get("9111").wallet === 500 && col("alerts").has("a1") && files.has("adminExports/keep.csv"));
  seed(); let res = await call({ confirm: "DELETE EVERYTHING" });
  ok("the callable (Admin + the exact words) deletes every ride and reports the count", res.ok === true && res.deleted === 5 && col("bookings").size === 0);
  ok("a count-only record of the wipe is kept (who, when, how many; no ride data)", col("ridesWipeLog").size === 1 && [...col("ridesWipeLog").values()][0].deleted === 5 && [...col("ridesWipeLog").values()][0].by === "admin1");
  seed(); let threw = false; try { await call({ confirm: "DELETE EVERYTHING" }, false); } catch (e) { threw = e.code === "permission-denied"; }
  ok("a non-Admin is refused and nothing is deleted", threw && col("bookings").size === 5);
  for (const bad of [{}, { confirm: "delete everything" }, { confirm: "DELETE" }, { confirm: true }, { mode: "all" }]) {
    seed(); threw = false; try { await call(bad); } catch (e) { threw = e.code === "invalid-argument"; }
    ok("without the exact words (" + JSON.stringify(bad) + ") nothing is deleted", threw && col("bookings").size === 5);
  }
  seed(); res = await call({ confirm: "DELETE EVERYTHING", mode: "ids", ids: ["done"] });
  ok("the callable ignores any mode / id list: it only ever means 'all'", res.ok === true && res.deleted === 5 && col("bookings").size === 0);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
