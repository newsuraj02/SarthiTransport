// ADMIN: "WAITING FOR A DRIVER" panel (owner 2026-12-25, from the review of why customers are not booking). Shown at the top of Admin -> Bookings ONLY while at least one customer request
// is still waiting for a driver: each row = how long it has waited, how many fares are in, the route, the customer's name and a Call button, coloured amber after 5 minutes and red after
// 15 minutes with NO fare. The owner can then phone the customer / ring a driver from "Book for a customer" within minutes. Display only (src/waitingRequests.js decides); it changes no booking.
// Refreshes its clock every 20 seconds; the list itself is the live bookings the Admin app already holds.
import { useEffect, useState } from "react";
import { Phone, Clock } from "lucide-react";
import AdminWhatsappButton from "./AdminWhatsappButton.jsx";
import { C, RouteLine, bookingCategoryText } from "./App.jsx";
import { waitingRequests, needCallCount, ageText } from "./waitingRequests.js";

const T = (lang, en, hi, mr) => (lang === "en" ? en : lang === "mr" ? (mr || hi) : hi);
const LEVEL = { urgent: { bg: "#FDECEC", border: "#D92D20", chip: "#D92D20" }, warn: { bg: "#FFF6DB", border: "#E8A100", chip: "#E8A100" }, fine: { bg: "#FFFFFF", border: "#D5DCE8", chip: "#16A34A" } };

export default function AdminWaitingRequests({ bookings, lang }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20000); return () => clearInterval(t); }, []);
  const rows = waitingRequests(bookings, now);
  if (!rows.length) return null;
  const calls = needCallCount(rows);
  return (
    <div data-waiting-requests className="rounded-xl p-3 shadow-sm" style={{ background: C.paper, border: `2px solid ${calls ? LEVEL.urgent.border : C.line}` }}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="text-sm font-extrabold flex items-center gap-1.5 min-w-0 break-words" style={{ color: C.ink }}><Clock size={16} /> {T(lang, "Waiting for a driver", "ड्राइवर का इंतज़ार", "ड्रायव्हरची वाट")} ({rows.length})</h3>
        {calls > 0 && <span data-waiting-need-call className="shrink-0 text-[11px] font-extrabold px-2.5 py-1 rounded-full text-white" style={{ background: LEVEL.urgent.chip }}>{calls} {T(lang, "need a call", "को फोन करें", "ना फोन करा")}</span>}
      </div>
      <p className="text-[11px] mb-2" style={{ color: C.inkSoft }}>{T(lang, "Amber = 5 min with no fare, red = 15 min. Phone the customer, or ring a driver from Book for a customer.", "पीला = 5 मिनट तक कोई भाड़ा नहीं, लाल = 15 मिनट। ग्राहक को फोन करें, या ग्राहक के लिए बुक से ड्राइवर को रिंग करें।", "पिवळा = 5 मिनिटे कोणतेही भाडे नाही, लाल = 15 मिनिटे. ग्राहकाला फोन करा, किंवा ग्राहकासाठी बुक मधून ड्रायव्हरला रिंग करा.")}</p>
      <div className="space-y-2">
        {rows.map((r) => {
          const b = r.booking, lv = LEVEL[r.level];
          const cat = bookingCategoryText(b, lang);
          return (
            <div key={b.id} data-waiting-row={b.id} data-waiting-level={r.level} className="rounded-lg p-2.5" style={{ background: lv.bg, border: `1.5px solid ${lv.border}` }}>
              <RouteLine pickup={b.pickup} drop={b.drop} lang={lang} returnTrip={!!b.returnTrip} />
              <div className="flex items-center justify-between gap-2 mt-1.5">
                <div className="min-w-0">
                  <div className="text-xs font-bold break-words min-w-0" style={{ color: C.ink }}>{b.customerName || T(lang, "Customer", "ग्राहक", "ग्राहक")}</div>
                  <div className="text-[11px]" style={{ color: C.inkSoft }}>{b.customerMobile || "—"}{cat ? ` · ${cat}` : ""}</div>
                </div>
                {b.customerMobile && <AdminWhatsappButton mobile={b.customerMobile} role="customer" name={b.customerName} lang={lang} />}
                {b.customerMobile && <a href={`tel:+91${b.customerMobile}`} data-waiting-call className="shrink-0 p-2.5 rounded-lg flex items-center justify-center" style={{ background: C.success, color: "#FFFFFF" }} aria-label="Call"><Phone size={16} /></a>}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full text-white" style={{ background: lv.chip }}>{ageText(r.ageMin)}</span>
                <span className="text-[11px] font-bold" style={{ color: C.ink }}>{r.fares > 0 ? T(lang, `${r.fares} fare(s) in`, `${r.fares} भाड़ा आया`, `${r.fares} भाडे आले`) : T(lang, "No fare yet", "अभी कोई भाड़ा नहीं", "अजून भाडे नाही")}</span>
                {r.adminRing && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: C.bg, color: C.inkSoft, border: `1px solid ${C.line}` }}>{T(lang, "Sent by Admin", "Admin ने भेजा", "Admin ने पाठवले")}</span>}
                {r.told && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: C.inkSoft }}>{T(lang, "Customer told: no driver found", "ग्राहक को बताया: ड्राइवर नहीं मिला", "ग्राहकाला सांगितले: ड्रायव्हर मिळाला नाही")}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
