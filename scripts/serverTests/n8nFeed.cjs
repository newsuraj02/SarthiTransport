// Checks functions/n8nFeed.js: the pure rules AND the real HTTP function run against a tiny fake Firestore (no Firebase, no network).
// Every line must say "ok"; the exit code is 1 otherwise. verifyInvariants.mjs runs this file.
const Module = require("module");
const path = require("path");

const STAMP = { __ts: true, toMillis: () => Date.now() }; // what a real server timestamp reads back as
const store = {};
const col = (n) => (store[n] ||= new Map());
const matches = (d, filters) => filters.every(([f, v]) => d[f] === v);
const query = (name, filters = []) => ({
  where(f, op, v) { return query(name, [...filters, [f, v]]); },
  select() { return query(name, filters); },
  async get() { const docs = [...col(name).entries()].filter(([, d]) => matches(d, filters)).map(([id, d]) => ({ id, data: () => d, exists: true })); return { docs, size: docs.length }; },
});
const fakeDb = {
  collection: (name) => ({ ...query(name), doc: (id) => ({ id, __col: name, async get() { const d = col(name).get(id); return { exists: !!d, id, data: () => d }; } }) }),
  batch: () => { const ops = []; return { set(ref, d) { ops.push([ref, d]); }, async commit() { ops.forEach(([r, d]) => col(r.__col).set(r.id, d)); } }; },
};
const real = Module._load;
Module._load = function (req) {
  if (req === "firebase-functions/params") return { defineSecret: () => ({ value: () => "test-token-1234567890" }) };
  return real.apply(this, arguments);
};
const F = require(path.join(__dirname, "..", "..", "functions", "n8nFeed.js"));
const feed = F.register({ db: fakeDb, FieldValue: { serverTimestamp: () => STAMP }, onRequest: (o, fn) => fn }).n8nFeed;

let bad = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) bad++; };
const NOW = Date.now(), DAY = 86400000;
const docs = { photo: { url: "u" }, dl: { url: "u" } };
const spec = { type: "pickup", vehicleNumber: "MH12AB1234", capacityKg: 1200 };

// ---- pure rules
t("token: right one passes, wrong / empty / short secret never", F.tokenOk("test-token-1234567890", "test-token-1234567890") && !F.tokenOk("nope", "test-token-1234567890") && !F.tokenOk("", "test-token-1234567890") && !F.tokenOk("x", "x") && !F.tokenOk("anything", ""));
t("campaign name is plain a-z 0-9 _", F.cleanCampaign("KYC_reminder1") === "kyc_reminder1" && F.cleanCampaign("a b") === "" && F.cleanCampaign("../x") === "" && F.cleanCampaign("ab") === "");
t("only known tags are accepted", F.cleanTag("drv_kyc_incomplete") === "drv_kyc_incomplete" && F.cleanTag("drv_hack") === "" && F.cleanTag("") === "");
t("mark list: real Indian mobiles only, once each, at most 100", (() => { const l = F.cleanMarkList(["9100000001", "9100000001", "12345", "+919100000002", null]); return l.length === 2 && l[0] === "9100000001" && l[1] === "9100000002" && F.cleanMarkList(Array.from({ length: 300 }, (_, i) => "91" + String(10000000 + i))).length === 100; })());

const D = (mobile, o) => ({ id: mobile, mobile, name: "Drv" + mobile.slice(-2), kyc: "Approved", online: true, docs, vehicleSpec: spec, createdAt: NOW - 40 * DAY, lastActiveAt: NOW - DAY, ...o });
const kycIncomplete = (o) => D("9100000010", { docs: { photo: { url: "u" } }, ...o });
const drivers = [
  D("9100000001"),                                                     // complete
  kycIncomplete({ mobile: "9100000010", id: "9100000010" }),           // incomplete, reachable
  kycIncomplete({ mobile: "9100000011", id: "9100000011", whatsappOptIn: false }),   // incomplete but switched WhatsApp off
  kycIncomplete({ mobile: "9100000012", id: "9100000012", whatsappOptOutAt: 5 }),    // incomplete, opted out
  kycIncomplete({ mobile: "9100000013", id: "9100000013", blacklisted: true }),      // blocked
  kycIncomplete({ mobile: "9100000014", id: "9100000014" }),           // incomplete, reachable (will be "already messaged")
  kycIncomplete({ mobile: "9100000015", id: "9100000015" }),           // incomplete, reachable
  kycIncomplete({ mobile: "9100000016", id: "9100000016" }),           // incomplete but deleted account
];
const customers = [{ id: "9800000001", mobile: "9800000001", name: "Asha", createdAt: NOW - 20 * DAY }, { id: "9800000002", mobile: "9800000002", name: "Ravi", createdAt: NOW - 20 * DAY }];
const bookings = [
  { id: "b1", customerMobile: "9800000002", status: "Completed", createdAt: NOW - 3600000 },
  { id: "b2", customerMobile: "9800000002", status: "AwaitingDriver", createdAt: NOW - 25 * 60000, bidCount: 0, listCategoryKg: 700 },          // waiting 25 min, no fare
  { id: "b3", customerMobile: "9800000002", status: "AwaitingDriver", createdAt: NOW - 30 * 60000, bidCount: 2 },                               // has fares
  { id: "b4", customerMobile: "9800000002", status: "AwaitingDriver", createdAt: NOW - 3 * 60000, bidCount: 0 },                                // too new
  { id: "b5", customerMobile: "9800000002", status: "Ongoing", createdAt: NOW - 40 * 60000, driverMobile: "9100000001" },                     // assigned
  { id: "b6", customerMobile: "9800000002", status: "AwaitingDriver", createdAt: NOW - 2 * DAY, bidCount: 0 },                                 // old, outside 24 h but still waiting
];
const people = require(path.join(__dirname, "..", "..", "functions", "appAudience.js")).buildAudience({ drivers, customers, bookings, deletedMobiles: ["9100000016"], now: NOW });

const pick = (o) => F.pickSegment({ people, tag: "drv_kyc_incomplete", now: NOW, ...o });
const r1 = pick({});
t("segment: blocked, deleted and opted-out drivers are never handed out", r1.ok && !r1.people.some((p) => ["9100000011", "9100000012", "9100000013", "9100000016"].includes(p.mobile)));
t("segment: the reachable incomplete drivers are returned (10, 14, 15), sorted", r1.people.map((p) => p.mobile).join() === "9100000010,9100000014,9100000015");
t("segment: counts say how many were skipped for consent", r1.notReachable === 2 && r1.matching === 5);
t("segment: someone messaged under this campaign inside the cool-down is skipped, outside it is back", (() => { const a = pick({ sent: new Map([["9100000014", NOW - 2 * DAY]]), cooldownDays: 7 }); const b = pick({ sent: new Map([["9100000014", NOW - 9 * DAY]]), cooldownDays: 7 }); return !a.people.some((p) => p.mobile === "9100000014") && a.alreadyMessaged === 1 && b.people.some((p) => p.mobile === "9100000014"); })());
t("segment: limit is respected and capped at 50", pick({ limit: 1 }).people.length === 1 && pick({ limit: 9999 }).people.length === 3);
t("segment: the daily cap of 100 is shared by every campaign (nobody more once it is used)", (() => { const a = pick({ sentToday: 99 }); const b = pick({ sentToday: 100 }); return a.people.length === 1 && b.people.length === 0 && b.capReached === true; })());
t("segment: an unknown tag is refused", F.pickSegment({ people, tag: "everyone", now: NOW }).ok === false);

const hb = { lastMorningRunAt: { toMillis: () => NOW - 5 * 3600000 }, lastMorningRunStatus: "pass", lastMorningRunSummary: "all good", lastMorningRunFindings: [{ id: "infra-hosting", sev: "high", area: "Infrastructure", title: "Production URL unreachable", detail: "x" }, { id: "k", sev: "critical", area: "Ring", title: "bad ring" }] };
const S = F.buildSummary({ drivers, customers, bookings, deletedMobiles: ["9100000016"], heartbeat: hb, waToday: { sent: 7, otp: 3, skipped: 1 }, now: NOW });
t("summary: driver counts by KYC state, blocked counted apart", S.drivers.kycComplete === 1 && S.drivers.kycIncomplete === 5 && S.drivers.blocked === 1);
t("summary: customers never booked vs booked", S.customers.neverBooked === 1 && S.customers.booked === 1);
t("summary: bookings of the last 24 h by status (the 2-day-old one is not in it)", S.bookings.last24h === 5 && S.bookings.byStatus.AwaitingDriver === 3 && S.bookings.byStatus.Completed === 1);
t("summary: loads waiting for a first fare = old enough, no fare, nobody on it (b2 and b6 only)", S.bookings.waitingForFirstFare === 2 && S.bookings.waitingList[0].id === "b6" && S.bookings.waitingList[1].id === "b2" && S.bookings.waitingList[1].categoryKg === 700);
t("summary: no names, no phone numbers anywhere in the answer", !/9100000|9800000|Asha|Ravi|Drv\d/.test(JSON.stringify(S)));
t("summary: WhatsApp counters and scan headline come through", S.whatsapp.today.sent === 7 && S.whatsapp.today.skipped === 1 && S.scan.newestRun.status === "pass" && S.scan.newestRun.ageHours === 5 && S.scan.infraFindings.length === 1 && S.scan.criticalFindings.length === 1);
t("summary: with every WhatsApp message switched off (the default) all three show false", Object.values(S.whatsapp.switches).length === 3 && Object.values(S.whatsapp.switches).every((v) => v === false));

// ---- the real HTTP function
const call = async ({ method = "GET", query: q = {}, token = "test-token-1234567890", body } = {}) => {
  const res = { code: 200, json: null, headers: {}, set(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json_(o) { this.json = o; } };
  res.json = function (o) { this.body = o; };
  await feed({ method, query: q, body, get: (h) => (h.toLowerCase() === "x-feed-token" ? token : "") }, res);
  return res;
};
(async () => {
  col("drivers").clear(); col("customers").clear(); col("bookings").clear(); col("deletedAccounts").clear(); col("n8nSent").clear();
  drivers.forEach((d) => col("drivers").set(d.id, d)); customers.forEach((c) => col("customers").set(c.id, c)); bookings.forEach((b) => col("bookings").set(b.id, b)); col("deletedAccounts").set("9100000016", {});
  col("systemHealth").set("heartbeat", hb);

  t("http: no / wrong token = 401 and nothing in the body", (await call({ token: "" })).code === 401 && (await call({ token: "wrong" })).code === 401 && !JSON.stringify((await call({ token: "wrong", query: { report: "summary" } })).body).includes("drivers"));
  const s = await call({ query: { report: "summary" } });
  t("http: summary works with the token and carries the counts", s.code === 200 && s.body.ok && s.body.drivers.kycIncomplete === 5 && s.body.bookings.waitingForFirstFare === 2);
  const tp = await call({ query: { report: "thirdparty" } });
  t("http: thirdparty = WhatsApp switches + scan infrastructure findings", tp.code === 200 && tp.body.whatsapp && tp.body.scan.infraFindings.length === 1);
  const wt = await call({ query: { report: "waiting" } });
  t("http: waiting = the loads with no fare after 10 min, oldest first, no names / numbers", wt.code === 200 && wt.body.count === 2 && wt.body.list[0].id === "b6" && wt.body.list[1].id === "b2" && !/9100000|9800000/.test(JSON.stringify(wt.body)));
  t("http: an unknown report is 404", (await call({ query: { report: "drivers" } })).code === 404);
  t("http: segment needs a campaign name", (await call({ query: { report: "segment", tag: "drv_kyc_incomplete" } })).code === 400);
  const seg = await call({ query: { report: "segment", tag: "drv_kyc_incomplete", campaign: "kyc_reminder", limit: "2" } });
  t("http: segment returns 2 reachable drivers, sorted, no blocked / opted-out", seg.code === 200 && seg.body.people.map((p) => p.mobile).join() === "9100000010,9100000014");
  t("http: mark refuses a GET and a bad body", (await call({ query: { report: "mark" } })).code === 404 && (await call({ method: "POST", query: { report: "mark" }, body: { campaign: "kyc_reminder", mobiles: ["12"] } })).code === 400);
  const mk = await call({ method: "POST", query: { report: "mark" }, body: { campaign: "kyc_reminder", mobiles: ["9100000010", "9100000014"] } });
  t("http: mark writes one n8nSent record per person", mk.code === 200 && mk.body.marked === 2 && col("n8nSent").has("kyc_reminder_9100000010") && col("n8nSent").get("kyc_reminder_9100000014").day);
  const seg2 = await call({ query: { report: "segment", tag: "drv_kyc_incomplete", campaign: "kyc_reminder" } });
  t("http: after the mark the same two are NOT handed out again", seg2.body.people.map((p) => p.mobile).join() === "9100000015" && seg2.body.alreadyMessaged === 2);
  const seg3 = await call({ query: { report: "segment", tag: "drv_kyc_incomplete", campaign: "other_campaign" } });
  t("http: today's cap counts people over ALL campaigns", seg3.body.remainingToday === 98);
  t("http: the feed never writes to drivers / customers / bookings", col("drivers").size === 8 && col("customers").size === 2 && col("bookings").size === 6);
  Module._load = real;
  if (bad) { console.error(bad + " check(s) failed"); process.exit(1); }
})();
