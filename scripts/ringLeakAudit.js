// READ-ONLY admin script (owner 2026-12-26: "a driver's vehicle is 500 kg and he got the load for 2000 kg -- where is the leak?"). It writes NOTHING.
//
// 1. SHARED PUSH TOKENS: lists every push token that is saved on MORE THAN ONE driver record (a phone used by two drivers, or a driver who made a second account). The ring pushes to the token,
//    so before 2026-12-26 the OLD record's load rang the phone the NEW driver uses. The server now pushes only to the record that saved the token last (functions/tripLock.js staleTokenMobiles).
// 2. MISMATCHES: for the latest bookings (or one booking id) it takes the drivers the server put on `ringTargets` / `alertedDriverMobiles` and compares each one's vehicle category with the booking's
//    picked category (+ the escalation climb, +2 at most). A driver outside that range is listed with the likely reason (shared token, transporter owner, escalation, no capacity on file ...).
//
// Usage (same way as whyNoDriver.js):
//   cd scripts
//   npm install
//   node ringLeakAudit.js C:\Users\ASUS\sarthi-transport-74865-firebase-adminsdk-fbsvc-51bb565996.json                 (shared tokens + the 10 latest bookings)
//   node ringLeakAudit.js C:\Users\ASUS\sarthi-transport-74865-firebase-adminsdk-fbsvc-51bb565996.json --latest 30
//   node ringLeakAudit.js C:\Users\ASUS\sarthi-transport-74865-firebase-adminsdk-fbsvc-51bb565996.json BOOKING_ID
//   node ringLeakAudit.js C:\Users\ASUS\sarthi-transport-74865-firebase-adminsdk-fbsvc-51bb565996.json --driver 9XXXXXXXXX     (one driver: his vehicle, category, token and the bookings that rang him)
//
// Honest limit: it reads the state NOW (a driver's weight may have been edited since the ring), and it cannot tell WHICH phone physically rang -- only whose record the server chose.

const path = require("path");
const trip = require("../functions/tripLock.js");

const CATEGORY_NAMES = ["3 wheeler", "Mini truck", "Mini pickup", "Pickup", "Pickup 8ft", "Pickup 9ft", "10ft truck", "14ft truck", "20ft container", "6 wheeler", "22ft truck", "10 wheeler", "32ft MXL container", "20 ton container", "12/14 wheeler", "16 wheeler", "32t+ truck"];
const catName = (i) => (i < 0 ? "unknown" : CATEGORY_NAMES[i] || `category ${i}`);
const tsMs = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : v && v.seconds ? v.seconds * 1000 : Number(v) || 0);

// Pure: shared tokens + per-booking mismatches. `drivers` and `bookings` are plain objects ({ id/mobile, ... }).
function audit(drivers, bookings, fleetVehiclesByOwner = {}) {
  const byMobile = {};
  drivers.forEach((d) => { byMobile[d.mobile] = d; });
  const byToken = {};
  drivers.forEach((d) => { if (d.fcmToken) (byToken[d.fcmToken] = byToken[d.fcmToken] || []).push(d); });
  const stale = trip.staleTokenMobiles(drivers.map((d) => ({ id: d.mobile, ...d })));
  const sharedTokens = Object.values(byToken).filter((g) => g.length > 1).map((g) => g.map((d) => ({ mobile: d.mobile, name: d.name, capacityKg: d.vehicleSpec && d.vehicleSpec.capacityKg, savedAt: Math.max(tsMs(d.fcmTokenSavedAt), tsMs(d.fcmTokenUpdatedAt)), stale: stale.has(d.mobile) })));
  const mismatches = [];
  bookings.forEach((b) => {
    const lCat = trip.loadCategoryIndex(b);
    const rounds = Number(b.escalatedTierIndex) || 0;
    const targets = [...new Set([...(b.ringTargets || []), ...(b.alertedDriverMobiles || [])])];
    targets.forEach((m) => {
      const d = byMobile[m];
      const why = b.ringWhy && b.ringWhy[m]; // written by the ring itself (2026-12-26): the weight / category / round it rang him on
      if (why && lCat !== -1 && !trip.categoryInRingRange(why.cat, lCat, why.round)) mismatches.push({ booking: b.id, mobile: m, name: d && d.name, capacityKg: why.kg, driverCategory: catName(why.cat), pickedCategory: catName(lCat), escalationRounds: why.round, why: "RECORDED AT RING TIME: the ring rang him outside the picked range -- this is a real rule leak, send this line" });
      if (!d) { mismatches.push({ booking: b.id, mobile: m, why: "ring list names a driver record that no longer exists" }); return; }
      if (d.fleetOwner) {
        const vs = fleetVehiclesByOwner[m] || [];
        const fits = vs.some((v) => lCat === -1 || trip.categoryInRingRange(trip.categoryIndexOfCapacity(v.capacityKg), lCat, rounds));
        if (!fits) mismatches.push({ booking: b.id, mobile: m, name: d.name, why: "transporter: none of his approved vehicles is in the picked category range", pickedCategory: catName(lCat) });
        return;
      }
      const cap = Number(d.vehicleSpec && d.vehicleSpec.capacityKg) || 0;
      const dCat = trip.categoryIndexOfCapacity(cap);
      if (lCat === -1) { mismatches.push({ booking: b.id, mobile: m, name: d.name, why: "the BOOKING has no category fields (listCategoryKg / listCategory / tierMaxKg / weight), so the ring applied no category filter", capacityKg: cap }); return; }
      if (!trip.categoryInRingRange(dCat, lCat, rounds)) mismatches.push({ booking: b.id, mobile: m, name: d.name, capacityKg: cap, driverCategory: catName(dCat), pickedCategory: catName(lCat), escalationRounds: rounds, why: "driver's CURRENT category is outside the picked range -- his weight may have been edited after the ring, or the record is not the one that was rung" });
    });
  });
  return { sharedTokens, mismatches };
}

async function main() {
  const [, , keyPathArg, ...rest] = process.argv;
  if (!keyPathArg) { console.error("Usage: node ringLeakAudit.js <serviceAccountKey.json> [BOOKING_ID | --latest N | --driver MOBILE]"); process.exit(1); }
  const admin = require("firebase-admin");
  admin.initializeApp({ credential: admin.credential.cert(require(path.resolve(keyPathArg))) });
  const db = admin.firestore();
  const [bSnap, dSnap, fSnap] = await Promise.all([db.collection("bookings").get(), db.collection("drivers").get(), db.collection("fleetVehicles").get().catch(() => ({ docs: [] }))]);
  const bookings = bSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const drivers = dSnap.docs.map((d) => ({ ...d.data(), mobile: d.data().mobile || d.id }));
  const fleet = {};
  fSnap.docs.forEach((d) => { const v = d.data(); if (v.kyc === "Approved" && v.ownerMobile) (fleet[v.ownerMobile] = fleet[v.ownerMobile] || []).push(v); });
  const li = rest.indexOf("--latest"), di = rest.indexOf("--driver");
  const n = li >= 0 ? Number(rest[li + 1]) || 10 : 10;
  const idArg = rest.find((a, i) => !a.startsWith("--") && rest[i - 1] !== "--latest" && rest[i - 1] !== "--driver");
  const driverArg = di >= 0 ? String(rest[di + 1] || "").replace(/\D/g, "").slice(-10) : "";
  const withRing = bookings.filter((b) => (b.ringTargets || b.alertedDriverMobiles || []).length);
  const chosen = idArg ? bookings.filter((b) => b.id === idArg) : driverArg ? withRing.filter((b) => [...(b.ringTargets || []), ...(b.alertedDriverMobiles || [])].includes(driverArg)) : withRing.sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt)).slice(0, n);
  const res = audit(drivers, chosen, fleet);

  console.log(`Drivers: ${drivers.length}   Bookings checked: ${chosen.length}\n`);
  if (driverArg) {
    const d = drivers.find((x) => x.mobile === driverArg);
    if (!d) console.log(`No driver record for ${driverArg}.`);
    else {
      const cap = Number(d.vehicleSpec && d.vehicleSpec.capacityKg) || 0;
      console.log(`DRIVER ${d.name || "?"} ${d.mobile}\n  vehicle: ${d.vehicleSpec && d.vehicleSpec.type || "?"} | model: ${d.vehicleSpec && d.vehicleSpec.vehicleModel || "-"} | capacityKg on file: ${cap} -> category: ${catName(trip.categoryIndexOfCapacity(cap))}\n  transporter: ${!!d.fleetOwner} | duty on: ${!!d.online} | KYC: ${d.kyc} | has push token: ${!!d.fcmToken} | token last saved: ${tsMs(d.fcmTokenSavedAt) || tsMs(d.fcmTokenUpdatedAt) ? new Date(Math.max(tsMs(d.fcmTokenSavedAt), tsMs(d.fcmTokenUpdatedAt))).toLocaleString("en-IN") : "unknown"}\n`);
    }
  }
  console.log("=== PUSH TOKENS SAVED ON MORE THAN ONE DRIVER RECORD ===");
  if (!res.sharedTokens.length) console.log("none");
  res.sharedTokens.forEach((g, i) => { console.log(`token #${i + 1}:`); g.forEach((x) => console.log(`   ${x.stale ? "STALE (no longer pushed)" : "current owner      "}  ${x.name || "?"}  ${x.mobile}  ${x.capacityKg || "?"} kg  saved ${x.savedAt ? new Date(x.savedAt).toLocaleString("en-IN") : "never stamped"}`)); });
  console.log("\n=== DRIVERS ON A RING LIST WHOSE CATEGORY DOES NOT MATCH THE BOOKING ===");
  if (!res.mismatches.length) console.log("none among the bookings checked");
  res.mismatches.forEach((m) => console.log(`booking ${m.booking}: ${m.name || "?"} ${m.mobile}${m.capacityKg != null ? " (" + m.capacityKg + " kg = " + m.driverCategory + ")" : ""} picked: ${m.pickedCategory || "?"} -- ${m.why}`));
  console.log("\nA shared token explains a phone ringing for a load meant for ANOTHER driver record. A mismatch line explains a record that was put on the list.");
}

module.exports = { audit };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
