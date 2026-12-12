// The message a fleet driver (no app) gets on WhatsApp when the owner assigns a vehicle to a trip (owner 2026-11-08; SHORTENED 2026-12-12: "just keep the Pickup, Drop and webpage link.
// Dont show number in this message"): pickup, drop and the trip link -- NO phone numbers, NO map links (the trip page has the Map / route buttons and the Call buttons).
// MIRRORED by functions/fleetDispatch.js (the server builds the same text for the owner's one-tap WhatsApp button); an invariant compares the two.
const cleanMobile = (m) => String(m || "").replace(/\D/g, "").slice(-10);

export function buildFleetDispatchText({ booking, link }) {
  const b = booking || {};
  const lines = ["अपना ट्रांसपोर्ट — नई ट्रिप"];
  lines.push(`📍 पिकअप: ${b.pickup || "-"}`);
  lines.push(`🏁 ड्रॉप: ${b.drop || "-"}`);
  if (link) lines.push(`✅ ट्रिप खोलें: ${link}`);
  return lines.join("\n");
}

export function whatsappLink(driverMobile, text) {
  const m = cleanMobile(driverMobile);
  return m.length === 10 ? `https://wa.me/91${m}?text=${encodeURIComponent(text)}` : "";
}
