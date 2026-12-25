// ADMIN: "WAITING FOR A DRIVER" (owner 2026-12-25, from the review of why customers are not booking: "an owner alert when a request has no fare after 5 / 15 minutes -- phone the customer within minutes").
// PURE (no React, no Firebase): decides which requests are still waiting and how urgent each one is, from the bookings the Admin app already has live. Display only -- nothing here changes a booking.
//
// A request is "waiting" while it is `AwaitingDriver` with nobody on it (no driver, no pending driver, no fleet vehicle). Urgency:
//   fine   = younger than WAIT_WARN_MIN minutes, or it already has at least one fare (the customer can choose)
//   warn   = 5 minutes or more and NO fare yet
//   urgent = 15 minutes or more and NO fare yet
// A request an Admin sent to one driver (`adminRing`) is listed too, tagged, because it is still a customer waiting.

export const WAIT_WARN_MIN = 5;
export const WAIT_URGENT_MIN = 15;

const createdMs = (b) => (b && b.createdAt && typeof b.createdAt.toMillis === "function" ? b.createdAt.toMillis() : Number(b && b.createdAt) || 0);
const hasDriver = (b) => !!(b.driverName || b.driverMobile || b.pendingDriverName || b.fleetVehicleId);

export function isWaitingRequest(b) {
  return !!b && b.status === "AwaitingDriver" && !hasDriver(b);
}

// Returns the waiting requests, most urgent first: no-fare ones (oldest first), then the ones that already have fares (oldest first).
export function waitingRequests(bookings, now = Date.now()) {
  const rows = [];
  for (const b of bookings || []) {
    if (!isWaitingRequest(b)) continue;
    const created = createdMs(b);
    if (!created) continue; // age unknown -> cannot judge it (the 1-hour expiry also skips these)
    const ageMin = Math.max(0, (now - created) / 60000);
    const fares = Math.max(0, Number(b.bidCount) || 0);
    const noFare = fares === 0 && !b.firstBidAt;
    const level = noFare && ageMin >= WAIT_URGENT_MIN ? "urgent" : noFare && ageMin >= WAIT_WARN_MIN ? "warn" : "fine";
    rows.push({ booking: b, ageMin, fares, noFare, level, told: !!b.noDriverNoticeAt, adminRing: b.adminRing === true });
  }
  return rows.sort((a, z) => (Number(z.noFare) - Number(a.noFare)) || (z.ageMin - a.ageMin));
}

// "7 min", "1 h 5 min"
export function ageText(min) {
  const m = Math.floor(min);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

// How many need a phone call (warn or urgent) -- the number on the panel header.
export function needCallCount(rows) {
  return rows.filter((r) => r.level !== "fine").length;
}
