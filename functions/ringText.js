/**
 * Text for the driver's ring screen (owner 2026-10-31: show customer name, fare and est. km as well).
 *
 * The installed Android ring screen (RingingBookingActivity) can only show three text fields -- pickup, drop and weight --
 * and appends " किग्रा" to the weight. A new native build was ruled out, so the extra details are written INTO the weight
 * text on the server: customer, fare and distance lines first, then "वज़न: <weight>" last so the app's own " किग्रा" suffix
 * ends the weight line. Each line is left out when the booking has no such value.
 */
// "2026-11-05 07:00" (what an Advance booking stores in scheduledFor) -> "5 Nov 2026, 7:00 AM". Anything else is shown as it is.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function formatScheduledFor(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(value || "").trim());
  if (!m) return String(value || "").trim();
  const h = Number(m[4]);
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] || m[2]} ${m[1]}, ${h % 12 || 12}:${m[5]} ${h < 12 ? "AM" : "PM"}`;
}

// BIDDING load (owner 2026-12-18, installed screen, no native build): the instruction is the HEADER of the box (first line, then a rule), and the
// customer, the distance and the weight are separated by blank lines with an icon each, so they cannot run together in the one text box.
// The weight stays LAST: the installed screen appends " किग्रा" to the whole text.
function biddingRingText(load) {
  const out = ["💰 भाड़ा भरने के लिए Accept दबाएँ, फिर ऐप में भाड़ा डालकर भेजें", "──────────"];
  if (load?.scheduledFor) out.push(`📅 एडवांस ट्रिप: ${formatScheduledFor(load.scheduledFor)}`);
  if (load?.returnTrip) out.push("↔ राउंड ट्रिप (आना-जाना)");
  const groups = [];
  const name = String(load?.customerName || "").trim();
  if (name) groups.push(`👤 ग्राहक: ${name}`);
  const fare = Math.round(Number(load?.fare));
  if (fare > 0) groups.push(`भाड़ा: ₹${fare}`);
  const km = Number(load?.distance);
  if (km > 0) groups.push(`📏 अनुमानित दूरी: ${Number.isInteger(km) ? km : km.toFixed(1)} किमी`);
  groups.push(`⚖ वज़न: ${load?.weight ? String(load.weight) : "-"}`);
  const head = out.join("\n");
  return `${head}\n\n${groups.join("\n\n")}`;
}

function ringWeightText(load) {
  if (load?.bidding) return biddingRingText(load);
  const lines = [];
  // Owner 2026-11-01: an ADVANCE booking says WHEN the trip is -- very first line (Current bookings have no scheduledFor).
  if (load?.scheduledFor) lines.push(`📅 एडवांस ट्रिप: ${formatScheduledFor(load.scheduledFor)}`);
  // Owner 2026-11-01: a customer who ticked "Round trip" -- FIRST line, so it cannot be missed; the fare below is then the TOTAL
  // (one way + return).
  if (load?.returnTrip) lines.push("↔ राउंड ट्रिप (आना-जाना)");
  // BIDDING (owner 2026-12-15): a bidding load has no fare yet -- say what to do. (The winner is NOT rung any more: owner 2026-12-15.)
  const name = String(load?.customerName || "").trim();
  if (name) lines.push(`ग्राहक: ${name}`);
  const fare = Math.round(Number(load?.fare));
  if (fare > 0) lines.push(`भाड़ा: ₹${fare}`);
  const km = Number(load?.distance);
  if (km > 0) lines.push(`अनुमानित दूरी: ${Number.isInteger(km) ? km : km.toFixed(1)} किमी`);
  const weight = load?.weight ? String(load.weight) : "-";
  // Nothing extra to show: keep exactly what older pushes sent.
  if (!lines.length) return weight;
  lines.push(`वज़न: ${weight}`);
  return lines.join("\n");
}

module.exports = { ringWeightText, formatScheduledFor };
