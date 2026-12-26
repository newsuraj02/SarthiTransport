// Run: node scripts/serverTests/driverDataAudit.cjs  (the REAL pure auditDrivers of scripts/driverDataAudit.js on made-up drivers; no Firebase)
const assert = require("assert");
const { auditDrivers } = require("../driverDataAudit.js");
const now = Date.UTC(2026, 11, 26), D = 86400000;
const good = (m, o = {}) => ({ id: m, mobile: m, name: "Ramesh Patil", kyc: "Approved", online: true, docs: { photo: { url: "x" }, dl: { url: "y" } }, vehicleSpec: { type: "Tata Ace Gold", vehicleNumber: "MH12AB" + String(1000 + Number(m.slice(-3))), capacityKg: 750 }, fcmToken: "t-" + m, fcmTokenSavedAt: now - 2 * D, lastActiveAt: now - D, lastKnownLocation: { lat: 18.6, lng: 73.8, updatedAt: now - 3600000 }, ...o });
const { rows, summary } = auditDrivers([
  good("9000000001"),
  good("9000000002", { fcmToken: null }),
  good("9000000003", { fcmToken: "shared", fcmTokenSavedAt: now - 40 * D, lastActiveAt: now - 40 * D, lastKnownLocation: null }),
  good("9000000004", { fcmToken: "shared", fcmTokenSavedAt: now - 2 * D }),
  good("9000000005", { vehicleSpec: { type: "Tata Ace", vehicleNumber: "mh 12 ab 123", capacityKg: 1.7 } }),
  good("9000000006", { docs: {}, online: true }),
  good("9000000007", { vehicleSpec: { type: "Tata Ace", vehicleNumber: "MH12AB1001", capacityKg: 750 } }),
  good("9000000008", { fleetOwner: true, fleetSetupDone: true, fleetVehicleCount: 2 }),
], [{ ownerMobile: "9000000008", kyc: "Pending", capacityKg: 2000, vehicleNumber: "MH14XX0001" }], now);
const by = (m) => rows.find((r) => r.mobile === m).problems.join(" | ");
assert.strictEqual(by("9000000004"), by("9000000004"));
assert(/^NO-PUSH-TOKEN/.test(by("9000000002")));
assert(/TOKEN-SHARED[^|]*OLDER one/.test(by("9000000003")) && /TOKEN-OLD/.test(by("9000000003")) && /DUTY-ON-NEVER-LOCATED/.test(by("9000000003")), by("9000000003"));
assert(/TOKEN-SHARED[^|]*saved it last/.test(by("9000000004")) && !/OLDER/.test(by("9000000004")));
assert(/WEIGHT-INSANE[^|]*TONS/.test(by("9000000005")) && /PLATE-SHAPE/.test(by("9000000005")));
assert(/KYC-MISSING: photo, dl/.test(by("9000000006")) && /APPROVED-BUT-INCOMPLETE/.test(by("9000000006")) && /ON-DUTY-AND-INCOMPLETE/.test(by("9000000006")));
assert(/PLATE-DUPLICATE: on 2 driver/.test(by("9000000007")) && /PLATE-DUPLICATE/.test(by("9000000001")), by("9000000007"));
assert.strictEqual(by("9000000001").replace(/PLATE-DUPLICATE[^|]*/, "").trim(), "", "driver 1 only shares a plate with driver 7");
assert(/TRANSPORTER-NO-APPROVED-VEHICLE/.test(by("9000000008")), by("9000000008"));
assert.strictEqual(summary.drivers, 8); assert.strictEqual(summary.noPushToken, 1); assert.strictEqual(summary.tokenShared, 2);
console.log("ok driver data audit");
