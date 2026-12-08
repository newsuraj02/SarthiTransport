// READ-ONLY admin script (owner 2026-12-08): export every customer / driver / transporter as ONE CSV to import into AiSensy (Contacts -> Import),
// so AiSensy flows can be set up by each person's status. It WRITES NOTHING to Firebase.
//
// Usage (on the owner's PC, like driverSupplyReport.js):
//   cd scripts
//   npm install
//   node exportContactsForAiSensy.js /path/to/serviceAccountKey.json                 (writes aisensy-contacts-YYYY-MM-DD.csv here)
//   node exportContactsForAiSensy.js /path/to/serviceAccountKey.json --out my.csv
//
// WHAT IS EXPORTED (minimum a flow needs): name, phone (91XXXXXXXXXX), role, language, driver KYC status / bucket / which items are missing, duty,
// install status, vehicle weight + category limit, sign-up / last-active dates, and for customers the trip counts.
// WHAT IS NEVER EXPORTED: photos, licence / document images or URLs, vehicle registration numbers, wallet / bonus / withdrawal money, locations, PINs, OTPs, tokens.
// There is NO "WhatsApp opt-in" column on purpose (owner 2026-12-08: consent is collected on WhatsApp / in AiSensy, not in the app).
//
// SINGLE SOURCE OF TRUTH: the KYC / install rules are the REAL functions out of src/App.jsx (driverKycBucket, getDriverKycMissing, isLikelyUninstalled),
// loaded by `loadAppRules()` below the same way scripts/verifyInvariants.mjs loads them -- so this file can never drift from what the Admin lists show.
//
// The CSV holds personal data. Keep it off the repo (the .gitignore covers aisensy-contacts-*.csv), upload it to AiSensy only, and delete your copy afterwards.

const fs = require("fs");
const path = require("path");
const trip = require("../functions/tripLock.js");

const DAY_MS = 86400000;
const COLUMNS = [
  "name", "phone", "role", "language", "signup_date", "last_active_date", "install_status",
  "kyc_status", "kyc_bucket", "kyc_missing", "duty", "vehicle_capacity_kg", "vehicle_category_limit_kg", "blocked",
  "trips_total", "trips_completed", "trips_cancelled", "last_trip_date", "ever_booked",
];

// The real rules, taken out of src/App.jsx (pure JS between the markers).
function loadAppRules(appSource) {
  const app = appSource != null ? appSource : fs.readFileSync(path.join(__dirname, "..", "src", "App.jsx"), "utf8");
  const k0 = app.indexOf("const DRIVER_KYC_FIELDS");
  const k1 = app.indexOf("// END driver KYC completeness helpers");
  const u0 = app.indexOf("const UNINSTALL_INACTIVE_DAYS");
  const u1 = app.indexOf("// Single source of truth for \"which of the three buckets");
  if (k0 < 0 || k1 < 0 || u0 < 0 || u1 < 0) throw new Error("Could not find the KYC / install rules in src/App.jsx -- run this script from a full checkout of the repo.");
  const kyc = new Function(app.slice(k0, k1).replace(/\bexport /g, "") + "; return { getDriverKycMissing, driverKycBucket };")();
  const uninstall = new Function("DAY_MS", app.slice(u0, u1).replace(/\bexport /g, "") + "; return isLikelyUninstalled;")(DAY_MS);
  return { getDriverKycMissing: kyc.getDriverKycMissing, driverKycBucket: kyc.driverKycBucket, isLikelyUninstalled: uninstall };
}

const ms = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : v && typeof v.seconds === "number" ? v.seconds * 1000 : typeof v === "number" && Number.isFinite(v) ? v : 0);
const day = (v) => { const t = ms(v); if (!t) return ""; const d = new Date(t + 5.5 * 3600e3); return d.toISOString().slice(0, 10); }; // India date
const phone91 = (m) => { const d = String(m == null ? "" : m).replace(/\D/g, ""); return d.length >= 10 ? `91${d.slice(-10)}` : ""; };
const cell = (v) => { const s = String(v == null ? "" : v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const kycStatusOf = (d) => (d.fleetOwner ? (d.fleetSetupDone ? "Fleet set up" : "Fleet not set up") : d.kyc === "Approved" || d.kyc === "Rejected" || d.kyc === "Pending" ? d.kyc : (d.vehicleSpec ? "Pending" : "Not submitted"));

// Pure: raw Firestore rows -> export rows (one per phone number). `rules` = loadAppRules().
function buildRows({ drivers = [], customers = [], bookings = [] }, rules) {
  const byPhone = new Map();
  const upsert = (p) => { if (!byPhone.has(p)) byPhone.set(p, {}); return byPhone.get(p); };

  for (const d of drivers) {
    const p = phone91(d.mobile || d.id); if (!p) continue;
    const spec = d.vehicleSpec || {};
    const cap = Number(spec.capacityKg) || 0;
    const ci = cap > 0 ? trip.categoryIndexOfCapacity(cap) : -1;
    const row = upsert(p);
    Object.assign(row, {
      name: d.name || "", phone: p, role: d.fleetOwner ? "transporter" : "driver", language: d.lang || d.language || d.preferredLang || "",
      signup_date: day(d.createdAt), last_active_date: day(d.lastActiveAt || (d.lastKnownLocation && d.lastKnownLocation.updatedAt) || d.fcmTokenSavedAt),
      install_status: d.blacklisted ? "blocked" : rules.isLikelyUninstalled(d) ? "inactive_14d" : "installed",
      kyc_status: kycStatusOf(d), kyc_bucket: rules.driverKycBucket(d), kyc_missing: rules.getDriverKycMissing(d).join("|"),
      duty: d.online ? "on" : "off", vehicle_capacity_kg: cap || "",
      vehicle_category_limit_kg: ci >= 0 ? (trip.RING_CATEGORY_MAX_KG && trip.RING_CATEGORY_MAX_KG[ci] != null ? trip.RING_CATEGORY_MAX_KG[ci] : "above_32000") : "",
      blocked: d.blacklisted ? "yes" : "no",
    });
  }

  const trips = new Map();
  for (const b of bookings) {
    const p = phone91(b.customerMobile); if (!p) continue;
    const t = trips.get(p) || { total: 0, completed: 0, cancelled: 0, last: 0 };
    t.total += 1; if (b.status === "Completed") t.completed += 1; if (b.status === "Cancelled") t.cancelled += 1;
    t.last = Math.max(t.last, ms(b.createdAt) || ms(b.completedAt) || ms(b.acceptedAt)); trips.set(p, t);
  }
  for (const c of customers) {
    const p = phone91(c.mobile || c.id); if (!p) continue;
    const row = upsert(p); const had = !!row.role; const t = trips.get(p) || { total: 0, completed: 0, cancelled: 0, last: 0 };
    Object.assign(row, {
      name: row.name || c.name || "", phone: p, role: had ? `${row.role}+customer` : "customer",
      language: row.language || c.lang || c.language || c.preferredLang || "", signup_date: row.signup_date || day(c.createdAt),
      last_active_date: row.last_active_date || day(c.lastActiveAt),
      install_status: row.install_status || (c.blacklisted ? "blocked" : "installed"), blocked: row.blocked === "yes" || c.blacklisted ? "yes" : "no",
      trips_total: t.total, trips_completed: t.completed, trips_cancelled: t.cancelled, last_trip_date: day(t.last), ever_booked: t.total > 0 ? "yes" : "no",
    });
  }
  return [...byPhone.values()].sort((a, b) => (a.role < b.role ? -1 : a.role > b.role ? 1 : String(a.name).localeCompare(String(b.name))));
}

const toCsv = (rows) => [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => cell(r[c])).join(","))].join("\n") + "\n";

async function main() {
  const [, , keyPathArg, ...rest] = process.argv;
  if (!keyPathArg) { console.error("Usage: node exportContactsForAiSensy.js <serviceAccountKey.json> [--out file.csv]"); process.exit(1); }
  const outIdx = rest.indexOf("--out");
  const outFile = outIdx >= 0 && rest[outIdx + 1] ? rest[outIdx + 1] : `aisensy-contacts-${new Date().toISOString().slice(0, 10)}.csv`;
  const rules = loadAppRules();
  const admin = require("firebase-admin");
  admin.initializeApp({ credential: admin.credential.cert(require(path.resolve(keyPathArg))) });
  const db = admin.firestore();
  const read = async (name) => (await db.collection(name).get()).docs.map((x) => ({ id: x.id, ...x.data() }));
  const [drivers, customers, bookings] = await Promise.all([read("drivers"), read("customers"), read("bookings")]);
  const rows = buildRows({ drivers, customers, bookings }, rules);
  fs.writeFileSync(outFile, "﻿" + toCsv(rows), "utf8"); // BOM so Excel reads Hindi / Marathi names correctly
  const by = {}; rows.forEach((r) => { by[r.role] = (by[r.role] || 0) + 1; });
  console.log(`Wrote ${rows.length} contacts to ${path.resolve(outFile)}`, by);
  console.log("This file holds personal data. Upload it to AiSensy only; do not commit or share it; delete your copy afterwards.");
}

module.exports = { COLUMNS, loadAppRules, buildRows, toCsv };
if (require.main === module) main().catch((e) => { console.error("Failed:", e && e.message ? e.message : e); process.exit(1); });
