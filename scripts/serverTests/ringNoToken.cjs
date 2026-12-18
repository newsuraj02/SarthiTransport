// Runs the REAL `onDirectRequestBroadcast` and `escalateUnmatchedBookings` (functions/index.js) against a fake Firestore + Messaging (owner 2026-12-18, "implement 1 and 6": a driver with NO push token
// is rung through the app's own live watch -- he goes on ringTargets / alertedDriverMobiles but gets no push and no ringDeliveries row). No Firebase, no network, timers fire at once.

const Module = require("module");
const path = require("path");
const realSetTimeout = global.setTimeout;
global.setTimeout = (fn, ms, ...a) => realSetTimeout(fn, 0, ...a);
const store = {};
const col = (n) => (store[n] ||= new Map());
const STAMP = { __ts: true };
const mkDoc = (name, id) => ({
  id,
  get exists() { return col(name).has(id); },
  data: () => col(name).get(id),
  get ref() { return mkRef(name, id); },
  get: (f) => (col(name).get(id) || {})[f],
});
const mkRef = (name, id) => ({
  id,
  async get() { return mkDoc(name, id); },
  async create(data) { col(name).set(id, data); },
  async set(data) { col(name).set(id, data); },
  async update(p) { col(name).set(id, { ...col(name).get(id), ...p }); },
  async delete() { col(name).delete(id); },
});
const mkSnap = (name, ids) => { const docs = ids.map((id) => mkDoc(name, id)); return { docs, size: docs.length, empty: docs.length === 0, forEach: (f) => docs.forEach(f) }; };
const makeQuery = (name, filters = []) => ({
  where(f, op, v) { return makeQuery(name, [...filters, [f, v]]); },
  async get() { return mkSnap(name, [...col(name).entries()].filter(([, d]) => filters.every(([f, v]) => (d[f] === undefined ? null : d[f]) === v)).map(([id]) => id)); },
});
const fakeDb = {
  collection: (name) => ({ ...makeQuery(name), doc: (id) => mkRef(name, id) }),
  batch: () => { const ops = []; return { set: (ref, data) => ops.push(() => ref.set(data)), update: (ref, p) => ops.push(() => ref.update(p)), delete: (ref) => ops.push(() => ref.delete()), commit: async () => { for (const o of ops) await o(); } }; },
  getAll: async (...refs) => refs.map((r) => r.get()),
};
const sent = [];
const real = Module._load;
Module._load = function (req) {
  if (req === "firebase-functions/v2/https") return { onCall: (o, fn) => fn, onRequest: (o, fn) => fn, HttpsError: class extends Error {} };
  if (req === "firebase-functions/v2/firestore") return { onDocumentCreated: (o, fn) => fn, onDocumentUpdated: (o, fn) => fn, onDocumentWritten: (o, fn) => fn };
  if (req === "firebase-functions/v2/scheduler") return { onSchedule: (o, fn) => fn };
  if (req === "firebase-functions/params") return { defineSecret: () => ({ value: () => "x" }) };
  if (req === "firebase-admin/app") return { initializeApp: () => ({}) };
  if (req === "firebase-admin/firestore") return { getFirestore: () => fakeDb, FieldValue: { serverTimestamp: () => STAMP, increment: (n) => n, arrayUnion: (...a) => a }, Timestamp: { now: () => ({}), fromMillis: (m) => ({ toMillis: () => m }) } };
  if (req === "firebase-admin/messaging") return { getMessaging: () => ({ send: async (m) => { sent.push(m); return "id"; } }) };
  if (req.startsWith("firebase-") || req.startsWith("@google-cloud")) return new Proxy(function () {}, { get: (t, k) => (k === "then" ? undefined : () => ({})), apply: () => ({}) });
  return real.apply(this, arguments);
};
let fns;
try { fns = require(path.join(__dirname, "..", "..", "functions", "index.js")); } catch (e) { console.error("LOAD FAIL", e.message); process.exit(2); }

const near = { lat: 18.735, lng: 73.805 };
const drv = (o) => ({ name: "Drv", kyc: "Approved", blacklisted: false, online: true, fcmToken: "tok", lastKnownLocation: near, vehicleSpec: { type: "tata_ace", capacityKg: 700 }, ...o });
const put = (mobile, o) => col("drivers").set(mobile, drv({ mobile, ...o }));
put("9000000001", { name: "WithToken", fcmToken: "tok-1" });
put("9000000002", { name: "NoToken", fcmToken: null });
put("9000000003", { name: "NoTokenField", fcmToken: undefined });
put("9000000004", { name: "NoTokenButOffDuty", fcmToken: null, online: false });
put("9000000005", { name: "NoTokenFar", fcmToken: null, lastKnownLocation: { lat: 19.9, lng: 75.3 } });
put("9000000006", { name: "NoTokenBlocked", fcmToken: null, blacklisted: true });
put("9000000007", { name: "NoTokenPending", fcmToken: null, kyc: "Pending" });
put("9000000008", { name: "NoTokenWrongCategory", fcmToken: null, vehicleSpec: { capacityKg: 9000 } });
put("9000000009", { name: "NoTokenAppOpen", fcmToken: null, appForegroundAt: { toMillis: () => Date.now() - 4000 } });
// round-1 candidate: a 1000 kg driver (one category above the 700 kg pick) -- rung only by the escalation pass, with and without a token
put("9000000010", { name: "Tok1000", fcmToken: "tok-10", vehicleSpec: { capacityKg: 1000 } });
put("9000000011", { name: "NoTok1000", fcmToken: null, vehicleSpec: { capacityKg: 1000 } });
const loadBase = { status: "AwaitingDriver", pickup: "Chikhali", drop: "Moshi", pickupLat: 18.73, pickupLng: 73.8, dropLat: 18.67, dropLng: 73.9, weight: 700, listCategoryKg: 700, tierMaxKg: 750, customerName: "Rahul", fare: null, bidding: true, distance: 12.4, createdAt: { toMillis: () => Date.now() - 5 * 60 * 1000 } };

(async () => {
  const out = [];
  const ok = (c, name, extra) => out.push([c ? "ok  " : "BUG?", name, extra === undefined ? "" : JSON.stringify(extra).slice(0, 220)]);
  // FIRST RING
  col("bookings").set("TS-1", { ...loadBase });
  const ref = mkRef("bookings", "TS-1");
  await fns.onDirectRequestBroadcast({ data: { data: () => col("bookings").get("TS-1"), ref }, params: { bookingId: "TS-1" } });
  const b1 = col("bookings").get("TS-1");
  const lists = (b) => ({ t: [...(b.ringTargets || [])].sort(), a: [...(b.alertedDriverMobiles || [])].sort() });
  const l1 = lists(b1);
  ok(JSON.stringify(l1.t) === JSON.stringify(["9000000001", "9000000002", "9000000003"]), "first ring: ringTargets = the token driver + the two no-token drivers who pass every rule", l1.t);
  ok(JSON.stringify(l1.a) === JSON.stringify(l1.t), "first ring: alertedDriverMobiles (what the live watch reads) = the same list", l1.a);
  ok(!l1.t.some((m) => ["9000000004", "9000000005", "9000000006", "9000000007", "9000000008", "9000000009", "9000000010", "9000000011"].includes(m)), "first ring: no-token drivers that FAIL a rule (off duty, far, blocked, KYC pending, other category, app open) are NOT listed; higher categories wait for escalation");
  ok(sent.length >= 2 && sent.every((m) => m.token === "tok-1"), "first ring: pushes (alert + ring, plus the re-rings the unconfirmed phone gets) go ONLY to the token driver; nothing is sent to a no-token driver", sent.map((m) => m.token));
  ok(col("ringDeliveries").has("TS-1_9000000001") && !col("ringDeliveries").has("TS-1_9000000002") && !col("ringDeliveries").has("TS-1_9000000003"), "first ring: a delivery receipt row only for the token driver (no-token = nothing to re-ring)", [...col("ringDeliveries").keys()]);
  const ringMsg = sent.find((m) => m.data && m.data.type === "direct_request_ring");
  ok(ringMsg && ringMsg.data.bidding === "1" && ringMsg.data.distance === "12" && ringMsg.data.weightPlain === "700", "the ring push tells the NEW ring screen it is a bidding load, the whole-km distance and the plain weight (owner 2026-12-18: fare box on the ring screen)", ringMsg && { b: ringMsg.data.bidding, d: ringMsg.data.distance, w: ringMsg.data.weightPlain });
  ok(ringMsg && ringMsg.data.weight.startsWith("💰 भाड़ा भरने के लिए Accept दबाएँ, फिर ऐप में भाड़ा डालकर भेजें\n──────────") && /ग्राहक: Rahul\n\n📏 अनुमानित दूरी: 12.4 किमी\n\n⚖ वज़न: 700$/.test(ringMsg.data.weight), "the installed ring screen text has the instruction as its HEADER and customer / distance / weight apart by blank lines", ringMsg && JSON.stringify(ringMsg.data.weight));
  ok(ringMsg && /अनुमानित दूरी: 12.4 किमी/.test(ringMsg.data.weight) && /Accept दबाएँ/.test(ringMsg.data.weight) && /वज़न: 700$/.test(ringMsg.data.weight), "the INSTALLED ring screen (no new build) shows the distance and says 'press Accept, then enter the fare in the app' inside its weight text", ringMsg && ringMsg.data.weight);
  ok(ringMsg && ringMsg.data.customerName === "Rahul" && ringMsg.data.roundTrip === "0" && !("advanceText" in ringMsg.data), "the ring push carries the customer name, Round trip flag and (only for an Advance load) the date text, so the NEW ring screen keeps the blocks the installed screen shows (owner 2026-12-18)", ringMsg && { c: ringMsg.data.customerName, r: ringMsg.data.roundTrip, a: ringMsg.data.advanceText });
  // ESCALATION round 1 (picked + 1 category)
  sent.length = 0;
  await fns.escalateUnmatchedBookings();
  const b2 = col("bookings").get("TS-1");
  const l2 = lists(b2);
  ok(b2.escalatedTierIndex === 1, "escalation: round 1 recorded", b2.escalatedTierIndex);
  ok(l2.a.includes("9000000010") && l2.a.includes("9000000011"), "escalation: BOTH the token and the no-token driver of the next category are added to alertedDriverMobiles", l2.a);
  ok(["9000000001", "9000000002", "9000000003"].every((m) => l2.a.filter((x) => x === m).length === 1), "escalation: nobody is on the list twice", l2.a);
  ok(sent.length === 2 && sent.every((m) => m.token === "tok-10"), "escalation: only the token driver is pushed (alert + ring), the no-token driver gets no push", sent.map((m) => m.token));
  ok(col("ringDeliveries").has("TS-1_9000000010") && !col("ringDeliveries").has("TS-1_9000000011"), "escalation: receipt row only for the token driver", [...col("ringDeliveries").keys()]);
  ok(!l2.a.some((m) => ["9000000004", "9000000005", "9000000006", "9000000007", "9000000008", "9000000009"].includes(m)), "escalation: the drivers who fail a rule are still never listed");
  console.log(out.map((r) => r.join("  ")).join("\n"));
  process.exit(out.some((r) => r[0] !== "ok  ") ? 1 : 0);
})().catch((e) => { console.error("TEST CRASH", e); process.exit(3); });
