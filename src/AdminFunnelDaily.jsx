// ADMIN: "DAILY FUNNEL" (owner 2026-12-25). A closed-by-default dropdown at the bottom of Admin -> Bookings that shows the count-only records the nightly Cloud Function `funnelDailySnapshot`
// writes to `funnelDaily/{YYYY-MM-DD}` (functions/funnelSnapshot.js): per day, sign-ups, how many customers tried / reached Drop / pressed Send, the day's requests (got a fare, fare within
// 10 minutes, median minutes to the first fare, booked, completed, nobody came) and how many drivers were on duty / live on GPS / reachable around each MIDC pocket. Read-only, no personal data.
// It subscribes only while open (a closed dropdown reads nothing). The first row appears after 23:55 IST on the day the function is deployed; earlier days do not exist (that history was lost).
import React, { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { C } from "./App.jsx";
import { subscribeRecent } from "./firestoreStore";

const T = (lang, en, hi, mr) => (lang === "en" ? en : lang === "mr" ? (mr || hi) : hi);
const n = (v) => (v == null ? "—" : v);
const pct = (a, b) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "—");

export default function AdminFunnelDaily({ lang }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(null);
  useEffect(() => {
    if (!open) return undefined;
    return subscribeRecent("funnelDaily", (rows) => setDays(rows.slice(0, 14)), "day", 14, () => setDays([]));
  }, [open]);
  return (
    <div data-funnel-daily className="rounded-xl shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
      <button type="button" aria-expanded={open} data-funnel-daily-toggle onClick={() => setOpen((o) => !o)} className="w-full flex items-center justify-between gap-2 p-4 text-left">
        <h3 className="text-sm font-bold min-w-0 break-words" style={{ color: C.ink }}>{T(lang, "Daily funnel (last 14 days)", "दैनिक फ़नल (पिछले 14 दिन)", "दैनिक फनेल (मागील 14 दिवस)")}</h3>
        <ChevronDown size={18} color={C.ink} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-2">
          {days == null && <p className="text-xs" style={{ color: C.inkSoft }}>…</p>}
          {days && days.length === 0 && <p data-funnel-empty className="text-xs" style={{ color: C.inkSoft }}>{T(lang, "No day recorded yet. The first one is written at 23:55 IST after the function is deployed.", "अभी कोई दिन दर्ज नहीं। फ़ंक्शन डिप्लॉय के बाद पहला रिकॉर्ड रात 23:55 IST पर बनेगा।", "अजून कोणताही दिवस नोंदलेला नाही. फंक्शन डिप्लॉय झाल्यावर पहिली नोंद रात्री 23:55 IST ला होईल.")}</p>}
          {(days || []).map((d) => {
            const r = d.requests || {}, t = d.tries || {}, s = d.supply || {}, rc = t.reached || {};
            return (
              <div key={d.id} data-funnel-day={d.id} className="rounded-lg p-2.5 text-[11px]" style={{ background: C.bg, border: `1px solid ${C.line}`, color: C.ink }}>
                <div className="font-extrabold text-xs mb-1">{d.id}</div>
                <div><b>{T(lang, "Sign-ups", "साइन-अप", "साइन-अप")}:</b> {n(d.signups && d.signups.customers)} {T(lang, "customers", "ग्राहक", "ग्राहक")}, {n(d.signups && d.signups.drivers)} {T(lang, "drivers", "ड्राइवर", "ड्रायव्हर")}</div>
                <div><b>{T(lang, "Customers who tried", "कोशिश करने वाले ग्राहक", "प्रयत्न करणारे ग्राहक")}:</b> {n(t.customers)} · {T(lang, "reached Drop", "ड्रॉप तक", "ड्रॉप पर्यंत")} {n(rc.drop)} · {T(lang, "pressed Send", "भेजें दबाया", "पाठवा दाबले")} {n(rc.book_tapped)}</div>
                <div><b>{T(lang, "Requests", "रिक्वेस्ट", "रिक्वेस्ट")}:</b> {n(r.total)} · {T(lang, "got a fare", "भाड़ा आया", "भाडे आले")} {n(r.gotFare)} ({pct(r.gotFare, r.total)}) · {T(lang, "fare in 10 min", "10 मिनट में भाड़ा", "10 मिनिटांत भाडे")} {n(r.fareWithin10Min)} · {T(lang, "median min to first fare", "पहले भाड़े तक औसत मिनट", "पहिल्या भाड्यापर्यंत मध्यम मिनिटे")} {n(r.medianMinToFirstFare)}</div>
                <div>{T(lang, "driver booked", "ड्राइवर बुक", "ड्रायव्हर बुक")} {n(r.driverBooked)} · {T(lang, "completed", "पूरी", "पूर्ण")} {n(r.completed)} · {T(lang, "no fare at all", "कोई भाड़ा नहीं", "भाडे नाही")} {n(r.noFareAtAll)} · {T(lang, "expired", "एक्सपायर", "एक्स्पायर")} {n(r.expiredNoDriver)}</div>
                <div><b>{T(lang, "Drivers (at 23:55)", "ड्राइवर (23:55 पर)", "ड्रायव्हर (23:55 ला)")}:</b> {T(lang, "approved", "मंज़ूर", "मंजूर")} {n(s.approved)} · {T(lang, "on duty", "ऑन ड्यूटी", "ऑन ड्युटी")} {n(s.dutyOn)} · GPS {T(lang, "live", "लाइव", "लाइव्ह")} {n(s.gpsLive)} · {T(lang, "no push token", "पुश टोकन नहीं", "पुश टोकन नाही")} {n(s.noPushToken)}</div>
                {s.pockets && <div>{Object.entries(s.pockets).map(([name, p]) => `${name} ${p.dutyOn} (${p.locationUnder24h} <24h)`).join(" · ")}</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
