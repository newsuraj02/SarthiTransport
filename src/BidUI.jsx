// BIDDING screens (owner 2026-12-15; rules in src/biddingRules.js, server in functions/bidding.js; contract N101).
//   <BidBox>     on the DRIVER's new-load card: a box for the fare + a Send button (a transporter picks the vehicle first). After sending the card shows only <BidWaiting> (spinner + "waiting for the customer", owner 2026-12-15);
//   <BidLostToast> tells the driver "the customer booked another driver" when his bid is lost.
//   <BidsPanel>  on the CUSTOMER's waiting screen: the fares drivers sent, lowest first; ONE tap picks it and the server assigns that driver (owner 2026-12-15: no second tap).
import { useEffect, useRef, useState } from "react";
import { Loader2, Truck, Clock3 } from "lucide-react";
import { C, fmt, vehicleCategoryText } from "./App.jsx";
import { firestoreReady, subscribeWhere } from "./firestoreStore";
import { submitBidCall, withdrawBidCall, acceptBidCall, autoBookNowCall } from "./firebaseClient";
import { formatKgNumber } from "./kgFormat.js";
import { cleanFareInput, isFareInputValid } from "./agreedFareRules.js";
import { openBidsFor, bidReasonText } from "./biddingRules.js";
import { estimateTag, estimateTooHigh, estimateChips, liveEstimate } from "./estimateFare.js";

const L = (lang, en, hi, mr) => (lang === "en" ? en : lang === "mr" ? mr : hi);

// ESTIMATE FARE RANGE (owner 2026-12-29, contract N142). An ESTIMATE only -- never a fixed / final / guaranteed fare (no such wording anywhere): drivers send their own fares and the customer chooses.
// <EstimateRange> is the customer's box (review screen before Send, and the waiting screen); the driver's version lives inside <BidBox>. `estimate` = { low, mid, high, ... } (booking.estimate, or the live one before booking).
const ESTIMATE_TAG_STYLE = { within: { bg: "#E8F7EE", fg: "#0B7A3B" }, below: { bg: "#E6F0FF", fg: "#0052CC" }, above: { bg: "#FFF1E0", fg: "#B45309" } };
export function EstimateRange({ estimate, lang, compact = false, roundTrip = false }) {
  if (!estimate || !Number.isFinite(Number(estimate.low)) || !Number.isFinite(Number(estimate.high))) return null;
  return (
    <div data-estimate-range className="rounded-xl text-center" style={{ background: "#FFF8E1", border: `1.5px solid ${C.marigoldDeep}`, padding: compact ? "6px 10px" : "10px 12px" }}>
      <div className="text-[11px] font-bold" style={{ color: C.inkSoft }}>{L(lang, "Expected fare range", "अनुमानित भाड़ा रेंज", "अपेक्षित भाडे रेंज")}{roundTrip ? L(lang, " · Round trip (both ways)", " · राउंड ट्रिप (आना-जाना)", " · राउंड ट्रिप (जाणे-येणे)") : ""}</div>
      <div data-estimate-amount className={compact ? "text-lg font-black" : "text-2xl font-black"} style={{ color: C.ink }}>{fmt(estimate.low)} – {fmt(estimate.high)}</div>
      <div className="text-[11px] font-semibold" style={{ color: C.inkSoft }}>{L(lang, "Estimate only. Drivers will send their own fares and you choose.", "सिर्फ़ अंदाज़ा। ड्राइवर अपना भाड़ा भेजेंगे, चुनाव आपका।", "फक्त अंदाज. ड्रायव्हर स्वतःचे भाडे पाठवतील, निवड तुमची.")}</div>
    </div>
  );
}
// "Price 0-3km" box (owner 2026-12-29, N145): the ONLY price a customer sees -- the base fare range for the first 3 km of the vehicle's category (never the trip's range). `inline` = one slim row (the driver's card).
export function BasePriceBox({ categoryKg, lang, inline = false }) {
  const r = Number.isFinite(Number(categoryKg)) ? liveEstimate(Number(categoryKg), 3) : null;
  if (!r) return null;
  const pill = <span className="inline-block rounded-md px-2 py-0.5 text-sm font-black" style={{ color: "#FFFFFF", background: C.navy }}>{L(lang, "Price 0-3km", "कीमत 0-3 किमी", "किंमत 0-3 किमी")}</span>;
  return (
    <div data-base-price className={inline ? "rounded-lg px-2 py-1.5 flex items-center justify-center gap-2" : "rounded-xl text-center px-3 py-2"} style={{ background: "#FFF6CC", border: "2px solid #E0A800" }}>
      {pill}
      <span data-base-price-amount className={inline ? "text-lg font-black" : "block mt-1 text-2xl font-black"} style={{ color: C.ink }}>{fmt(r.low)} – {fmt(r.high)}</span>
    </div>
  );
}
// "Within / Below / Above estimate" chip on a driver's fare card (customer waiting screen).
export function EstimateTagChip({ estimate, fare, lang }) {
  const t = estimateTag(estimate, fare);
  if (!t) return null;
  const st = ESTIMATE_TAG_STYLE[t];
  const txt = t === "within" ? L(lang, "Within estimate", "अंदाज़े के अंदर", "अंदाजात") : t === "below" ? L(lang, "Below estimate", "अंदाज़े से कम", "अंदाजापेक्षा कमी") : L(lang, "Above estimate", "अंदाज़े से ऊपर", "अंदाजापेक्षा जास्त");
  return <span data-estimate-tag={t} className="inline-block text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: st.bg, color: st.fg }}>{txt}</span>;
}

export function BidBox({ booking: b, driver, fleetFree = [], fleetPrivateById = {}, lang, onDecline, declining = false }) {
  // Owner 2026-12-29: the fare box opens PRE-FILLED with the calculated estimate (the middle figure of the trip range); the driver edits it or taps Send to accept it as it is.
  const [value, setValue] = useState(() => { const m = b.estimate ? Math.round(Number(b.estimate.mid) / 10) * 10 : NaN; return Number.isFinite(m) && m > 0 ? String(m) : ""; }); // the SAME figure as the middle chip
  const [vehicleId, setVehicleId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const isFleet = !!driver.fleetOwner;
  const chosen = isFleet ? (fleetFree.find((pv) => pv.fleetVehicleId === vehicleId) || fleetFree[0] || null) : null;
  // The ring screen's Accept only opens the load (driverRespondBooking): put the cursor in the fare box.
  useEffect(() => {
    const go = () => { if (inputRef.current) inputRef.current.focus(); };
    const onFocus = (e) => { if (e.detail === b.id) go(); };
    window.addEventListener("sarthi-bid-focus", onFocus);
    const f = typeof window !== "undefined" ? window.__sarthiBidFocus : null;
    if (f && f.id === b.id && Date.now() - f.at < 15000) { const t = setTimeout(go, 300); return () => { clearTimeout(t); window.removeEventListener("sarthi-bid-focus", onFocus); }; }
    return () => window.removeEventListener("sarthi-bid-focus", onFocus);
  }, [b.id]);
  const noVehicle = isFleet && !chosen;
  const valid = isFareInputValid(value) && !noVehicle && !busy;
  // ESTIMATE SIGNAL (owner 2026-12-29): the same range the customer was shown; chips fill the box; a fare far above it asks "send anyway?" once. Nothing is ever blocked.
  const est = b.estimate && Number.isFinite(Number(b.estimate.low)) && Number.isFinite(Number(b.estimate.high)) ? b.estimate : null;
  const chips = estimateChips(est);
  const [warned, setWarned] = useState(false);
  const tooHigh = !!est && isFareInputValid(value) && estimateTooHigh(est, Number(cleanFareInput(value)));
  useEffect(() => { setWarned(false); }, [value]);
  const send = async () => {
    if (!valid) return;
    if (tooHigh && !warned) { setWarned(true); return; } // first tap: soft warning; "Send anyway" / a second tap sends
    setBusy(true); setError("");
    const r = await submitBidCall(b.id, Number(cleanFareInput(value)), isFleet ? chosen.fleetVehicleId : null);
    setBusy(false);
    if (r && r.ok) { setValue(""); return; } // the card turns into the "waiting for the customer" state by itself (the bid arrives live)
    setError(bidReasonText(r && r.reason, lang));
  };
  const decline = async () => { onDecline && onDecline(); };
  return (
    <div data-bid-box className="space-y-1.5">
      {isFleet && (
        fleetFree.length === 0
          ? <div className="rounded-lg p-2 text-xs font-bold text-center" style={{ background: C.paper, border: `1.5px solid ${C.safety}`, color: C.safety }}>{L(lang, "No free vehicle of yours fits this load.", "आपकी कोई खाली गाड़ी इस लोड के लिए फिट नहीं।", "तुमची कोणतीही रिकामी गाडी या लोडसाठी योग्य नाही.")}</div>
          : fleetFree.length === 1 ? null /* one free vehicle is picked for him -- no tag (owner 2026-12-15) */ : (
            <div data-bid-vehicles className="space-y-1">
              {fleetFree.slice(0, 6).map((pv) => {
                const p = fleetPrivateById[pv.fleetVehicleId] || {};
                const on = chosen && chosen.fleetVehicleId === pv.fleetVehicleId;
                return (
                  <button key={pv.fleetVehicleId} type="button" data-bid-vehicle={pv.fleetVehicleId} onClick={() => setVehicleId(pv.fleetVehicleId)} className="w-full rounded-lg px-2.5 py-1.5 text-left"
                    style={on ? { background: C.metallicGreen, color: "#fff" } : { background: C.paper, color: C.ink, border: `1.5px solid ${C.line}` }}>
                    <div className="text-xs font-black break-words">{on ? "✓ " : ""}{p.vehicleNumber || pv.vehicleSpec.type} · {vehicleCategoryText(pv.vehicleSpec.capacityKg, lang) || `${formatKgNumber(pv.vehicleSpec.capacityKg)} kg`}{p.driverName ? ` · ${p.driverName}` : ""}</div>
                  </button>
                );
              })}
            </div>
          )
      )}
      <div data-bid-label className="bid-label-blink rounded-md px-2 py-1 text-[13px] font-black" style={{ background: "#FFE680", color: C.ink }}>{L(lang, "Enter the trip fare at the market rate", "ट्रिप के लिए भाड़ा मार्केट रेट से डालें", "ट्रिपसाठी भाडे मार्केट रेटने टाका")}</div>
      <BasePriceBox categoryKg={est && est.categoryKg} lang={lang} inline />
      {est && (
        <div data-estimate-signal className="rounded-lg px-2 py-1.5" style={{ background: "#FFF8E1", border: `1.5px solid ${C.marigoldDeep}` }}>
          <div className="text-[11px] font-bold text-center" style={{ color: C.inkSoft }}>{L(lang, "Estimate for this trip", "इस ट्रिप का अंदाज़ा", "या ट्रिपचा अंदाज")}</div>
          <div data-estimate-amount className="text-lg font-black text-center" style={{ color: C.ink }}>{fmt(est.low)} – {fmt(est.high)}</div>
          <div className="flex gap-1.5 mt-1">
            {chips.map((c) => (
              <button key={c} type="button" data-estimate-chip={c} onClick={() => setValue(String(c))} className="flex-1 rounded-md py-1 text-sm font-black" style={{ background: C.paper, border: `1.5px solid ${C.navy}`, color: C.navy }}>{fmt(c)}</button>
            ))}
          </div>
          <div className="text-[10px] font-semibold text-center mt-1" style={{ color: C.inkSoft }}>{L(lang, "Estimate only — quote your own fare.", "सिर्फ़ अंदाज़ा — अपना भाड़ा खुद बताएँ।", "फक्त अंदाज — तुमचे भाडे स्वतः सांगा.")}</div>
        </div>
      )}
      <div className="flex items-center rounded-lg px-3" style={{ background: C.paper, border: `2px solid ${C.marigoldDeep}` }}>
        <span className="text-lg font-black mr-1" style={{ color: C.navy }}>₹</span>
        <input ref={inputRef} data-bid-input value={value} onChange={(e) => setValue(cleanFareInput(e.target.value))} onFocus={(e) => e.target.select()} inputMode="numeric" maxLength={6}
          placeholder={L(lang, "Enter fare", "भाड़ा डालें", "भाडे टाका")} className="w-full py-1.5 text-xl font-black outline-none bg-transparent" style={{ color: C.ink }} />
      </div>
      {error && <div className="text-xs font-bold text-center" style={{ color: C.safety }}>{error}</div>}
      {warned && tooHigh && (
        <div data-estimate-warning className="rounded-lg p-2 text-xs font-bold text-center" style={{ background: "#FFF1E0", border: "1.5px solid #B45309", color: "#7A3A00" }}>
          {L(lang, "This fare is much higher than the estimate. The customer may reject it. Send anyway?", "ये भाड़ा अंदाज़े से काफ़ी ज़्यादा है। ग्राहक रिजेक्ट कर सकता है। फिर भी भेजें?", "हे भाडे अंदाजापेक्षा खूप जास्त आहे. ग्राहक नाकारू शकतो. तरीही पाठवायचे?")}
          <div className="grid grid-cols-2 gap-2 mt-1.5">
            <button type="button" data-estimate-change onClick={() => { setWarned(false); if (inputRef.current) inputRef.current.focus(); }} className="rounded-md py-1.5 font-black" style={{ background: C.paper, border: "1.5px solid #B45309", color: "#7A3A00" }}>{L(lang, "Change fare", "भाड़ा बदलें", "भाडे बदला")}</button>
            <button type="button" data-estimate-send-anyway onClick={send} className="rounded-md py-1.5 font-black text-white" style={{ background: "#B45309" }}>{L(lang, "Send anyway", "फिर भी भेजें", "तरीही पाठवा")}</button>
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" data-bid-decline disabled={declining || busy} onClick={decline} className="rounded-lg py-2.5 text-sm font-black" style={{ background: C.paper, border: `2px solid ${C.safety}`, color: C.safety, opacity: declining || busy ? 0.5 : 1 }}>
          {L(lang, "Reject", "अस्वीकार", "नाकारा")}
        </button>
        <button type="button" data-bid-send disabled={!valid} onClick={send} className="rounded-lg py-2.5 text-sm font-black text-white flex items-center justify-center gap-1.5"
          style={{ background: valid ? C.metallicGreen : "#B6C0CF", opacity: busy ? 0.7 : 1 }}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : null}{L(lang, "Send", "भेजें", "पाठवा")}
        </button>
      </div>
    </div>
  );
}

// After the fare was sent the card shows ONLY this (owner 2026-12-15: "just show the loading and waiting for customer response").
export function BidWaiting({ lang }) {
  return (
    <div data-bid-waiting-driver className="flex flex-col items-center justify-center gap-3 py-8 text-center">
      <Loader2 size={34} color={C.marigoldDeep} className="animate-spin" />
      <div className="text-base font-extrabold" style={{ color: C.ink }}>{L(lang, "Waiting for the customer's response…", "ग्राहक के जवाब का इंतज़ार…", "ग्राहकाच्या उत्तराची वाट पाहत आहे…")}</div>
    </div>
  );
}

// "The customer booked someone else": when this driver's bid turns `lost` (the customer picked another bid) a notice shows once, at the top of the driver's screen (owner 2026-12-15).
const LOST_SEEN_KEY = "sarthi_bid_lost_seen";
const readSeen = () => { try { return JSON.parse(localStorage.getItem(LOST_SEEN_KEY) || "[]"); } catch { return []; } };
export function BidLostToast({ driverMobile, lang }) {
  const [bids, setBids] = useState([]);
  const [hidden, setHidden] = useState(() => readSeen());
  useEffect(() => (firestoreReady && driverMobile ? subscribeWhere("bookingBids", "driverMobile", driverMobile, setBids) : undefined), [driverMobile]);
  const fresh = bids.filter((x) => x.status === "lost" && Date.now() - Number(x.updatedAt || 0) < 10 * 60 * 1000 && !hidden.includes(x.id || `${x.bookingId}__${x.driverMobile}`));
  const first = fresh[0] || null;
  const firstId = first ? (first.id || `${first.bookingId}__${first.driverMobile}`) : null;
  const close = () => {
    if (!firstId) return;
    const next = [...hidden, firstId].slice(-40);
    setHidden(next);
    try { localStorage.setItem(LOST_SEEN_KEY, JSON.stringify(next)); } catch { /* private window: the notice may show once more */ }
  };
  useEffect(() => { if (!firstId) return undefined; const t = setTimeout(close, 9000); return () => clearTimeout(t); }, [firstId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!first) return null;
  return (
    <div data-bid-lost className="fixed left-0 right-0 top-[28%] z-[70] px-4 pointer-events-none">
      <div className="mx-auto max-w-md rounded-xl px-4 py-3 flex items-center gap-3 shadow-lg pointer-events-auto" style={{ background: C.ink, color: "#fff" }}>
        <div className="flex-1 text-sm font-extrabold">{L(lang, "The customer booked another driver.", "ग्राहक ने किसी और ड्राइवर को बुक कर लिया।", "ग्राहकाने दुसऱ्या ड्रायव्हरला बुक केले.")}</div>
        <button type="button" data-bid-lost-ok onClick={close} className="rounded-lg px-3 py-1.5 text-xs font-black" style={{ background: "#fff", color: C.ink }}>OK</button>
      </div>
    </div>
  );
}

export function BidsPanel({ booking: b, lang }) {
  // The bids of THIS customer (scoped query: firestore.rules let only the booking's customer, the bidding driver and Admin read a bid).
  const [bids, setBids] = useState([]);
  useEffect(() => (firestoreReady && b.customerMobile ? subscribeWhere("bookingBids", "customerMobile", b.customerMobile, setBids) : undefined), [b.customerMobile]);
  const list = openBidsFor(bids, b.id);
  const [picking, setPicking] = useState(null);
  const [error, setError] = useState("");
  // AUTO-BOOK (owner 2026-12-17): two minutes after the FIRST fare the server books the best bid. This open screen asks for it the moment the clock is up (the server re-checks the clock, and a once-a-minute
  // server pass books it anyway when the app is closed). Only a customer's own Current booking: an Advance booking and an Admin request keep a manual choice.
  const firstBidAt = Number(b.firstBidAt) || 0;
  const autoApplies = b.bidding === true && !b.adminRing && !b.scheduledFor && firstBidAt > 0 && list.length > 0;
  useEffect(() => {
    if (!autoApplies) return undefined;
    let cancelled = false; let t2 = null;
    const fire = async () => { if (cancelled) return; const r = await autoBookNowCall(b.id); if (!cancelled && r && r.reason === "too_early") t2 = setTimeout(fire, 4000); };
    const t = setTimeout(fire, Math.max(0, firstBidAt + 120000 - Date.now()) + 1500);
    return () => { cancelled = true; clearTimeout(t); if (t2) clearTimeout(t2); };
  }, [autoApplies, firstBidAt, b.id]);
  const pick = async (bid) => {
    if (picking) return;
    setPicking(bid.driverMobile); setError("");
    const r = await acceptBidCall(b.id, bid.driverMobile);
    if (r && r.ok) return; // the booking updates live: this screen turns into the OTP screen by itself
    setPicking(null);
    setError(bidReasonText(r && r.reason, lang));
  };
  if (!list.length && b.noDriverNoticeAt) {
    // Every ring round is done and nobody sent a fare (owner 2026-12-17). The request stays open (a late fare would still show and be auto-booked) until it expires after 1 hour.
    return (
      <div data-bids-nodriver className="rounded-xl p-3 text-center text-sm font-bold" style={{ background: C.paper, border: `2px solid ${C.safety}`, color: C.safety }}>
        {L(lang, "We couldn't find a driver for your requirement. Please try again later or call us.", "आपकी ज़रूरत के हिसाब से अभी कोई ड्राइवर नहीं मिला। कृपया बाद में कोशिश करें या हमें कॉल करें।", "तुमच्या गरजेनुसार सध्या ड्रायव्हर मिळाला नाही. कृपया नंतर प्रयत्न करा किंवा आम्हाला कॉल करा.")}
      </div>
    );
  }
  if (!list.length) {
    return (
      <div className="space-y-2">
      <div data-bids-waiting className="rounded-xl p-3 text-center text-sm font-bold flex items-center justify-center gap-2" style={{ background: C.paper, border: `1.5px solid ${C.line}`, color: C.inkSoft }}>
        <Clock3 size={16} color={C.inkSoft} />{L(lang, "Waiting for fares from drivers…", "ड्राइवरों के भाड़े का इंतज़ार…", "ड्रायव्हर्सच्या भाड्यांची वाट पाहत आहे…")}
      </div>
      <BasePriceBox categoryKg={b.estimate && b.estimate.categoryKg} lang={lang} />
      </div>
    );
  }
  return (
    <div data-bids-panel className="space-y-2">
      <BasePriceBox categoryKg={b.estimate && b.estimate.categoryKg} lang={lang} />
      <div className="text-sm font-black text-center" style={{ color: C.ink }}>
        {L(lang, `${list.length} fare${list.length > 1 ? "s" : ""} received — choose one`, `${list.length} भाड़े मिले — एक चुनें`, `${list.length} भाडी मिळाली — एक निवडा`)}
      </div>
      {error && <div className="rounded-lg p-2 text-xs font-bold text-center text-white" style={{ background: C.safety }}>{error}</div>}
      {list.map((x, i) => {
        const isPicking = picking === x.driverMobile;
        // Lowest fare = green box + green border (owner 2026-12-17), also when there is only ONE fare; equal lowest fares are all green.
        const isLowest = Number(x.fare) === Number(list[0].fare);
        return (
          <div key={x.driverMobile} data-bid-card={x.driverMobile} data-bid-lowest={isLowest ? "1" : undefined} className="rounded-xl p-3"
            style={isLowest ? { background: "#E8F7EE", border: `2.5px solid ${C.metallicGreen}` } : { background: C.paper, border: `2px solid ${C.line}` }}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-base font-black break-words" style={{ color: C.ink }}>{x.driverName || L(lang, "Driver", "ड्राइवर", "ड्रायव्हर")}</div>
                <div className="text-xs font-semibold break-words flex items-center gap-1" style={{ color: C.inkSoft }}>
                  <Truck size={12} />{[x.vehicleNumber, x.vehicleCapacityKg ? (vehicleCategoryText(x.vehicleCapacityKg, lang) || `${formatKgNumber(x.vehicleCapacityKg)} kg`) : x.vehicle].filter(Boolean).join(" · ")}
                </div>
                {x.etaMin != null && <div data-bid-eta className="text-xs font-bold mt-0.5" style={{ color: C.navy }}>⏱ {L(lang, `${x.etaMin} min away`, `${x.etaMin} मिनट दूर`, `${x.etaMin} मिनिटे दूर`)}</div>}
              </div>
              <div className="text-right shrink-0">
                {i === 0 && list.length > 1 && <div className="text-[10px] font-black px-2 py-0.5 rounded-full mb-0.5 inline-block text-white" style={{ background: C.success }}>{L(lang, "Lowest", "सबसे कम", "सर्वात कमी")}</div>}
                <div data-bid-fare className="text-2xl font-black" style={{ color: C.ink }}>{fmt(x.fare)}</div>
                <EstimateTagChip estimate={b.estimate} fare={x.fare} lang={lang} />
              </div>
            </div>
            <button type="button" data-bid-pick={x.driverMobile} disabled={!!picking} onClick={() => pick(x)} className="w-full mt-2 rounded-lg py-3 text-base font-black text-white flex items-center justify-center gap-1.5"
              style={{ background: C.metallicGreen, opacity: picking && !isPicking ? 0.5 : 1 }}>
              {isPicking ? <Loader2 size={16} className="animate-spin" /> : null}
              {L(lang, "Choose this driver", "इस ड्राइवर को चुनें", "या ड्रायव्हरला निवडा")}
            </button>
          </div>
        );
      })}
    </div>
  );
}
