// ADMIN: CUSTOMER ACTIVITY (owner 2026-11-12: "I want every single entry by the Customer in the flow to be tracked and put in the exact category of the selection (Current,
// Current Return, Advance, Advance Return) ... unfinished attempts, even a single tap on any of the screen ... track the Customer screen end to end").
// Reads the `customerFlow` sessions the customers' apps write (src/customerFlow.js). Four tabs = the four categories; every session shows who it is (name + a Call button),
// how far they got (vehicle / Pickup / Drop / day / Book tapped / Booked), whether it is still going, finished or abandoned, and -- behind the arrow -- the whole timeline of taps
// and steps. ONE ENTRY PER CUSTOMER, ONE TRY PER ENTRY (owner 2026-12-16: "all the attempts, failed, etc removed and narrow down all the attempts in one which reach the furthest"):
// a customer's entry shows only the try that got furthest (`best`) -- no try counts, no "not finished" / failed labels, no list of tries; one customer open at a time.
import { useBackHandler } from "./backButton.js";
import { useMemo, useState } from "react";
import { Phone, ChevronDown, Trash2 } from "lucide-react";
import AdminWhatsappButton from "./AdminWhatsappButton.jsx";
import { C, vehicleCategoryText } from "./App.jsx";
import { FLOW_GROUP_KEYS, groupSessionsByCustomer, calledAdmin, bookingPrefillFromTries, journeyStage } from "./customerFlow.js";
import AdminSwitchRole from "./AdminSwitchRole.jsx";
import { ListSearchBox, noMatchText } from "./AdminSearchableList.jsx";
import { needsListSearch, filterByQuery } from "./adminListSearch.js";

const T = (lang, en, hi, mr) => (lang === "en" ? en : lang === "mr" ? (mr || hi) : hi);
const pad = (n) => String(n).padStart(2, "0");
const dayClock = (ms) => { const d = new Date(ms); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const createdMs = (b) => (b && b.createdAt && typeof b.createdAt.toMillis === "function" ? b.createdAt.toMillis() : Number(b && b.createdAt) || 0);

// WHERE THE CUSTOMER IS (owner 2026-12-16): the tag on the customer's entry. Before booking = the furthest step; after booking = what the real booking is doing now.
const STAGE_TEXT = {
  opened: ["Opened the screen", "स्क्रीन खोली", "स्क्रीन उघडली"],
  pickup: ["Entered Pickup", "पिकअप भरा", "पिकअप भरले"],
  vehicle: ["Selected vehicle", "गाड़ी चुनी", "गाडी निवडली"],
  drop: ["Entered Drop", "ड्रॉप भरा", "ड्रॉप भरले"],
  day: ["Chose the day", "दिन चुना", "दिवस निवडला"],
  book_tapped: ["Pressed Send", "भेजें दबाया", "पाठवा दाबले"],
  booked: ["Booked", "बुक किया", "बुक केले"],
  searching: ["Searching for driver", "ड्राइवर ढूँढ रहे हैं", "ड्रायव्हर शोधत आहे"],
  agreeing_fare: ["Driver accepted · fare", "ड्राइवर ने मंज़ूर किया · भाड़ा", "ड्रायव्हरने स्वीकारले · भाडे"],
  otp_screen: ["OTP screen", "OTP स्क्रीन", "OTP स्क्रीन"],
  ride_started: ["Ride started", "राइड शुरू", "राईड सुरू"],
  completed: ["Ride completed", "राइड पूरी हुई", "राईड पूर्ण"],
  cancelled: ["Cancelled", "रद्द", "रद्द"],
  expired: ["No driver · request expired", "ड्राइवर नहीं मिला · रिक्वेस्ट खत्म", "ड्रायव्हर मिळाला नाही · विनंती संपली"],
};
// The tag colour: grey = left early, blue = still filling the form, amber = booked and waiting for a driver, green = a driver is on it / done, red = cancelled or nobody came.
const TAG_COLOURS = { searching: "#B45309", agreeing_fare: "#00A854", otp_screen: "#00A854", ride_started: "#00A854", completed: "#0B7A3E", booked: "#B45309", cancelled: "#C62828", expired: "#C62828", opened: "#64748B" };
const stagePillMeta = (key) => ({ bg: TAG_COLOURS[key] || "#0052CC", fg: "#FFFFFF" });

export default function AdminCustomerFlow({ sessions, bookings, lang, onBookFor, onDeleteSessions, onClose }) {
  useBackHandler(true, onClose, 20); // Android Back = Close (owner 2026-11-13)
  const [tab, setTab] = useState("all");           // all | current | currentReturn | advance | advanceReturn
  const [range, setRange] = useState("7d");        // today | 7d | all (of the newest sessions loaded)
  const [openMobile, setOpenMobile] = useState(null);   // the one customer entry that is open
  const [confirmDelete, setConfirmDelete] = useState(null); // mobile of the customer entry whose Delete is waiting for its second tap
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [q, setQ] = useState(""); // search bar (owner 2026-11-23): only when the tab holds more than 20 customers
  const now = Date.now();
  const titles = {
    current: T(lang, "Current", "करन्ट", "करंट"), currentReturn: T(lang, "Current Return", "करन्ट रिटर्न", "करंट रिटर्न"),
    advance: T(lang, "Advance", "एडवांस", "अ‍ॅडव्हान्स"), advanceReturn: T(lang, "Advance Return", "एडवांस रिटर्न", "अ‍ॅडव्हान्स रिटर्न"),
  };
  const startOfToday = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
  const since = range === "today" ? startOfToday : range === "7d" ? now - 7 * 86400000 : 0;
  const inRange = useMemo(() => (sessions || []).filter((s) => (Number(s.lastAt) || 0) >= since), [sessions, since]);
  // One entry per customer in every tab: "All" holds every try of the customer, a category tab only that category's tries.
  const perTab = useMemo(() => {
    const o = { all: groupSessionsByCustomer(inRange, null, now) };
    FLOW_GROUP_KEYS.forEach((k) => { o[k] = groupSessionsByCustomer(inRange, k, now); });
    return o;
  }, [inRange]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = perTab[tab] || [];
  const searchBar = needsListSearch(list.length);
  const shownList = searchBar ? filterByQuery(list, q, (c) => [c.name, c.mobile].filter(Boolean).join(" ")) : list; // the search looks through ALL customers, not only the newest 100
  // The booking a "Booked" try turned into: the same customer's booking created during / just after it.
  const bookingOf = (s) => (bookings || []).find((b) => b.customerMobile === s.customerMobile && createdMs(b) >= (Number(s.startedAt) || 0) - 5000 && createdMs(b) <= (Number(s.lastAt) || 0) + 120000) || null;
  const journeyOf = (s) => journeyStage(s, s && (s.stage === "booked" || s.booked) ? bookingOf(s) : null, now);
  const stagePill = (s) => { const j = journeyOf(s), meta = stagePillMeta(j.key), st = STAGE_TEXT[j.key] || STAGE_TEXT.opened; const extra = j.key === "searching" && j.bids > 0 ? ` · ${T(lang, `${j.bids} fare(s) in`, `${j.bids} भाड़ा आया`, `${j.bids} भाडे आले`)}` : ""; return <span data-flow-stage-pill data-flow-journey={j.key} className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold" style={{ background: meta.bg, color: meta.fg }}>{T(lang, st[0], st[1], st[2])}{extra}</span>; };

  // The ONE try shown for a customer: only what they filled in and where they left (owner 2026-12-16: the time-by-time list repeated the same values -- it is gone; the vehicle is on the row above).
  const bestDetails = (s) => (
    <div data-flow-details className="px-3 pb-3" style={{ borderTop: `1px solid ${C.line}` }}>
      <div className="pt-2 text-[11px] space-y-0.5" style={{ color: C.ink }}>
        <div><b>{T(lang, "Booking type", "बुकिंग प्रकार", "बुकिंग प्रकार")}:</b> {titles[s.group] || s.group}</div>
        {s.pickup && <div><b>{T(lang, "Pickup", "पिकअप", "पिकअप")}:</b> {s.pickup}</div>}
        {s.categoryKg ? <div data-flow-vehicle><b>{T(lang, "Vehicle", "गाड़ी", "गाडी")}:</b> {vehicleCategoryText(Math.min(s.categoryKg, 35000), lang)}</div> : null}
        {s.drop && <div><b>{T(lang, "Drop", "ड्रॉप", "ड्रॉप")}:</b> {s.drop}</div>}
        {s.scheduledFor && <div><b>{T(lang, "Day", "दिन", "दिवस")}:</b> {s.scheduledFor}</div>}
        <div data-flow-left-at><b>{T(lang, "Left at", "यहाँ तक पहुँचे", "येथवर पोहोचले")}:</b> {(() => { const st = STAGE_TEXT[journeyOf(s).key] || STAGE_TEXT.opened; return T(lang, st[0], st[1], st[2]); })()} · {dayClock(s.lastAt)}</div>
      </div>
    </div>
  );

  // ONE ENTRY PER CUSTOMER
  const customerRow = (c) => {
    const open = openMobile === c.mobile, best = c.best || c.latest;
    return (
      <div key={c.mobile} data-flow-customer={c.mobile} className="rounded-xl overflow-hidden" style={{ background: C.paper, border: `2px solid ${C.line}` }}>
        <div className="p-3 flex items-center gap-2.5">
          <div className="flex-1 min-w-0">
            <div data-flow-customer-name className="text-sm font-extrabold break-words min-w-0" style={{ color: C.ink }}>{c.name || T(lang, "Customer", "ग्राहक", "ग्राहक")}</div>
            <div data-flow-customer-tags className="flex items-center gap-1.5 flex-wrap mt-0.5">
              {stagePill(best)}
              {c.tries.some((t) => calledAdmin(t)) && <span data-flow-called-badge className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold" style={{ background: "#FFF4D6", color: C.marigoldDeep, border: `1px solid ${C.marigold}` }}>📞 {T(lang, "Tapped Call", "कॉल दबाया", "कॉल दाबले")}</span>}
            </div>
            <div className="text-[11px] font-semibold" style={{ color: C.inkSoft }}>{c.mobile}</div>
            {(() => { const kg = best.categoryKg || bookingPrefillFromTries(c).categoryKg; return kg ? <div data-flow-customer-vehicle className="text-[11px] font-bold" style={{ color: C.navy }}>🚚 {vehicleCategoryText(Math.min(kg, 35000), lang)}</div> : null; })()}
          </div>
          <AdminWhatsappButton mobile={c.mobile} role="customer" name={c.name} lang={lang} />
          <a href={`tel:+91${c.mobile}`} data-flow-call className="shrink-0 p-2.5 rounded-lg flex items-center justify-center" style={{ background: C.success, color: "#FFFFFF" }} aria-label="Call"><Phone size={16} /></a>
          <button type="button" data-flow-toggle aria-expanded={open} onClick={() => setOpenMobile(open ? null : c.mobile)} className="shrink-0 p-2 rounded-lg" style={{ background: C.bg, border: `1px solid ${C.line}` }} aria-label="Details">
            <ChevronDown size={16} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
          </button>
        </div>
        {onDeleteSessions && (
          <div className="px-3 pb-3">
            {confirmDelete === c.mobile ? (
              <div data-flow-delete-confirm className="rounded-lg p-2.5 space-y-2" style={{ background: "#FDECEA", border: "1px solid #F5B7B1" }}>
                <div className="text-[11px] font-bold break-words" style={{ color: C.safety }}>
                  {T(lang, "Delete this customer from Customer activity? This cannot be undone. (Their account and bookings are not touched.)", "इस ग्राहक को ग्राहक गतिविधि से हटाएँ? यह वापस नहीं होगा। (उनका अकाउंट और बुकिंग नहीं हटेंगे।)", "या ग्राहकाला ग्राहक हालचालीतून काढायचे? हे परत येणार नाही. (त्यांचे खाते आणि बुकिंग तसेच राहतील.)")}
                </div>
                <div className="flex gap-2">
                  <button type="button" data-flow-delete-yes disabled={deleting} onClick={async () => { setDeleting(true); setDeleteError(""); try { await onDeleteSessions(c.tries.map((t) => t.id)); setConfirmDelete(null); if (openMobile === c.mobile) setOpenMobile(null); } catch (e) { setDeleteError(T(lang, "Couldn't delete -- try again.", "हटा नहीं सके — फिर कोशिश करें।", "काढता आले नाही — पुन्हा प्रयत्न करा.")); } finally { setDeleting(false); } }}
                    className="flex-1 rounded-lg py-2 text-xs font-extrabold" style={{ background: C.safety, color: "#FFFFFF", opacity: deleting ? 0.6 : 1 }}>{T(lang, "Yes, delete", "हाँ, हटाएँ", "होय, काढा")}</button>
                  <button type="button" data-flow-delete-no disabled={deleting} onClick={() => { setConfirmDelete(null); setDeleteError(""); }} className="flex-1 rounded-lg py-2 text-xs font-extrabold" style={{ background: C.paper, border: `1px solid ${C.line}`, color: C.ink }}>{T(lang, "No", "नहीं", "नाही")}</button>
                </div>
                {deleteError && <div data-flow-delete-error className="text-[11px] font-bold" style={{ color: C.safety }}>{deleteError}</div>}
              </div>
            ) : (
              <button type="button" data-flow-delete onClick={() => { setConfirmDelete(c.mobile); setDeleteError(""); }} className="w-full rounded-lg py-2 text-xs font-extrabold flex items-center justify-center gap-1.5" style={{ background: C.paper, border: `1px solid ${C.safety}`, color: C.safety }}>
                <Trash2 size={13} /> {T(lang, "Delete", "हटाएँ", "काढा")}
              </button>
            )}
          </div>
        )}
        <div className="px-3 pb-3" data-switch-role-slot="customer"><AdminSwitchRole mobile={c.mobile} name={c.name} role="customer" lang={lang} /></div>
        {onBookFor && (
          <div className="px-3 pb-3">
            <button type="button" data-flow-book-for onClick={() => onBookFor(bookingPrefillFromTries(c))} className="w-full rounded-lg py-2 text-xs font-extrabold" style={{ background: C.navy, color: "#FFFFFF" }}>
              {T(lang, "Book for this customer", "इस ग्राहक के लिए बुक करें", "या ग्राहकासाठी बुक करा")}
            </button>
          </div>
        )}
        {open && bestDetails(best)}
      </div>
    );
  };

  return (
    <div data-customer-activity className="fixed inset-0 z-[70] overflow-y-auto" style={{ background: C.bg }}>
      <div className="max-w-lg mx-auto p-4 pb-10 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold" style={{ color: C.ink }}>{T(lang, "Customer activity", "ग्राहक गतिविधि", "ग्राहक हालचाल")}</h2>
          <button type="button" data-flow-close onClick={onClose} className="rounded-lg px-3 py-2 text-xs font-extrabold" style={{ background: C.paper, border: `1px solid ${C.line}`, color: C.ink }}>{T(lang, "Close", "बंद करें", "बंद करा")}</button>
        </div>
        <p className="text-[11px]" style={{ color: C.inkSoft }}>{T(lang, "One entry per customer -- the try that got furthest.", "हर ग्राहक की एक ही एंट्री -- जो कोशिश सबसे आगे तक पहुँची।", "प्रत्येक ग्राहकाची एकच एंट्री -- जो प्रयत्न सर्वात पुढे गेला.")}</p>
        <div data-flow-tabs className="grid grid-cols-2 gap-2">
          {[["all", T(lang, "All customers", "सभी ग्राहक", "सर्व ग्राहक")], ...FLOW_GROUP_KEYS.map((k) => [k, titles[k]])].map(([k, label], idx) => (
            <button key={k} type="button" data-flow-tab={k} aria-pressed={tab === k} onClick={() => { setTab(k); setOpenMobile(null); }} className={`rounded-xl px-3 py-2.5 text-left ${idx === 0 ? "col-span-2" : ""}`}
              style={{ background: tab === k ? C.navy : C.paper, color: tab === k ? "#FFFFFF" : C.ink, border: `1px solid ${tab === k ? C.navy : C.line}` }}>
              <div className="text-xs font-extrabold">{label}</div>
              <div data-flow-count className="text-lg font-black leading-tight">{perTab[k].length}</div>
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {[["today", T(lang, "Today", "आज", "आज")], ["7d", T(lang, "7 days", "7 दिन", "7 दिवस")], ["all", T(lang, "All", "सब", "सर्व")]].map(([k, label]) => (
              <button key={k} type="button" data-flow-range={k} aria-pressed={range === k} onClick={() => setRange(k)} className="rounded-full px-3 py-1 text-[11px] font-extrabold"
                style={{ background: range === k ? C.navy : C.paper, color: range === k ? "#FFFFFF" : C.inkSoft, border: `1px solid ${range === k ? C.navy : C.line}` }}>{label}</button>
            ))}
          </div>
        </div>
        {onBookFor && (
          <button type="button" data-flow-book-blank onClick={() => onBookFor({ blank: true })} className="w-full rounded-xl py-3 text-sm font-extrabold shadow-sm" style={{ background: C.navy, color: "#FFFFFF" }}>
            {T(lang, "Book for Customer", "ग्राहक के लिए बुक करें", "ग्राहकासाठी बुक करा")}
          </button>
        )}
        {list.length === 0
          ? <div className="rounded-xl p-6 text-center text-sm font-semibold" style={{ background: C.paper, border: `1px solid ${C.line}`, color: C.inkSoft }}>{T(lang, "Nothing in this category yet.", "इस श्रेणी में अभी कुछ नहीं।", "या श्रेणीत अजून काही नाही.")}</div>
          : <div>
            {searchBar && <ListSearchBox value={q} onChange={setQ} lang={lang} shown={shownList.length} total={list.length} />}
            {searchBar && q.trim() && shownList.length === 0
              ? <p className="text-xs text-center py-6" style={{ color: C.inkSoft }}>{noMatchText(lang)}</p>
              : <div className="space-y-2">{shownList.slice(0, 100).map(customerRow)}</div>}
          </div>}
        {shownList.length > 100 && <div className="text-center text-[11px]" style={{ color: C.inkSoft }}>{T(lang, `Showing the newest 100 of ${shownList.length}.`, `${shownList.length} में से नवीनतम 100 दिख रहे हैं।`, `${shownList.length} पैकी नवीनतम 100 दिसत आहेत.`)}</div>}
      </div>
    </div>
  );
}
