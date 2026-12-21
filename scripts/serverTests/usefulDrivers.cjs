// usefulDrivers.js: each driver lands in exactly ONE group, the first thing that stops him.
const assert = require("assert");
const { classifyUseful } = require("../usefulDrivers.js");
const now = Date.UTC(2026, 11, 21, 6, 0, 0), min = 60e3, day = 86400e3;
const ok = (o = {}) => ({ id: "9", mobile: "9000000000", kyc: "Approved", online: true, fcmToken: "t", lastActiveAt: now - min, docs: { photo: "p", dl: "d" }, vehicleSpec: { type: "Tata Ace", vehicleNumber: "MH12AB1234", capacityKg: 700 }, lastKnownLocation: { lat: 18.6, lng: 73.8, updatedAt: now - min }, ...o });
const cases = [
  ["ready", ok(), "ready"],
  ["blocked", ok({ blacklisted: true }), "blocked"],
  ["pending", ok({ kyc: "Pending" }), "kycNotApproved"],
  ["rejected", ok({ kyc: "Rejected" }), "kycNotApproved"],
  ["docs", ok({ docs: { photo: "p" } }), "docsMissing"],
  ["no weight", ok({ vehicleSpec: { type: "x", vehicleNumber: "y" } }), "docsMissing"],
  ["inactive", ok({ lastActiveAt: now - 20 * day, lastKnownLocation: { lat: 1, lng: 1, updatedAt: now - 20 * day } }), "inactive14d"],
  ["no token", ok({ fcmToken: "" }), "noPushToken"],
  ["never located", ok({ lastKnownLocation: null }), "neverLocated"],
  ["duty off", ok({ online: false }), "dutyOff"],
  ["blocked beats everything", ok({ blacklisted: true, kyc: "Pending", online: false, fcmToken: "" }), "blocked"],
  ["duty off + no token = token", ok({ online: false, fcmToken: "" }), "noPushToken"],
];
const drivers = cases.map(([, d], i) => ({ ...d, id: String(i), mobile: "90000000" + String(10 + i) }));
const onTrip = new Set(["9000000099"]);
drivers.push(ok({ id: "t", mobile: "9000000099" }));
cases.push(["on trip", null, "onTrip"]);
drivers.push({ ...ok({ id: "f", mobile: "9000000098" }), fleetOwner: true });
const r = classifyUseful(drivers, onTrip, now);
let total = 0;
cases.forEach(([name, , want], i) => {
  const d = drivers[i];
  const got = want === "ready" ? (r.ready.includes(d) ? "ready" : "?") : (r.reasons[want].includes(d) ? want : "?");
  assert.strictEqual(got, want, "BUG " + name + " -> " + got);
});
Object.values(r.reasons).forEach((a) => (total += a.length));
assert.strictEqual(total + r.ready.length + r.fleetOwners.length, drivers.length, "BUG every driver is counted exactly once");
assert.strictEqual(r.fleetOwners.length, 1);
assert.strictEqual(r.readyLive.length, 1);
const old = classifyUseful([ok({ lastKnownLocation: { lat: 18.6, lng: 73.8, updatedAt: now - 2 * day } })], new Set(), now);
assert.strictEqual(old.readyOld.length, 1);
assert.strictEqual(r.readyByCategory["Mini truck"], 1);
console.log("usefulDrivers ok");
