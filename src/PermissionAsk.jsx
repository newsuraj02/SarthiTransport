import { useEffect, useState } from "react";

// ONE permission question in the look of Android's own "Allow <app> to send you notifications?" dialog (owner 2026-12-29: "i want exactly same permission
// questions for GPS, Notifications, Battery, Camera, Full screen ring, All all the time"). Android shows its OWN dialog for location / notifications / battery;
// for the ones Android has NO dialog for (lock-screen alert, display over other apps, autostart, a permission that was blocked earlier) this dialog asks the
// same kind of question, and "Allow" then opens the one Android Settings screen where the switch is. `askPermission(key, lang)` resolves true (Allow) or false
// (Don't allow). Mounted once by <PermissionAskHost/> in App().
const Q = {
  location: {
    en: ["Allow Apna Transport to access this device's location?", "Needed to show you loads near you. On the next screen choose Location → Allow."],
    hi: ["क्या अपना ट्रांसपोर्ट को इस फ़ोन की लोकेशन इस्तेमाल करने की अनुमति दें?", "आपके पास के लोड दिखाने के लिए ज़रूरी है। अगली स्क्रीन पर Location → Allow चुनें।"],
    mr: ["अपना ट्रान्सपोर्टला या फोनचे लोकेशन वापरण्याची परवानगी द्यायची का?", "जवळचे लोड दाखवण्यासाठी आवश्यक. पुढच्या स्क्रीनवर Location → Allow निवडा."],
  },
  notifications: {
    en: ["Allow Apna Transport to send you notifications?", "Needed to ring you for new loads. On the next screen turn Notifications ON."],
    hi: ["क्या अपना ट्रांसपोर्ट को आपको नोटिफिकेशन भेजने की अनुमति दें?", "नए लोड की घंटी बजाने के लिए ज़रूरी है। अगली स्क्रीन पर Notifications ON करें।"],
    mr: ["अपना ट्रान्सपोर्टला तुम्हाला नोटिफिकेशन पाठवण्याची परवानगी द्यायची का?", "नवीन लोडची घंटी वाजवण्यासाठी आवश्यक. पुढच्या स्क्रीनवर Notifications ON करा."],
  },
  ring: {
    en: ["Allow Apna Transport to ring for new loads, even when the phone is locked?", "Next you will see up to 3 phone screens. Turn Apna Transport ON in each and press Back."],
    hi: ["क्या अपना ट्रांसपोर्ट को फ़ोन लॉक होने पर भी नए लोड की घंटी बजाने की अनुमति दें?", "आगे 3 तक फ़ोन स्क्रीन आएँगी। हर एक में Apna Transport को ON करें और Back दबाएँ।"],
    mr: ["अपना ट्रान्सपोर्टला फोन लॉक असतानाही नवीन लोडची घंटी वाजवण्याची परवानगी द्यायची का?", "पुढे 3 पर्यंत फोन स्क्रीन येतील. प्रत्येकात Apna Transport ON करा आणि Back दाबा."],
  },
};
const BTN = { allow: { en: "Allow", hi: "अनुमति दें", mr: "परवानगी द्या" }, deny: { en: "Don't allow", hi: "अनुमति न दें", mr: "परवानगी देऊ नका" } };

let pending = null; // { key, lang, resolve }
let listener = null;
export function askPermission(key, lang = "hi") {
  if (!Q[key]) return Promise.resolve(true);
  return new Promise((resolve) => {
    if (pending) { pending.resolve(false); }
    pending = { key, lang, resolve };
    if (listener) listener(pending);
  });
}

export default function PermissionAskHost() {
  const [cur, setCur] = useState(pending);
  useEffect(() => { listener = setCur; if (pending) setCur(pending); return () => { listener = null; }; }, []);
  if (!cur) return null;
  const lg = cur.lang === "en" || cur.lang === "mr" ? cur.lang : "hi";
  const [title, hint] = Q[cur.key][lg];
  const answer = (ok) => { const p = cur; pending = null; setCur(null); p.resolve(ok); };
  return (
    <div data-permission-ask={cur.key} className="fixed inset-0 z-[200] flex items-center justify-center px-6" style={{ background: "rgba(0,0,0,0.6)" }}>
      <div className="w-full max-w-sm rounded-[28px] px-6 pt-6 pb-5 text-center" style={{ background: "#44474B" }}>
        <svg width="36" height="36" viewBox="0 0 24 24" fill="#CFBCFF" className="mx-auto mb-3" aria-hidden="true"><path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2Zm6-6V11a6 6 0 0 0-4.5-5.8V4.5a1.5 1.5 0 0 0-3 0v.7A6 6 0 0 0 6 11v5l-2 2v1h16v-1l-2-2Z" /></svg>
        <div className="text-2xl font-medium leading-snug" style={{ color: "#FFFFFF" }}>{title}</div>
        <div className="text-sm mt-3 leading-snug" style={{ color: "#D0D3D8" }}>{hint}</div>
        <button data-permission-allow onClick={() => answer(true)} className="w-full rounded-full py-4 mt-6 text-lg font-semibold" style={{ background: "#E6DEFF", color: "#2B0F6B" }}>{BTN.allow[lg]}</button>
        <button data-permission-deny onClick={() => answer(false)} className="w-full rounded-full py-4 mt-3 text-lg font-semibold" style={{ background: "#E6DEFF", color: "#2B0F6B" }}>{BTN.deny[lg]}</button>
      </div>
    </div>
  );
}
