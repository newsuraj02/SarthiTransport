/**
 * ADMIN TEST RING (owner 2026-12-29: "Admin sends a test ring to one driver or to all drivers"; the driver's own "Test bell" button stays).
 *
 * The same data-only push a real load uses (`direct_request_ring`), but the booking id starts with "TEST-", so the app ignores Accept / Reject for it
 * (nothing to claim) and the native side never sends a delivery receipt. The INSTALLED ring screen shows only pickup / drop / weight (+ " किग्रा"),
 * so Admin's message goes into the weight block and the last line is "वज़न: 0". Pure functions only; the callable lives in functions/index.js.
 */
const { staleTokenMobiles } = require("./tripLock");

const MAX_MESSAGE_CHARS = 800; // the NEW ring screen shows the whole message (`adminMessage`); the installed one gets only the first OLD_SCREEN_CHARS inside its weight block
const OLD_SCREEN_CHARS = 200;
const DEFAULT_MESSAGE = "यह एडमिन की तरफ से टेस्ट घंटी है।";
const SINGLE_COOLDOWN_MS = 30 * 1000; // same as the driver's own test bell
const BULK_COOLDOWN_MS = 10 * 60 * 1000; // one "all drivers" test ring per 10 minutes
const PUSH_TTL_MS = 2 * 60 * 1000; // a test ring that cannot be delivered within 2 minutes is dropped, never rings later

// "Night" in India (22:00 - 07:00 IST): an "all drivers" ring needs an extra explicit confirmation.
function isNightIST(nowMs) {
  const h = new Date(nowMs + 5.5 * 3600 * 1000).getUTCHours();
  return h >= 22 || h < 7;
}

function cleanMessage(raw) {
  const t = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim().slice(0, MAX_MESSAGE_CHARS);
  return t || DEFAULT_MESSAGE;
}

function adminTestRingData(message, nowMs) {
  return {
    type: "direct_request_ring",
    bookingId: `TEST-${nowMs}`,
    pickup: "🔔 एडमिन टेस्ट घंटी — यह असली लोड नहीं है",
    drop: "बंद करने के लिए कोई भी बटन दबाएँ",
    weight: `📣 एडमिन का संदेश:\n${cleanMessage(message).slice(0, OLD_SCREEN_CHARS)}\n\nवज़न: 0`,
    // Owner 2026-12-30: the NEW native ring screen shows an Admin message as a plain message (no Pickup / Drop / Weight blocks, one OK button); an older screen ignores this key.
    adminMessage: cleanMessage(message),
  };
}

// Who gets an "all drivers" test ring: every driver that has a push token and is not blocked. A token that two driver records share belongs to the
// record that saved it last (same rule as the real ring); the other record is skipped.
function bulkTargets(drivers) {
  const list = (drivers || []).filter((d) => d && d.id);
  const stale = staleTokenMobiles(list);
  const out = [];
  let noToken = 0, blocked = 0, shared = 0;
  for (const d of list) {
    if (d.blacklisted === true) { blocked++; continue; }
    if (!d.fcmToken || typeof d.fcmToken !== "string") { noToken++; continue; }
    if (stale.has(d.id)) { shared++; continue; }
    out.push({ mobile: d.id, token: d.fcmToken });
  }
  return { targets: out, skipped: { noToken, blocked, shared } };
}

function pushMessage(token, data) {
  return { token, android: { priority: "high", ttl: PUSH_TTL_MS }, data };
}

module.exports = { MAX_MESSAGE_CHARS, DEFAULT_MESSAGE, SINGLE_COOLDOWN_MS, BULK_COOLDOWN_MS, PUSH_TTL_MS, isNightIST, cleanMessage, adminTestRingData, bulkTargets, pushMessage };
