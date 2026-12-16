// BIDDING (owner 2026-12-15) -- the small pure rules the screens share; the server side is functions/bidding.js. See docs/SYSTEM_CONTRACTS.md N101.
// A customer's booking made while bidding is ON carries `bidding: true` (plus `fareFlow: "agree"`, no fare, the hidden `systemFare`). Drivers send a fare (a bid), the customer picks one, the server
// assigns that driver and fixes the fare in the same write. Bidding is PERMANENT (owner 2026-12-15: no on / off switch); it only needs the agreed-fare mode, because the picked bid writes the agreed fare.
import { agreedFareModeOn } from "./agreedFareRules.js";
export function biddingModeOn() { return agreedFareModeOn(); }
// A load that is being bid on (not an ordinary accept-first load, not an Admin ring, not an assigned trip).
export const isBidLoad = (b) => !!b && b.bidding === true && b.status === "AwaitingDriver" && !b.driverMobile;
// A request Admin sent to ONE driver / ONE transporter vehicle (owner 2026-12-16) belongs to that person only: another driver never sees it in his list (the server also refuses his bid).
export const isAdminRingBidForOther = (b, driverMobile) => !!b && b.adminRing === true && b.bidding === true && String(b.adminRingMobile || "") !== String(driverMobile || "");
// The bid documents (bookingBids) of one booking, lowest fare first (ties: nearest first). Only open bids count.
export function openBidsFor(bids, bookingId) {
  return (bids || []).filter((x) => x && x.bookingId === bookingId && x.status === "open")
    .sort((a, b) => (Number(a.fare) - Number(b.fare)) || ((a.etaMin == null ? 9999 : a.etaMin) - (b.etaMin == null ? 9999 : b.etaMin)));
}
// This driver's own bid on a booking (any status), or null.
export const myBidFor = (bids, bookingId) => (bids || []).find((x) => x && x.bookingId === bookingId) || null;
// Why a bid / pick was refused, in plain words (en / hi / mr). `reason` is what the server returned.
export function bidReasonText(reason, lang) {
  const t = (en, hi, mr) => (lang === "en" ? en : lang === "mr" ? mr : hi);
  switch (reason) {
    case "bad_fare": return t("Enter a fare between ₹1 and ₹999999.", "₹1 से ₹999999 के बीच भाड़ा डालें।", "₹1 ते ₹999999 दरम्यान भाडे टाका.");
    case "load_taken": return t("This load is no longer open.", "यह लोड अब खुला नहीं है।", "हा लोड आता खुला नाही.");
    case "not_eligible": return t("You can't bid on this load right now (duty, distance, vehicle or a running trip).", "आप अभी इस लोड पर बोली नहीं लगा सकते (ड्यूटी, दूरी, गाड़ी या चल रही ट्रिप)।", "तुम्ही आता या लोडवर बोली लावू शकत नाही (ड्युटी, अंतर, गाडी किंवा सुरू असलेली ट्रिप).");
    case "vehicle_required": case "vehicle_not_allowed": return t("Pick one of your free vehicles first.", "पहले अपनी एक खाली गाड़ी चुनें।", "आधी तुमची एक रिकामी गाडी निवडा.");
    case "driver_unavailable": return t("This driver is no longer available. Pick another bid.", "यह ड्राइवर अब उपलब्ध नहीं है। कोई दूसरी बोली चुनें।", "हा ड्रायव्हर आता उपलब्ध नाही. दुसरी बोली निवडा.");
    case "driver_busy": return t("This driver just took another trip. Pick another bid.", "इस ड्राइवर ने अभी दूसरी ट्रिप ले ली है। कोई दूसरी बोली चुनें।", "या ड्रायव्हरने आत्ताच दुसरी ट्रिप घेतली. दुसरी बोली निवडा.");
    case "bid_gone": return t("This bid was withdrawn. Pick another bid.", "यह बोली वापस ले ली गई। कोई दूसरी बोली चुनें।", "ही बोली मागे घेतली. दुसरी बोली निवडा.");
    default: return t("Couldn't do that — please try again.", "यह नहीं हो पाया — कृपया फिर कोशिश करें।", "हे झाले नाही — कृपया पुन्हा प्रयत्न करा.");
  }
}
