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
const call = fns.adminRingCustomer;
const admin = { auth: { token: { admin: true } } };
const cus = (mobile, o) => ({ mobile, name: "C" + mobile.slice(-2), fcmToken: "tok-" + mobile.slice(-2), ...o });
col("customers").set("9100000001", cus("9100000001"));
col("customers").set("9100000002", cus("9100000002", { blacklisted: true }));
col("customers").set("9100000003", cus("9100000003", { fcmToken: null }));
col("customers").set("9100000004", cus("9100000004", { fcmToken: "shared" }));
col("customers").set("9100000005", cus("9100000005", { fcmToken: "shared" }));
col("customers").set("9100000006", cus("9100000006", { fcmToken: "tok-dead" }));
(async () => {
  const out = [];
  const t = async (name, req, check) => { let r, err; try { r = await call(req); } catch (e) { err = e; } out.push([check(r, err) ? "ok  " : "BUG?", name, JSON.stringify(r || (err && err.code)).slice(0, 140)]); return r; };
  const realNow = Date.now; const at = (h) => { Date.now = () => Date.UTC(2026, 11, 31, h - 5.5 + (h < 5.5 ? 24 : 0), (h % 1) * 60 | 0); };
  at(11);
  await t("non-admin refused", { auth: { token: {} }, data: { mobile: "9100000001", message: "hi" } }, (r, e) => e && e.code === "permission-denied" && sent.length === 0);
  await t("no auth refused", { data: { all: true, confirmAll: true, message: "hi" } }, (r, e) => e && e.code === "permission-denied" && sent.length === 0);
  await t("blank message refused", { ...admin, data: { mobile: "9100000001", message: "   " } }, (r) => r && r.reason === "message" && sent.length === 0);
  await t("bad mobile refused", { ...admin, data: { mobile: "123", message: "hi" } }, (r) => r && r.reason === "mobile" && sent.length === 0);
  await t("unknown customer", { ...admin, data: { mobile: "9222222222", message: "hi" } }, (r) => r && r.reason === "not_found" && sent.length === 0);
  await t("customer without a token: told to call, nothing sent", { ...admin, data: { mobile: "9100000003", message: "hi" } }, (r) => r && r.reason === "no_token" && sent.length === 0);
  await t("single: ok, ONE push to his token only", { ...admin, data: { mobile: "9100000001", message: "  Namaste   customer  " } }, (r) => r && r.ok && r.sent === 1 && sent.length === 1 && sent[0].token === "tok-01");
  const m = sent[0];
  out.push([m && m.notification && m.notification.body === "Namaste customer" && /अपना ट्रांसपोर्ट/.test(m.notification.title) ? "ok  " : "BUG?", "a real NOTIFICATION message (tray), spaces tidied, Admin's text is the body", JSON.stringify(m && m.notification)]);
  out.push([m && m.android.priority === "high" && m.android.ttl === 120000 && m.android.notification.channelId === "new_load_alerts" && m.android.notification.defaultSound === true && m.android.notification.defaultVibrateTimings === true && m.android.notification.visibility === "public" ? "ok  " : "BUG?", "high priority, 2 min expiry, the new_load_alerts channel, default sound + vibration, shown on the lock screen", JSON.stringify(m && m.android)]);
  out.push([m && m.data.type === "admin_ring_customer" && !m.data.bookingId && col("bookings").size === 0 && col("ringDeliveries").size === 0 ? "ok  " : "BUG?", "no booking / ring receipt, no full-screen ring type", JSON.stringify(m && m.data)]);
  out.push([!("lastAdminRingAt" in (col("customers").get("9100000001"))) ? "ok  " : "BUG?", "the customer's own profile was not written", ""]);
  await t("same customer again at once: refused (30 s)", { ...admin, data: { mobile: "9100000001", message: "again" } }, (r) => r && r.reason === "too_soon" && sent.length === 1);
  await t("a blocked customer can be rung one by one (Admin's own call); 400 chars cut to 300", { ...admin, data: { mobile: "9100000002", message: "x".repeat(400) } }, (r) => r && r.ok && sent.length === 2 && sent[1].notification.body.length === 300);
  failToken = "tok-dead";
  await t("a dead token: send_failed + token cleared", { ...admin, data: { mobile: "9100000006", message: "hi" } }, (r) => r && r.reason === "send_failed" && col("customers").get("9100000006").fcmToken === null);
  failToken = null;
  col("customers").get("9100000006").fcmToken = "tok-dead";
  // BULK
  const before = sent.length;
  await t("all customers WITHOUT the confirm flag: refused", { ...admin, data: { all: true, message: "hi" } }, (r) => r && r.reason === "confirm" && sent.length === before);
  at(23);
  await t("all customers at 23:00 IST: refused until allowNight", { ...admin, data: { all: true, confirmAll: true, message: "hi" } }, (r) => r && r.reason === "night" && sent.length === before && !col("adminRingCustomerLog").has("_bulk"));
  at(3);
  await t("all customers at 03:00 IST: refused until allowNight", { ...admin, data: { all: true, confirmAll: true, message: "hi" } }, (r) => r && r.reason === "night" && sent.length === before);
  at(11);
  failToken = "tok-dead";
  const r1 = await t("all customers by day: sends to everyone with a token once (blocked, no-token and the duplicate shared token skipped; the dead one counted failed and cleared)", { ...admin, data: { all: true, confirmAll: true, message: "Sabko" } }, (r) => r && r.ok && r.sent === 2 && r.failed === 1 && r.skipped.noToken === 1 && r.skipped.blocked === 1 && r.skipped.shared === 1 && col("customers").get("9100000006").fcmToken === null);
  failToken = null;
  const tokens = sent.slice(before).map((x) => x.token).sort();
  out.push([JSON.stringify(tokens) === JSON.stringify(["shared", "tok-01", "tok-dead"].sort().filter((x) => x !== "tok-dead").concat([])) || (tokens.filter((x) => x === "shared").length === 1 && tokens.includes("tok-01")) ? "ok  " : "BUG?", "the shared token was pushed once, not twice", JSON.stringify(tokens)]);
  await t("a second 'all customers' within 10 minutes: refused", { ...admin, data: { all: true, confirmAll: true, message: "hi" } }, (r) => r && r.reason === "too_soon" && r.waitSec > 0);
  Date.now = () => realNow() + 11 * 60 * 1000;
  await t("after 10 minutes it works again", { ...admin, data: { all: true, confirmAll: true, message: "hi" } }, (r) => r && r.ok);
  Date.now = realNow;
  out.push([col("drivers").size === 0 ? "ok  " : "BUG?", "no driver record touched", String(col("drivers").size)]);
  let bad = 0;
  for (const [s, n, x] of out) { console.log(s, n, s.startsWith("ok") ? "" : "-> " + x); if (!s.startsWith("ok")) bad++; }
  console.log(bad ? `BUG lines: ${bad}` : "all ok");
  process.exit(bad ? 1 : 0);
})();
