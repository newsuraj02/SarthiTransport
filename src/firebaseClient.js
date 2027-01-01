import { initializeApp } from "firebase/app";
import { initializeFirestore, persistentLocalCache } from "firebase/firestore";
import { getAuth, setPersistence, indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence } from "firebase/auth";
import { getStorage } from "firebase/storage";
import { getMessaging, getToken, onMessage, isSupported } from "firebase/messaging";
import { getFunctions, httpsCallable } from "firebase/functions";
import { Capacitor, registerPlugin } from "@capacitor/core";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const hasConfig = !!(firebaseConfig.apiKey && firebaseConfig.projectId);

// True only inside the installed native app (Capacitor's Android WebView
// wrapper — see capacitor.config.ts) — false for every plain browser tab,
// including one opened from inside that same WebView via an external
// link. Evaluated once at module load: Capacitor's platform detection
// itself is synchronous (based on whether window.Capacitor was injected
// by the native runtime before any page JS ran), so this never needs to
// be awaited. Exported so App.jsx's push-notification hook and its
// native-settings-bridge link (see isRunningInOwnTwa there) can branch on
// it without importing @capacitor/core a second time.
export const isNativeApp = Capacitor.isNativePlatform();

// A customer / driver is a normal Firebase account under a synthetic, never-shown "email" built from their mobile number (`<mobile>@customer|driver.apnatransport.local`;
// Firestore / Storage rules and the Cloud Functions read it as the owner of that number). Namespaced by role so one number can still be matched to the right role. Since
// 2026-11-24 there is NO PIN: the person proves the number with an SMS OTP and the server signs them in (src/phoneOtp.js `signInAfterOtp`, callable `otpSignIn`); the account's
// password is random and never used. The email shape is mirrored in functions/index.js as pinAuthEmail -- keep both in sync if it ever changes.

// Three separate named Firebase Apps (not one shared default app) so a
// customer session, a driver session, and an admin session can each hold
// their own real, phone/email-verified Firebase Auth sign-in at the same
// time on one device/browser.
//
// IMPORTANT: Firestore/Storage security rules only see `request.auth` as
// non-null when the request is issued through the SAME app instance whose
// Auth the user actually signed into — an Auth session on one named app
// does NOT carry over to a Firestore/Storage client built on a different
// (or default) app. So each of these three apps needs its own Firestore +
// Storage client too, not one shared instance built on some separate,
// never-signed-into app (that was a real bug: every read/write silently
// looked unauthenticated to security rules, regardless of who was really
// logged in, once rules started requiring real auth).
const customerApp = hasConfig ? initializeApp(firebaseConfig, "customerAuth") : null;
const driverApp = hasConfig ? initializeApp(firebaseConfig, "driverAuth") : null;
const adminApp = hasConfig ? initializeApp(firebaseConfig, "adminAuth") : null;

// A FOURTH app, used only to prove ownership of a mobile number with a real SMS OTP at sign-up / login (owner 2026-11-23, src/phoneOtp.js). It is separate on purpose: its phone
// sign-in never touches the customer / driver / admin sessions, and it is kept in memory only, so an OTP session that is abandoned half-way can never log anybody in.
const otpApp = hasConfig ? initializeApp(firebaseConfig, "otpAuth") : null;

export const customerFirebaseAuth = customerApp ? getAuth(customerApp) : null;
export const driverFirebaseAuth = driverApp ? getAuth(driverApp) : null;
export const adminFirebaseAuth = adminApp ? getAuth(adminApp) : null;
export const otpFirebaseAuth = otpApp ? getAuth(otpApp) : null;
if (otpFirebaseAuth) setPersistence(otpFirebaseAuth, inMemoryPersistence).catch((e) => console.error("[otp auth persistence]", e));

// Without this, Auth's own persistence auto-detection has been seen to
// silently settle on a non-durable mode (session-only or in-memory) in some
// browser/WebView contexts — easy to miss during testing since a session
// still looks fine right up until the tab/app actually reloads, at which
// point it's just gone and the login screen appears again with no error
// anywhere. Forcing indexedDBLocalPersistence explicitly (falling back to
// browserLocalPersistence, e.g. Safari private mode or IndexedDB genuinely
// unavailable) makes every one of the three role sessions survive a
// refresh/relaunch the same way customerAuth/driverAuth/adminAuth's own
// admin==true custom claim already assumes it will.
[customerFirebaseAuth, driverFirebaseAuth, adminFirebaseAuth].forEach((auth) => {
  if (!auth) return;
  setPersistence(auth, indexedDBLocalPersistence).catch(() =>
    setPersistence(auth, browserLocalPersistence).catch((e) => console.error("[auth persistence]", e))
  );
});

// autoDetectLongPolling: Firestore's default streaming transport
// (WebChannel) can get stuck behind restrictive corporate/mobile proxies
// that don't like long-lived connections. Auto-detecting and falling back
// to HTTP long-polling makes the realtime sync far more reliable on the
// kind of varied networks pilot testers will actually be on.
//
// localCache/persistentLocalCache: caches every read in IndexedDB, so a
// dropped or slow connection shows the last-known data (bookings, wallet
// balance, KYC status, etc.) instead of a blank/stuck screen, and queued
// writes sync automatically the moment connectivity returns instead of
// silently failing. No tab manager specified — defaults to single-tab
// persistence, which is the safe choice here since customer/driver/admin
// each have their own separately-persisted Firestore instance already
// (see the three-named-apps note above); no need to coordinate multiple
// browser tabs sharing one cache.
const firestoreOpts = { experimentalAutoDetectLongPolling: true, localCache: persistentLocalCache() };
const dbByRole = {
  customer: customerApp ? initializeFirestore(customerApp, firestoreOpts) : null,
  driver: driverApp ? initializeFirestore(driverApp, firestoreOpts) : null,
  admin: adminApp ? initializeFirestore(adminApp, firestoreOpts) : null,
};
// Profile/KYC/vehicle photos upload here instead of living inline in
// Firestore documents — keeps every realtime listener (driver lists,
// bookings) small regardless of how many photos testers upload.
const storageByRole = {
  customer: customerApp ? getStorage(customerApp) : null,
  driver: driverApp ? getStorage(driverApp) : null,
  admin: adminApp ? getStorage(adminApp) : null,
};

// Which role's Firestore/Storage client every read/write should go through
// right now — kept in sync with the root App's `role` state. Defaults to
// "customer" before any role is chosen; harmless, since the only reads
// that happen pre-login (vehicleTypes, materials, settings) are public
// regardless of which of the three (equally unauthenticated, at that
// point) clients asks.
let activeRole = "customer";
export function setActiveRole(role) {
  activeRole = (role === "driver" || role === "admin") ? role : "customer";
}
export function getDb() {
  return dbByRole[activeRole];
}
export function getActiveStorage() {
  return storageByRole[activeRole];
}

// Same per-role-app reasoning as Firestore/Storage above: the callable
// function reads the caller's phone number off request.auth, which only
// carries over when the call goes through the same app instance the user
// actually signed into.
const functionsByRole = {
  // Must match the region the functions are actually deployed to (see
  // functions/index.js) -- getFunctions() defaults to us-central1 otherwise,
  // and the client would silently call a region with nothing deployed there.
  customer: customerApp ? getFunctions(customerApp, "asia-south1") : null,
  driver: driverApp ? getFunctions(driverApp, "asia-south1") : null,
  admin: adminApp ? getFunctions(adminApp, "asia-south1") : null,
};
// Callables made by the OTP-verified (phone) session of the fourth app -- see src/phoneOtp.js.
export const otpFunctions = otpApp ? getFunctions(otpApp, "asia-south1") : null;

// Address language (owner 2026-10-31): Pickup/Drop addresses come from these three callables (functions/index.js:
// getAddress / searchPlaces / getPlace), always in the app's selected language with English words transliterated into the
// script. Each resolves with the data, or null on ANY failure (not deployed yet, no MAPS_KEY secret, offline, signed out)
// -- callers then fall back to the old in-browser Google lookup. After a failure the server is skipped for 30 s so a missing
// deployment costs one slow attempt, not one per keystroke.
let geoDownUntil = 0;
async function callGeo(name, payload) {
  const functions = functionsByRole[activeRole];
  if (!functions || Date.now() < geoDownUntil) return null;
  try {
    const result = await httpsCallable(functions, name)(payload);
    return result.data;
  } catch (e) {
    if (e?.code !== "functions/invalid-argument") geoDownUntil = Date.now() + 30000;
    console.warn(`[geo] ${name} unavailable -- using the in-browser lookup`, e?.code || e);
    return null;
  }
}
// WARM-UP (owner 2026-12-31, "Pickup felt slower ... switching to the vehicle list is slow"): each address callable is its own Cloud Function, so the first tap after a quiet spell waits for
// a COLD START (about 1-4 s) before Google is even asked -- getPlace (the tap on a suggestion) and getAddress (Use current location) were the cold ones, because only searchPlaces is
// called while typing. This sends one empty, harmless request to each (they refuse it at once: "invalid-argument" / no results -- no Google call, no cost beyond the invocation) so the
// instances are already running when the customer taps. At most once every 4 minutes; never throws; silent when the server is down.
let geoWarmedAt = 0;
export function warmGeoFunctions() {
  if (Date.now() - geoWarmedAt < 240000) return;
  geoWarmedAt = Date.now();
  ["searchPlaces", "getPlace", "getAddress"].forEach((n) => { callGeo(n, {}).catch(() => {}); });
}
export const geoSearchPlaces = (payload) => callGeo("searchPlaces", payload);
export const geoGetPlace = (payload) => callGeo("getPlace", payload);
export const geoGetAddress = (payload) => callGeo("getAddress", payload);

// Logs an in-app announcement (see functions/index.js: sendAdminNotification)
// for one driver/customer (target = their mobile/doc id), a specific list
// of them (target = an array of mobiles, e.g. Admin's KYC desk "Send to
// all incomplete" button), or every driver/customer (target = "all" or
// omitted), depending on audience ("driver", the default, or "customer").
// Always logged in-app; speak = true (owner request, 2026-10-25) ALSO sends
// an FCM data push that gets spoken aloud on the recipient's device via
// TextToSpeech, even app-closed/killed -- see AdminBroadcastSpeakService.java
// and the "admin_broadcast" message type in AppFirebaseMessagingService.java.
// Always resolves (never throws) with { ok, reason? }.
export async function sendAdminNotification(target, message, audience = "driver", speak = false, imageData = null) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const call = httpsCallable(functions, "sendAdminNotification");
    const result = await call(imageData ? { target, message, audience, speak, imageData } : { target, message, audience, speak });
    return result.data;
  } catch (e) {
    console.error("[adminNotify] callable failed", e);
    return { ok: false, reason: "error" };
  }
}

// ADMIN TEST RING (owner 2026-12-29; functions/index.js: adminTestRing): rings ONE driver (opts.mobile) or EVERY driver with a push token
// (opts.all + opts.confirmAll, at night also opts.allowNight) with the test ring (never a real load). Never throws: { ok, sent?, failed?, skipped?, reason?, message? }.
export async function adminTestRing(opts) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured", message: "Not connected." };
  try {
    const call = httpsCallable(functions, "adminTestRing");
    const result = await call(opts || {});
    return result.data;
  } catch (e) {
    console.error("[adminTestRing] callable failed", e);
    return { ok: false, reason: "error", message: e?.code === "functions/not-found" ? "The server part is not deployed yet (firebase deploy --only functions)." : "Could not send -- try again." };
  }
}

// ADMIN RING TO CUSTOMERS (owner 2026-12-31; functions/index.js: adminRingCustomer): a loud TRAY notification (sound + vibration) to ONE customer (opts.mobile) or EVERY
// customer with a push token (opts.all + opts.confirmAll, at night also opts.allowNight); opts.message is required. Never throws: { ok, sent?, failed?, skipped?, reason?, message? }.
export async function adminRingCustomer(opts) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured", message: "Not connected." };
  try {
    const call = httpsCallable(functions, "adminRingCustomer");
    const result = await call(opts || {});
    return result.data;
  } catch (e) {
    console.error("[adminRingCustomer] callable failed", e);
    return { ok: false, reason: "error", message: e?.code === "functions/not-found" ? "The server part is not deployed yet (firebase deploy --only functions)." : "Could not send -- try again." };
  }
}

// ADMIN RINGS ONE DRIVER (owner 2026-11-27; functions/index.js: adminRingDriver). Creates an OPEN request and rings only that driver's phone.
// Never throws: { ok, bookingId?, rung?, appOpen?, reason?, message? }.
export async function adminRingDriver(data) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const call = httpsCallable(functions, "adminRingDriver");
    const result = await call(data);
    return result.data;
  } catch (e) {
    console.error("[adminRingDriver] callable failed", e);
    return { ok: false, reason: String(e?.code || "error").replace("functions/", ""), message: String(e?.message || "").slice(0, 220) };
  }
}

// ADMIN SWITCH ROLE (owner 2026-11-19; functions/index.js: adminSwitchRole, decisions in functions/roleSwitch.js): moves a number between Driver and Customer. Never throws:
// { ok, to?, reason?, issues? } -- reason "driver-not-settled" / "customer-has-booking" / "has-both-roles" / "not-found" / "error"; `issues` lists what a Driver still has to settle.
export async function adminSwitchRole(mobile, to) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const call = httpsCallable(functions, "adminSwitchRole");
    const result = await call({ mobile, to });
    return result.data;
  } catch (e) {
    console.error("[adminSwitchRole] callable failed", e);
    return { ok: false, reason: "error", message: String(e?.message || "").slice(0, 200) };
  }
}

// ADMIN DELETE ACCOUNT (owner 2026-11-22: "once deleted, delete it from the system (even in firebase backend)"; functions/index.js: adminDeleteAccount): removes the login, the
// profile and the activity of a customer / driver for real. Never throws: { ok, removed?, reason? } -- reason "trip-running" / "not-found" / "not-admin" or a short error code.
export async function adminDeleteAccount(mobile, role, force = false) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const call = httpsCallable(functions, "adminDeleteAccount");
    const result = await call({ mobile, role, ...(force ? { force: true } : {}) });
    return result.data;
  } catch (e) {
    console.error("[adminDeleteAccount] callable failed", e);
    return { ok: false, reason: "error", message: String(e?.message || "").slice(0, 200) };
  }
}

// DELETE ALL RIDES (owner 2026-12-27; functions/index.js adminDeleteAllRides, logic in functions/rideDelete.js): Admin only, needs the typed words. Never throws: { ok, deleted?, reason?, code?, message? }.
export async function adminDeleteAllRides(confirm) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const call = httpsCallable(functions, "adminDeleteAllRides");
    const result = await call({ confirm });
    return result.data;
  } catch (e) {
    console.error("[adminDeleteAllRides] callable failed", e);
    return { ok: false, reason: "error", code: String(e?.code || ""), message: String(e?.message || "").slice(0, 200) };
  }
}

// "Add new vehicle" in My Profile (owner 2026-11-09): asks the server to turn this driver into a fleet owner (functions/index.js: convertDriverToFleetOwner). Never throws:
// { ok, already?, vehicleId?, reason? } -- reason is "trip-running" / "no-vehicle" / "blocked" / "no-profile" or a short error code.
export async function convertToFleetOwner() {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const call = httpsCallable(functions, "convertDriverToFleetOwner");
    const result = await call({});
    return result.data;
  } catch (e) {
    console.error("[convertToFleetOwner] failed", e);
    return { ok: false, reason: String(e?.code || "error").replace("functions/", "") };
  }
}

// Checks a KYC photo actually shows what its tile claims before it's
// uploaded (see functions/index.js: classifyKycPhoto and DriverKyc's
// startPhotoUpload) -- docType is "drivingLicense" (rejects a
// blank/unrelated photo). imageBase64
// is the already-resized photo (no data: prefix), mimeType e.g.
// "image/jpeg". Always resolves (never throws) with { ok, isMatch?,
// reason? } -- ok:false (not_configured/error) means the check couldn't
// run at all, which callers should treat as "skip it, upload normally"
// rather than blocking KYC over an unrelated outage.
export async function classifyKycPhoto(imageBase64, mimeType, docType) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const call = httpsCallable(functions, "classifyKycPhoto");
    const result = await call({ imageBase64, mimeType, docType });
    return result.data;
  } catch (e) {
    console.error("[classifyKycPhoto] callable failed", e);
    return { ok: false, reason: "error" };
  }
}

// Pays a referring driver's ₹200 once the driver they referred completes a
// real trip (see functions/index.js: creditDriverReferral). Called by the
// referred driver's own session right after their own completeBooking
// (App.jsx) — the function derives which driver is claiming the referral
// from this session's own auth token, not any argument passed here.
// Always resolves (never throws) with { ok, reason? } — every reason
// (not_configured/not_found/not_eligible/no_completed_trip/error) just
// means "no payout happened this time," nothing for the caller to surface
// to the driver.
export async function creditDriverReferral() {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const call = httpsCallable(functions, "creditDriverReferral");
    const result = await call({});
    return result.data;
  } catch (e) {
    console.error("[creditDriverReferral] callable failed", e);
    return { ok: false, reason: "error" };
  }
}

// Driver's "टेस्ट घंटी" (see LoadBellButton in App.jsx): asks the server to
// send THIS driver's own phone a real ring push after delaySec, so the
// driver can lock the phone / close the app and hear the real thing.
// Resolves { ok, reason? } and never throws.
export async function sendTestRing(delaySec = 10) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const call = httpsCallable(functions, "sendTestRing");
    const result = await call({ delaySec });
    return result.data;
  } catch (e) {
    console.error("[sendTestRing] callable failed", e);
    return { ok: false, reason: e?.code === "functions/resource-exhausted" ? "too_soon" : "error" };
  }
}

// Verifies a driver's typed-in pickup OTP guess against the real value
// server-side (see functions/index.js: verifyPickupOtp) without the real
// value ever reaching this client at all — see DriverOtpEntry (App.jsx)
// and otp-readable-by-any-driver in BUG_TRACKER_SEED for why this can no
// longer just compare against a value already sitting in local state.
// Resolves { valid: false } (never throws) on any failure — a network
// blip or a genuine wrong guess look the same to the caller either way.
export async function verifyPickupOtp(bookingId, otp) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { valid: false };
  try {
    const call = httpsCallable(functions, "verifyPickupOtp");
    const result = await call({ bookingId, otp });
    return result.data;
  } catch (e) {
    console.error("[verifyPickupOtp] callable failed", e);
    return { valid: false };
  }
}

// AGREED FARE (owner 2026-12-12, functions/agreedFare.js): the customer or the driver enters the fare agreed on the call; the first entry wins and opens the OTP step. Resolves { ok, fare, by }
// or { ok: false, reason } -- never throws. reportWrongFare stamps a dispute for Admin.
export async function setAgreedFareCall(bookingId, fare) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try { return (await httpsCallable(functions, "setAgreedFare")({ bookingId, fare })).data; }
  catch (e) { console.error("[setAgreedFare] callable failed", e); return { ok: false, reason: "error" }; }
}
// BIDDING (owner 2026-12-15): a driver sends / changes / withdraws his fare for a bidding load, the customer picks one bid (the server assigns the driver and fixes the fare). Never throw: { ok:false, reason }.
export async function submitBidCall(bookingId, fare, fleetVehicleId = null) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try { return (await httpsCallable(functions, "submitBid")({ bookingId, fare, ...(fleetVehicleId ? { fleetVehicleId } : {}) })).data; }
  catch (e) { console.error("[submitBid] callable failed", e); return { ok: false, reason: "error" }; }
}
export async function withdrawBidCall(bookingId) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try { return (await httpsCallable(functions, "withdrawBid")({ bookingId })).data; }
  catch (e) { console.error("[withdrawBid] callable failed", e); return { ok: false, reason: "error" }; }
}
// AUTO-BOOK (owner 2026-12-17): the customer's open app asks the server to book the best fare the moment the 2-minute clock (from the first fare) is up; the server re-checks the clock itself.
export async function autoBookNowCall(bookingId) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try { return (await httpsCallable(functions, "autoBookNow")({ bookingId })).data; }
  catch (e) { console.error("[autoBookNow] callable failed", e); return { ok: false, reason: "error" }; }
}
export async function acceptBidCall(bookingId, driverMobile) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try { return (await httpsCallable(functions, "acceptBid")({ bookingId, driverMobile })).data; }
  catch (e) { console.error("[acceptBid] callable failed", e); return { ok: false, reason: "error" }; }
}
// ADMIN PICKS A BID (owner 2026-12-16): Admin-only, ONLY on a request Admin itself sent from Book for a customer (the server refuses a customer's own booking). Never throws: { ok, fare?, reason? }.
export async function adminAcceptBidCall(bookingId, driverMobile) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try { return (await httpsCallable(functions, "adminAcceptBid")({ bookingId, driverMobile })).data; }
  catch (e) { console.error("[adminAcceptBid] callable failed", e); return { ok: false, reason: "error" }; }
}
// CALL FIRST (owner 2026-12-13): tells the server that this person tapped Call on the agreed-fare screen, which unlocks the fare box on both phones. Best effort: never throws.
export async function markFareCallCall(bookingId) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try { return (await httpsCallable(functions, "markFareCall")({ bookingId })).data; }
  catch (e) { console.warn("[markFareCall] callable failed", e?.code || e); return { ok: false, reason: "error" }; }
}
// In-app helper (owner 2026-11-24): asks the askHelper callable. Resolves { ok, text, answered, logId } or { ok: false, reason } -- reason "limit" (daily cap), "not_configured", "api_error", "error", "signed_out";
// never throws. rateHelperAnswer saves a thumbs up / down on an answer (best effort).
export async function askHelperCall({ role, lang, question, history }) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "signed_out" };
  try {
    const result = await httpsCallable(functions, "askHelper")({ role, lang, question, history });
    return result.data;
  } catch (e) {
    console.warn("[helper] askHelper failed", e?.code || e);
    return { ok: false, reason: e?.code === "functions/unauthenticated" ? "signed_out" : "error" };
  }
}
// Spoken version of one of the helper's answers (owner 2026-11-24): resolves { ok, audio (base64 MP3), mime } or { ok: false }; never throws. The app falls back to the phone's own voice on { ok: false }.
export async function speakHelperCall(logId) {
  const functions = functionsByRole[activeRole];
  if (!functions || !logId) return { ok: false };
  try { return (await httpsCallable(functions, "speakHelperAnswer")({ logId })).data; } catch (e) { console.warn("[helper] speech failed", e?.code || e); return { ok: false }; }
}
export async function rateHelperCall(logId, helpful) {
  const functions = functionsByRole[activeRole];
  if (!functions || !logId) return;
  try { await httpsCallable(functions, "rateHelperAnswer")({ logId, helpful }); } catch (e) { console.warn("[helper] rating failed", e?.code || e); }
}

// Fleet owner accepted a booking and picked a vehicle (owner 2026-11-08): the server makes the driver's trip link and returns { link, sent } (sent is always false since
// MSG91 was removed 2026-11-25, so the owner's app shows the one-tap WhatsApp button). Never throws -- { link: null, sent: false } on any failure (the owner's app still offers the one-tap WhatsApp button).
export async function dispatchFleetTrip(bookingId) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { link: null, sent: false };
  try {
    const call = httpsCallable(functions, "dispatchFleetTrip");
    const result = await call({ bookingId });
    return result.data || { link: null, sent: false };
  } catch (e) {
    console.error("[dispatchFleetTrip] callable failed", e);
    return { link: null, sent: false };
  }
}

// FLEET FLOW, FEWER TAPS (owner 2026-12-12): the trip link is asked for ONCE per trip, right when the owner's vehicle is claimed, so the green "Send on WhatsApp" button on the
// fare screen is ready the moment that screen opens. The same promise is reused by the button (no second call); a failed / empty answer is not cached, so the next screen retries.
const fleetLinkPromises = new Map();
export function prefetchFleetLink(bookingId) {
  if (!bookingId) return Promise.resolve(null);
  if (!fleetLinkPromises.has(bookingId)) {
    fleetLinkPromises.set(bookingId, dispatchFleetTrip(bookingId).then((r) => { const link = (r && r.link) || null; if (!link) fleetLinkPromises.delete(bookingId); return link; }));
  }
  return fleetLinkPromises.get(bookingId);
}

// Mints a Firebase custom token (see functions/index.js:
// mintLocationServiceToken) for LocationTrackerService's own native
// signInWithCustomToken() session — the foreground service writes to
// Firestore from Java, outside the WebView, so it can't reuse this JS SDK's
// session. Called once, right before starting the service (see
// DriverHome's tracking-plugin effect in App.jsx). Resolves { token: null }
// (never throws) on any failure.
export async function mintLocationServiceToken() {
  const functions = functionsByRole[activeRole];
  if (!functions) return { token: null, error: "no-functions-instance" };
  try {
    const call = httpsCallable(functions, "mintLocationServiceToken");
    const result = await call({});
    return result.data;
  } catch (e) {
    console.error("[mintLocationServiceToken] callable failed", e);
    // e.code (e.g. "functions/unauthenticated", "functions/permission-denied",
    // "functions/internal") is the one thing that actually tells DriverHome's
    // on-screen tracker debug readout WHY this failed, instead of every
    // failure looking identical from the caller's side.
    return { token: null, error: e?.code || e?.message || String(e) };
  }
}

// Runs a Change Log entry's "Resolve" click server-side (see
// functions/index.js: resolveChangeLogEntry and AdminBugTracker in
// App.jsx) instead of the browser flipping status itself — the function
// marks the entry "resolving" immediately (visible to every admin session
// via the live bugs subscription, not just this tab), runs any real
// registered data remedy for it, then asks Claude to verify/report and
// settles the entry on "fixed" or back to "open" with a note either way.
// Always resolves (never throws) with { ok, resolved?, note?, reason? } —
// reason "not_configured" means ANTHROPIC_API_KEY hasn't been set on the
// backend yet.
export async function resolveChangeLogEntry(bugId) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const call = httpsCallable(functions, "resolveChangeLogEntry");
    const result = await call({ bugId });
    return result.data;
  } catch (e) {
    console.error("[resolveChangeLogEntry] callable failed", e);
    return { ok: false, reason: "error" };
  }
}

// Admin only (see functions/index.js createCsvDownloadLink): turns a CSV into a
// 10-minute https download link that works from the Android app too. Always
// resolves with { ok, url? }.
export async function createCsvDownloadLink(csv, fileName) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const call = httpsCallable(functions, "createCsvDownloadLink");
    const result = await call({ csv, fileName });
    return result.data;
  } catch (e) {
    console.error("[createCsvDownloadLink] callable failed", e);
    return { ok: false, reason: "error" };
  }
}

// Admin's "Run scan now" (Live Dashboard scan tile): runs the same morning/evening scan on demand (functions/index.js runHealthCheckNow).
export async function runHealthCheckNow() {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const call = httpsCallable(functions, "runHealthCheckNow");
    const result = await call({});
    return result.data;
  } catch (e) {
    console.error("[runHealthCheckNow] callable failed", e);
    return { ok: false, reason: "error" };
  }
}

// Does this mobile already have a PIN account for this role? Sign-up asks
// before collecting anything else (see functions/index.js
// checkMobileRegistered). Works signed-out. Always resolves with
// { ok, exists? } -- on any failure ok is false and the caller carries on,
// since account creation itself still refuses a duplicate.
export async function checkMobileRegistered(role, mobile) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const call = httpsCallable(functions, "checkMobileRegistered");
    const result = await call({ role, mobile });
    return result.data;
  } catch (e) {
    console.error("[checkMobileRegistered] callable failed", e);
    return { ok: false, reason: "error" };
  }
}

// Re-added for the driver "new load posted" alert only — see
// functions/index.js's onNewLoadPosted/sendLoadAlert. Every other push
// type stays removed; this is the one carve-out. Push notifications don't
// touch Firestore/Storage security rules, so the messaging instance can
// live on any one app — reuses the customer app rather than creating a
// fourth.
let messagingInstance = null;
async function getMessagingIfSupported() {
  if (!hasConfig) return null;
  if (messagingInstance) return messagingInstance;
  try {
    if (!(await isSupported())) return null;
    messagingInstance = getMessaging(customerApp);
    return messagingInstance;
  } catch (e) {
    console.error("[messaging] unsupported", e);
    return null;
  }
}

// ---- Native (Capacitor Android) push, alongside the web-Push-API flow
// below ----
//
// Inside the installed app, FCM registration goes through the OS/Play
// Services directly rather than the browser's Web Push + VAPID +
// service-worker path (getToken/onMessage below) — that's still exactly
// what a plain browser tab uses, untouched. Both ultimately hand back a
// plain FCM device token that functions/index.js's sendLoadAlert/
// sendDirectRequestAlert already send to via admin.messaging().send({
// token, ... }), same Firebase project, same send call either way, so no
// backend changes were needed for any of this.
//
// Real-device finding (2026-10-13): @capacitor/push-notifications'
// checkPermissions()/requestPermissions()/register() all hung forever on
// at least one test device -- confirmed NOT its own logic (read the
// actual source in node_modules, it's plain synchronous/
// immediately-resolving code, no path that could hang) and NOT a broken
// Capacitor bridge generally (a different plugin, CapacitorApp, resolved
// instantly on the same device, and a full uninstall+reinstall changed
// nothing). That left the official plugin's own load()/bridge-
// registration never completing on that device, for reasons invisible
// without native-side logs this investigation had no way to get (no adb/
// chrome://inspect access on the available test setup). Routed through
// NativePushPlugin instead (see
// android/app/.../NativePushPlugin.java) — a small custom plugin
// re-implementing only the two things that were actually blocked
// (permission check/request, token fetch), registered the exact same
// proven-reliable way (registerPlugin() in MainActivity, before
// super.onCreate()) as this app's other custom plugins
// (PowerBridgePlugin, RingingBridgePlugin), which were never affected by
// whatever's wrong with the official plugin's own registration. This
// deliberately does NOT touch how ring pushes are received at all — that
// path is AppFirebaseMessagingService, a plain native FCM service
// entirely independent of any Capacitor plugin bridge, already working
// fine; only the "get this device's token written to Firestore" path
// moved.
const NativePushNative = registerPlugin("NativePush");

// Capacitor's PermissionState ("granted"/"denied"/"prompt"/
// "prompt-with-rationale") collapses onto the same 3-state shape the rest
// of this app already reads off the browser's Notification.permission
// ("granted"/"denied"/"default") — so callers (useRideNotifications /
// NotificationBanner in src/App.jsx) don't need a separate native branch
// just to render the right banner.
function toWebPermissionShape(state) {
  return state === "granted" || state === "denied" ? state : "default";
}

// Only used by listenForegroundPush below now (checkPushPermission/
// requestPushToken moved entirely onto NativePushNative above) -- still
// the official plugin's own event stream for a foreground toast when a
// push arrives while the app is already open.
let pushNotificationsPluginPromise = null;
function getNativePushNotifications() {
  if (!isNativeApp) return Promise.resolve(null);
  if (!pushNotificationsPluginPromise) {
    pushNotificationsPluginPromise = import("@capacitor/push-notifications")
      .then((m) => m.PushNotifications)
      .catch((e) => {
        console.error("[nativePush] plugin unavailable", e);
        return null;
      });
  }
  return pushNotificationsPluginPromise;
}

// Belt-and-suspenders only at this point -- NativePushPlugin's calls are
// simple, proven-reliable-pattern native code, not expected to hang the
// way the official plugin did, but a timeout here costs nothing and
// means a future surprise fails loud instead of silent, same reasoning
// as everywhere else this session touched.
function withTimeout(promise, ms, reason) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(reason)), ms)),
  ]);
}

// Native equivalent of the browser's `Notification.permission` read —
// unlike that, this is inherently async (goes through the native bridge),
// so callers that need a synchronous initial value (useRideNotifications'
// useState initializer) should keep reading Notification.permission
// directly on web and only call this for the native branch.
export async function checkPushPermission() {
  if (!isNativeApp) return typeof Notification !== "undefined" ? Notification.permission : "unsupported";
  try {
    const status = await withTimeout(NativePushNative.checkPermissions(), 10000, "checkPermissions timeout");
    return toWebPermissionShape(status.receive);
  } catch (e) {
    console.error("[nativePush] checkPermissions failed", e);
    return "unsupported";
  }
}

async function requestNativePushToken() {
  try {
    let state = (await withTimeout(NativePushNative.checkPermissions(), 10000, "checkPermissions timeout")).receive;
    if (state === "prompt" || state === "prompt-with-rationale") {
      state = (await withTimeout(NativePushNative.requestPermissions(), 30000, "requestPermissions timeout")).receive;
    }
    if (state !== "granted") return { ok: false, reason: toWebPermissionShape(state) };
  } catch (e) {
    console.error("[nativePush] permission check failed", e);
    return { ok: false, reason: "error" };
  }
  try {
    const { token } = await withTimeout(NativePushNative.getToken(), 20000, "getToken timeout");
    return { ok: true, token };
  } catch (e) {
    console.error("[nativePush] getToken failed", e);
    return { ok: false, reason: "error" };
  }
}

// Asks the browser for notification permission, registers the service
// worker (see public/service-worker.js — the same one used for app-shell
// caching also handles FCM background messages), and returns a device
// token to save on the driver's own Firestore doc — onNewLoadPosted reads
// that token to push new-load alerts. Inside the native app, does the
// equivalent through @capacitor/push-notifications instead (see above) —
// same return shape either way, so callers never need to know which one
// ran.
export async function requestPushToken() {
  if (isNativeApp) return requestNativePushToken();
  const messaging = await getMessagingIfSupported();
  if (!messaging) return { ok: false, reason: "unsupported" };
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, reason: permission };
  try {
    const registration = await navigator.serviceWorker.register("/service-worker.js");
    const token = await getToken(messaging, {
      vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: registration,
    });
    return token ? { ok: true, token } : { ok: false, reason: "no-token" };
  } catch (e) {
    console.error("[messaging] token error", e);
    return { ok: false, reason: "error" };
  }
}

// Shows an in-app toast for pushes that arrive while the tab/app is
// already open — foreground messages don't auto-display a system
// notification, so they need to be handled manually either way. Returns
// an unsubscribe function, or null if messaging isn't available.
export async function listenForegroundPush(onMessageReceived) {
  if (isNativeApp) {
    const PushNotifications = await getNativePushNotifications();
    if (!PushNotifications) return null;
    const handle = await PushNotifications.addListener("pushNotificationReceived", (notification) => {
      // Reshaped to match the web SDK's onMessage payload shape
      // (payload.notification.{title,body}) — see ForegroundToast/
      // useRideNotifications in src/App.jsx, which read that shape
      // regardless of which push path produced it.
      onMessageReceived({ notification: { title: notification.title, body: notification.body }, data: notification.data });
    });
    return () => handle.remove();
  }
  const messaging = await getMessagingIfSupported();
  if (!messaging) return null;
  return onMessage(messaging, onMessageReceived);
}

// WhatsApp through AiSensy (owner 2026-12-03; functions/aisensyFunctions.js). Both NEVER throw.
// Admin's "Send test WhatsApp": { ok, detail?, reason? }.
export async function sendTestWhatsapp(kind, mobile) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const result = await httpsCallable(functions, "sendTestWhatsapp")({ kind, mobile });
    return result.data;
  } catch (e) {
    console.error("[sendTestWhatsapp] callable failed", e);
    return { ok: false, reason: String(e?.code || "error").replace("functions/", ""), detail: String(e?.message || "").slice(0, 220) };
  }
}
// DLT SMS (owner 2026-11-25; functions/smsFunctions.js): Admin's "Send test SMS". Never throws: { ok, detail?, reason? }.
export async function sendTestSms(kind, mobile) {
  const functions = functionsByRole[activeRole];
  if (!functions) return { ok: false, reason: "not_configured" };
  try {
    const result = await httpsCallable(functions, "sendTestSms")({ kind, mobile });
    return result.data;
  } catch (e) {
    console.error("[sendTestSms] callable failed", e);
    return { ok: false, reason: String(e?.code || "error").replace("functions/", ""), detail: String(e?.message || "").slice(0, 220) };
  }
}
