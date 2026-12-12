// AGREED FARE screens (owner 2026-12-12; rules in src/agreedFareRules.js, server in functions/agreedFare.js; contract N87).
//   <AgreeFare>       the step between "a driver accepted" and the pickup OTP, shown to BOTH the customer and the driver: route, the other person's name with a Call button (the number is not
//                     printed -- the phone's dialer opens), and one box "Enter the agreed fare". Whoever enters it first moves both phones on to the OTP (the booking updates live).
//                     `topSlot` = an optional card shown above everything (the transporter's "Send on WhatsApp to your driver" card, owner 2026-12-12).
//   <AgreedFareStrip> after that, until loading starts: "Fare Rs X, entered by the driver" and, for the OTHER person, a "Wrong fare" button that tells Admin.
import { useState } from "react";
import { Loader2, Phone } from "lucide-react";
import { C, fmt, bookingCategoryText, formatTripKm } from "./App.jsx";
import { setAgreedFareCall, reportWrongFareCall, markFareCallCall } from "./firebaseClient";
import { cleanFareInput, isFareInputValid } from "./agreedFareRules.js";

const L = (lang, en, hi, mr) => (lang === "en" ? en : lang === "mr" ? mr : hi);

export function AgreeFare({ booking: b, side, lang, onCancel, topSlot = null }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [calledHere, setCalledHere] = useState(false); // this phone tapped Call (works even if the server stamp could not be saved)
  const isCustomer = side === "customer";
  const otherName = isCustomer ? (b.fleetBooking ? (b.ownerName || b.driverName) : b.driverName) : (b.customerName || "");
  const otherMobile = isCustomer ? b.driverMobile : b.customerMobile;
  // CALL FIRST (owner 2026-12-13): the fare box is locked until EITHER person has tapped Call (the server stamp `fareCallAt` unlocks both phones). No number to call = nothing to wait for = unlocked.
  const unlocked = !otherMobile || calledHere || !!b.fareCallAt;
  const valid = unlocked && isFareInputValid(value);
  const tappedCall = () => { setCalledHere(true); if (!b.fareCallAt) markFareCallCall(b.id); };
  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true); setError("");
    const r = await setAgreedFareCall(b.id, Number(cleanFareInput(value)));
    if (r && r.ok) return; // stay on the spinner: the booking updates live and the OTP step opens by itself
    setBusy(false);
    setError(r && r.reason === "bad_fare" ? L(lang, "Enter a fare between ₹1 and ₹999999.", "₹1 से ₹999999 के बीच किराया डालें।", "₹1 ते ₹999999 दरम्यान भाडे टाका.")
      : L(lang, "Couldn't save the fare -- check your internet and try again.", "किराया सेव नहीं हो सका -- इंटरनेट जांचें और फिर कोशिश करें।", "भाडे सेव्ह झाले नाही -- इंटरनेट तपासा आणि पुन्हा प्रयत्न करा."));
  };
  const cancel = () => { const err = onCancel && onCancel(); if (typeof err === "string" && err) setError(err); };
  return (
    <div data-agree-fare data-agree-fare-side={side} className="px-5 pt-4 pb-6 space-y-3">
      {topSlot}
      <div className="rounded-2xl p-3" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
        <div className="flex items-start gap-2.5"><span className="mt-1.5 w-2.5 h-2.5 rounded-full shrink-0" style={{ background: C.success }} /><span className="text-sm font-semibold break-words min-w-0" style={{ color: C.ink }}>{b.pickup}</span></div>
        <div className="flex items-start gap-2.5 mt-2"><span className="mt-1.5 w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: C.navy }} /><span className="text-sm font-semibold break-words min-w-0" style={{ color: C.ink }}>{b.drop}</span></div>
        {(bookingCategoryText(b, lang) || formatTripKm(b.distance, lang)) && (
          <div data-agree-fare-tags className="mt-2 flex flex-wrap items-center gap-2">
            {bookingCategoryText(b, lang) && <span className="text-xs font-bold rounded-full px-2.5 py-1" style={{ background: "#E8EEF8", color: C.inkSoft }}>{bookingCategoryText(b, lang)}</span>}
            {formatTripKm(b.distance, lang) && <span data-agree-fare-km className="text-xs font-bold rounded-full px-2.5 py-1" style={{ background: "#E8EEF8", color: C.inkSoft }}>{formatTripKm(b.distance, lang)}</span>}
          </div>
        )}
      </div>
      <div className="rounded-2xl p-3" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
        <div className="text-xs font-bold" style={{ color: C.inkSoft }}>{isCustomer ? L(lang, "Your driver", "आपका ड्राइवर", "तुमचा ड्रायव्हर") : L(lang, "Your customer", "आपका ग्राहक", "तुमचा ग्राहक")}</div>
        <div className="text-base font-extrabold break-words" style={{ color: C.ink }}>{otherName || "—"}</div>
        <div data-agree-fare-note className="mt-2 text-sm font-bold" style={{ color: C.ink }}>{isCustomer
          ? L(lang, "Call the driver and finalise the fare, then enter the fare and proceed", "ड्राइवर को फ़ोन करके किराया तय करें, फिर किराया डालकर आगे बढ़ें", "ड्रायव्हरला फोन करून भाडे ठरवा, मग भाडे टाकून पुढे जा")
          : L(lang, "Call the customer and finalise the fare, then enter the fare and proceed", "ग्राहक को फ़ोन करके किराया तय करें, फिर किराया डालकर आगे बढ़ें", "ग्राहकाला फोन करून भाडे ठरवा, मग भाडे टाकून पुढे जा")}</div>
        {otherMobile && (
          <a data-agree-fare-call onClick={tappedCall} href={`tel:+91${String(otherMobile).replace(/\D/g, "").slice(-10)}`} className="mt-2 flex items-center justify-center gap-2 rounded-xl py-3.5 text-base font-extrabold text-white" style={{ background: C.success, textDecoration: "none" }}>
            <Phone size={18} color="#fff" /> {isCustomer ? L(lang, "Call driver", "ड्राइवर को फ़ोन करें", "ड्रायव्हरला फोन करा") : L(lang, "Call customer", "ग्राहक को फ़ोन करें", "ग्राहकाला फोन करा")}
          </a>
        )}
      </div>
      <div data-agree-fare-section data-locked={unlocked ? "false" : "true"} aria-disabled={!unlocked} className="space-y-3" style={{ opacity: unlocked ? 1 : 0.45, pointerEvents: unlocked ? "auto" : "none" }}>
      <h2 className="text-lg font-extrabold" style={{ color: C.ink }}>{L(lang, "Enter the agreed fare", "तय किराया डालें", "ठरलेले भाडे टाका")}</h2>
      <div className="flex items-center gap-2 rounded-xl px-3" style={{ border: `2px solid ${C.line}`, background: C.paper }}>
        <span className="text-2xl font-extrabold" style={{ color: C.inkSoft }}>₹</span>
        <input data-agree-fare-input aria-label={L(lang, "Fare", "किराया", "भाडे")} inputMode="numeric" autoComplete="off" disabled={busy || !unlocked}
          className="flex-1 py-3 text-2xl font-extrabold outline-none bg-transparent min-w-0" style={{ color: C.ink }} placeholder={L(lang, "Enter fare", "किराया डालें", "भाडे टाका")}
          value={value} onChange={(e) => { setValue(cleanFareInput(e.target.value)); setError(""); }} />
      </div>
      {error && <div data-agree-fare-error className="text-xs font-semibold" style={{ color: C.safety }}>{error}</div>}
      <button data-agree-fare-go onClick={submit} disabled={!valid || busy} className="w-full rounded-xl py-4 text-base font-extrabold"
        style={{ background: valid && !busy ? C.marigold : "#E5EAF2", color: valid && !busy ? "#000000" : "#9AA3B0" }}>
        {busy ? <span className="inline-flex items-center justify-center gap-2"><Loader2 size={18} className="animate-spin" />{L(lang, "Saving...", "सेव हो रहा है...", "सेव्ह होत आहे...")}</span> : L(lang, "Continue", "आगे बढ़ें", "पुढे जा")}
      </button>
      </div>
      {!unlocked && <div data-agree-fare-locked className="text-xs font-semibold text-center" style={{ color: C.inkSoft }}>{L(lang, "The fare box opens once you tap Call.", "Call दबाने के बाद ही किराया डाल सकेंगे।", "Call दाबल्यावरच भाडे टाकता येईल.")}</div>}
      {onCancel && (
        <div className="flex justify-end">
          <button data-agree-fare-cancel onClick={cancel} disabled={busy} className="text-sm font-semibold" style={{ color: C.safety }}>{L(lang, "Cancel ride", "राइड रद्द करें", "राइड रद्द करा")}</button>
        </div>
      )}
    </div>
  );
}

export function AgreedFareStrip({ booking: b, side, lang }) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const by = b.fareEnteredBy === "customer" ? L(lang, "the customer", "ग्राहक", "ग्राहक") : L(lang, "the driver", "ड्राइवर", "ड्रायव्हर");
  const reported = sent || !!b.fareDispute;
  const mine = b.fareEnteredBy === side;
  const report = async () => { if (busy || reported) return; setBusy(true); const r = await reportWrongFareCall(b.id); setBusy(false); if (r && r.ok) setSent(true); };
  return (
    <div data-agreed-fare-strip className="rounded-xl px-3 py-2.5 mb-3 flex items-center justify-between gap-2" style={{ background: "#E8F7EE", border: `1px solid ${C.success}` }}>
      <div className="min-w-0">
        <div className="text-base font-extrabold" style={{ color: C.ink }}>{L(lang, "Fare", "किराया", "भाडे")} {fmt(b.fare)}</div>
        <div className="text-[11px] font-semibold" style={{ color: C.inkSoft }}>{L(lang, `Entered by ${by}`, `${by} ने डाला`, `${by} ने टाकले`)}</div>
      </div>
      {!mine && (
        <button data-wrong-fare onClick={report} disabled={busy || reported} className="shrink-0 rounded-lg px-3 py-2 text-xs font-extrabold"
          style={{ background: reported ? "#E5EAF2" : "#FFFFFF", color: reported ? "#6B7686" : C.safety, border: `1.5px solid ${reported ? "#E5EAF2" : C.safety}` }}>
          {reported ? L(lang, "Reported ✓", "बताया ✓", "कळवले ✓") : L(lang, "Wrong fare", "गलत किराया", "चुकीचे भाडे")}
        </button>
      )}
    </div>
  );
}
