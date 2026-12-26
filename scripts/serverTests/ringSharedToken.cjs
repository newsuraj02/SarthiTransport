// Runs the REAL `onDirectRequestBroadcast` and `escalateUnmatchedBookings` (functions/index.js) against a fake Firestore + Messaging (owner 2026-12-26, "a driver whose vehicle is 500 kg got the load for 2000 kg").
// ROOT CAUSE under test: a phone's push token is written to whoever is logged in, but never removed from the PREVIOUS driver's record, so two driver records can hold ONE token and the ring pushes
// the old driver's load to the phone the new driver now uses. Expected: the record that saved the token LAST owns it; the other is rung by the live-watch backup only (no push to that token).
// No Firebase, no network, timers fire at once.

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
const drv = (o) => ({ name: "Drv", kyc: "Approved", blacklisted: false, online: true, fcmToken: "tok", lastKnownLocation: near, vehicleSpec: { type: "x", capacityKg: 2000 }, ...o });
const put = (mobile, o) => col("drivers").set(mobile, drv({ mobile, ...o }));
const T = (ms) => ({ toMillis: () => ms });
// shared token "shared": OLD owner is a 2000 kg driver (matches the load), NEW user of the phone is a 500 kg driver (does not).
put("9000000021", { name: "OldA2000", fcmToken: "shared", fcmTokenSavedAt: 1000 });
put("9000000022", { name: "NewB500", fcmToken: "shared", fcmTokenSavedAt: 5000, vehicleSpec: { capacityKg: 500 } });
put("9000000023", { name: "Solo2000", fcmToken: "solo", fcmTokenSavedAt: 2000 });
// two records, same token, NO timestamps at all: nobody can say who owns it -> both keep being pushed (fail-safe, today's behaviour)
put("9000000024", { name: "TieX", fcmToken: "tie" });
put("9000000025", { name: "TieY", fcmToken: "tie" });
// the matching driver is the NEWER owner (a Firestore-timestamp style stamp) -> he IS pushed
put("9000000026", { name: "NewMatch2000", fcmToken: "swap", fcmTokenUpdatedAt: T(9000) });
put("9000000027", { name: "OldNo500", fcmToken: "swap", fcmTokenSavedAt: 100, vehicleSpec: { capacityKg: 500 } });
// escalation round 1 (2000 -> +1 = 2500): stale owner 2500 kg vs a 500 kg newer user
put("9000000028", { name: "OldC2500", fcmToken: "shared2", fcmTokenSavedAt: 100, vehicleSpec: { capacityKg: 2500 } });
put("9000000029", { name: "NewD500", fcmToken: "shared2", fcmTokenSavedAt: 900, vehicleSpec: { capacityKg: 500 } });
const loadBase = { status: "AwaitingDriver", pickup: "Chikhali", drop: "Moshi", pickupLat: 18.73, pickupLng: 73.8, dropLat: 18.67, dropLng: 73.9, weight: 2000, listCategoryKg: 2000, tierMaxKg: 2000, customerName: "Rahul", fare: null, bidding: true, fareFlow: "agree", distance: 12.4, createdAt: { toMillis: () => Date.now() - 200000 } };

(async () => {
  const out = [];
  const ok = (c, name, extra) => out.push([c ? "ok  " : "BUG?", name, extra === undefined ? "" : JSON.stringify(extra).slice(0, 220)]);
  col("bookings").set("TS-1", { ...loadBase });
  const ref = mkRef("bookings", "TS-1");
  await fns.onDirectRequestBroadcast({ data: { data: () => col("bookings").get("TS-1"), ref }, params: { bookingId: "TS-1" } });
  const b1 = col("bookings").get("TS-1");
  const toks = (types) => [...new Set(sent.filter((m) => !types || types.includes(m.data && m.data.type)).map((m) => m.token))].sort();
  ok(!sent.some((m) => m.token === "shared"), "first ring: NOTHING is pushed to a token that a newer driver record owns (the old 2000 kg record must not ring the 500 kg driver's phone)", toks());
  ok((b1.alertedDriverMobiles || []).includes("9000000021") && (b1.ringTargets || []).includes("9000000021"), "first ring: the old record is still on ringTargets / alertedDriverMobiles (live-watch backup, only the phone logged in AS him rings)", b1.ringTargets);
  ok(!col("ringDeliveries").has("TS-1_9000000021"), "first ring: no delivery receipt / re-ring row for the stale record (a push to a phone that is not his)");
  ok(sent.some((m) => m.token === "solo"), "first ring: a driver with his own token is pushed as before", toks());
  ok(sent.some((m) => m.token === "tie"), "first ring: two records with the SAME token and no timestamps are both still pushed (fail-safe)", toks());
  ok(sent.some((m) => m.token === "swap"), "first ring: the matching driver who is the NEWEST owner of a shared token is pushed", toks());
  ok(!(b1.ringTargets || []).includes("9000000022") && !(b1.ringTargets || []).includes("9000000027"), "first ring: the 500 kg drivers are never on the list for a 2000 kg load", b1.ringTargets);
  ok(b1.ringWhy && b1.ringWhy["9000000021"] && b1.ringWhy["9000000021"].kg === 2000 && b1.ringWhy["9000000021"].cat === 5 && b1.ringWhy["9000000021"].round === 0 && !b1.ringWhy["9000000022"], "first ring: the booking records WHY each driver was rung (weight on file, category, round), and nobody who was not rung", b1.ringWhy && b1.ringWhy["9000000021"]);
  sent.length = 0;
  await fns.escalateUnmatchedBookings();
  const b2 = col("bookings").get("TS-1");
  ok(b2.escalatedTierIndex === 1 && (b2.alertedDriverMobiles || []).includes("9000000028"), "escalation: round 1 adds the 2500 kg stale-token driver to the live-watch list", b2.alertedDriverMobiles);
  ok(!sent.some((m) => m.token === "shared2"), "escalation: nothing is pushed to the token the newer 500 kg record owns", toks());
  ok(!col("ringDeliveries").has("TS-1_9000000028"), "escalation: no receipt row for the stale record");
  ok(b2.ringWhy && b2.ringWhy["9000000028"] && b2.ringWhy["9000000028"].round === 1 && b2.ringWhy["9000000021"], "escalation: the new driver's reason is added, the first ring's reasons are kept", b2.ringWhy && b2.ringWhy["9000000028"]);
  console.log(out.map((r) => r.join("  ")).join("\n"));
  process.exit(out.some((r) => r[0] !== "ok  ") ? 1 : 0);
})().catch((e) => { console.error("TEST CRASH", e); process.exit(3); });
