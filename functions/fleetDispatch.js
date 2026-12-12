// Server copy of src/fleetDispatch.js (kept identical -- an invariant compares the two) + the trip-link token helpers (owner 2026-11-08).
const crypto = require("crypto");
const cleanMobile = (m) => String(m || "").replace(/\D/g, "").slice(-10);

function buildFleetDispatchText({ booking, link }) {
  const b = booking || {};
  const lines = ["अपना ट्रांसपोर्ट — नई ट्रिप"];
  lines.push(`📍 पिकअप: ${b.pickup || "-"}`);
  lines.push(`🏁 ड्रॉप: ${b.drop || "-"}`);
  if (link) lines.push(`✅ ट्रिप खोलें: ${link}`);
  return lines.join("\n");
}

// A 24-hex-character secret per trip link; compared in constant time.
const newLinkToken = () => crypto.randomBytes(12).toString("hex");
function tokenMatches(stored, given) {
  const a = Buffer.from(String(stored || ""));
  const b = Buffer.from(String(given || ""));
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { cleanMobile, buildFleetDispatchText, newLinkToken, tokenMatches };
