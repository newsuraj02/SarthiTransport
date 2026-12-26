// READ-ONLY admin script (owner 2026-12-26: "recheck all the drivers data and recheck every detail of every driver is correct and up to date; check the push token drivers too").
// It writes NOTHING to Firebase. It only writes a CSV file on YOUR PC, next to where you run it.
//
// What it CAN check: whether each record is complete, sane, consistent with itself and recent, and whether the push token is present, shared or stale.
// What it CANNOT check: whether the weight / vehicle number / name is TRUE for the real vehicle -- only a person looking at the RC and the vehicle can. A weight that is
// sane but wrong (a 2000 kg vehicle saved as 500) passes every check here; the lines about the vehicle NAME vs the WEIGHT are the best hint, nothing more.
//
// Usage (same way as whyNoDriver.js):
//   cd scripts
//   npm install
//   node driverDataAudit.js C:\Users\ASUS\sarthi-transport-74865-firebase-adminsdk-fbsvc-51bb565996.json
// It prints a summary and writes driver-data-audit.csv (one row per driver, every problem in one column) -- open it in Excel and filter the "problems" column.

const path = require("path");
const fs = require("fs");
const trip = require("../functions/tripLock.js");
const aud = require("../functions/appAudience.js");

const DAY = 86400000;
const tsMs = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : v && v.seconds ? v.seconds * 1000 : Number(v) || 0);
const CATEGORY_NAMES = ["3 wheeler", "Mini truck", "Mini pickup", "Pickup", "Pickup 8ft", "Pickup 9ft", "10ft truck", "14ft truck", "20ft container", "6 wheeler", "22ft truck", "10 wheeler", "32ft MXL container", "20 ton container", "12/14 wheeler", "16 wheeler", "32t+ truck"];
const catName = (i) => (i < 0 ? "-" : CATEGORY_NAMES[i] || `category ${i}`);
const PLATE = /^[A-Z]{2}[0-9]{2}[A-Z]{2}[0-9]{4}$/; // the app's own shape since 2026-11-15
const MIN_SANE_KG = 300, MAX_SANE_KG = 35000;
const days = (ms, now) => Math.floor((now - ms) / DAY);
// EXACT COPY of the app's driverInstallStatus / isLikelyUninstalled (src/App.jsx) -- this is what Admin's "All Drivers (N)" counts: blocked first, then 14 days with no sign of life
// (newest of lastActiveAt / location time / token time; createdAt only when there is no signal at all), else installed.
function installStatus(d, now) {
  if (d && d.blacklisted) return "blocked";
  const last = Math.max(tsMs(d.lastActiveAt), tsMs(d.lastKnownLocation && d.lastKnownLocation.updatedAt), tsMs(d.fcmTokenSavedAt));
  const ts = last || tsMs(d.createdAt);
  return ts && now - ts >= 14 * DAY ? "uninstalled" : "installed";
}

// Pure: drivers [{mobile, ...}] + fleetVehicles [{ownerMobile, kyc, capacityKg, ...}] -> { rows: [{ mobile, name, ..., problems: [] }], summary }
function auditDrivers(drivers, fleetVehicles = [], now = Date.now()) {
  const stale = trip.staleTokenMobiles(drivers.map((d) => ({ id: d.mobile, ...d })));
  const tokenCount = {};
  drivers.forEach((d) => { if (d.fcmToken) tokenCount[d.fcmToken] = (tokenCount[d.fcmToken] || 0) + 1; });
  const plateCount = {};
  drivers.forEach((d) => { const p = String(d.vehicleSpec && d.vehicleSpec.vehicleNumber || "").replace(/\s|-/g, "").toUpperCase(); if (p) plateCount[p] = (plateCount[p] || 0) + 1; });
  const vehiclesBy = {};
  fleetVehicles.forEach((v) => { if (v.ownerMobile) (vehiclesBy[v.ownerMobile] = vehiclesBy[v.ownerMobile] || []).push(v); });

  const rows = drivers.map((d) => {
    const p = []; // problems, worst first in the CSV order they were found
    const spec = d.vehicleSpec || {};
    const kg = Number(spec.capacityKg) || 0;
    const plate = String(spec.vehicleNumber || "").replace(/\s|-/g, "").toUpperCase();
    const lastLoc = tsMs(d.lastKnownLocation && d.lastKnownLocation.updatedAt);
    const tokenAt = Math.max(tsMs(d.fcmTokenSavedAt), tsMs(d.fcmTokenUpdatedAt));
    const lastSeen = Math.max(tsMs(d.lastActiveAt), lastLoc, tokenAt);
    const fleet = !!d.fleetOwner;
    const myVehicles = vehiclesBy[d.mobile] || [];

    // --- identity ---
    if (!/^\d{10}$/.test(String(d.mobile))) p.push("MOBILE-BAD: record id is not a 10-digit number");
    if (d.mobile && d.id && d.mobile !== d.id) p.push("MOBILE-MISMATCH: the mobile field differs from the record id");
    const nm = String(d.name || "").trim();
    if (!nm) p.push("NAME-MISSING"); else if (/\d/.test(nm) || nm.length < 3) p.push("NAME-ODD: digits in the name or shorter than 3 letters");
    // --- KYC and documents ---
    const missing = aud.driverKycMissing(d);
    if (missing.length) p.push(`KYC-MISSING: ${missing.join(", ")}`);
    if (d.kyc === "Approved" && missing.length) p.push("APPROVED-BUT-INCOMPLETE: approved with missing items");
    if (d.kyc === "Approved" && d.online && missing.length) p.push("ON-DUTY-AND-INCOMPLETE: gets loads with a missing document");
    if (!["Approved", "Pending", "Rejected", undefined, null].includes(d.kyc)) p.push(`KYC-STATUS-ODD: "${d.kyc}"`);
    // --- vehicle (an ordinary driver; a transporter's vehicles are checked below) ---
    if (!fleet) {
      if (kg > 0 && (kg < MIN_SANE_KG || kg > MAX_SANE_KG) && kg !== 999999) p.push(`WEIGHT-INSANE: ${kg} kg (${kg < 61 ? "looks like TONS typed into the kg box" : kg < MIN_SANE_KG ? "no vehicle is that small" : "above the largest vehicle"})`);
      if (spec.type && /^(\d+(\.\d+)?|[.\s]+)$/.test(String(spec.type).trim())) p.push(`VEHICLE-NAME-JUNK: "${spec.type}"`);
      if (plate && !PLATE.test(plate)) p.push(`PLATE-SHAPE: "${spec.vehicleNumber}" is not AB12AB1234`);
      if (plate && plateCount[plate] > 1) p.push(`PLATE-DUPLICATE: on ${plateCount[plate]} driver records`);
    } else {
      const ok = myVehicles.filter((v) => v.kyc === "Approved" && v.active !== false);
      if (!myVehicles.length) p.push("TRANSPORTER-NO-VEHICLES: fleet owner with no vehicle record");
      else if (!ok.length) p.push("TRANSPORTER-NO-APPROVED-VEHICLE: none approved / active, so he is never rung");
      myVehicles.forEach((v) => { const c = Number(v.capacityKg) || 0; if (!(c >= MIN_SANE_KG && c <= MAX_SANE_KG)) p.push(`TRANSPORTER-VEHICLE-WEIGHT: ${v.vehicleNumber || v.id} has ${c || "no"} kg`); });
    }
    // --- location and duty ---
    if (d.online && !d.lastKnownLocation) p.push("DUTY-ON-NEVER-LOCATED: on duty but has never shared a location (rung only in later rounds)");
    else if (d.online && lastLoc && now - lastLoc > 3 * DAY) p.push(`LOCATION-OLD: last location ${days(lastLoc, now)} days ago, still on duty`);
    if (d.online && d.blacklisted) p.push("ON-DUTY-BUT-BLOCKED");
    // --- push token ---
    if (!d.fcmToken) p.push("NO-PUSH-TOKEN");
    else {
      if (tokenCount[d.fcmToken] > 1) p.push(`TOKEN-SHARED: the same token is on ${tokenCount[d.fcmToken]} records${stale.has(d.mobile) ? " -- THIS record is the OLDER one (no longer pushed)" : " -- this record saved it last"}`);
      if (!tokenAt) p.push("TOKEN-NO-DATE: token present but never stamped, age unknown");
      else if (now - tokenAt > 30 * DAY) p.push(`TOKEN-OLD: saved ${days(tokenAt, now)} days ago (the app refreshes it on every open, so this phone has not opened the app)`);
      if (d.fcmTokenSource && d.fcmTokenSource !== "native" && d.fcmTokenSource !== "web") p.push(`TOKEN-SOURCE-ODD: ${d.fcmTokenSource}`);
    }

    return {
      mobile: d.mobile, name: nm, install: installStatus(d, now), kycBucket: aud.driverKycBucket(d), gps: lastLoc && now - lastLoc < 2 * 60000 ? "live" : "not live", kyc: d.kyc || "", duty: d.online ? "on" : "off", blocked: d.blacklisted ? "yes" : "", transporter: fleet ? "yes" : "",
      vehicleName: spec.type || "", vehicleNumber: spec.vehicleNumber || "", capacityKg: kg || "", category: fleet ? "(see vehicles)" : catName(trip.categoryIndexOfCapacity(kg)),
      hasToken: d.fcmToken ? "yes" : "NO", tokenSavedDaysAgo: tokenAt ? days(tokenAt, now) : "", lastSeenDaysAgo: lastSeen ? days(lastSeen, now) : "", problems: p,
    };
  });
  const count = (re, list = rows) => list.filter((r) => r.problems.some((x) => re.test(x))).length;
  const installedRows = rows.filter((r) => r.install === "installed");
  const summary = {
    drivers: rows.length, installed: installedRows.length, uninstalled: rows.filter((r) => r.install === "uninstalled").length, blocked: rows.filter((r) => r.install === "blocked").length,
    withNoProblem: rows.filter((r) => !r.problems.length).length,
    noPushToken: count(/^NO-PUSH-TOKEN/), tokenShared: count(/^TOKEN-SHARED/), tokenOld: count(/^TOKEN-OLD/), tokenNoDate: count(/^TOKEN-NO-DATE/),
    kycMissing: count(/^KYC-MISSING/), approvedIncomplete: count(/^APPROVED-BUT-INCOMPLETE/), weightInsane: count(/^WEIGHT-INSANE/), plateShape: count(/^PLATE-SHAPE/), plateDuplicate: count(/^PLATE-DUPLICATE/),
    dutyOnNeverLocated: count(/^DUTY-ON-NEVER-LOCATED/), locationOld: count(/^LOCATION-OLD/), transporterProblems: count(/^TRANSPORTER-/),
  };
  // The same counts for ONLY the installed drivers = the people Admin shows under All Drivers (N) and the only ones who can actually be rung.
  const keys = Object.keys(summary).filter((k) => !['drivers', 'installed', 'uninstalled', 'blocked', 'withNoProblem'].includes(k));
  const re = { noPushToken: /^NO-PUSH-TOKEN/, tokenShared: /^TOKEN-SHARED/, tokenOld: /^TOKEN-OLD/, tokenNoDate: /^TOKEN-NO-DATE/, kycMissing: /^KYC-MISSING/, approvedIncomplete: /^APPROVED-BUT-INCOMPLETE/, weightInsane: /^WEIGHT-INSANE/, plateShape: /^PLATE-SHAPE/, plateDuplicate: /^PLATE-DUPLICATE/, dutyOnNeverLocated: /^DUTY-ON-NEVER-LOCATED/, locationOld: /^LOCATION-OLD/, transporterProblems: /^TRANSPORTER-/ };
  const summaryInstalled = { drivers: installedRows.length, withNoProblem: installedRows.filter((r) => !r.problems.length).length };
  keys.forEach((k) => { summaryInstalled[k] = count(re[k], installedRows); });
  // RECONCILIATION (owner 2026-12-26: "lineup all the numbers precisely, no number gaps"): every split below must add up to its own total; a non-zero GAP means a driver fell between two groups.
  const inst = installedRows;
  const part = (list, test) => list.filter(test).length;
  const block = (title, base, parts) => { const sum = parts.reduce((a, [, n]) => a + n, 0); return { title, total: base.length, parts, sum, gap: base.length - sum }; };
  const catLabels = {};
  inst.forEach((r) => { const k = r.transporter ? "Transporter (vehicles counted separately)" : r.category === "-" ? "No weight on file" : r.category; catLabels[k] = (catLabels[k] || 0) + 1; });
  const reconciliation = [
    block("ALL records in the drivers collection", rows, [["installed", installedRows.length], ["uninstalled (14+ days no sign of life)", part(rows, (r) => r.install === "uninstalled")], ["blocked", part(rows, (r) => r.install === "blocked")]]),
    block("INSTALLED (= Admin's All Drivers) by KYC box", inst, [["KYC complete", part(inst, (r) => r.kycBucket === "complete")], ["KYC pending approval", part(inst, (r) => r.kycBucket === "pending")], ["KYC incomplete", part(inst, (r) => r.kycBucket === "incomplete")]]),
    block("INSTALLED by duty", inst, [["on duty", part(inst, (r) => r.duty === "on")], ["off duty", part(inst, (r) => r.duty === "off")]]),
    block("INSTALLED by GPS (live = location in the last 2 minutes)", inst, [["GPS live", part(inst, (r) => r.gps === "live")], ["GPS not live", part(inst, (r) => r.gps === "not live")]]),
    block("INSTALLED by push token", inst, [["has a token", part(inst, (r) => r.hasToken === "yes")], ["NO token", part(inst, (r) => r.hasToken !== "yes")]]),
    block("INSTALLED by vehicle category", inst, Object.entries(catLabels).sort((a, b) => b[1] - a[1])),
  ];
  const adminNoTokenBox = inst.filter((r) => r.kyc === "Approved" && r.hasToken !== "yes").length; // Admin's "No push token" box = installed + KYC Approved + no token
  return { rows, summary, summaryInstalled, reconciliation, adminNoTokenBox };
}

const csvCell = (v) => { const s = String(v == null ? "" : v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

async function main() {
  const [, , keyPathArg] = process.argv;
  if (!keyPathArg) { console.error("Usage: node driverDataAudit.js <serviceAccountKey.json>"); process.exit(1); }
  const admin = require("firebase-admin");
  admin.initializeApp({ credential: admin.credential.cert(require(path.resolve(keyPathArg))) });
  const db = admin.firestore();
  const [dSnap, fSnap] = await Promise.all([db.collection("drivers").get(), db.collection("fleetVehicles").get().catch(() => ({ docs: [] }))]);
  const drivers = dSnap.docs.map((d) => ({ id: d.id, ...d.data(), mobile: d.data().mobile || d.id }));
  const fleetVehicles = fSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const { rows, summary, summaryInstalled, reconciliation, adminNoTokenBox } = auditDrivers(drivers, fleetVehicles, Date.now());
  const cols = ["mobile", "name", "install", "kyc", "duty", "blocked", "transporter", "vehicleName", "vehicleNumber", "capacityKg", "category", "hasToken", "tokenSavedDaysAgo", "lastSeenDaysAgo"];
  const sorted = rows.slice().sort((a, b) => b.problems.length - a.problems.length);
  const out = [[...cols, "problemCount", "problems"].join(",")].concat(sorted.map((r) => [...cols.map((c) => csvCell(r[c])), r.problems.length, csvCell(r.problems.join(" | "))].join(",")));
  const file = path.resolve("driver-data-audit.csv");
  fs.writeFileSync(file, "\ufeff" + out.join("\n"));
  // One list per problem (owner 2026-12-26: "i want the list of users too"): driver-audit-lists/<PROBLEM>.csv = who is in that group, with the detail text. Short groups are also printed here.
  const groups = {};
  rows.forEach((r) => r.problems.forEach((x) => { const code = x.split(":")[0].trim(); (groups[code] = groups[code] || []).push({ r, detail: x.slice(code.length + 1).trim() }); }));
  const dir = path.resolve("driver-audit-lists");
  fs.mkdirSync(dir, { recursive: true });
  const gcols = ["mobile", "name", "install", "kyc", "duty", "transporter", "vehicleName", "vehicleNumber", "capacityKg", "category", "hasToken", "tokenSavedDaysAgo", "lastSeenDaysAgo"];
  Object.entries(groups).forEach(([code, list]) => {
    const body = [[...gcols, "detail"].join(",")].concat(list.map(({ r, detail }) => [...gcols.map((c) => csvCell(r[c])), csvCell(detail)].join(",")));
    fs.writeFileSync(path.join(dir, `${code}.csv`), "\ufeff" + body.join("\n"));
  });
  console.log("NUMBERS THAT MUST LINE UP (each split adds up to its total; GAP must be 0)");
  reconciliation.forEach((b) => {
    console.log(`\n${b.title}: ${b.total}`);
    b.parts.forEach(([label, n]) => console.log(`    ${String(n).padStart(5)}  ${label}`));
    console.log(`    ${String(b.sum).padStart(5)}  = sum   ${b.gap === 0 ? "OK, no gap" : "GAP OF " + b.gap + " -- send me this block"}`);
  });
  console.log(`\nAdmin's "No push token" box counts only installed + KYC Approved + no token: ${adminNoTokenBox}  (the line "has no token" above counts every installed driver, approved or not)`);
  console.log("\nSUMMARY");
  console.log(`  ${"".padEnd(22)} ${"ALL".padStart(6)} ${"INSTALLED".padStart(10)}   (INSTALLED = what Admin's "All Drivers (N)" shows; the rest are blocked or 14+ days with no sign of life)`);
  Object.entries(summary).forEach(([k, v]) => console.log(`  ${k.padEnd(22)} ${String(v).padStart(6)} ${String(summaryInstalled[k] == null ? "" : summaryInstalled[k]).padStart(10)}`));
  console.log("\nSHORT LISTS (groups of 40 or fewer; the long ones are in the files below)");
  Object.entries(groups).sort((a, b) => a[1].length - b[1].length).filter(([, l]) => l.length <= 40).forEach(([code, list]) => {
    console.log(`\n== ${code} (${list.length}) ==`);
    list.forEach(({ r, detail }) => console.log(`  ${r.mobile}  ${(r.name || "?").padEnd(24).slice(0, 24)}  ${String(r.vehicleNumber || "-").padEnd(11)} ${String(r.capacityKg || "-").padEnd(6)} ${detail.slice(0, 110)}`));
  });
  console.log(`\nOne file per problem: ${dir}  (${Object.keys(groups).length} files, e.g. NO-PUSH-TOKEN.csv, DUTY-ON-NEVER-LOCATED.csv, KYC-MISSING.csv)`);
  console.log(`\nWrote ${file}  (${rows.length} rows; open in Excel, filter the "problems" column)`);
  console.log("Remember: this proves records are complete / sane / consistent, NOT that a weight or plate is true for the real vehicle.");
}

module.exports = { auditDrivers };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
