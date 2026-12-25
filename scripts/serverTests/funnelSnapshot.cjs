// Run: node scripts/serverTests/funnelSnapshot.cjs  (the REAL pure functions of functions/funnelSnapshot.js on made-up data; no Firebase)
const assert = require("assert");
const { buildDaySnapshot, istDayRange, median } = require("../../functions/funnelSnapshot.js");

// India day boundaries: 25 Dec 2026 00:00 IST = 24 Dec 18:30 UTC.
const r = istDayRange(Date.UTC(2026, 11, 25, 12, 0, 0));
assert.strictEqual(r.day, "2026-12-25");
assert.strictEqual(r.start, Date.UTC(2026, 11, 24, 18, 30, 0));
assert.strictEqual(r.end - r.start, 86400000);
assert.strictEqual(istDayRange(Date.UTC(2026, 11, 24, 18, 29, 59)).day, "2026-12-24"); // 23:59:59 IST still the 24th
assert.strictEqual(istDayRange(Date.UTC(2026, 11, 24, 18, 30, 0)).day, "2026-12-25");
assert.strictEqual(median([]), null); assert.strictEqual(median([3]), 3); assert.strictEqual(median([1, 9, 2, 4]), 3);

const { start, end } = r, now = end - 5 * 60000, M = 60000;
const ts = (ms) => ({ toMillis: () => ms });
const bookings = [
  { id: "a", createdAt: ts(start + 10 * M), firstBidAt: start + 13 * M, bidCount: 2, status: "Ongoing", driverMobile: "9", fareSource: "bid" },       // first fare after 3 min, booked
  { id: "b", createdAt: ts(start + 20 * M), firstBidAt: start + 50 * M, status: "Completed", driverMobile: "8", autoBooked: true },                   // first fare after 30 min, auto-booked, completed
  { id: "c", createdAt: ts(start + 30 * M), status: "Cancelled", cancelReason: "expired_no_driver" },                                                  // nobody
  { id: "d", createdAt: ts(start + 40 * M), status: "AwaitingDriver", noDriverNoticeAt: 1 },                                                          // still open, told none found
  { id: "e", createdAt: ts(start + 50 * M), status: "Ongoing", adminRing: true, adminBooked: false },                                                 // Admin-sent: not customer demand
  { id: "f", createdAt: ts(start - M), status: "AwaitingDriver" },                                                                                    // yesterday: ignored
];
const sessions = [
  { id: "9111_1", mobile: "9111", startedAt: start + M, stage: "pickup" },
  { id: "9111_2", mobile: "9111", startedAt: start + 5 * M, stage: "drop" },            // same customer: furthest try counts
  { id: "9222_1", mobile: "9222", startedAt: start + M, stage: "opened" },
  { id: "9333_1", mobile: "9333", startedAt: start + M, booked: true, stage: "booked" },
  { id: "9444_1", mobile: "9444", startedAt: start - 10 * M, stage: "booked", booked: true }, // yesterday: ignored
];
const loc = (lat, lng, ageMs) => ({ lat, lng, updatedAt: now - ageMs });
const drivers = [
  { kyc: "Approved", online: true, fcmToken: "t", lastKnownLocation: loc(18.7440, 73.8030, 30000), createdAt: ts(start + M) },          // Chikhali, live GPS
  { kyc: "Approved", online: true, lastKnownLocation: loc(18.6460, 73.8450, 3 * 86400000) },                                            // Bhosari, location 3 days old, no token
  { kyc: "Approved", online: true },                                                                                                    // duty on, never located
  { kyc: "Approved", online: false, fcmToken: "t", lastKnownLocation: loc(18.7440, 73.8030, 1000) },                                    // off duty
  { kyc: "Approved", online: true, blacklisted: true, lastKnownLocation: loc(18.7440, 73.8030, 1000) },                                // blocked
  { kyc: "Pending", online: true, lastKnownLocation: loc(18.7440, 73.8030, 1000) },                                                     // not approved
  { kyc: "Approved", online: true, fcmToken: "t", lastKnownLocation: loc(12.97, 77.59, 1000) },                                         // Bengaluru
];
const customers = [{ createdAt: ts(start + M) }, { createdAt: ts(start - M) }, {}];

const s = buildDaySnapshot({ customers, drivers, sessions, bookings }, start, end, now);
assert.strictEqual(s.day, "2026-12-25");
assert.deepStrictEqual(s.signups, { customers: 1, drivers: 1 });
assert.strictEqual(s.tries.customers, 3);
assert.deepStrictEqual(s.tries.reached, { opened: 3, pickup: 2, vehicle: 2, drop: 2, day: 1, book_tapped: 1, booked: 1 });
assert.strictEqual(s.requests.total, 4);            // a, b, c, d (e is Admin-sent, f is yesterday)
assert.strictEqual(s.requests.adminSent, 1);
assert.strictEqual(s.requests.gotFare, 2);
assert.strictEqual(s.requests.fareWithin10Min, 1);
assert.strictEqual(s.requests.medianMinToFirstFare, 16.5);   // (3 + 30) / 2
assert.strictEqual(s.requests.driverBooked, 2);
assert.strictEqual(s.requests.autoBooked, 1);
assert.strictEqual(s.requests.completed, 1);
assert.strictEqual(s.requests.cancelledNoDriver, 1);
assert.strictEqual(s.requests.expiredNoDriver, 1);
assert.strictEqual(s.requests.stillSearching, 1);
assert.strictEqual(s.requests.noFareAtAll, 2);       // c and d
assert.strictEqual(s.requests.toldNoDriver, 1);
assert.strictEqual(s.supply.drivers, 7);
assert.strictEqual(s.supply.approved, 5);            // the blocked and the Pending driver are not approved-and-unblocked
assert.strictEqual(s.supply.dutyOn, 4);              // Chikhali, Bhosari, never-located, Bengaluru
assert.strictEqual(s.supply.dutyOnWithLocation, 3);
assert.strictEqual(s.supply.gpsLive, 4);             // Chikhali, the off-duty one, the Pending one and Bengaluru reported within 2 minutes; the blocked driver is excluded
assert.strictEqual(s.supply.noPushToken, 2);         // Bhosari + never-located
// Chikhali and Bhosari are about 12 km apart: both on-duty located drivers count in both pockets; only the Chikhali driver's location is under 24 h old. Bengaluru and the never-located driver are in no pocket.
assert.deepStrictEqual(s.supply.pockets.Chikhali, { dutyOn: 2, locationUnder24h: 1 });
assert.deepStrictEqual(s.supply.pockets.Bhosari, { dutyOn: 2, locationUnder24h: 1 });
// nothing personal is stored
assert.ok(!/9111|9222|9333|"name"|mobile/.test(JSON.stringify(s)));
console.log("funnelSnapshot ok");
