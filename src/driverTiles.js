// ADMIN -> DRIVERS: WHO BELONGS IN WHICH TILE (owner 2026-12-26: "add a condition to every tile because it needs to be proper").
// Pure rules, no screen code, so the tiles and the checks read ONE definition.
//
//   Vehicle category : every driver who is installed OR uninstalled (blocked drivers have their own Blocked tile), filed by the weight he entered.
//   GPS              : only installed drivers who ever shared a location ("agreed to GPS"); On = a location in the last 2 minutes, Off = an older one.
//   KYC              : every installed driver, Complete or Incomplete ONLY (a driver with every document who waits for Admin's approval counts as Complete).
//   Status (duty)    : only installed drivers who shared a location AND have a complete KYC; inside that, duty On / Off.
//   No push token    : every installed OR uninstalled driver without a push token.
//
// "Agreed to allow GPS" is NOT stored anywhere on a driver record (the app keeps the permission only on the phone), so the only proof Admin can see is that the
// driver's app EVER wrote a location. A driver who denied GPS and one who never opened the app after signing up look the same: both have no location.

export const driverHasSharedLocation = (d) => !!(d && d.lastKnownLocation && d.lastKnownLocation.updatedAt);

// `bucket` is driverKycBucket(d) ("incomplete" | "pending" | "complete"): Pending approval = every document present = Complete here.
export const kycTwoWay = (bucket) => (bucket === "incomplete" ? "incomplete" : "complete");

export const driverInStatusTile = (d, bucket) => driverHasSharedLocation(d) && kycTwoWay(bucket) === "complete";
