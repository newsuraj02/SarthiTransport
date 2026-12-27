// ADMIN -> DRIVERS: WHO BELONGS IN WHICH TILE (owner 2026-12-26: "add a condition to every tile because it needs to be proper").
// Pure rules, no screen code, so the tiles and the checks read ONE definition.
//
//   Vehicle category : every driver who is installed OR uninstalled (blocked drivers have their own Blocked tile), filed by the weight he entered.
//   GPS              : only installed drivers who ever shared a location ("agreed to GPS"); On = a location in the last 2 minutes, Off = an older one.
//   KYC              : every installed driver, in the three lists Complete (Approved, every document) / Pending approval (every document, not approved yet) / Incomplete.
//   Status (duty)    : only installed drivers who shared a location AND are in the KYC "Complete" list; inside that, duty On / Off.
//   No push token    : every installed OR uninstalled driver without a push token.
//
// "Agreed to allow GPS" is NOT stored anywhere on a driver record (the app keeps the permission only on the phone), so the only proof Admin can see is that the
// driver's app EVER wrote a location. A driver who denied GPS and one who never opened the app after signing up look the same: both have no location.

export const driverHasSharedLocation = (d) => !!(d && d.lastKnownLocation && d.lastKnownLocation.updatedAt);

// `bucket` is driverKycBucket(d) ("incomplete" | "pending" | "complete"): the Status tile takes only the KYC tile's Complete list (Approved), never Pending approval.
export const driverInStatusTile = (d, bucket) => driverHasSharedLocation(d) && bucket === "complete";

// READY-FOR-LOADS FUNNEL (owner 2026-12-26: "implement 1 only" -- one funnel instead of five overlapping counts). Every installed driver walks the six steps in order; a driver who fails a step is "lost here"
// and never counted in a later step, so each number is a subset of the one before it and nothing is double-counted:
//   installed -> KYC complete (Approved, every document) -> shared a location -> duty on -> has a push token -> location live now (last 2 minutes).
// `rules` hands in the app's own rules (kycBucket = driverKycBucket, dutyBucket = driverDutyBucket, isLive = "location in the last 2 minutes"), so this file stays pure and the screen and the checks read ONE definition.
export const FUNNEL_STEPS = ["installed", "kyc", "gps", "duty", "token", "live"];
const funnelTests = (rules) => ({
  installed: () => true,
  kyc: (d) => rules.kycBucket(d) === "complete",
  gps: (d) => driverHasSharedLocation(d),
  duty: (d) => rules.dutyBucket(d) === "on",
  token: (d) => !!d.fcmToken,
  live: (d) => !!rules.isLive(d),
});
// THE TICK ON EVERY DRIVER ROW (owner 2026-12-27: "add a tick to every driver whose phone rings in the drivers list"): a driver "whose phone rings" = he passes the first FIVE funnel steps (KYC complete, shared a
// location, duty on, has a push token). One definition with the funnel, so a ticked row is always counted in the funnel tile's big number. It is a ceiling for any one load, not a promise (a driver on a trip, in
// another category or outside the radius of a particular booking is not rung for that booking).
export const driverIsRingReady = (d, rules) => { if (!d) return false; const t = funnelTests(rules); return FUNNEL_STEPS.slice(0, 5).every((k) => t[k](d)); };
export const driverReachFunnel = (installed, rules) => {
  const tests = funnelTests(rules);
  let pool = installed || [];
  return FUNNEL_STEPS.map((key) => {
    const pass = pool.filter(tests[key]);
    const lost = pool.filter((d) => !tests[key](d));
    pool = pass;
    return { key, pass, lost };
  });
};
