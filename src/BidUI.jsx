// BIDDING screens (owner 2026-12-15; rules in src/biddingRules.js, server in functions/bidding.js; contract N101).
//   <BidBox>     on the DRIVER's new-load card: a box for the fare + a Send button (a transporter picks the vehicle first). After sending it shows "Your bid ₹X" with Change / Withdraw.
//   <BidsPanel>  on the CUSTOMER's waiting screen: the fares drivers sent, lowest first; one tap picks it (a second tap confirms) and the server assigns that driver.
import { useEffect, useRef, useState } from "react";
import { Loader2, Truck, Clock3 } from "lucide-react";
import { C, fmt, vehicleCategoryText } from "./App.jsx";
import { firestoreReady, subscribeWhere } from "./firestoreStore";
import { submitBidCall, withdrawBidCall, acceptBidCall } from "./firebaseClient";
import { cleanFareInput, isFareInputValid } from "./agreedFareRules.js";
import { openBidsFor, bidReasonText } from "./biddingRules.js";

const L = (lang, en, hi, mr) => (lang === "en" ? en : lang === "mr" ? mr : hi);

export function BidBox({ booking: b, myBid, driver, fleetFree = [], fleetPrivateById = {}, lang, onDecline, declining = false }) {
  const open = !!myBid && myBid.status === "open";
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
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
  const send = async () => {
    if (!valid) return;
    setBusy(true); setError("");
    const r = await submitBidCall(b.id, Number(cleanFareInput(value)), isFleet ? chosen.fleetVehicleId : null);
    setBusy(false);
    if (r && r.ok) { setEditing(false); setValue(""); return; }
    setError(bidReasonText(r && r.reason, lang));
  };
  const withdraw = async () => { setBusy(true); setError(""); const r = await withdrawBidCall(b.id); setBusy(false); if (!(r && r.ok)) setError(bidReasonText(r && r.reason, lang)); };
  const decline = async () => { if (open) await withdrawBidCall(b.id); onDecline && onDecline(); };
  if (open && !editing) {
    return (
      <div data-bid-box data-bid-sent className="space-y-2">
        <div className="rounded-lg py-2.5 text-center" style={{ background: "#E8F7EE", border: `1.5px solid ${C.success}` }}>
          <div className="text-xs font-bold" style={{ color: C.success }}>{L(lang, "Your bid is sent", "आपकी बोली भेज दी गई", "तुमची बोली पाठवली")}</div>
          <div data-bid-sent-fare className="text-2xl font-black" style={{ color: C.ink }}>{fmt(myBid.fare)}</div>
          <div className="text-[11px] font-semibold" style={{ color: C.inkSoft }}>{L(lang, "Waiting for the customer to choose", "ग्राहक के चुनने का इंतज़ार", "ग्राहकाच्या निवडीची वाट पाहत आहे")}</div>
        </div>
        {error && <div className="text-xs font-bold text-center" style={{ color: C.safety }}>{error}</div>}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" data-bid-change disabled={busy} onClick={() => { setValue(String(myBid.fare || "")); setEditing(true); }} className="rounded-lg py-3 text-sm font-black" style={{ background: C.paper, border: `2px solid ${C.navy}`, color: C.navy }}>
            {L(lang, "Change fare", "भाड़ा बदलें", "भाडे बदला")}
          </button>
          <button type="button" data-bid-withdraw disabled={busy} onClick={withdraw} className="rounded-lg py-3 text-sm font-black" style={{ background: C.paper, border: `2px solid ${C.safety}`, color: C.safety }}>
            {L(lang, "Withdraw", "बोली वापस लें", "बोली मागे घ्या")}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div data-bid-box className="space-y-2">
      {isFleet && (
        fleetFree.length === 0
          ? <div className="rounded-lg p-2.5 text-xs font-bold text-center" style={{ background: C.paper, border: `1.5px solid ${C.safety}`, color: C.safety }}>{L(lang, "No free vehicle of yours fits this load.", "आपकी कोई खाली गाड़ी इस लोड के लिए फिट नहीं।", "तुमची कोणतीही रिकामी गाडी या लोडसाठी योग्य नाही.")}</div>
          : (
            <div data-bid-vehicles className="space-y-1.5">
              <div className="text-xs font-bold" style={{ color: C.inkSoft }}>{L(lang, "Bid with which vehicle?", "किस गाड़ी से बोली लगाएँ?", "कोणत्या गाडीने बोली लावायची?")}</div>
              {fleetFree.slice(0, 6).map((pv) => {
                const p = fleetPrivateById[pv.fleetVehicleId] || {};
                const on = chosen && chosen.fleetVehicleId === pv.fleetVehicleId;
                return (
                  <button key={pv.fleetVehicleId} type="button" data-bid-vehicle={pv.fleetVehicleId} onClick={() => setVehicleId(pv.fleetVehicleId)} className="w-full rounded-lg px-3 py-2 text-left"
                    style={on ? { background: C.metallicGreen, color: "#fff" } : { background: C.paper, color: C.ink, border: `1.5px solid ${C.line}` }}>
                    <div className="text-sm font-black break-words">{on ? "✓ " : ""}{p.vehicleNumber || pv.vehicleSpec.type} · {vehicleCategoryText(pv.vehicleSpec.capacityKg, lang) || `${pv.vehicleSpec.capacityKg} kg`}</div>
                    {p.driverName && <div className="text-xs font-semibold" style={{ opacity: 0.9 }}>{L(lang, "Driver", "ड्राइवर", "ड्रायव्हर")}: {p.driverName}</div>}
                  </button>
                );
              })}
            </div>
          )
      )}
      <div className="text-xs font-bold" style={{ color: C.inkSoft }}>{L(lang, "Your fare for this trip", "इस ट्रिप के लिए आपका भाड़ा", "या ट्रिपसाठी तुमचे भाडे")}</div>
      <div className="flex items-center rounded-lg px-3" style={{ background: C.paper, border: `2px solid ${C.marigoldDeep}` }}>
        <span className="text-xl font-black mr-1" style={{ color: C.navy }}>₹</span>
        <input ref={inputRef} data-bid-input value={value} onChange={(e) => setValue(cleanFareInput(e.target.value))} inputMode="numeric" maxLength={6}
          placeholder={L(lang, "Enter fare", "भाड़ा डालें", "भाडे टाका")} className="w-full py-3 text-2xl font-black outline-none bg-transparent" style={{ color: C.ink }} />
      </div>
      {error && <div className="text-xs font-bold text-center" style={{ color: C.safety }}>{error}</div>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" data-bid-decline disabled={declining || busy} onClick={decline} className="rounded-lg py-3.5 text-base font-black" style={{ background: C.paper, border: `2px solid ${C.safety}`, color: C.safety, opacity: declining || busy ? 0.5 : 1 }}>
          {L(lang, "Reject", "अस्वीकार", "नाकारा")}
        </button>
        <button type="button" data-bid-send disabled={!valid} onClick={send} className="rounded-lg py-3.5 text-base font-black text-white flex items-center justify-center gap-1.5"
          style={{ background: valid ? C.metallicGreen : "#B6C0CF", opacity: busy ? 0.7 : 1 }}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : null}{editing ? L(lang, "Update", "अपडेट करें", "अपडेट करा") : L(lang, "Send", "भेजें", "पाठवा")}
        </button>
      </div>
      {editing && (
        <button type="button" data-bid-cancel-edit onClick={() => { setEditing(false); setValue(""); setError(""); }} className="w-full text-xs font-bold underline" style={{ color: C.inkSoft }}>{L(lang, "Keep my bid", "पुरानी बोली रखें", "जुनी बोली ठेवा")}</button>
      )}
    </div>
  );
}

export function BidsPanel({ booking: b, lang }) {
  // The bids of THIS customer (scoped query: firestore.rules let only the booking's customer, the bidding driver and Admin read a bid).
  const [bids, setBids] = useState([]);
  useEffect(() => (firestoreReady && b.customerMobile ? subscribeWhere("bookingBids", "customerMobile", b.customerMobile, setBids) : undefined), [b.customerMobile]);
  const list = openBidsFor(bids, b.id);
  const [armed, setArmed] = useState(null); // the driver whose card was tapped once -- a second tap confirms
  const [picking, setPicking] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { if (armed && !list.some((x) => x.driverMobile === armed)) setArmed(null); }, [list.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = async (bid) => {
    if (picking) return;
    if (armed !== bid.driverMobile) { setArmed(bid.driverMobile); setError(""); return; }
    setPicking(bid.driverMobile); setError("");
    const r = await acceptBidCall(b.id, bid.driverMobile);
    if (r && r.ok) return; // the booking updates live: this screen turns into the OTP screen by itself
    setPicking(null); setArmed(null);
    setError(bidReasonText(r && r.reason, lang));
  };
  if (!list.length) {
    return (
      <div data-bids-waiting className="rounded-xl p-3 text-center text-sm font-bold flex items-center justify-center gap-2" style={{ background: C.paper, border: `1.5px solid ${C.line}`, color: C.inkSoft }}>
        <Clock3 size={16} color={C.inkSoft} />{L(lang, "Waiting for fares from drivers…", "ड्राइवरों के भाड़े का इंतज़ार…", "ड्रायव्हर्सच्या भाड्यांची वाट पाहत आहे…")}
      </div>
    );
  }
  return (
    <div data-bids-panel className="space-y-2">
      <div className="text-sm font-black text-center" style={{ color: C.ink }}>
        {L(lang, `${list.length} fare${list.length > 1 ? "s" : ""} received — choose one`, `${list.length} भाड़े मिले — एक चुनें`, `${list.length} भाडी मिळाली — एक निवडा`)}
      </div>
      {error && <div className="rounded-lg p-2 text-xs font-bold text-center text-white" style={{ background: C.safety }}>{error}</div>}
      {list.map((x, i) => {
        const isArmed = armed === x.driverMobile, isPicking = picking === x.driverMobile;
        return (
          <div key={x.driverMobile} data-bid-card={x.driverMobile} className="rounded-xl p-3" style={{ background: C.paper, border: `2px solid ${isArmed ? C.metallicGreen : C.line}` }}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-base font-black break-words" style={{ color: C.ink }}>{x.driverName || L(lang, "Driver", "ड्राइवर", "ड्रायव्हर")}</div>
                <div className="text-xs font-semibold break-words flex items-center gap-1" style={{ color: C.inkSoft }}>
                  <Truck size={12} />{[x.vehicleNumber, x.vehicleCapacityKg ? (vehicleCategoryText(x.vehicleCapacityKg, lang) || `${x.vehicleCapacityKg} kg`) : x.vehicle].filter(Boolean).join(" · ")}
                </div>
                {x.etaMin != null && <div data-bid-eta className="text-xs font-bold mt-0.5" style={{ color: C.navy }}>⏱ {L(lang, `${x.etaMin} min away`, `${x.etaMin} मिनट दूर`, `${x.etaMin} मिनिटे दूर`)}</div>}
              </div>
              <div className="text-right shrink-0">
                {i === 0 && list.length > 1 && <div className="text-[10px] font-black px-2 py-0.5 rounded-full mb-0.5 inline-block text-white" style={{ background: C.success }}>{L(lang, "Lowest", "सबसे कम", "सर्वात कमी")}</div>}
                <div data-bid-fare className="text-2xl font-black" style={{ color: C.ink }}>{fmt(x.fare)}</div>
              </div>
            </div>
            <button type="button" data-bid-pick={x.driverMobile} disabled={!!picking} onClick={() => pick(x)} className="w-full mt-2 rounded-lg py-3 text-base font-black text-white flex items-center justify-center gap-1.5"
              style={{ background: isArmed ? C.metallicGreen : C.navy, opacity: picking && !isPicking ? 0.5 : 1 }}>
              {isPicking ? <Loader2 size={16} className="animate-spin" /> : null}
              {isArmed ? L(lang, `Tap again to confirm ${fmt(x.fare)}`, `${fmt(x.fare)} पक्का करने के लिए फिर दबाएँ`, `${fmt(x.fare)} पक्के करण्यासाठी पुन्हा दाबा`) : L(lang, "Choose this driver", "इस ड्राइवर को चुनें", "या ड्रायव्हरला निवडा")}
            </button>
          </div>
        );
      })}
    </div>
  );
}
