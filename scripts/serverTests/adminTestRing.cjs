// Runs the REAL `adminTestRing` callable (functions/index.js) against a tiny fake Firestore / Messaging -- no Firebase, no network (owner 2026-12-29: Admin sends a test ring to one driver or to all drivers). Every line must say "ok"; exit 1 otherwise. verifyInvariants.mjs runs this file ("ADMIN TEST RING").

const Module = require("module");
const path = require("path");
const store = {};
const col = (n) => (store[n] ||= new Map());
const STAMP = { __ts: true };
let autoId = 0;
class HttpsError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const makeQuery = (name, filters = []) => ({
  where(f, op, v) { return makeQuery(name, [...filters, [f, v]]); },
  async get() { const docs = [...col(name).entries()].filter(([, d]) => filters.every(([f, v]) => d[f] === v)).map(([id, d]) => ({ id, data: () => d, exists: true })); return { docs, size: docs.length, empty: !docs.length, forEach: (fn) => docs.forEach(fn) }; },
});
const fakeDb = { collection: (name) => ({
  ...makeQuery(name),
  async add(data) { const id = "auto" + (++autoId); col(name).set(id, data); return { id }; },
  doc: (id) => ({
    async get() { const d = col(name).get(id); return { exists: !!d, id, data: () => d }; },
    async set(data) { col(name).set(id, data); }, async update(p) { col(name).set(id, { ...col(name).get(id), ...p }); },
  }),
}) };
const sent = [];
let failToken = null;
const real = Module._load;
Module._load = function (req, parent, isMain) {
  if (req === "firebase-functions/v2/https") return { onCall: (o, fn) => fn, onRequest: (o, fn) => fn, HttpsError };
  if (req === "firebase-functions/v2/firestore") return { onDocumentCreated: () => ({}), onDocumentUpdated: () => ({}), onDocumentWritten: () => ({}) };
  if (req === "firebase-functions/v2/scheduler") return { onSchedule: () => ({}) };
  if (req === "firebase-functions/params") return { defineSecret: () => ({ value: () => "x" }) };
  if (req === "firebase-admin/app") return { initializeApp: () => ({}) };
  if (req === "firebase-admin/firestore") return { getFirestore: () => fakeDb, FieldValue: { serverTimestamp: () => STAMP, increment: (n) => n, arrayUnion: (...a) => a }, Timestamp: { now: () => ({}), fromMillis: (m) => ({ toMillis: () => m }) } };
  if (req === "firebase-admin/auth") return { getAuth: () => ({}) };
  if (req === "firebase-admin/messaging") return { getMessaging: () => ({
    send: async (m) => { if (m.token === failToken) { const e = new Error("Requested entity was not found."); e.code = "messaging/registration-token-not-registered"; throw e; } sent.push(m); return "id"; },
    sendEach: async (msgs) => ({ responses: msgs.map((m) => { if (m.token === failToken) { const e = new Error("unregistered"); e.code = "messaging/registration-token-not-registered"; return { success: false, error: e }; } sent.push(m); return { success: true }; }) }),
  }) };
  if (req.startsWith("firebase-") || req.startsWith("@google-cloud")) return new Proxy(function () {}, { get: (t, k) => (k === "then" ? undefined : () => ({})), apply: () => ({}) });
  return real.apply(this, arguments);
};
let fns;
try { fns = require(path.join(__dirname, "..", "..", "functions", "index.js")); } catch (e) { console.error("LOAD FAIL", e.message); process.exit(2); }
const call = fns.adminTestRing;
const admin = { auth: { token: { admin: true } } };
const drv = (mobile, o) => ({ mobile, name: "D" + mobile.slice(-2), kyc: "Approved", fcmToken: "tok-" + mobile.slice(-2), ...o });
col("drivers").set("9000000001", drv("9000000001"));
col("drivers").set("9000000002", drv("9000000002", { blacklisted: true }));
col("drivers").set("9000000003", drv("9000000003", { fcmToken: null }));
col("drivers").set("9000000004", drv("9000000004", { fcmToken: "shared", fcmTokenSavedAt: 1000 }));
col("drivers").set("9000000005", drv("9000000005", { fcmToken: "shared", fcmTokenSavedAt: 5000 }));
col("drivers").set("9000000006", drv("9000000006", { fcmToken: "tok-dead" }));
col("drivers").set("9000000007", drv("9000000007", { online: false, appForegroundAt: { toMillis: () => Date.now() } }));
(async () => {
  const out = [];
  const t = async (name, req, check) => { let r, err; try { r = await call(req); } catch (e) { err = e; } out.push([check(r, err) ? "ok  " : "BUG?", name, JSON.stringify(r || (err && err.code)).slice(0, 170)]); };
  const realNow = Date.now; const at = (h) => { Date.now = () => Date.UTC(2026, 11, 29, h - 5.5 + (h < 5.5 ? 24 : 0), (h % 1) * 60 | 0); };
  await t("non-admin refused", { auth: { token: {} }, data: { mobile: "9000000001" } }, (r, e) => e && e.code === "permission-denied" && sent.length === 0);
  await t("no auth at all refused", { data: { all: true, confirmAll: true } }, (r, e) => e && e.code === "permission-denied" && sent.length === 0);
  await t("bad mobile refused", { ...admin, data: { mobile: "123" } }, (r) => r && r.reason === "mobile" && sent.length === 0);
  await t("unknown driver", { ...admin, data: { mobile: "9111111111" } }, (r) => r && r.reason === "not_found" && sent.length === 0);
  await t("driver without a token: told to call him, nothing sent", { ...admin, data: { mobile: "9000000003" } }, (r) => r && r.reason === "no_token" && sent.length === 0);
  await t("single: ok, ONE push to his token only", { ...admin, data: { mobile: "9000000001", message: "  Namaste   test  " } }, (r) => r && r.ok && r.sent === 1 && sent.length === 1 && sent[0].token === "tok-01");
  const m = sent[0];
  out.push([m && m.data.type === "direct_request_ring" && /^TEST-\d+$/.test(m.data.bookingId) && m.android.priority === "high" && m.android.ttl === 120000 ? "ok  " : "BUG?", "the push is the data-only test ring: type direct_request_ring, a TEST- booking id (never a real load), high priority, 2-minute time-to-live", JSON.stringify(m && { t: m.data.type, id: m.data.bookingId, ttl: m.android.ttl })]);
  out.push([m && /Namaste test/.test(m.data.weight) && /वज़न: 0$/.test(m.data.weight) && !m.data.ackKey && !m.data.ackUrl ? "ok  " : "BUG?", "Admin's message is in the weight block (spaces tidied), the text ends 'वज़न: 0' (the screen adds किग्रा), no delivery-receipt key", JSON.stringify(m && m.data.weight)]);
  out.push([col("bookings").size === 0 && col("ringDeliveries").size === 0 ? "ok  " : "BUG?", "no booking and no ringDelivery was created", String(col("bookings").size)]);
  await t("same driver again at once: refused (30 s)", { ...admin, data: { mobile: "9000000001" } }, (r) => r && r.reason === "too_soon" && sent.length === 1);
  await t("a blocked driver can be test-rung one by one (Admin's own call), a long message is cut to 800 characters (the full text in adminMessage for the new ring screen, only the first 200 in the old screen's weight block)", { ...admin, data: { mobile: "9000000002", message: "x".repeat(900) } }, (r) => r && r.ok && sent[1].data.weight.length < 260 && sent[1].data.adminMessage.length === 800);
  failToken = "tok-dead";
  await t("a dead token: send_failed + token cleared", { ...admin, data: { mobile: "9000000006" } }, (r) => r && r.reason === "send_failed" && col("drivers").get("9000000006").fcmToken === null);
  failToken = null;
  // BULK
  at(11);
  const before = sent.length;
  await t("all drivers WITHOUT the confirm flag: refused, nothing sent", { ...admin, data: { all: true } }, (r) => r && r.reason === "confirm" && sent.length === before);
  at(23);
  await t("all drivers at 23:00 IST: refused until allowNight", { ...admin, data: { all: true, confirmAll: true } }, (r) => r && r.reason === "night" && sent.length === before && !col("adminTestRingLog").has("_bulk"));
  at(3);
  await t("all drivers at 03:00 IST: refused until allowNight", { ...admin, data: { all: true, confirmAll: true } }, (r) => r && r.reason === "night" && sent.length === before);
  at(11);
  col("drivers").get("9000000006").fcmToken = "tok-dead"; failToken = "tok-dead"; // a driver whose token died after the single test: the bulk run must clear it too
  await t("all drivers at 11:00 IST, confirmed: ok", { ...admin, data: { all: true, confirmAll: true, message: "Bulk test" } }, (r) => r && r.ok && r.mode === "all" && r.sent === 3 && r.failed === 1);
  const bulk = sent.slice(before);
  const toks = bulk.map((x) => x.token).sort();
  out.push([JSON.stringify(toks) === JSON.stringify(["tok-01", "tok-07", "shared"].sort()) ? "ok  " : "BUG?", "bulk reached exactly: driver 01, the app-open driver 07 (a test ignores the app-open rule), the NEWER holder of the shared token once, (the dead-token driver is tried and fails, so it is not 'reached'); NOT the blocked, the no-token or the older holder of the shared token", JSON.stringify(toks)]);
  out.push([bulk.every((x) => x.data.bookingId === bulk[0].data.bookingId && /^TEST-/.test(x.data.bookingId) && /Bulk test/.test(x.data.weight)) ? "ok  " : "BUG?", "every bulk push is the same TEST- ring with Admin's message", String(bulk.length)]);
  const log = [...col("adminTestRingLog").values()].filter((x) => x.mode === "all")[0];
  out.push([log && log.sent === 3 && log.failed === 1 && log.skipped.blocked === 1 && log.skipped.noToken === 1 && log.skipped.shared === 1 && col("drivers").get("9000000006").fcmToken === null ? "ok  " : "BUG?", "result counts: 3 sent, 1 failed (its dead token is cleared), skipped = 1 blocked + 1 no token + 1 shared", JSON.stringify(log)]);
  await t("a second 'all' straight away: refused for 10 minutes", { ...admin, data: { all: true, confirmAll: true } }, (r) => r && r.reason === "too_soon" && sent.length === before + 3);
  Date.now = realNow;
  const bad = out.filter((x) => x[0] === "BUG?");
  out.forEach((x) => console.log(x.join("  ")));
  if (bad.length) { console.error(bad.length + " problem(s)"); process.exit(1); }
  console.log("ALL OK"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
