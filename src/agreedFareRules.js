// AGREED FARE (owner 2026-12-12) -- the small pure rules the screens share; the server side is functions/agreedFare.js. See docs/SYSTEM_CONTRACTS.md N87.
// "Agreed fare mode" is a switch Admin owns (settings/main.agreedFareMode, Admin -> Rates). While it is ON a customer's booking is created with fareFlow "agree" and NO fare (the app's own
// formula fare is kept in the background as `systemFare` for Admin); a booking made any other way (older app, Admin-booked, switch off) has no fareFlow and works exactly as before.
let modeOn = false;
export function applyAgreedFareMode(v) { modeOn = v === true; }
export function agreedFareModeOn() { return modeOn; }
// The "agree the fare" screen: a driver accepted, nobody entered the fare yet. It takes the place of the trip screen (customer ride screen / driver trip screen) until a fare exists.
export const agreeFareNeeded = (b) => !!b && b.fareFlow === "agree" && !b.fareAgreedAt && b.status === "Ongoing" && !!b.driverMobile;
// After the fare was entered, until loading starts: the "Fare Rs X, entered by ..." strip with the "Wrong fare" button.
export const agreedFareStripNeeded = (b) => !!b && b.fareFlow === "agree" && !!b.fareAgreedAt && b.status === "Ongoing" && !b.loadingStartedAt;
// The fare box takes digits only, at most 6 (999999 is the server's limit).
export const cleanFareInput = (v) => String(v == null ? "" : v).replace(/\D/g, "").replace(/^0+/, "").slice(0, 6);
export const isFareInputValid = (v) => { const n = Number(cleanFareInput(v)); return Number.isInteger(n) && n >= 1 && n <= 999999; };
