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
    en: ["Allow Apna Transport to ring for new loads?", "Turn it ON on each screen that opens, then press Back."],
    hi: ["क्या अपना ट्रांसपोर्ट को नए लोड की घंटी बजाने की अनुमति दें?", "जो स्क्रीन खुले उसमें ON करें, फिर Back दबाएँ।"],
    mr: ["अपना ट्रान्सपोर्टला नवीन लोडची घंटी वाजवण्याची परवानगी द्यायची का?", "उघडणाऱ्या स्क्रीनवर ON करा, मग Back दाबा."],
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

// When Android refuses to open a Settings screen (or the phone maker's screen is locked down) the opener used to only log to the console and the driver saw
// nothing happen. `settingsOpenFailed()` shows a short notice with the manual way instead (owner 2026-12-29: "yes implement these").
const FAIL = {
  en: "Couldn't open that screen. Open Settings → Apps → Apna Transport → Permissions and turn it ON.",
  hi: "वह स्क्रीन नहीं खुल सकी। Settings → Apps → Apna Transport → Permissions में जाकर ON करें।",
  mr: "ती स्क्रीन उघडता आली नाही. Settings → Apps → Apna Transport → Permissions मध्ये जाऊन ON करा.",
};
// The Settings screen DID open, the driver came back, and the switch is still OFF (owner 2026-12-29: "yes, fix it" -- the native openers report success even when
// nothing opened, so the only honest check is the permission itself after the return).
const OFF = {
  en: "That permission is still OFF. Open Settings → Apps → Apna Transport → Permissions and turn it ON.",
  hi: "वह अनुमति अभी भी OFF है। Settings → Apps → Apna Transport → Permissions में जाकर ON करें।",
  mr: "ती परवानगी अजूनही OFF आहे. Settings → Apps → Apna Transport → Permissions मध्ये जाऊन ON करा.",
};
let lastLang = "hi";
let failListener = null;
export function settingsOpenFailed() { if (failListener) failListener(FAIL[lastLang] || FAIL.hi); }
export function settingsStillOff() { if (failListener) failListener(OFF[lastLang] || OFF.hi); }

export default function PermissionAskHost() {
  const [cur, setCur] = useState(pending);
  const [failMsg, setFailMsg] = useState(null);
  useEffect(() => { listener = setCur; if (pending) setCur(pending); return () => { listener = null; }; }, []);
  useEffect(() => {
    failListener = (m) => setFailMsg(m);
    return () => { failListener = null; };
  }, []);
  useEffect(() => {
    if (!failMsg) return undefined;
    const t = setTimeout(() => setFailMsg(null), 9000);
    return () => clearTimeout(t);
  }, [failMsg]);
  if (cur) lastLang = cur.lang === "en" || cur.lang === "mr" ? cur.lang : "hi";
  const failEl = failMsg ? (
    <div data-permission-open-failed className="fixed left-4 right-4 bottom-6 z-[210] rounded-2xl px-4 py-3 text-sm font-medium text-center" style={{ background: "#44474B", color: "#FFFFFF" }} onClick={() => setFailMsg(null)}>{failMsg}</div>
  ) : null;
  if (!cur) return failEl;
  const lg = cur.lang === "en" || cur.lang === "mr" ? cur.lang : "hi";
  const [title, hint] = Q[cur.key][lg];
  const answer = (ok) => { const p = cur; pending = null; setCur(null); p.resolve(ok); };
  return (
    <>
    {failEl}
    <div data-permission-ask={cur.key} className="fixed inset-0 z-[200] flex items-center justify-center px-6" style={{ background: "rgba(0,0,0,0.6)" }}>
      <div className="w-full max-w-sm rounded-[28px] px-6 pt-6 pb-5 text-center" style={{ background: "#44474B" }}>
        <svg width="36" height="36" viewBox="0 0 24 24" fill="#CFBCFF" className="mx-auto mb-3" aria-hidden="true"><path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2Zm6-6V11a6 6 0 0 0-4.5-5.8V4.5a1.5 1.5 0 0 0-3 0v.7A6 6 0 0 0 6 11v5l-2 2v1h16v-1l-2-2Z" /></svg>
        <div className="text-2xl font-medium leading-snug" style={{ color: "#FFFFFF" }}>{title}</div>
        <div className="text-sm mt-3 leading-snug" style={{ color: "#D0D3D8" }}>{hint}</div>
        <button data-permission-allow onClick={() => answer(true)} className="w-full rounded-full py-4 mt-6 text-lg font-semibold" style={{ background: "#E6DEFF", color: "#2B0F6B" }}>{BTN.allow[lg]}</button>
        <button data-permission-deny onClick={() => answer(false)} className="w-full rounded-full py-4 mt-3 text-lg font-semibold" style={{ background: "#E6DEFF", color: "#2B0F6B" }}>{BTN.deny[lg]}</button>
      </div>
    </div>
    </>
  );
}
