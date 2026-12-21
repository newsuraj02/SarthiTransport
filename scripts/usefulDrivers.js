// READ-ONLY admin script (owner 2026-12-21: "before implementing anything, I want to know how many drivers are actually useful or can take rides without any issues"). It writes NOTHING.
//
// Usage (cmd.exe, from the repo folder; the key file is the owner's admin key, never pasted anywhere):
//   cd scripts
//   node usefulDrivers.js sarthi-transport-74865-firebase-adminsdk-fbsvc-3e91d157b6.json
//   node usefulDrivers.js sarthi-transport-74865-firebase-adminsdk-fbsvc-3e91d157b6.json --lists > drivers.txt   (also names + numbers of each group)
//
// Every driver is counted ONCE, in the FIRST thing that stops him from taking a ride without any issue. The order is the order a customer's request would hit the problem:
//   1 blocked  2 KYC not approved  3 approved but a document is missing (the app REFUSES his Accept, contract N33)  4 no sign of life for 14 days (probably uninstalled)
//   5 no push token (the full-screen ring cannot reach him, only the backup watcher while the app lives)  6 never shared a location (not listed / not rung in the first ring)
//   7 on a trip right now  8 duty OFF (he could take a ride if he switched duty on)  -> READY.
// READY = approved, every document in, installed recently, push token, a known location, free, duty ON. It is then split by how fresh the location is.
// Transport owners (fleet) are counted apart: they are rung through the owner's phone, and their vehicles are not judged here.
// The KYC and "uninstalled" rules are the SAME copies the WhatsApp audience export uses (functions/appAudience.js), which the invariants compare with the app's own.
// LIMITS: it reads the drivers' state NOW; "on a trip" = an Ongoing booking with that driverMobile; whether a driver really answers a ring or types a fare is not knowable from data.

const path = require("path");
const aud = require("../functions/appAudience.js");
const trip = require("../functions/tripLock.js");

const CATEGORY_NAMES = ["3 wheeler", "Mini truck", "Mini pickup", "Pickup", "Pickup 8ft", "Pickup 9ft", "10ft truck", "14ft truck", "20ft container", "6 wheeler", "22ft truck", "10 wheeler", "32ft MXL container", "20 ton container", "12/14 wheeler", "16 wheeler", "32t+ truck"]; // index-aligned with functions/tripLock.js RING_CATEGORY_MAX_KG
const tsMs = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : v && v.seconds ? v.seconds * 1000 : Number(v) || 0);
const hasLoc = (d) => !!(d.lastKnownLocation && d.lastKnownLocation.lat != null && d.lastKnownLocation.lng != null);

const REASONS = [
  ["blocked", "Blocked by Admin"],
  ["kycNotApproved", "KYC not approved (pending / rejected / never submitted)"],
  ["docsMissing", "Approved, but a document / vehicle detail is missing (cannot accept a load)"],
  ["inactive14d", "No sign of life for 14+ days (probably uninstalled)"],
  ["noPushToken", "No push token (the full-screen ring cannot reach him)"],
  ["neverLocated", "Never shared a location (not listed to customers, not rung in the first ring)"],
  ["onTrip", "On a trip right now"],
  ["dutyOff", "Everything fine, but duty is OFF"],
];

// Pure: drivers + the set of mobiles with an Ongoing trip -> first failing reason per driver, and the READY list.
function classifyUseful(drivers, onTripMobiles = new Set(), now = Date.now()) {
  const out = { total: drivers.length, fleetOwners: [], reasons: Object.fromEntries(REASONS.map(([k]) => [k, []])), ready: [] };
  for (const d of drivers) {
    if (d.fleetOwner) { out.fleetOwners.push(d); continue; }
    let reason = null;
    if (d.blacklisted) reason = "blocked";
    else if (d.kyc !== "Approved") reason = "kycNotApproved";
    else if (aud.driverKycMissing(d).length) reason = "docsMissing";
    else if (aud.driverInactive(d, now)) reason = "inactive14d";
    else if (!d.fcmToken) reason = "noPushToken";
    else if (!hasLoc(d)) reason = "neverLocated";
    else if (onTripMobiles.has(String(d.mobile || d.id))) reason = "onTrip";
    else if (!d.online) reason = "dutyOff";
    if (reason) out.reasons[reason].push(d); else out.ready.push(d);
  }
  const age = (d) => now - tsMs(d.lastKnownLocation.updatedAt);
  out.readyLive = out.ready.filter((d) => age(d) < 5 * 60e3);
  out.readyToday = out.ready.filter((d) => age(d) >= 5 * 60e3 && age(d) < 86400e3);
  out.readyOld = out.ready.filter((d) => age(d) >= 86400e3);
  out.readyByCategory = {};
  out.ready.forEach((d) => { const ci = trip.categoryIndexOfCapacity(Number(d.vehicleSpec && d.vehicleSpec.capacityKg) || 0); const n = ci >= 0 ? CATEGORY_NAMES[ci] || `cat ${ci}` : "no vehicle weight"; out.readyByCategory[n] = (out.readyByCategory[n] || 0) + 1; });
  return out;
}

async function main() {
  const [, , keyPathArg, ...rest] = process.argv;
  if (!keyPathArg) { console.error("Usage: node usefulDrivers.js <serviceAccountKey.json> [--lists]"); process.exit(1); }
  const admin = require("firebase-admin");
  admin.initializeApp({ credential: admin.credential.cert(require(path.resolve(keyPathArg))) });
  const db = admin.firestore();
  const [dSnap, bSnap] = await Promise.all([db.collection("drivers").get(), db.collection("bookings").where("status", "==", "Ongoing").get()]);
  const drivers = dSnap.docs.map((x) => ({ id: x.id, ...x.data(), mobile: x.data().mobile || x.id }));
  const onTrip = new Set(bSnap.docs.map((x) => String(x.data().driverMobile || "")).filter(Boolean));
  const r = classifyUseful(drivers, onTrip);
  const n = (a) => String(a.length).padStart(4);
  console.log("DRIVERS WHO CAN TAKE A RIDE WITHOUT ANY ISSUE (each driver counted once, in the first thing that stops him)\n");
  console.log(`  all driver records ............ ${r.total}   (transport owners, counted apart: ${r.fleetOwners.length})`);
  REASONS.forEach(([k, label]) => console.log(`  ${n(r.reasons[k])}  ${label}`));
  console.log(`\n  ${n(r.ready)}  READY: approved, documents complete, installed, push token, location known, free, duty ON`);
  console.log(`        ${n(r.readyLive)}  GPS live (location under 5 minutes old)`);
  console.log(`        ${n(r.readyToday)}  location 5 minutes to 1 day old`);
  console.log(`        ${n(r.readyOld)}  location older than 1 day (still rung / listed by last position, but may have moved)`);
  console.log(`\n  READY drivers by vehicle category: ${Object.entries(r.readyByCategory).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ") || "none"}`);
  console.log(`  "One duty switch away" = ${r.reasons.dutyOff.length} more drivers who are fine in every other way.`);
  if (rest.includes("--lists")) {
    const show = (title, list) => { console.log(`\n${title}: ${list.length}`); list.forEach((d, i) => console.log(`  ${i + 1}. ${d.name || "?"}  ${d.mobile}`)); };
    REASONS.forEach(([k, label]) => show(label, r.reasons[k]));
    show("READY", r.ready);
  }
}

module.exports = { classifyUseful, REASONS };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
