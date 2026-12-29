// ADMIN -> COMPLETED TRIPS (owner 2026-12-29: "I want to use this in the Admin instead of Saved route, where every successful trip gets logged (Cancelled trip doesnt count),
// also its price and all is given a tag if its in estimate it is balance, if under Low and above high"; contract N144).
// Every booking whose status is exactly "Completed" is one row -- Cancelled / expired / running / waiting requests never are. The price is the fare the driver and the customer agreed on
// (`agreedFare`, else `fare`; halting / extra charges are NOT in it) and the tag compares it with the estimate range stamped on THAT booking (`booking.estimate`, N142):
// inside [low, high] = Balanced, under low = Low, over high = High. A trip with no estimate (made before the estimate shipped, or a vehicle that was switched off) or no price gets no tag.
// Display only: nothing here writes anything, nothing reads it back.
import { useMemo, useState } from "react";
import { C, fmt, bookingCategoryText, formatTripKm } from "./App.jsx";
import SearchableList from "./AdminSearchableList.jsx";
import { bookingSearchText } from "./adminListSearch.js";
import { estimateTag } from "./estimateFare.js";

const T = (lang, en, hi, mr) => (lang === "en" ? en : lang === "mr" ? (mr || hi) : hi);

// One completed booking -> what the row shows. Pure, so the invariant can run it.
export function completedTripEntry(b) {
  const price = Number(b && b.agreedFare != null ? b.agreedFare : b && b.fare);
  const hasPrice = Number.isFinite(price) && price > 0;
  const tag = hasPrice ? estimateTag(b.estimate, price) : null; // "within" | "below" | "above" | null
  return { price: hasPrice ? price : null, tag: tag === "within" ? "balanced" : tag === "below" ? "low" : tag === "above" ? "high" : null };
}

// Every Completed booking, newest first. A Cancelled / Ongoing / AwaitingDriver booking never counts.
export function completedTrips(bookings) {
  return (bookings || []).filter((b) => b && b.status === "Completed")
    .map((b) => ({ b, ...completedTripEntry(b) }))
    .sort((x, y) => (Number(y.b.completedAt || y.b.createdAt) || 0) - (Number(x.b.completedAt || x.b.createdAt) || 0));
}

const TAGS = {
  balanced: { bg: "#E3F6E8", fg: "#1E7B3C", en: "Balanced", hi: "संतुलित", mr: "संतुलित" },
  low: { bg: "#FFF4D6", fg: "#8A6100", en: "Low", hi: "कम", mr: "कमी" },
  high: { bg: "#FDECEA", fg: "#C0392B", en: "High", hi: "ज़्यादा", mr: "जास्त" },
};
const when = (ms) => { if (!ms) return ""; const d = new Date(Number(ms)); if (Number.isNaN(d.getTime())) return ""; const p2 = (n) => String(n).padStart(2, "0"); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };

export default function AdminCompletedTrips({ bookings, lang }) {
  const all = useMemo(() => completedTrips(bookings), [bookings]);
  const [filter, setFilter] = useState("all"); // all | balanced | low | high
  const count = (k) => all.filter((r) => r.tag === k).length;
  const shown = filter === "all" ? all : all.filter((r) => r.tag === filter);
  const chip = (key, label, n, color) => (
    <button key={key} type="button" data-completed-filter={key} onClick={() => setFilter(key)} className="rounded-full px-3 py-1.5 text-xs font-extrabold"
      style={{ background: filter === key ? color : C.paper, color: filter === key ? "#fff" : C.ink, border: `1.5px solid ${filter === key ? color : C.line}` }}>{label} · {n}</button>
  );
  return (
    <div data-completed-trips className="mb-6">
      <h2 className="text-lg font-extrabold mb-1" style={{ color: C.ink }}>{T(lang, "Completed trips", "पूरी हुई ट्रिप्स", "पूर्ण झालेल्या ट्रिप")} · {all.length}</h2>
      <p className="text-[11px] mb-2" style={{ color: C.inkSoft }}>
        {T(lang, "Every successful trip. Cancelled trips are not counted. The tag compares the agreed price with that trip's estimate range: inside it = Balanced, under it = Low, over it = High.",
          "हर सफल ट्रिप। कैंसल हुई ट्रिप नहीं गिनी जाती। टैग तय भाड़े को उस ट्रिप के अनुमान से मिलाता है: अनुमान के अंदर = संतुलित, नीचे = कम, ऊपर = ज़्यादा।",
          "प्रत्येक यशस्वी ट्रिप. रद्द झालेली ट्रिप मोजली जात नाही. टॅग ठरलेल्या भाड्याची त्या ट्रिपच्या अंदाजाशी तुलना करतो: अंदाजात = संतुलित, खाली = कमी, वर = जास्त.")}
      </p>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {chip("all", T(lang, "All", "सभी", "सर्व"), all.length, C.navy)}
        {chip("balanced", T(lang, TAGS.balanced.en, TAGS.balanced.hi, TAGS.balanced.mr), count("balanced"), TAGS.balanced.fg)}
        {chip("low", T(lang, TAGS.low.en, TAGS.low.hi, TAGS.low.mr), count("low"), "#B07A00")}
        {chip("high", T(lang, TAGS.high.en, TAGS.high.hi, TAGS.high.mr), count("high"), TAGS.high.fg)}
      </div>
      {shown.length === 0 ? (
        <p data-completed-empty className="text-xs text-center py-8" style={{ color: C.inkSoft }}>{T(lang, "No completed trips here yet.", "यहाँ अभी कोई पूरी हुई ट्रिप नहीं।", "येथे अजून पूर्ण झालेली ट्रिप नाही.")}</p>
      ) : (
        <SearchableList items={shown} lang={lang} textOf={(r) => bookingSearchText(r.b) + " " + bookingCategoryText(r.b, "en")}
          renderItem={(r, i) => {
            const b = r.b; const tg = r.tag ? TAGS[r.tag] : null; const km = formatTripKm(b.distance, lang);
            const est = b.estimate && Number.isFinite(Number(b.estimate.low)) ? `${fmt(b.estimate.low)} – ${fmt(b.estimate.high)}` : null;
            return (
              <div key={b.id || i} data-completed-trip={b.id} data-completed-tag={r.tag || "none"} className="rounded-xl p-3" style={{ background: C.paper, border: `2px solid ${C.line}` }}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 text-sm font-bold break-words" style={{ color: C.ink }}>{b.pickup} → {b.drop}</div>
                  {tg
                    ? <span data-completed-tag-pill className="shrink-0 text-[11px] font-extrabold rounded-full px-2.5 py-1" style={{ background: tg.bg, color: tg.fg }}>{T(lang, tg.en, tg.hi, tg.mr)}</span>
                    : <span className="shrink-0 text-[11px] font-bold rounded-full px-2.5 py-1" style={{ background: C.bg, color: C.inkSoft }}>{T(lang, "No estimate", "अनुमान नहीं", "अंदाज नाही")}</span>}
                </div>
                <div className="mt-1 text-[11px] break-words" style={{ color: C.inkSoft }}>
                  {[bookingCategoryText(b, lang), km, b.returnTrip ? T(lang, "Round trip", "राउंड ट्रिप", "राउंड ट्रिप") : null, b.scheduledFor ? T(lang, "Advance", "एडवांस", "अ‍ॅडव्हान्स") : null].filter(Boolean).join(" · ")}
                </div>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-[12px]" style={{ color: C.ink }}>
                  <span>{T(lang, "Price", "भाड़ा", "भाडे")}: <b data-completed-price>{r.price != null ? fmt(r.price) : "—"}</b></span>
                  <span>{T(lang, "Estimate", "अनुमान", "अंदाज")}: <b>{est || "—"}</b></span>
                </div>
                <div className="mt-1 text-[11px] break-words" style={{ color: C.inkSoft }}>
                  {[b.customerName, b.driverName, when(b.completedAt || b.createdAt)].filter(Boolean).join(" · ")}
                </div>
              </div>
            );
          }} />
      )}
    </div>
  );
}
