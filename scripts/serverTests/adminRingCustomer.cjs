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
  // DRIVER-STYLE RING (owner 2026-12-31: "exactly the same as drivers ring ... for all customers but max 10 s"): the drivers' data push + a `load_taken` close after 10 s (and again after 20 s)
  const cr = require(path.join(__dirname, "..", "..", "functions", "adminRingCustomer.js"));
  const slept = [];
  cr.sleep = async (ms) => { slept.push(ms); };
  at(12);
  const b0 = sent.length;
  await t("driver-style single: ok", { ...admin, data: { mobile: "9100000001", message: "  Test   ring  ", style: "driver" } }, (r) => r && r.ok && r.style === "driver" && r.sent === 1);
  const ds = sent.slice(b0);
  out.push([ds.length === 3 && ds.every((x) => x.token === "tok-01" && !x.notification) ? "ok  " : "BUG?", "driver-style single: ring + two closes, all data-only pushes to that one token (no tray notification)", String(ds.length)]);
  out.push([ds[0] && ds[0].data.type === "direct_request_ring" && /^TEST-\d+$/.test(ds[0].data.bookingId) && ds[0].data.adminMessage === "Test ring" && ds[0].android.priority === "high" && ds[0].android.ttl === 120000 ? "ok  " : "BUG?", "the ring push is the drivers' ring: direct_request_ring, a TEST- id (no receipt, Accept ignored), Admin's message, high priority", JSON.stringify(ds[0] && ds[0].data).slice(0, 110)]);
  out.push([ds[1] && ds[2] && ds[1].data.type === "load_taken" && ds[2].data.type === "load_taken" && ds[1].data.bookingId === ds[0].data.bookingId && ds[2].data.bookingId === ds[0].data.bookingId ? "ok  " : "BUG?", "both closes are load_taken for the SAME TEST- id (the installed app closes the ring screen and stops the sound on it)", ""]);
  out.push([JSON.stringify(slept) === JSON.stringify([10000, 10000]) ? "ok  " : "BUG?", "ring lasts 10 s (first close), second close 10 s later as insurance", JSON.stringify(slept)]);
  out.push([col("bookings").size === 0 && col("ringDeliveries").size === 0 ? "ok  " : "BUG?", "no booking / ring receipt written", ""]);
  slept.length = 0;
  await t("driver-style single, same customer at once: refused (30 s)", { ...admin, data: { mobile: "9100000001", message: "again", style: "driver" } }, (r) => r && r.reason === "too_soon");
  await t("driver-style needs the message too", { ...admin, data: { mobile: "9100000003", message: " ", style: "driver" } }, (r) => r && r.reason === "message");
  await t("driver-style, customer without a token: told to call", { ...admin, data: { mobile: "9100000003", message: "hi", style: "driver" } }, (r) => r && r.reason === "no_token");
  await t("driver-style to everyone WITHOUT the confirm flag: refused", { ...admin, data: { all: true, message: "hi", style: "driver" } }, (r) => r && r.reason === "confirm");
  at(23);
  await t("driver-style to everyone at 23:00 IST: refused until allowNight", { ...admin, data: { all: true, confirmAll: true, message: "hi", style: "driver" } }, (r) => r && r.reason === "night" && slept.length === 0);
  at(12);
  const b1 = sent.length;
  col("customers").get("9100000006").fcmToken = "tok-dead";
  failToken = "tok-dead";
  const rd = await t("driver-style to EVERYONE by day: one ring per distinct token (blocked / no-token / duplicate skipped), dead one counted failed", { ...admin, data: { all: true, confirmAll: true, message: "Sabko", style: "driver" } }, (r) => r && r.ok && r.style === "driver" && r.failed === 1 && r.sent === 2);
  failToken = null;
  const all = sent.slice(b1);
  const rings = all.filter((x) => x.data && x.data.type === "direct_request_ring");
  const closes = all.filter((x) => x.data && x.data.type === "load_taken");
  const ringTokens = rings.map((x) => x.token).sort();
  out.push([rings.length === 2 && rings.every((x) => !x.notification) && ringTokens.includes("shared") && ringTokens.filter((x) => x === "shared").length === 1 && ringTokens.includes("tok-01") ? "ok  " : "BUG?", "everyone: data-only ring pushes, the shared token once", JSON.stringify(ringTokens)]);
  // the dead token failed, so it gets no close; every phone that got the ring gets two closes with the SAME id as its ring
  const reached = ringTokens.filter((x) => x !== "tok-dead");
  const closeOk = reached.every((tk) => closes.filter((c) => c.token === tk).length === 2) && !closes.some((c) => c.token === "tok-dead") && closes.every((c) => c.data.bookingId === rings[0].data.bookingId);
  out.push([closeOk ? "ok  " : "BUG?", "every phone that got the ring gets two closes (same id); the failed token gets none", String(closes.length)]);
  out.push([JSON.stringify(slept) === JSON.stringify([10000, 10000]) ? "ok  " : "BUG?", "10 s then +10 s (one batch)", JSON.stringify(slept)]);
  out.push([col("customers").get("9100000006").fcmToken === null ? "ok  " : "BUG?", "the dead token was cleared", ""]);
  await t("a second driver-style 'everyone' within 10 minutes: refused", { ...admin, data: { all: true, confirmAll: true, message: "hi", style: "driver" } }, (r) => r && r.reason === "too_soon");
  out.push([col("adminRingCustomerLog").has("_bulkDriverStyle") ? "ok  " : "BUG?", "its own 10-minute cooldown record (separate from the tray one)", ""]);
  Date.now = realNow;
  out.push([col("drivers").size === 0 ? "ok  " : "BUG?", "no driver record touched", String(col("drivers").size)]);
  let bad = 0;
  for (const [s, n, x] of out) { console.log(s, n, s.startsWith("ok") ? "" : "-> " + x); if (!s.startsWith("ok")) bad++; }
  console.log(bad ? `BUG lines: ${bad}` : "all ok");
  process.exit(bad ? 1 : 0);
})();
