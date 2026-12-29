// AGREED FARE (owner 2026-12-12) -- the small pure rules the screens share; the server side is functions/agreedFare.js. See docs/SYSTEM_CONTRACTS.md N87.
// Since 2026-12-29 there is no on / off switch: every booking is an agreed-fare (bidding) booking and no formula fare exists anywhere.
// The "agree the fare" screen: a driver accepted, nobody entered the fare yet. It takes the place of the trip screen (customer ride screen / driver trip screen) until a fare exists.
export const agreeFareNeeded = (b) => !!b && b.fareFlow === "agree" && !b.fareAgreedAt && b.status === "Ongoing" && !!b.driverMobile;
// The fare box takes digits only, at most 6 (999999 is the server's limit).
export const cleanFareInput = (v) => String(v == null ? "" : v).replace(/\D/g, "").replace(/^0+/, "").slice(0, 6);
export const isFareInputValid = (v) => { const n = Number(cleanFareInput(v)); return Number.isInteger(n) && n >= 1 && n <= 999999; };
