// WHO IS IN WHICH WHATSAPP AUDIENCE (owner 2026-12-13: "segregate the existing users from the app to send them KYC incomplete etc. messages directly").
// PURE (no Firebase): scripts/exportAppUsersForAiSensy.js reads the customers / drivers / bookings on the owner's PC and hands them here; the result is a list of people with
// SEGMENT TAGS, written to CSV files for AiSensy's contact import. Nothing is sent and nothing is written to Firestore or AiSensy.
//
// The KYC rule is a COPY of the app's own (src/App.jsx getKycMissingFromValues / getDriverKycMissing / driverKycBucket) and the inactivity rule is a COPY of isLikelyUninstalled
// (14 days with no sign of life): scripts/verifyInvariants.mjs ("WHATSAPP AUDIENCE SEGMENTS FOLLOW THE APP'S OWN KYC + INACTIVITY RULES") runs both copies on hundreds of random
// drivers and fails if they ever differ. Never edit one copy alone.
//
// CONSENT (owner 2026-12-21: default YES): everybody is put on an import list EXCEPT people who switched WhatsApp off (the same rule the app's own WhatsApp messages follow, functions/aisensy.js optInVerdict / waOptedOut).
// Everybody else is only COUNTED, so the owner can see how many people cannot be reached yet.
const { cleanMobile, isIndianMobile } = require("./smsGateway");
const { waOptedOut } = require("./aisensy"); // the ONE consent rule (owner 2026-12-21: default yes, an explicit "off" is respected)

const DAY_MS = 86400000;
const INACTIVE_DRIVER_DAYS = 14;   // = UNINSTALL_INACTIVE_DAYS in the app
const INACTIVE_CUSTOMER_DAYS = 30; // a customer with no booking for this long is "inactive"

const timeMs = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : v instanceof Date ? v.getTime() : typeof v === "number" && Number.isFinite(v) ? v : 0);

// ---- KYC (copy of the app) ----
const hasPhoto = (p) => !!(p && (typeof p === "string" ? p.trim() : p.url));
function kycMissingFromValues(v = {}) {
  const missing = [];
  if (!hasPhoto(v.photo)) missing.push("photo");
  if (!hasPhoto(v.dl)) missing.push("dl");
  if (!String(v.vehicleName == null ? "" : v.vehicleName).trim()) missing.push("vehicleName");
  if (!String(v.vehicleNumber == null ? "" : v.vehicleNumber).trim()) missing.push("vehicleNumber");
  if (!(Number(String(v.capacityKg == null ? "" : v.capacityKg).trim()) > 0)) missing.push("capacityKg");
  return missing;
}
const ALL_KYC_KEYS = ["photo", "dl", "vehicleName", "vehicleNumber", "capacityKg"];
function driverKycMissing(driver) {
  if (!driver) return ALL_KYC_KEYS.slice();
  if (driver.fleetOwner) return driver.fleetSetupDone && Number(driver.fleetVehicleCount) >= 1 ? [] : ["fleetVehicle"];
  const spec = driver.vehicleSpec || {};
  return kycMissingFromValues({ photo: driver.docs && driver.docs.photo || driver.photo, dl: driver.docs && driver.docs.dl, vehicleName: spec.type, vehicleNumber: spec.vehicleNumber, capacityKg: spec.capacityKg });
}
function driverKycBucket(driver) {
  if (!driver) return "incomplete";
  if (!driver.fleetOwner && !driver.vehicleSpec) return "incomplete";
  if (driver.kyc === "Rejected") return "incomplete";
  if (driverKycMissing(driver).length > 0) return "incomplete";
  return driver.kyc === "Approved" ? "complete" : "pending";
}

// ---- inactivity (copy of the app's isLikelyUninstalled; `now` is passed in) ----
function driverInactive(driver, now, days = INACTIVE_DRIVER_DAYS) {
  const lastSignal = Math.max(timeMs(driver.lastActiveAt), timeMs(driver.lastKnownLocation && driver.lastKnownLocation.updatedAt), timeMs(driver.fcmTokenSavedAt));
  const ts = lastSignal || timeMs(driver.createdAt);
  if (!ts) return false;
  return (now - ts) >= days * DAY_MS;
}

const PHONE = (v) => { const m = cleanMobile(v); return isIndianMobile(m) ? m : ""; };

// One driver -> { mobile, name, role, tags[], attrs }. `null` when this person must not be on any list (blocked, deleted, no valid mobile).
function classifyDriver(d, now, deleted) {
  const mobile = PHONE(d && (d.mobile || d.id));
  if (!mobile || (d && d.blacklisted) || (deleted && deleted.has(mobile))) return null;
  const bucket = driverKycBucket(d);
  const missing = driverKycMissing(d);
  const inactive = driverInactive(d, now);
  const tags = ["app_driver"];
  tags.push(bucket === "incomplete" ? "drv_kyc_incomplete" : bucket === "pending" ? "drv_kyc_pending" : "drv_kyc_complete");
  if (d.kyc === "Rejected") tags.push("drv_kyc_rejected");
  if (inactive) tags.push("drv_inactive_14d");
  else if (bucket === "complete" && !d.online) tags.push("drv_offline_approved"); // approved, app in use, but duty is off: "go online to get loads"
  if (d.fleetOwner) tags.push("drv_transporter");
  return {
    mobile, name: String(d.name || "").trim(), role: "driver", optedIn: !waOptedOut(d), tags,
    attrs: { kyc_state: bucket, kyc_missing: missing.join("|"), activity: inactive ? "inactive_14d" : "active", duty: d.online ? "on" : "off", fleet_owner: d.fleetOwner ? "yes" : "no", signup_date: dateOnly(timeMs(d.createdAt)) },
  };
}

// One customer -> same shape. `stats` = { count, lastMs } of that customer's bookings (cancelled ones included -- a try is still a customer who wants to book).
function classifyCustomer(c, stats, now, deleted) {
  const mobile = PHONE(c && (c.mobile || c.id));
  if (!mobile || (c && c.blacklisted) || (deleted && deleted.has(mobile))) return null;
  const count = (stats && stats.count) || 0, lastMs = (stats && stats.lastMs) || 0;
  const tags = ["app_customer"];
  if (count === 0) tags.push("cus_never_booked");
  else { tags.push("cus_booked"); if (now - lastMs >= INACTIVE_CUSTOMER_DAYS * DAY_MS) tags.push("cus_inactive_30d"); }
  return {
    mobile, name: String(c.name || "").trim(), role: "customer", optedIn: !waOptedOut(c), tags,
    attrs: { booked_count: String(count), last_booking: dateOnly(lastMs), signup_date: dateOnly(timeMs(c.createdAt)) },
  };
}

function dateOnly(ms) { return ms ? new Date(ms + 5.5 * 3600000).toISOString().slice(0, 10) : ""; } // India date

// A number that is BOTH a customer and a driver (old accounts) is listed once per role; the report counts people by role.
function buildAudience({ drivers = [], customers = [], bookings = [], deletedMobiles = [], now = Date.now() }) {
  const deleted = new Set((deletedMobiles || []).map((m) => cleanMobile(m)).filter(Boolean));
  const stats = new Map();
  for (const b of bookings) {
    const m = cleanMobile(b && b.customerMobile); if (!m) continue;
    const s = stats.get(m) || { count: 0, lastMs: 0 };
    s.count += 1; s.lastMs = Math.max(s.lastMs, timeMs(b.createdAt) || timeMs(b.acceptedAt));
    stats.set(m, s);
  }
  const people = [];
  for (const d of drivers) { const p = classifyDriver(d, now, deleted); if (p) people.push(p); }
  for (const c of customers) { const p = classifyCustomer(c, stats.get(cleanMobile(c && (c.mobile || c.id))), now, deleted); if (p) people.push(p); }
  return people;
}

// { tag: { total, optedIn, notOptedIn } } over every tag found.
function segmentCounts(people) {
  const out = {};
  for (const p of people) for (const t of p.tags) { const o = (out[t] ||= { total: 0, optedIn: 0, notOptedIn: 0 }); o.total++; if (p.optedIn) o.optedIn++; else o.notOptedIn++; }
  return out;
}

module.exports = { DAY_MS, INACTIVE_DRIVER_DAYS, INACTIVE_CUSTOMER_DAYS, kycMissingFromValues, driverKycMissing, driverKycBucket, driverInactive, classifyDriver, classifyCustomer, buildAudience, segmentCounts };
