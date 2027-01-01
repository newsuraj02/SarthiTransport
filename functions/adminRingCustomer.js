/**
 * ADMIN RING TO CUSTOMERS (owner 2026-12-31: "implement a Ring to customer from Admin just like we have for Ring to Drivers"; option A = a LOUD TRAY NOTIFICATION).
 *
 * A normal FCM notification message (not the driver's data-only full-screen ring): the phone's system shows it in the tray / heads-up banner with sound and vibration on
 * the "new_load_alerts" channel the app already creates (MainActivity) and that customer booking alerts already use. NO native change, NO full-screen takeover,
 * NO Accept / Reject. Pure functions only; the callable `adminRingCustomer` lives in functions/index.js.
 */
const MAX_MESSAGE_CHARS = 300; // a notification body is read in the tray; longer text is cut by Android anyway
const SINGLE_COOLDOWN_MS = 30 * 1000; // the same customer at most once per 30 s
const BULK_COOLDOWN_MS = 10 * 60 * 1000; // one "all customers" ring per 10 minutes
const PUSH_TTL_MS = 2 * 60 * 1000; // a ring that cannot be delivered within 2 minutes is dropped, never rings later
const TITLE = "🔔 अपना ट्रांसपोर्ट";

function cleanCustomerMessage(raw) {
  return String(raw == null ? "" : raw).replace(/\s+/g, " ").trim().slice(0, MAX_MESSAGE_CHARS);
}

function customerRingPush(token, message) {
  return {
    token,
    notification: { title: TITLE, body: cleanCustomerMessage(message) },
    android: {
      priority: "high",
      ttl: PUSH_TTL_MS,
      notification: { channelId: "new_load_alerts", priority: "max", visibility: "public", defaultSound: true, defaultVibrateTimings: true },
    },
    webpush: { headers: { Urgency: "high", TTL: String(PUSH_TTL_MS / 1000) }, notification: { tag: "admin-ring", renotify: true }, fcmOptions: { link: "/?open=customer" } },
    data: { type: "admin_ring_customer" },
  };
}

// Who gets an "all customers" ring: every customer with a push token who is not blocked. A token that two customer records share (one phone, two accounts)
// is sent ONCE (to the first record), never twice to the same phone.
function customerBulkTargets(customers) {
  const out = [];
  const seen = new Set();
  let noToken = 0, blocked = 0, shared = 0;
  for (const c of (customers || [])) {
    if (!c || !c.id) continue;
    if (c.blacklisted === true) { blocked++; continue; }
    if (!c.fcmToken || typeof c.fcmToken !== "string") { noToken++; continue; }
    if (seen.has(c.fcmToken)) { shared++; continue; }
    seen.add(c.fcmToken);
    out.push({ mobile: c.id, token: c.fcmToken });
  }
  return { targets: out, skipped: { noToken, blocked, shared } };
}

// DRIVER-STYLE TEST RING TO CUSTOMERS (owner 2026-12-31: "I want the exact same as drivers ring ... for all customers but make it ring for max 10s only").
// The ring screen itself rings until dismissed (up to 2 minutes, native), and the server cannot shorten that -- so the server sends the SAME driver-style data push
// (adminTestRingData, `TEST-` id) and then, RING_SECONDS later, the existing `load_taken` push with the same id, which the installed app already answers by closing the ring
// screen, stopping the sound and removing the banner. A second close goes RING_INSURANCE_SECONDS after the ring, for a phone that got the ring late (the first close found nothing to close).
const RING_SECONDS = 10;
const RING_INSURANCE_SECONDS = 20;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
function ringEndData(bookingId) { return { type: "load_taken", bookingId, reason: "test_end" }; }

module.exports = {
  RING_SECONDS, RING_INSURANCE_SECONDS, sleep, ringEndData, MAX_MESSAGE_CHARS, SINGLE_COOLDOWN_MS, BULK_COOLDOWN_MS, PUSH_TTL_MS, TITLE, cleanCustomerMessage, customerRingPush, customerBulkTargets };
