// ADMIN SENDS A BIDDING REQUEST FOR A CUSTOMER (owner 2026-11-12 "Book for a customer", simplified 2026-12-16: "ordinary driver follows the same bidding format only").
// Admin types the customer's mobile + name, picks Pickup / Drop (the same place boxes as everywhere), Now or an Advance day (when opened for an Advance customer) and the vehicle category.
// The drivers of that category -- and the transporters' vehicles -- are listed, busy ones hidden, each with a Call button and ONE action, Send: it puts a BIDDING request on that one phone
// (functions/index.js adminRingDriver; an ordinary driver's own phone, or the OWNER's for the ONE vehicle picked). He sends a fare, the fares show on his row, and Admin picks one
// (adminAcceptBid) -- then the usual OTP flow. The customer pays the driver directly; the formula fare is computed only as the hidden background number the request carries.
import { useBackHandler } from "./backButton.js";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Phone } from "lucide-react";
import {
  C, LocationField, geocodeAddress, syncRouteDistance, buildRouteFareTable, categoryRouteFare, customerListCategoryOptions, vehicleCategoryText,
  gpsStatus, haversineKm, localDateKey, fmt, formatTripKm, getAdminRouteOverride, findDriverLoadConflict,
} from "./App.jsx";
import { useGoogleMaps } from "./googleMapsContext.jsx";
import { adminRingDriver, adminAcceptBidCall } from "./firebaseClient";
import { firestoreReady, subscribeWhere } from "./firestoreStore";
import { openBidsFor, bidReasonText } from "./biddingRules.js";
import { categoryIndexForKg } from "./vehicleModels.js";
import { cleanNameInput, isValidPersonName, digitsOnly } from "./inputRules.js";
import AdminPickupOtp from "./AdminPickupOtp.jsx";

const T = (lang, en, hi, mr) => (lang === "en" ? en : lang === "mr" ? (mr || hi) : hi);
const inputCls = "w-full rounded-lg p-2.5 text-sm font-bold outline-none";
const inputStyle = { background: C.bg, border: `1px solid ${C.line}`, color: C.ink };

// Advance days offered (same three as the customer's Advance screen) -> { key: "YYYY-MM-DD", label }.
function advanceDays(lang) {
  const names = [T(lang, "Tomorrow", "कल", "उद्या"), T(lang, "Day after tomorrow", "परसों", "परवा"), T(lang, "In 3 days", "परसों के बाद", "परवा नंतर")];
  return [1, 2, 3].map((n, i) => {
    const d = new Date(); d.setDate(d.getDate() + n);
    return { key: localDateKey(d), label: `${names[i]} · ${d.toLocaleDateString(lang === "en" ? "en-IN" : lang === "mr" ? "mr-IN" : "hi-IN", { weekday: "short", day: "numeric", month: "short" })}` };
  });
}

// The reason codes adminBookForCustomer can answer with -> a sentence in the Admin's language.
function failText(res, lang) {
  const r = res && res.reason;
  const m = {
    driver_not_approved: T(lang, "That driver's KYC is not Approved.", "उस ड्राइवर का KYC अप्रूव्ड नहीं है।", "त्या ड्रायव्हरचा KYC मंजूर नाही."),
    driver_blocked: T(lang, "That driver is blocked.", "वह ड्राइवर ब्लॉक है।", "तो ड्रायव्हर ब्लॉक आहे."),
    driver_is_transporter: T(lang, "That is a transporter (owner). Use one of his vehicles in the Transporters list below.", "यह ट्रांसपोर्टर (मालिक) है। नीचे ट्रांसपोर्टर की सूची में उसकी गाड़ी चुनें।", "हा ट्रान्सपोर्टर (मालक) आहे. खालील ट्रान्सपोर्टर यादीतील त्याचे वाहन निवडा."),
    bidding_off: T(lang, "Bidding needs the Agreed fare mode (Admin -> Saved Routes). It is OFF, so nobody can be sent this request.", "बोली के लिए एग्रीड फेयर मोड चालू होना चाहिए (एडमिन -> सेव्ड रूट्स)। वह बंद है, इसलिए यह रिक्वेस्ट किसी को नहीं भेजी जा सकती।", "बोलीसाठी अ‍ॅग्रीड फेअर मोड चालू हवा (अ‍ॅडमिन -> सेव्ह्ड रूट्स). तो बंद आहे, म्हणून ही विनंती कोणालाही पाठवता येत नाही."),
    driver_no_vehicle: T(lang, "That driver has no vehicle saved.", "उस ड्राइवर की गाड़ी सेव नहीं है।", "त्या ड्रायव्हरचे वाहन सेव्ह नाही."),
    driver_busy: T(lang, "That driver is already on a trip at that time.", "वह ड्राइवर उस समय पहले से ट्रिप पर है।", "तो ड्रायव्हर त्या वेळी आधीच ट्रिपवर आहे."),
    driver_not_found: T(lang, "That driver was not found.", "वह ड्राइवर नहीं मिला।", "तो ड्रायव्हर सापडला नाही."),
    number_is_driver: T(lang, "That number belongs to a Driver, so it cannot be booked as a customer.", "यह नंबर किसी ड्राइवर का है, इसलिए ग्राहक के रूप में बुक नहीं हो सकता।", "हा नंबर ड्रायव्हरचा आहे, त्यामुळे ग्राहक म्हणून बुक होऊ शकत नाही."),
    same_number: T(lang, "The customer and the driver cannot be the same number.", "ग्राहक और ड्राइवर का नंबर एक नहीं हो सकता।", "ग्राहक आणि ड्रायव्हरचा नंबर एकच असू शकत नाही."),
    vehicle_not_approved: T(lang, "That vehicle is not Approved yet.", "वह गाड़ी अभी अप्रूव्ड नहीं है।", "ते वाहन अजून मंजूर नाही."),
    vehicle_inactive: T(lang, "That vehicle is switched off by its owner.", "वह गाड़ी मालिक ने बंद रखी है।", "ते वाहन मालकाने बंद ठेवले आहे."),
    vehicle_not_found: T(lang, "That vehicle was not found.", "वह गाड़ी नहीं मिली।", "ते वाहन सापडले नाही."),
    vehicle_no_driver_details: T(lang, "That vehicle has no driver details saved.", "उस गाड़ी के ड्राइवर की जानकारी सेव नहीं है।", "त्या वाहनाच्या ड्रायव्हरची माहिती सेव्ह नाही."),
    owner_not_transporter: T(lang, "That owner is not a transporter.", "वह मालिक ट्रांसपोर्टर नहीं है।", "तो मालक ट्रान्सपोर्टर नाही."),
    fare: T(lang, "The fare does not add up -- check the Round trip and try again.", "भाड़ा मेल नहीं खा रहा — राउंड ट्रिप जाँचकर फिर कोशिश करें।", "भाडे जुळत नाही — राउंड ट्रिप तपासून पुन्हा प्रयत्न करा."),
    no_push_token: T(lang, "This phone cannot be rung (no push token: app not opened since install, or logged out). Call him.", "इस फ़ोन पर घंटी नहीं जा सकती (पुश टोकन नहीं: इंस्टॉल के बाद ऐप नहीं खुला, या लॉग आउट)। उसे फ़ोन करें।", "या फोनवर रिंग जाऊ शकत नाही (पुश टोकन नाही: इन्स्टॉलनंतर अ‍ॅप उघडले नाही, किंवा लॉग आउट). त्याला फोन करा."),
    not_in_ring_rule: T(lang, "This would do nothing: he would not see the request in his app (off duty, other category, too far, or busy). Call him instead.", "यह बेकार जाएगा: उसे अपने ऐप में यह रिक्वेस्ट नहीं दिखेगी (ड्यूटी बंद, दूसरी श्रेणी, दूर, या व्यस्त)। उसे फ़ोन करें।", "हे व्यर्थ जाईल: त्याला त्याच्या अ‍ॅपमध्ये ही विनंती दिसणार नाही (ड्युटी बंद, दुसरी श्रेणी, लांब, किंवा व्यस्त). त्याला फोन करा."),
    "permission-denied": T(lang, "Only Admin can do this.", "यह सिर्फ़ एडमिन कर सकता है।", "हे फक्त अ‍ॅडमिन करू शकतो."),
  };
  return m[r] || (res && res.message) || T(lang, "Could not book -- please try again.", "बुक नहीं हो सका — फिर कोशिश करें।", "बुक होऊ शकले नाही — पुन्हा प्रयत्न करा.");
}

// LIVE STATUS of a ringed request (owner 2026-11-28: "add a status button after the ring like Ringing, Accepted, On the way to Pickup and OTP entered - Ride Active"). Read from the ONE booking
// document the ring created: AwaitingDriver = Ringing; Ongoing by the ringed driver = Accepted, then On the way to Pickup once his GPS writes the trip's driverLocation (the frozen GPS effect does that),
// then OTP entered - Ride Active when loadingStartedAt is set; Completed / Cancelled; someone ELSE accepted it = say who; the document gone (the 1-hour unmatched delete) = No response.
export function ringStatusOf(entry, booking, now = Date.now()) {
  if (!entry) return null;
  if (!booking && now - (entry.at || 0) < 25000) return { key: "ringing", tone: "orange", en: "Sent — waiting for his fare", hi: "भेजा — उसके भाड़े का इंतज़ार", mr: "पाठवले — त्याच्या भाड्याची वाट" }; // just sent: the booking has not reached this list yet
  if (!booking) return { key: "expired", tone: "grey", en: "No response — request expired", hi: "कोई जवाब नहीं — रिक्वेस्ट हट गई", mr: "प्रतिसाद नाही — विनंती हटली" };
  if (booking.status === "AwaitingDriver") {
    // BIDDING (owner 2026-12-16): waiting for his fare; once fares arrive (`bidCount`, kept by the server) "N fares received -- pick one" and Admin picks below.
    const n = Number(booking.bidCount) || 0;
    if (booking.bidding === true && n > 0) return { key: "bids", tone: "blue", en: `${n} fare${n > 1 ? "s" : ""} received — pick one`, hi: `${n} भाड़ा मिला — एक चुनें`, mr: `${n} भाडे मिळाले — एक निवडा` };
    return entry.appOpen
      ? { key: "ringing", tone: "orange", en: "On his screen — waiting for his fare", hi: "उसकी स्क्रीन पर है — उसके भाड़े का इंतज़ार", mr: "त्याच्या स्क्रीनवर आहे — त्याच्या भाड्याची वाट" }
      : { key: "ringing", tone: "orange", en: "Sent — waiting for his fare", hi: "भेजा — उसके भाड़े का इंतज़ार", mr: "पाठवले — त्याच्या भाड्याची वाट" };
  }
  if (booking.status === "Cancelled") return { key: "cancelled", tone: "red", en: "Cancelled", hi: "रद्द", mr: "रद्द" };
  const mine = booking.driverMobile === entry.mobile;
  if (!mine) return { key: "other", tone: "grey", en: `Taken by another driver${booking.driverName ? " (" + booking.driverName + ")" : ""}`, hi: `दूसरे ड्राइवर ने ले लिया${booking.driverName ? " (" + booking.driverName + ")" : ""}`, mr: `दुसऱ्या ड्रायव्हरने घेतले${booking.driverName ? " (" + booking.driverName + ")" : ""}` };
  if (booking.status === "Completed") return { key: "completed", tone: "green", en: "Trip completed", hi: "ट्रिप पूरी हुई", mr: "ट्रिप पूर्ण झाली" };
  if (booking.loadingStartedAt) return { key: "active", tone: "green", en: "OTP entered — Ride Active", hi: "OTP डाला गया — राइड चालू", mr: "OTP टाकला — राइड सुरू" };
  const gps = booking.driverLocation && booking.driverLocation.lat != null && booking.driverLocation.lng != null;
  if (gps) return { key: "enroute", tone: "blue", en: "On the way to Pickup", hi: "पिकअप की ओर जा रहा है", mr: "पिकअपकडे जात आहे" };
  return { key: "accepted", tone: "blue", en: "Accepted", hi: "स्वीकार किया", mr: "स्वीकारले" };
}
const RING_TONES = { orange: { bg: "#FFF3D6", fg: "#8A5A00", bd: "#E8A317" }, blue: { bg: "#E6EFFF", fg: "#0B3D91", bd: "#0052CC" }, green: { bg: "#E8F7EE", fg: "#0B6B3A", bd: "#1FA85A" }, red: { bg: "#FDECEC", fg: "#9B1C1C", bd: "#D64545" }, grey: { bg: "#EEF1F6", fg: "#475569", bd: "#CBD5E1" } };

// THE FARES A SENT REQUEST RECEIVED (owner 2026-12-16): lowest first; Choose asks once more (the driver is assigned and cannot refuse), then the server assigns him, fixes the fare and the usual
// pickup OTP follows. Only for a request Admin sent from this sheet (adminAcceptBid refuses a customer's own booking).
function AdminBidPicker({ bookingId, lang }) {
  const [bids, setBids] = useState([]);
  const [armed, setArmed] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => (firestoreReady && bookingId ? subscribeWhere("bookingBids", "bookingId", bookingId, setBids) : undefined), [bookingId]);
  const list = openBidsFor(bids, bookingId);
  const pick = async (x) => {
    if (busy) return;
    setBusy(true); setErr("");
    const r = await adminAcceptBidCall(bookingId, x.driverMobile);
    setBusy(false);
    if (r && r.ok) return; // the booking updates live: this row turns into Accepted + the pickup OTP
    setArmed(null); setErr(bidReasonText(r && r.reason, lang));
  };
  if (!list.length) return null;
  return (
    <div data-admin-bids className="mt-2 space-y-1.5">
      {err && <p data-admin-bids-error className="text-xs font-bold" style={{ color: C.safety }}>{err}</p>}
      {list.map((x, i) => (
        <div key={x.driverMobile} data-admin-bid={x.driverMobile} className="rounded-lg p-2.5" style={{ background: C.paper, border: `1.5px solid ${C.line}` }}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 text-xs">
              <div className="font-extrabold break-words" style={{ color: C.ink }}>{x.driverName || "—"}</div>
              <div className="break-words" style={{ color: C.inkSoft }}>{[x.vehicleNumber, x.vehicleCapacityKg ? vehicleCategoryText(x.vehicleCapacityKg, lang) : x.vehicle].filter(Boolean).join(" · ")}</div>
              {x.etaMin != null && <div className="font-bold" style={{ color: C.navy }}>⏱ {T(lang, `${x.etaMin} min away`, `${x.etaMin} मिनट दूर`, `${x.etaMin} मिनिटे दूर`)}</div>}
            </div>
            <div className="text-right shrink-0">
              {i === 0 && list.length > 1 && <div className="text-[10px] font-black px-2 py-0.5 rounded-full mb-0.5 inline-block text-white" style={{ background: C.success }}>{T(lang, "Lowest", "सबसे कम", "सर्वात कमी")}</div>}
              <div data-admin-bid-fare className="text-xl font-black" style={{ color: C.ink }}>{fmt(x.fare)}</div>
            </div>
          </div>
          {armed === x.driverMobile ? (
            <div className="flex gap-2 mt-2">
              <button type="button" disabled={busy} data-admin-bid-yes onClick={() => pick(x)} className="flex-1 rounded-lg py-2 text-xs font-extrabold text-white" style={{ background: busy ? "#B6C0CF" : C.success }}>{busy ? "…" : T(lang, `Yes, choose ${fmt(x.fare)}`, `हाँ, ${fmt(x.fare)} चुनें`, `होय, ${fmt(x.fare)} निवडा`)}</button>
              <button type="button" disabled={busy} onClick={() => setArmed(null)} className="flex-1 rounded-lg py-2 text-xs font-extrabold" style={{ background: C.bg, color: C.ink, border: `1px solid ${C.line}` }}>{T(lang, "Cancel", "रद्द करें", "रद्द करा")}</button>
            </div>
          ) : (
            <button type="button" data-admin-bid-pick={x.driverMobile} onClick={() => { setArmed(x.driverMobile); setErr(""); }} className="w-full mt-2 rounded-lg py-2 text-xs font-extrabold text-white" style={{ background: C.navy }}>{T(lang, "Choose this one", "इसे चुनें", "हे निवडा")}</button>
          )}
        </div>
      ))}
    </div>
  );
}

export default function AdminBookForCustomer({ bookings = [], drivers, fleetVehicles = [], fleetPrivate = [], fareTiers, adminRouteFares, dieselPricePerLitre, returnPct = 0, prefill = null, lang, onClose }) {
  useBackHandler(true, onClose, 30); // Android Back = Close (owner 2026-11-13)
  const { isLoaded: mapsLoaded, hasKey: mapsHasKey } = useGoogleMaps();
  const mapsReady = mapsHasKey && mapsLoaded;
  // PREFILL (owner 2026-11-12): opened from Customer activity, the form starts with what the customer had entered (mobile, name, Pickup, Drop, vehicle category, day, Round trip).
  const pf = prefill || {};
  const hasPrefill = !!prefill && !prefill.blank; // { blank: true } = "Book for Customer" at the top of Customer activity: a customer who called and started nothing
  const [customerMobile, setCustomerMobile] = useState(digitsOnly(pf.mobile || "", 10));
  const [customerName, setCustomerName] = useState(cleanNameInput(pf.name || ""));
  const [pickup, setPickup] = useState(pf.pickup || ""); const [pickupCoords, setPickupCoords] = useState(null); const [pickupPlaceId, setPickupPlaceId] = useState(null);
  const [drop, setDrop] = useState(pf.drop || ""); const [dropCoords, setDropCoords] = useState(null); const [dropPlaceId, setDropPlaceId] = useState(null);
  const [distance, setDistance] = useState(null);
  const [when] = useState(pf.advance ? "advance" : "now"); // "now" | "advance"
  const [returnTrip] = useState(!!pf.returnTrip);
  const [advanceDate, setAdvanceDate] = useState(() => (pf.advance && pf.scheduledFor && advanceDays(lang).some((d) => d.key === String(pf.scheduledFor).slice(0, 10)) ? String(pf.scheduledFor).slice(0, 10) : ""));
  const [categoryIndex, setCategoryIndex] = useState(() => (pf.categoryKg ? categoryIndexForKg(Number(pf.categoryKg), customerListCategoryOptions(lang)) : null));
  const [changingCategory, setChangingCategory] = useState(false); // the category list shows in full only until one is chosen, then as one row with Change
  const [confirming, setConfirming] = useState(null); // the row Admin is about to send the request to: { key, mobile, fleetVehicleId?, name }
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [ringed, setRinged] = useState({}); // row key ("d:<mobile>" / "fv:<vehicleId>") -> { bookingId, mobile, name, appOpen, at } of the requests Admin sent from this sheet (their live status shows on that row)
  const [, setTick] = useState(0); // re-evaluates a ringed request's status every 5 s (the 25 s "just sent" grace, the 1-hour expiry)
  useEffect(() => { if (!Object.keys(ringed).length) return undefined; const t = setInterval(() => setTick((n) => n + 1), 5000); return () => clearInterval(t); }, [ringed]);
  const [ringErr, setRingErr] = useState(null); // { key, text } -- a failed Send, shown on that row

  useEffect(() => {
    if (!mapsReady || pickupCoords || !pickup.trim()) return;
    const t = setTimeout(() => { geocodeAddress(pickup).then((loc) => { if (loc) setPickupCoords(loc); }); }, 900);
    return () => clearTimeout(t);
  }, [pickup, pickupCoords, mapsReady]);
  useEffect(() => {
    if (!mapsReady || dropCoords || !drop.trim()) return;
    const t = setTimeout(() => { geocodeAddress(drop).then((loc) => { if (loc) setDropCoords(loc); }); }, 900);
    return () => clearTimeout(t);
  }, [drop, dropCoords, mapsReady]);
  const distanceRequestRef = useRef(0);
  useEffect(() => {
    syncRouteDistance(pickupCoords, dropCoords, mapsReady, setDistance, distanceRequestRef, "admin book-for-customer distance");
  }, [pickupCoords, dropCoords, mapsReady]);

  const options = useMemo(() => customerListCategoryOptions(lang), [lang]);
  const km = distance || 0;
  const placesReady = !!pickupCoords && !!dropCoords && km > 0;
  // THE fare: the same table the customer's vehicle list and the Admin Rate Calculator read.
  const fareTable = useMemo(
    () => (placesReady ? buildRouteFareTable({ tiers: fareTiers, pickup, drop, distance: km, pickupLat: pickupCoords.lat, pickupLng: pickupCoords.lng, dropLat: dropCoords.lat, dropLng: dropCoords.lng, adminRouteFares, dieselPricePerLitre }) : null),
    [placesReady, fareTiers, pickup, drop, km, pickupCoords, dropCoords, adminRouteFares, dieselPricePerLitre]
  );
  // One-way: the category's fare ({ fare, tierMaxKg }). ROUND TRIP (the customer's own rule): total = one-way + return, where return = Admin's saved return rate for the swapped
  // route if there is one, otherwise the one-way fare less Admin's return %. Returns { fare (what is booked), tierMaxKg, oneWayFare?, returnFare? }.
  const fareFor = (i) => {
    const base = fareTable ? categoryRouteFare(i, fareTiers, fareTable) : null;
    if (!base || !returnTrip) return base;
    const saved = getAdminRouteOverride(drop, pickup, base.tierMaxKg, adminRouteFares, dropCoords?.lat, dropCoords?.lng, pickupCoords?.lat, pickupCoords?.lng, fareTiers, km, null, true);
    const returnFare = saved != null ? Math.round(saved) : Math.round(base.fare * (1 - (Number(returnPct) || 0) / 100));
    return { ...base, oneWayFare: base.fare, returnFare, fare: base.fare + returnFare };
  };
  const chosen = categoryIndex != null ? options.find((o) => o.index === categoryIndex) : null;
  const chosenFare = chosen ? fareFor(chosen.index) : null;
  const days = useMemo(() => advanceDays(lang), [lang]);
  const scheduledFor = when === "advance" && advanceDate ? `${advanceDate} 08:00` : null;

  const mobileOk = customerMobile.length === 10;
  const nameOk = isValidPersonName(customerName);
  const whenOk = when === "now" || !!advanceDate;
  const ready = mobileOk && nameOk && placesReady && whenOk && !!chosen && !!chosenFare && chosenFare.fare > 0;

  // BUSY ONES ARE HIDDEN (owner 2026-12-16): a driver / vehicle on a trip that clashes with this one is not listed (the server refuses it too) -- unless Admin already sent him a request from
  // this sheet, so his status, bids and the pickup OTP stay on screen after he is picked.
  const isBusy = (cand, key) => !ringed[key] && !!findDriverLoadConflict(cand, scheduledFor ? { scheduledFor } : {}, bookings, [], lang);
  // The drivers Admin can phone: Approved, not blocked, not a transporter (his vehicles are listed below), with a vehicle of the picked category.
  const rows = useMemo(() => {
    if (!chosen) return [];
    return (drivers || [])
      .filter((d) => d && d.mobile && d.kyc === "Approved" && !d.blacklisted && !d.fleetOwner && !d.fleetVehicleId && Number(d.vehicleSpec?.capacityKg) > 0)
      .filter((d) => categoryIndexForKg(Number(d.vehicleSpec.capacityKg), options) === chosen.index)
      .filter((d) => !isBusy(d, `d:${d.mobile}`))
      .map((d) => {
        const loc = d.lastKnownLocation;
        const kmAway = pickupCoords && loc && loc.lat != null && loc.lng != null ? haversineKm(pickupCoords.lat, pickupCoords.lng, loc.lat, loc.lng) : null;
        return { d, kmAway };
      })
      .sort((a, b) => (b.d.online ? 1 : 0) - (a.d.online ? 1 : 0) || (a.kmAway ?? 1e9) - (b.kmAway ?? 1e9));
  }, [drivers, chosen, pickupCoords, options, bookings, scheduledFor, ringed]); // eslint-disable-line react-hooks/exhaustive-deps

  // A TRANSPORTER's vehicles of the category (owner 2026-11-12): Approved + active vehicles of an Approved, unblocked transporter, with the driver details the owner saved (the
  // vehicle's driver has no app). Admin can phone the owner or the driver.
  const fleetRows = useMemo(() => {
    if (!chosen) return [];
    const owners = new Map((drivers || []).filter((d) => d && d.fleetOwner && d.kyc === "Approved" && !d.blacklisted).map((d) => [d.mobile, d]));
    const priv = new Map((fleetPrivate || []).map((p) => [p.id, p]));
    return (fleetVehicles || [])
      .filter((v) => v && v.kyc === "Approved" && v.active !== false && Number(v.capacityKg) > 0 && owners.has(v.ownerMobile) && priv.has(v.id))
      .filter((v) => categoryIndexForKg(Number(v.capacityKg), options) === chosen.index)
      .filter((v) => !isBusy({ mobile: v.id, fleetVehicleId: v.id, vehicleSpec: { capacityKg: Number(v.capacityKg) } }, `fv:${v.id}`))
      .map((v) => ({ v, owner: owners.get(v.ownerMobile), priv: priv.get(v.id) }))
      .sort((a, b) => (b.owner.online ? 1 : 0) - (a.owner.online ? 1 : 0));
  }, [fleetVehicles, fleetPrivate, drivers, chosen, options, bookings, scheduledFor, ringed]); // eslint-disable-line react-hooks/exhaustive-deps

  // ONE ACTION PER ROW (owner 2026-12-16: "ordinary driver follows the same bidding format only"): Send puts a BIDDING request on that one phone -- an ordinary driver's own, or the OWNER's for
  // ONE transporter vehicle. He sends a fare, and the bids show on his row for Admin to pick (adminAcceptBid). There is no Book (assign at once) any more.
  const doSend = async () => {
    if (!confirming || !ready || working) return;
    const target = confirming;
    setWorking(true); setError(""); setRingErr(null);
    const res = await adminRingDriver({
      customerMobile, customerName: customerName.trim(),
      ...(target.fleetVehicleId ? { fleetVehicleId: target.fleetVehicleId } : { driverMobile: target.mobile }),
      pickup, drop, pickupLat: pickupCoords.lat, pickupLng: pickupCoords.lng, dropLat: dropCoords.lat, dropLng: dropCoords.lng,
      pickupPlaceId, dropPlaceId, placeLang: lang,
      fare: chosenFare.fare, tierMaxKg: chosenFare.tierMaxKg, listCategory: chosen.index,
      listCategoryKg: chosen.index >= options.length - 1 ? 999999 : chosen.capacityKg,
      distance: km, scheduledFor,
      ...(returnTrip ? { returnTrip: true, oneWayFare: chosenFare.oneWayFare, returnFare: chosenFare.returnFare, returnPct: Number(returnPct) || 0 } : {}),
    });
    setWorking(false);
    setConfirming(null);
    // The sheet STAYS OPEN (owner 2026-11-28): the result shows as a live status on this row.
    if (res && res.ok) { setRinged((r) => ({ ...r, [target.key]: { bookingId: res.bookingId, mobile: target.mobile, name: target.name, appOpen: !!res.appOpen, at: Date.now() } })); return; }
    setRingErr({ key: target.key, text: failText(res, lang) });
  };
  const sendState = (key) => {
    const e = ringed[key] || null;
    const b = e ? (bookings || []).find((x) => x.id === e.bookingId) || null : null;
    const st = ringStatusOf(e, b);
    return { e, st, active: !!st && ["ringing", "bids", "accepted", "enroute", "active"].includes(st.key) }; // while a request is live for him there is no second Send
  };
  const sendButton = (target) => !sendState(target.key).active && (
    <button type="button" data-admin-ring-btn onClick={() => { setConfirming(target); setError(""); }} className="px-3 py-2.5 rounded-lg text-xs font-extrabold" style={{ background: C.marigold, color: C.ink }}>{T(lang, "Ring", "रिंग", "रिंग")}</button>
  );
  const sendDetails = (target) => {
    const { e, st } = sendState(target.key);
    const tn = st ? (RING_TONES[st.tone] || RING_TONES.grey) : null;
    return (
      <>
        {st && (
          <div data-admin-ring-status={st.key} className="mt-2 flex items-center rounded-lg px-2.5 py-2" style={{ background: tn.bg, border: `1px solid ${tn.bd}` }}>
            <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold min-w-0 break-words" style={{ background: "#fff", color: tn.fg, border: `1px solid ${tn.bd}` }}>
              <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 9999, background: tn.bd, display: "inline-block" }} />
              {T(lang, st.en, st.hi, st.mr)}
            </span>
          </div>
        )}
        {st && st.key === "bids" && <AdminBidPicker bookingId={e.bookingId} lang={lang} />}
        {st && (st.key === "accepted" || st.key === "enroute") && <AdminPickupOtp bookingId={e.bookingId} lang={lang} />}
        {ringErr && ringErr.key === target.key && <p data-admin-ring-error className="mt-2 text-xs font-bold" style={{ color: C.safety }}>{ringErr.text}</p>}
        {confirming && confirming.key === target.key && (
          <div data-admin-book-confirm className="mt-2 rounded-lg p-2.5 space-y-2" style={{ background: "#FFF8E1", border: `1px solid ${C.marigoldDeep}` }}>
            <div className="text-xs" style={{ color: C.ink }}>
              {T(lang, `Send this request to ${confirming.name} for ${customerName.trim()} (${customerMobile})? His phone rings, he sends a fare, and you pick one here. Nobody else sees it.`,
                `${customerName.trim()} (${customerMobile}) के लिए यह रिक्वेस्ट ${confirming.name} को भेजें? उसके फ़ोन पर घंटी बजेगी, वह भाड़ा भेजेगा और आप यहाँ से एक चुनेंगे। किसी और को नहीं दिखेगी।`,
                `${customerName.trim()} (${customerMobile}) साठी ही विनंती ${confirming.name} ला पाठवायची? त्याच्या फोनवर रिंग वाजेल, तो भाडे पाठवेल आणि तुम्ही येथून एक निवडाल. इतर कोणाला दिसणार नाही.`)}
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={working} data-admin-book-confirm-yes onClick={doSend} className="flex-1 rounded-lg py-2 text-xs font-extrabold" style={{ background: working ? "#E5EAF2" : C.success, color: working ? "#9AA3B0" : "#fff" }}>{working ? T(lang, "Ringing…", "रिंग हो रही है…", "रिंग होत आहे…") : T(lang, "Yes, ring", "हाँ, रिंग करें", "होय, रिंग करा")}</button>
              <button type="button" disabled={working} onClick={() => setConfirming(null)} className="flex-1 rounded-lg py-2 text-xs font-extrabold" style={{ background: C.bg, color: C.ink, border: `1px solid ${C.line}` }}>{T(lang, "Cancel", "रद्द करें", "रद्द करा")}</button>
            </div>
          </div>
        )}
      </>
    );
  };

  const label = "text-[11px] font-bold mb-1";
  return (
    <div data-admin-book-for-customer className="fixed inset-0 z-[80] flex items-end justify-center" style={{ background: "rgba(15,27,45,0.55)" }}>
      <div className="w-full max-w-sm rounded-t-2xl overflow-hidden max-h-[92vh] flex flex-col relative" style={{ background: C.paper }} onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 flex items-center justify-between shrink-0" style={{ background: C.navy }}>
          <h3 className="text-sm font-bold" style={{ color: "#fff" }}>{T(lang, "Book for a customer", "ग्राहक के लिए बुक करें", "ग्राहकासाठी बुक करा")}</h3>
          <button onClick={onClose} className="text-base font-bold" style={{ color: "#fff" }} aria-label="Close">✕</button>
        </div>
        <div className="p-4 space-y-3 overflow-y-auto">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className={label} style={{ color: C.inkSoft }}>{T(lang, "Customer mobile", "ग्राहक मोबाइल", "ग्राहक मोबाइल")}</div>
              <input data-admin-book-mobile inputMode="numeric" className={inputCls} style={inputStyle} value={customerMobile} onChange={(e) => setCustomerMobile(digitsOnly(e.target.value, 10))} placeholder="10 digits" />
            </div>
            <div>
              <div className={label} style={{ color: C.inkSoft }}>{T(lang, "Customer name", "ग्राहक का नाम", "ग्राहकाचे नाव")}</div>
              <input data-admin-book-name className={inputCls} style={inputStyle} value={customerName} onChange={(e) => setCustomerName(cleanNameInput(e.target.value))} />
            </div>
          </div>
          <div className="space-y-2">
            <LocationField lang={lang} value={pickup}
              onChange={(e) => { setPickup(e.target.value); setPickupCoords(null); setPickupPlaceId(null); }}
              onPlaceSelected={(p) => { setPickup(p.name); setPickupCoords({ lat: p.lat, lng: p.lng }); setPickupPlaceId(p.placeId || null); }}
              mapsReady={mapsReady} placeholder={T(lang, "Pickup", "पिकअप", "पिकअप")} />
            <LocationField lang={lang} value={drop}
              onChange={(e) => { setDrop(e.target.value); setDropCoords(null); setDropPlaceId(null); }}
              onPlaceSelected={(p) => { setDrop(p.name); setDropCoords({ lat: p.lat, lng: p.lng }); setDropPlaceId(p.placeId || null); }}
              mapsReady={mapsReady} placeholder={T(lang, "Drop", "ड्रॉप", "ड्रॉप")} />
            {km > 0 && <div className="text-xs font-extrabold" style={{ color: C.ink }}>{formatTripKm(km, lang)}{returnTrip ? ` · ↔ ${T(lang, "Round trip", "राउंड ट्रिप", "राउंड ट्रिप")}` : ""}</div>}
          </div>
          {when === "advance" && (
            <div className="grid grid-cols-1 gap-1.5" data-admin-book-days>
              {days.map((d) => (
                <button key={d.key} type="button" onClick={() => setAdvanceDate(d.key)} className="rounded-lg py-2 text-xs font-bold"
                  style={{ background: advanceDate === d.key ? "#E8F7EE" : C.bg, border: `1px solid ${advanceDate === d.key ? C.success : C.line}`, color: C.ink }}>{d.label}</button>
              ))}
            </div>
          )}
          <div data-admin-book-categories className="space-y-1">
            <div className={label} style={{ color: C.inkSoft }}>{T(lang, "Vehicle category", "गाड़ी की श्रेणी", "वाहनाची श्रेणी")}</div>
            {chosen && !changingCategory ? (
              <button type="button" data-admin-book-category-chosen onClick={() => setChangingCategory(true)} className="w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left" style={{ background: "#E8F7EE", border: `1px solid ${C.success}` }}>
                <span className="text-xs font-bold break-words min-w-0" style={{ color: C.ink }}>{chosen.label}</span>
                <span className="text-[11px] font-bold underline shrink-0" style={{ color: C.navy }}>{T(lang, "Change", "बदलें", "बदला")}</span>
              </button>
            ) : options.map((o) => {
              const on = categoryIndex === o.index;
              return (
                <button key={o.index} type="button" data-admin-book-category={o.index} onClick={() => { setCategoryIndex(o.index); setChangingCategory(false); setConfirming(null); setError(""); }}
                  className="w-full rounded-lg px-3 py-2 text-left"
                  style={{ background: on ? "#E8F7EE" : C.bg, border: `1px solid ${on ? C.success : C.line}` }}>
                  <span className="text-xs font-bold break-words min-w-0" style={{ color: C.ink }}>{o.label}</span>
                </button>
              );
            })}
          </div>
          {chosen && !placesReady && <p data-admin-book-places-wait className="text-[11px] font-bold" style={{ color: C.inkSoft }}>{T(lang, "Choose Pickup and Drop from the suggestions to see the drivers.", "ड्राइवर देखने के लिए सुझावों में से पिकअप और ड्रॉप चुनें।", "ड्रायव्हर पाहण्यासाठी सूचनांमधून पिकअप आणि ड्रॉप निवडा.")}</p>}
          {ready && (
            <div data-admin-book-drivers className="space-y-1.5">
              <div className="text-[11px] font-bold" style={{ color: C.inkSoft }}>{T(lang, `Drivers (${rows.length}) — call, then Ring`, `ड्राइवर (${rows.length}) — फ़ोन करें, फिर रिंग करें`, `ड्रायव्हर (${rows.length}) — फोन करा, मग रिंग करा`)}</div>
              {rows.length === 0 && fleetRows.length === 0 && <p className="text-xs text-center py-3" style={{ color: C.inkSoft }}>{T(lang, "No free Approved driver in this category.", "इस श्रेणी में कोई खाली अप्रूव्ड ड्राइवर नहीं।", "या श्रेणीत कोणताही रिकामा मंजूर ड्रायव्हर नाही.")}</p>}
              {rows.map(({ d, kmAway }) => {
                const g = gpsStatus(d, lang);
                const target = { key: `d:${d.mobile}`, mobile: d.mobile, name: d.name };
                return (
                  <div key={d.mobile} data-admin-book-driver={d.mobile} className="rounded-lg p-2.5" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold break-words min-w-0" style={{ color: C.ink }}>{d.name || "—"}</div>
                        <div className="text-[11px]" style={{ color: C.inkSoft }}>{d.mobile} · {vehicleCategoryText(d.vehicleSpec.capacityKg, lang)}</div>
                        <div className="text-[11px] flex items-center gap-1.5 mt-0.5" style={{ color: C.inkSoft }}>
                          <span className="font-bold" style={{ color: d.online ? C.success : C.inkSoft }}>{d.online ? T(lang, "On duty", "ड्यूटी पर", "ड्युटीवर") : T(lang, "Off duty", "ड्यूटी बंद", "ड्युटी बंद")}</span>
                          <span>· GPS {g.label}</span>
                          {kmAway != null && <span>· {Math.round(kmAway)} km</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a href={`tel:+91${d.mobile}`} data-admin-book-call className="p-2.5 rounded-lg flex items-center justify-center" style={{ background: C.success, color: "#fff" }} aria-label="Call"><Phone size={16} /></a>
                        {sendButton(target)}
                      </div>
                    </div>
                    {sendDetails(target)}
                  </div>
                );
              })}
            </div>
          )}
          {ready && fleetRows.length > 0 && (
            <div data-admin-book-fleet className="space-y-1.5">
              <div className="text-[11px] font-bold" style={{ color: C.inkSoft }}>{T(lang, `Transporters' vehicles (${fleetRows.length}) — call the owner or the driver, then Ring`, `ट्रांसपोर्टर की गाड़ियाँ (${fleetRows.length}) — मालिक या ड्राइवर को फ़ोन करें, फिर रिंग करें`, `ट्रान्सपोर्टरची वाहने (${fleetRows.length}) — मालक किंवा ड्रायव्हरला फोन करा, मग रिंग करा`)}</div>
              {fleetRows.map(({ v, owner, priv }) => {
                const target = { key: `fv:${v.id}`, mobile: owner.mobile, fleetVehicleId: v.id, name: `${priv.vehicleNumber || v.vehicleName} (${owner.name || owner.mobile})` };
                return (
                  <div key={v.id} data-admin-book-fleet-vehicle={v.id} className="rounded-lg p-2.5" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold break-words min-w-0" style={{ color: C.ink }}>{priv.vehicleNumber || v.vehicleName || "—"} <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: C.bg, color: C.inkSoft }}>{T(lang, "Transporter", "ट्रांसपोर्टर", "ट्रान्सपोर्टर")}</span></div>
                        <div className="text-[11px]" style={{ color: C.inkSoft }}>{vehicleCategoryText(v.capacityKg, lang)}</div>
                        <div className="text-[11px]" style={{ color: C.inkSoft }}>{T(lang, "Owner", "मालिक", "मालक")}: {owner.name || "—"} · {owner.mobile}</div>
                        <div className="text-[11px]" style={{ color: C.inkSoft }}>{T(lang, "Driver", "ड्राइवर", "ड्रायव्हर")}: {priv.driverName} · {priv.driverMobile}</div>
                        <div className="text-[11px] font-bold" style={{ color: owner.online ? C.success : C.inkSoft }}>{owner.online ? T(lang, "Owner on duty", "मालिक ड्यूटी पर", "मालक ड्युटीवर") : T(lang, "Owner off duty", "मालिक ड्यूटी बंद", "मालक ड्युटी बंद")}</div>
                      </div>
                      <div className="flex flex-col items-stretch gap-1.5 shrink-0">
                        <a href={`tel:+91${owner.mobile}`} data-admin-book-call-owner className="px-2.5 py-2 rounded-lg flex items-center justify-center gap-1 text-[11px] font-extrabold" style={{ background: C.success, color: "#fff" }}><Phone size={13} /> {T(lang, "Owner", "मालिक", "मालक")}</a>
                        {priv.driverMobile && <a href={`tel:+91${priv.driverMobile}`} data-admin-book-call-fleet-driver className="px-2.5 py-2 rounded-lg flex items-center justify-center gap-1 text-[11px] font-extrabold" style={{ background: C.success, color: "#fff" }}><Phone size={13} /> {T(lang, "Driver", "ड्राइवर", "ड्रायव्हर")}</a>}
                        {sendButton(target)}
                      </div>
                    </div>
                    {sendDetails(target)}
                  </div>
                );
              })}
            </div>
          )}
          {error && <p data-admin-book-error className="text-xs font-bold" style={{ color: C.safety }}>{error}</p>}
        </div>
      </div>
    </div>
  );
}
