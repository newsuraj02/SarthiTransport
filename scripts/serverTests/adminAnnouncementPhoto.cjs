// Runs the REAL `sendAdminNotification` + `cleanupAdminBroadcastImage` (functions/index.js) against a tiny fake Firestore / Storage -- no Firebase, no network
// (owner 2026-12-31: "let admin add photos to announcements"). A photo is a JPEG data URL, stored by the Admin SDK and linked on the announcement; a bad photo never blocks the text.
const Module = require("module");
const path = require("path");
const store = {};
const col = (n) => (store[n] ||= new Map());
const STAMP = { __ts: true };
let autoId = 0;
class HttpsError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const files = new Map(); // storage path -> { bytes, contentType, public }
const deleted = [];
let failSave = false;
const fakeDb = { collection: (name) => ({
  count: () => ({ get: async () => ({ data: () => ({ count: col(name).size }) }) }),
  doc: (id) => { const did = id || "auto" + (++autoId); return {
    id: did,
    async get() { const d = col(name).get(did); return { exists: !!d, id: did, data: () => d }; },
    async set(data) { col(name).set(did, data); },
  }; },
}) };
const real = Module._load;
const registered = {};
Module._load = function (req, parent, isMain) {
  if (req === "firebase-functions/v2/https") return { onCall: (o, fn) => fn, onRequest: (o, fn) => fn, HttpsError };
  if (req === "firebase-functions/v2/firestore") return { onDocumentCreated: () => ({}), onDocumentUpdated: () => ({}), onDocumentWritten: (p, fn) => { registered[p] = fn; return fn; } };
  if (req === "firebase-functions/v2/scheduler") return { onSchedule: () => ({}) };
  if (req === "firebase-functions/params") return { defineSecret: () => ({ value: () => "x" }) };
  if (req === "firebase-admin/app") return { initializeApp: () => ({}) };
  if (req === "firebase-admin/firestore") return { getFirestore: () => fakeDb, FieldValue: { serverTimestamp: () => STAMP, increment: (n) => n, arrayUnion: (...a) => a }, Timestamp: { now: () => ({}), fromMillis: (m) => ({ m }) } };
  if (req === "firebase-admin/auth") return { getAuth: () => ({}) };
  if (req === "firebase-admin/messaging") return { getMessaging: () => ({}) };
  if (req === "firebase-admin/storage") return { getStorage: () => ({ bucket: () => ({ name: "test-bucket", file: (p) => ({
    name: p,
    async save(bytes, opts) { if (failSave) throw new Error("storage down"); files.set(p, { bytes, contentType: opts?.metadata?.contentType, public: false }); },
    async makePublic() { files.get(p).public = true; },
    async delete() { files.delete(p); deleted.push(p); },
  }) }) }) };
  if (req.startsWith("firebase-") || req.startsWith("@google-cloud")) return new Proxy(function () {}, { get: (t, k) => (k === "then" ? undefined : () => ({})), apply: () => ({}) });
  return real.apply(this, arguments);
};
let fns;
try { fns = require(path.join(__dirname, "..", "..", "functions", "index.js")); } catch (e) { console.error("LOAD FAIL", e.message); process.exit(2); }
const call = fns.sendAdminNotification;
const admin = { auth: { token: { admin: true } } };
const jpeg = (n) => "data:image/jpeg;base64," + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(n, 7)]).toString("base64");
(async () => {
  const out = [];
  const t = async (name, req, check) => { let r, err; try { r = await call(req); } catch (e) { err = e; } out.push([check(r, err) ? "ok  " : "BUG?", name, JSON.stringify(r || (err && err.code)).slice(0, 160)]); return r; };
  await t("non-admin refused", { auth: { token: {} }, data: { message: "hi", imageData: jpeg(500) } }, (r, e) => e && e.code === "permission-denied" && files.size === 0);
  await t("no photo: announcement as before, imageUrl null, nothing stored", { ...admin, data: { target: "all", message: "Namaste", audience: "customer" } }, (r) => r && r.ok && r.imageAttached === false && r.imageFailed === false && files.size === 0 && [...col("adminNotifications").values()].pop().imageUrl === null);
  const r1 = await t("with a JPEG photo: stored as adminBroadcasts/<id>.jpg, made public, URL on the announcement", { ...admin, data: { target: "all", message: "Poster", audience: "customer", imageData: jpeg(5000) } }, (r) => r && r.ok && r.imageAttached === true && files.size === 1);
  const [path1, f1] = [...files.entries()][0];
  const doc1 = [...col("adminNotifications").entries()].pop();
  out.push([/^adminBroadcasts\/auto\d+\.jpg$/.test(path1) && f1.contentType === "image/jpeg" && f1.public === true && doc1[1].imageUrl === `https://storage.googleapis.com/test-bucket/${path1}` && path1 === `adminBroadcasts/${doc1[0]}.jpg` ? "ok  " : "BUG?", "file name = the announcement id, JPEG content type, public, URL saved", JSON.stringify([path1, doc1[1].imageUrl])]);
  out.push([f1.bytes[0] === 0xff && f1.bytes[1] === 0xd8 ? "ok  " : "BUG?", "the stored bytes are the JPEG", ""]);
  const n0 = files.size;
  await t("a PNG data URL is refused as a photo but the TEXT still goes out", { ...admin, data: { message: "Text only", imageData: "data:image/png;base64," + Buffer.alloc(500, 1).toString("base64") } }, (r) => r && r.ok && r.imageFailed === true && r.imageAttached === false && files.size === n0);
  await t("a 'JPEG' whose bytes are not JPEG is refused", { ...admin, data: { message: "Fake", imageData: "data:image/jpeg;base64," + Buffer.alloc(500, 1).toString("base64") } }, (r) => r && r.ok && r.imageFailed === true && files.size === n0);
  await t("a photo over 2.5 MB is refused", { ...admin, data: { message: "Big", imageData: jpeg(2.6 * 1024 * 1024) } }, (r) => r && r.ok && r.imageFailed === true && files.size === n0);
  await t("a tiny / garbage string is refused", { ...admin, data: { message: "Junk", imageData: "hello" } }, (r) => r && r.ok && r.imageFailed === true && files.size === n0);
  failSave = true;
  await t("Storage down: the text still goes out, Admin is told the photo failed", { ...admin, data: { message: "Storage fail", imageData: jpeg(500) } }, (r) => r && r.ok && r.imageFailed === true && [...col("adminNotifications").values()].pop().imageUrl === null);
  failSave = false;
  await t("no message: still refused even with a photo", { ...admin, data: { message: "  ", imageData: jpeg(500) } }, (r, e) => e && e.code === "invalid-argument");
  // clean-up trigger
  const clean = registered["adminNotifications/{id}"];
  out.push([typeof clean === "function" ? "ok  " : "BUG?", "the photo clean-up trigger is registered on adminNotifications/{id}", ""]);
  const snap = (exists, data) => ({ exists, data: () => data });
  await clean({ params: { id: doc1[0] }, data: { before: snap(true, doc1[1]), after: snap(true, doc1[1]) } });
  out.push([deleted.length === 0 ? "ok  " : "BUG?", "an UPDATE of the announcement deletes nothing", String(deleted.length)]);
  await clean({ params: { id: doc1[0] }, data: { before: snap(true, { ...doc1[1], imageUrl: null }), after: snap(false) } });
  out.push([deleted.length === 0 ? "ok  " : "BUG?", "deleting an announcement WITHOUT a photo deletes nothing", String(deleted.length)]);
  await clean({ params: { id: doc1[0] }, data: { before: snap(true, doc1[1]), after: snap(false) } });
  out.push([deleted.length === 1 && deleted[0] === path1 && !files.has(path1) ? "ok  " : "BUG?", "deleting an announcement WITH a photo deletes its file", JSON.stringify(deleted)]);
  let bad = 0;
  for (const [s, n, x] of out) { console.log(s, n, s.startsWith("ok") ? "" : "-> " + x); if (!s.startsWith("ok")) bad++; }
  console.log(bad ? `BUG lines: ${bad}` : "all ok");
  process.exit(bad ? 1 : 0);
})();
