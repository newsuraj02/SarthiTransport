// DAILY FUNNEL SNAPSHOT (owner 2026-12-25, "do the needful" on the review of why customers are not booking: "start measuring today").
//
// One COUNT-ONLY record per India day in `funnelDaily/{YYYY-MM-DD}`, written by the scheduled function `funnelDailySnapshot` at 23:55 IST: how many people signed up, how far the customers got on the
// booking screens, what became of the requests made that day (got a fare? how fast? booked? completed? nobody?), and how many drivers could actually be reached (overall and around the MIDC pockets).
// No names, no mobile numbers, no addresses are stored -- only numbers. Nothing here changes any rule: it only reads.
//
// WHY: until 2026-12-25 the app could not answer "where do customers stop?" -- the history of earlier months was gone (an unmatched request used to be deleted after an hour). This record cannot be lost
// that way: no ride, and now no count, is ever deleted.
//
// This file is PURE (no Firebase) so it is tested without Firebase: scripts/serverTests/funnelSnapshot.cjs.

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 86400000;
const STAGES = ["opened", "pickup", "vehicle", "drop", "day", "book_tapped", "booked"]; // same order as src/customerFlow.js FLOW_STAGES (checked by an invariant)
const GPS_LIVE_MS = 2 * 60 * 1000;      // same window as the Admin "GPS On" (gpsStatus)
const FRESH_LOCATION_MS = 24 * 60 * 60 * 1000;
const POCKET_RADIUS_KM = 25;             // the Current-booking radius (RING_RADIUS_KM.current)
const FAST_FARE_MS = 10 * 60 * 1000;     // "first fare within 10 minutes" -- the number the review asked to judge by

// Approximate centres (within about 2 km; the radius is 25 km, so that does not matter) of the pockets the ads run in.
const POCKETS = [
  { name: "Chikhali", lat: 18.7440, lng: 73.8030 }, { name: "Kudalwadi", lat: 18.7120, lng: 73.8120 }, { name: "Talawade", lat: 18.6930, lng: 73.8190 },
  { name: "Bhosari", lat: 18.6460, lng: 73.8450 }, { name: "Chakan MIDC", lat: 18.7600, lng: 73.8600 },
];

const tsMs = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : v && typeof v.seconds === "number" ? v.seconds * 1000 : Number(v) || 0);

function kmBetween(lat1, lng1, lat2, lng2) {
  const R = 6371, toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// The India day that contains `ms`: { day: "YYYY-MM-DD", start, end } (start inclusive, end exclusive, both in epoch ms).
function istDayRange(ms) {
  const local = ms + IST_OFFSET_MS;
  const startLocal = Math.floor(local / DAY_MS) * DAY_MS;
  return { day: new Date(startLocal).toISOString().slice(0, 10), start: startLocal - IST_OFFSET_MS, end: startLocal - IST_OFFSET_MS + DAY_MS };
}

function median(nums) {
  if (!nums.length) return null;
  const a = [...nums].sort((x, y) => x - y), m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

const rankOf = (s) => (s && (s.booked || s.stage === "booked") ? STAGES.length - 1 : Math.max(0, STAGES.indexOf(s && s.stage)));
const gotFare = (b) => !!b.firstBidAt || Number(b.bidCount) > 0 || b.fareSource === "bid" || b.autoBooked === true;
const assigned = (b) => !!(b.driverMobile || b.driverName || b.fleetVehicleId);

// customers / drivers / sessions / bookings = plain objects (already read from Firestore); the window is [start, end).
function buildDaySnapshot({ customers = [], drivers = [], sessions = [], bookings = [] }, start, end, now = Date.now()) {
  const inDay = (ms) => ms >= start && ms < end;
  const range = istDayRange(start);

  // Customers: how far each one got today (the furthest stage of any try that started today).
  const best = new Map();
  for (const s of sessions) {
    if (!inDay(tsMs(s.startedAt))) continue;
    const m = String(s.mobile || String(s.id || "").split("_")[0] || "");
    if (!m) continue;
    best.set(m, Math.max(best.get(m) || 0, rankOf(s)));
  }
  const reached = {};
  STAGES.forEach((name, i) => { reached[name] = [...best.values()].filter((r) => r >= i).length; });

  // Requests made today by customers (an Admin-sent / Admin-booked one is not customer demand: counted apart).
  const todays = bookings.filter((b) => inDay(tsMs(b.createdAt)));
  const reqs = todays.filter((b) => !b.adminBooked && !b.adminRing);
  const firstFareMin = reqs.filter((b) => b.firstBidAt && tsMs(b.createdAt)).map((b) => Math.max(0, (Number(b.firstBidAt) - tsMs(b.createdAt)) / 60000));
  const med = median(firstFareMin);
  const requests = {
    total: reqs.length,
    gotFare: reqs.filter(gotFare).length,
    fareWithin10Min: reqs.filter((b) => b.firstBidAt && tsMs(b.createdAt) && Number(b.firstBidAt) - tsMs(b.createdAt) <= FAST_FARE_MS).length,
    medianMinToFirstFare: med == null ? null : Math.round(med * 10) / 10,
    driverBooked: reqs.filter(assigned).length,
    autoBooked: reqs.filter((b) => b.autoBooked === true).length,
    completed: reqs.filter((b) => b.status === "Completed").length,
    cancelledAfterDriver: reqs.filter((b) => b.status === "Cancelled" && assigned(b)).length,
    cancelledNoDriver: reqs.filter((b) => b.status === "Cancelled" && !assigned(b)).length,
    expiredNoDriver: reqs.filter((b) => b.status === "Cancelled" && b.cancelReason === "expired_no_driver").length,
    stillSearching: reqs.filter((b) => b.status === "AwaitingDriver" && !assigned(b)).length,
    noFareAtAll: reqs.filter((b) => !gotFare(b) && !assigned(b)).length,
    toldNoDriver: reqs.filter((b) => !!b.noDriverNoticeAt).length,
    adminSent: todays.length - reqs.length,
  };

  // Drivers who could be reached NOW (the state at snapshot time, not at the time of each request).
  const live = drivers.filter((d) => !d.blacklisted);
  const approved = live.filter((d) => d.kyc === "Approved");
  const dutyOn = approved.filter((d) => d.online);
  const locOf = (d) => (d.lastKnownLocation && d.lastKnownLocation.lat != null && d.lastKnownLocation.lng != null ? d.lastKnownLocation : null);
  const pockets = {};
  for (const p of POCKETS) {
    const near = dutyOn.filter((d) => { const l = locOf(d); return l && kmBetween(p.lat, p.lng, l.lat, l.lng) <= POCKET_RADIUS_KM; });
    pockets[p.name] = { dutyOn: near.length, locationUnder24h: near.filter((d) => now - Number(locOf(d).updatedAt || 0) < FRESH_LOCATION_MS).length };
  }
  const supply = {
    drivers: drivers.length,
    approved: approved.length,
    dutyOn: dutyOn.length,
    dutyOnWithLocation: dutyOn.filter((d) => locOf(d)).length,
    gpsLive: live.filter((d) => locOf(d) && now - Number(locOf(d).updatedAt || 0) < GPS_LIVE_MS).length,
    noPushToken: approved.filter((d) => !d.fcmToken).length,
    pockets,
  };

  return {
    day: range.day,
    builtAt: now,
    signups: { customers: customers.filter((c) => inDay(tsMs(c.createdAt))).length, drivers: drivers.filter((d) => inDay(tsMs(d.createdAt))).length },
    tries: { customers: best.size, reached },
    requests,
    supply,
  };
}

module.exports = { buildDaySnapshot, istDayRange, median, POCKETS, STAGES, POCKET_RADIUS_KM, FAST_FARE_MS };
