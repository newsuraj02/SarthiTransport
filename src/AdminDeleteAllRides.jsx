// ADMIN: "DELETE ALL RIDES" (owner 2026-12-27: "Add the delete all rides / booking button in the Admin panel"). A red box at the very bottom of Admin -> Bookings. It shows how many rides exist
// (and how many are RUNNING or OPEN right now, because those are deleted too), asks for the exact words DELETE EVERYTHING, and then calls the Admin-only server function adminDeleteAllRides, which
// removes every ride of every status with its OTPs / bids / ring receipts / uploaded bills. Irreversible. Nothing else in the app can delete a ride (rules refuse it).
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { C } from "./App.jsx";
import { adminDeleteAllRides } from "./firebaseClient";

export const DELETE_ALL_RIDES_WORD = "DELETE EVERYTHING";
const T = (lang, en, hi, mr) => (lang === "en" ? en : lang === "mr" ? (mr || hi) : hi);

export default function AdminDeleteAllRides({ bookings, lang }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);
  const total = (bookings || []).length;
  const running = (bookings || []).filter((b) => b.status === "Ongoing").length;
  const waiting = (bookings || []).filter((b) => b.status === "AwaitingDriver").length;
  const run = async () => {
    if (busy || text.trim() !== DELETE_ALL_RIDES_WORD) return;
    setBusy(true); setError("");
    const r = await adminDeleteAllRides(DELETE_ALL_RIDES_WORD);
    setBusy(false);
    if (r && r.ok) { setDone(r.deleted || 0); setOpen(false); setText(""); return; }
    setError(T(lang, "Couldn't delete the rides", "राइड्स डिलीट नहीं हो सकीं", "राइड्स डिलीट होऊ शकल्या नाहीत") + (r && (r.message || r.reason) ? ` — ${r.message || r.reason}` : "") + ". " + T(lang, "Nothing is lost by trying again.", "दोबारा कोशिश करने से कुछ नहीं बिगड़ेगा।", "पुन्हा प्रयत्न केल्याने काही बिघडणार नाही."));
  };
  return (
    <div data-delete-all-rides className="rounded-xl p-4 shadow-sm" style={{ background: C.paper, border: `2px solid ${C.safety}` }}>
      <div className="flex items-center gap-1.5 text-sm font-bold" style={{ color: C.safety }}><Trash2 size={16} /> {T(lang, "Danger zone", "खतरे का क्षेत्र", "धोक्याचे क्षेत्र")}</div>
      {done != null && <p data-delete-all-done className="text-xs font-bold mt-2" style={{ color: C.success }}>{T(lang, `Deleted ${done} ride(s) and everything attached to them.`, `${done} राइड और उनसे जुड़ी हर चीज़ डिलीट हो गई।`, `${done} राइड आणि त्यांना जोडलेले सर्व काही डिलीट झाले.`)}</p>}
      {!open ? (
        <button type="button" data-delete-all-open onClick={() => { setOpen(true); setDone(null); }} className="mt-3 w-full rounded-lg py-3 text-sm font-extrabold text-white" style={{ background: C.safety }}>
          {T(lang, `Delete all rides / bookings (${total})`, `सभी राइड / बुकिंग डिलीट करें (${total})`, `सर्व राइड / बुकिंग डिलीट करा (${total})`)}
        </button>
      ) : (
        <div data-delete-all-panel className="mt-3">
          <p className="text-xs font-bold break-words" style={{ color: C.ink }}>
            {T(lang, `This permanently deletes ALL ${total} rides of every status for every customer, driver and Admin screen, with their earnings history. It cannot be undone.`, `यह सभी ${total} राइड्स को हर स्टेटस के साथ, हर ग्राहक, ड्राइवर और एडमिन स्क्रीन से, कमाई के इतिहास समेत हमेशा के लिए डिलीट कर देगा। इसे वापस नहीं किया जा सकता।`, `हे सर्व ${total} राइड्स सर्व स्टेटससह, प्रत्येक ग्राहक, ड्रायव्हर आणि अ‍ॅडमिन स्क्रीनवरून, कमाईच्या इतिहासासह कायमचे डिलीट करेल. हे परत करता येणार नाही.`)}
          </p>
          {(running > 0 || waiting > 0) && (
            <p data-delete-all-live className="text-xs font-extrabold mt-2 break-words rounded-lg p-2" style={{ background: "#FEE2E2", color: C.safety }}>
              {T(lang, `WARNING: ${running} trip(s) are running right now and ${waiting} request(s) are still waiting for a driver. They will be deleted too.`, `चेतावनी: अभी ${running} ट्रिप चल रही हैं और ${waiting} रिक्वेस्ट ड्राइवर का इंतज़ार कर रही हैं। ये भी डिलीट हो जाएँगी।`, `इशारा: आत्ता ${running} ट्रिप सुरू आहेत आणि ${waiting} रिक्वेस्ट ड्रायव्हरची वाट पाहत आहेत. त्याही डिलीट होतील.`)}
            </p>
          )}
          <label className="block text-xs font-bold mt-3 mb-1" style={{ color: C.inkSoft }}>{T(lang, `Type ${DELETE_ALL_RIDES_WORD} to confirm`, `पुष्टि के लिए ${DELETE_ALL_RIDES_WORD} टाइप करें`, `पुष्टीसाठी ${DELETE_ALL_RIDES_WORD} टाइप करा`)}</label>
          <input data-delete-all-input value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="characters" autoComplete="off" className="w-full rounded-lg px-3 py-2 text-sm font-bold outline-none" style={{ border: `1.5px solid ${C.line}`, color: C.ink }} />
          {error && <p data-delete-all-error className="text-xs font-bold mt-2 break-words" style={{ color: C.safety }}>{error}</p>}
          <div className="flex gap-2 mt-3">
            <button type="button" data-delete-all-cancel disabled={busy} onClick={() => { setOpen(false); setText(""); setError(""); }} className="flex-1 rounded-lg py-2.5 text-sm font-bold" style={{ background: C.bg, border: `1.5px solid ${C.line}`, color: C.ink }}>{T(lang, "Cancel", "रद्द करें", "रद्द करा")}</button>
            <button type="button" data-delete-all-confirm disabled={busy || text.trim() !== DELETE_ALL_RIDES_WORD} onClick={run} className="flex-1 rounded-lg py-2.5 text-sm font-extrabold text-white" style={{ background: busy || text.trim() !== DELETE_ALL_RIDES_WORD ? "#E5EAF2" : C.safety, color: busy || text.trim() !== DELETE_ALL_RIDES_WORD ? "#94A3B8" : "#FFFFFF" }}>
              {busy ? T(lang, "Deleting…", "डिलीट हो रहा है…", "डिलीट होत आहे…") : T(lang, "Delete everything", "सब डिलीट करें", "सर्व डिलीट करा")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
