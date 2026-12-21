// Checks functions/appAudience.js + scripts/exportAppUsersForAiSensy.js (pure, no Firebase). Every line must say "ok"; exit code 1 otherwise. verifyInvariants.mjs runs this file.
const path = require("path");
const A = require(path.join(__dirname, "..", "..", "functions", "appAudience.js"));
const { buildFiles } = require(path.join(__dirname, "..", "exportAppUsersForAiSensy.js"));
let bad = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) bad++; };
const NOW = Date.UTC(2026, 11, 13, 6, 0, 0), DAY = 86400000;
const docs = { photo: { url: "u" }, dl: { url: "u" } };
const spec = { type: "pickup", vehicleNumber: "MH12AB1234", capacityKg: 1200 };

const D = (o) => ({ mobile: "9100000001", name: "Ravi", kyc: "Approved", online: true, docs, vehicleSpec: spec, whatsappOptIn: true, createdAt: NOW - 40 * DAY, lastActiveAt: NOW - DAY, ...o });
const has = (p, tag) => !!p && p.tags.includes(tag);

t("complete approved active driver", has(A.classifyDriver(D(), NOW), "drv_kyc_complete") && !has(A.classifyDriver(D(), NOW), "drv_kyc_incomplete"));
t("approved but duty off = drv_offline_approved", has(A.classifyDriver(D({ online: false }), NOW), "drv_offline_approved"));
t("missing licence = incomplete + kyc_missing says dl", (() => { const p = A.classifyDriver(D({ docs: { photo: { url: "u" } } }), NOW); return has(p, "drv_kyc_incomplete") && p.attrs.kyc_missing === "dl"; })());
t("never filled the form (no vehicleSpec) = incomplete", has(A.classifyDriver(D({ vehicleSpec: null, kyc: null }), NOW), "drv_kyc_incomplete"));
t("everything in, not approved = pending", has(A.classifyDriver(D({ kyc: "Pending" }), NOW), "drv_kyc_pending"));
t("rejected = incomplete + drv_kyc_rejected", (() => { const p = A.classifyDriver(D({ kyc: "Rejected" }), NOW); return has(p, "drv_kyc_incomplete") && has(p, "drv_kyc_rejected"); })());
t("no sign of life for 14 days = drv_inactive_14d, not offline_approved", (() => { const p = A.classifyDriver(D({ online: false, lastActiveAt: NOW - 20 * DAY, createdAt: NOW - 90 * DAY }), NOW); return has(p, "drv_inactive_14d") && !has(p, "drv_offline_approved"); })());
t("GPS ping counts as a sign of life", !has(A.classifyDriver(D({ lastActiveAt: NOW - 30 * DAY, lastKnownLocation: { updatedAt: NOW - 2 * DAY } }), NOW), "drv_inactive_14d"));
t("transporter with vehicles = complete when fleet setup done", (() => { const p = A.classifyDriver(D({ fleetOwner: true, vehicleSpec: null, fleetSetupDone: true, fleetVehicleCount: 2 }), NOW); return has(p, "drv_transporter") && has(p, "drv_kyc_complete"); })());
t("blocked driver is on no list", A.classifyDriver(D({ blacklisted: true }), NOW) === null);
t("deleted number is on no list", A.classifyDriver(D(), NOW, new Set(["9100000001"])) === null);
t("invalid mobile is on no list", A.classifyDriver(D({ mobile: "12345" }), NOW) === null);
t("default yes: everybody is in unless they switched it off (a stored false counts as off)", A.classifyDriver(D({ whatsappOptIn: undefined }), NOW).optedIn === true && A.classifyDriver(D(), NOW).optedIn === true && A.classifyDriver(D({ whatsappOptIn: false }), NOW).optedIn === false && A.classifyDriver(D({ whatsappOptOutAt: 5 }), NOW).optedIn === false && A.classifyDriver(D({ whatsappOptIn: false, whatsappOptInAskedAt: 5 }), NOW).optedIn === false);

const C = (o) => ({ mobile: "9800000001", name: "Asha", whatsappOptIn: true, createdAt: NOW - 50 * DAY, ...o });
t("customer with no booking = cus_never_booked", has(A.classifyCustomer(C(), { count: 0, lastMs: 0 }, NOW), "cus_never_booked"));
t("customer booked recently = cus_booked only", (() => { const p = A.classifyCustomer(C(), { count: 3, lastMs: NOW - 5 * DAY }, NOW); return has(p, "cus_booked") && !has(p, "cus_inactive_30d") && p.attrs.booked_count === "3"; })());
t("customer last booked 45 days ago = cus_inactive_30d", has(A.classifyCustomer(C(), { count: 1, lastMs: NOW - 45 * DAY }, NOW), "cus_inactive_30d"));

const people = A.buildAudience({
  drivers: [D(), D({ mobile: "9100000002", docs: {}, whatsappOptOutAt: 5 }), D({ mobile: "9100000003", blacklisted: true })],
  customers: [C(), C({ mobile: "9800000002", whatsappOptOutAt: 5 })],
  bookings: [{ customerMobile: "9800000001", createdAt: NOW - 2 * DAY }], deletedMobiles: [], now: NOW,
});
t("audience: blocked left out, 4 people", people.length === 4);
t("audience: booking stats reach the customer", (() => { const p = people.find((x) => x.mobile === "9800000001"); return has(p, "cus_booked") && p.attrs.last_booking === "2026-12-11"; })());
const counts = A.segmentCounts(people);
t("counts split opted in / not", counts.drv_kyc_incomplete.total === 1 && counts.drv_kyc_incomplete.optedIn === 0 && counts.drv_kyc_incomplete.notOptedIn === 1 && counts.drv_kyc_complete.optedIn === 1);

const files = buildFiles(people, "2026-12-13");
const all = files.find((f) => f.name === "ALL_opted_in_people.csv").text;
t("import file holds ONLY opted-in people (2 of 4)", all.trim().split("\n").length === 1 + 2 && !all.includes("919100000002") && !all.includes("919800000002") && all.includes("919100000001") && all.includes("919800000001"));
t("no segment file for a segment with nobody opted in", !files.some((f) => f.name === "seg_drv_kyc_incomplete.csv"));
t("segment file exists for opted-in drivers", files.some((f) => f.name === "seg_drv_kyc_complete.csv"));
t("report names the not-agreed number, lists no phone numbers of them", (() => { const r = files.find((f) => f.name === "REPORT.txt").text; return /Not agreed \(NOT written to any file\): 2/.test(r) && !/9100000002|9800000002/.test(r); })());
t("a name with a comma is quoted", buildFiles([{ mobile: "9100000009", name: "A, B", role: "driver", optedIn: true, tags: ["app_driver"], attrs: {} }], "x").find((f) => f.name === "ALL_opted_in_people.csv").text.includes('"A, B"'));
process.exit(bad ? 1 : 0);
