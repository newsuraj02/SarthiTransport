// NOT MOUNTED ANY MORE (owner 2026-12-21: "I don't want the opinion of the user ... I want everyone to opt in to WhatsApp by default"). Kept in the repo, unused; to ask people again, mount it in App() and change functions/aisensy.js waOptedOut.
// ONE-TIME WHATSAPP OPT-IN PROMPT (owner 2026-12-18: "build it"). Asked ONCE of every logged-in customer / driver who has not agreed and has not been asked yet; nothing is pre-ticked, "Not now" is a real answer.
// Saved on the person's own profile with a patch (never a whole-document write): Yes = whatsappOptIn true + whatsappOptInAt; Not now (or Android Back) = whatsappOptIn false + whatsappOptInAskedAt, so it never returns.
// The server only reads whatsappOptIn === true (functions/aisensy.js optInVerdict), exactly as for the sign-up box and the profile switch (src/WhatsappOptIn.jsx), so no server change is needed.
// Mounted once in App() like the helper, so no frozen screen's code is edited -- it only overlays.
import React, { useEffect, useState } from "react";
import { useBackHandler } from "./backButton.js";

export const WA_PROMPT_TEXT = {
  customer: {
    en: { title: "Get updates on WhatsApp?", lead: "Allow Apna Transport to message you on WhatsApp.", points: ["When a driver is booked for you", "Important updates about your trip"], yes: "Yes, message me on WhatsApp", no: "Not now", fine: "You can switch this off any time in My Profile." },
    hi: { title: "WhatsApp पर अपडेट पाएँ?", lead: "अपना ट्रांसपोर्ट को WhatsApp पर आपको मैसेज भेजने की अनुमति दें।", points: ["ड्राइवर बुक होने की सूचना", "आपकी ट्रिप से जुड़ी ज़रूरी जानकारी"], yes: "हाँ, WhatsApp पर भेजें", no: "अभी नहीं", fine: "आप कभी भी प्रोफ़ाइल में इसे बंद कर सकते हैं।" },
    mr: { title: "WhatsApp वर अपडेट मिळवायचे?", lead: "अपना ट्रान्सपोर्टला तुम्हाला WhatsApp वर मेसेज पाठवण्याची परवानगी द्या.", points: ["ड्रायव्हर बुक झाल्याची सूचना", "तुमच्या ट्रिपबद्दल महत्त्वाची माहिती"], yes: "हो, WhatsApp वर पाठवा", no: "आता नको", fine: "तुम्ही कधीही प्रोफाइलमध्ये हे बंद करू शकता." },
  },
  driver: {
    en: { title: "Get load updates on WhatsApp?", lead: "Allow Apna Transport to message you on WhatsApp.", points: ["New loads near you", "Reminders to finish your KYC", "Updates on your trips"], yes: "Yes, message me on WhatsApp", no: "Not now", fine: "You can switch this off any time in My Profile." },
    hi: { title: "WhatsApp पर लोड अपडेट पाएँ?", lead: "अपना ट्रांसपोर्ट को WhatsApp पर आपको मैसेज भेजने की अनुमति दें।", points: ["आपके पास के नए लोड", "KYC पूरा करने के रिमाइंडर", "आपकी ट्रिप के अपडेट"], yes: "हाँ, WhatsApp पर भेजें", no: "अभी नहीं", fine: "आप कभी भी प्रोफ़ाइल में इसे बंद कर सकते हैं।" },
    mr: { title: "WhatsApp वर लोड अपडेट मिळवायचे?", lead: "अपना ट्रान्सपोर्टला तुम्हाला WhatsApp वर मेसेज पाठवण्याची परवानगी द्या.", points: ["तुमच्या जवळचे नवीन लोड", "KYC पूर्ण करण्याचे रिमाइंडर", "तुमच्या ट्रिपचे अपडेट"], yes: "हो, WhatsApp वर पाठवा", no: "आता नको", fine: "तुम्ही कधीही प्रोफाइलमध्ये हे बंद करू शकता." },
  },
};

// Who is asked: nobody who already agreed, nobody who was already asked.
export const shouldAskWhatsappOptIn = (profile) => !!profile && profile.whatsappOptIn !== true && !profile.whatsappOptInAskedAt;
export const waPromptPatch = (agree, now = Date.now()) => (agree
  ? { whatsappOptIn: true, whatsappOptInAt: now, whatsappOptInAskedAt: now }
  : { whatsappOptIn: false, whatsappOptInAt: null, whatsappOptInAskedAt: now });

const WA_ICON = <svg viewBox="0 0 24 24" width="30" height="30" fill="#fff" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.2.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.8-.1 1.4z" /></svg>;

// `profile` = the signed-in person's own record; `save(patch)` writes it (a patch of these fields only). Renders nothing unless this person has to be asked.
export default function WhatsappOptInPrompt({ role, lang = "hi", profile, save, blocked = false }) {
  const [gone, setGone] = useState(false);   // hidden at once, whatever the write does
  const [ready, setReady] = useState(false); // a short pause so it never lands on the very first frame after login
  const ask = shouldAskWhatsappOptIn(profile) && !gone && !blocked;
  useEffect(() => {
    if (!ask) { setReady(false); return undefined; }
    const t = setTimeout(() => setReady(true), 2500);
    return () => clearTimeout(t);
  }, [ask]);
  const open = ask && ready;
  const answer = (agree) => { setGone(true); try { Promise.resolve(save(waPromptPatch(agree))).catch((e) => console.error("[whatsapp opt-in]", e)); } catch (e) { console.error("[whatsapp opt-in]", e); } };
  useBackHandler(open, () => answer(false), 45); // Android Back = "Not now" (it is an answer, so it does not nag)
  if (!open) return null;
  const T = (WA_PROMPT_TEXT[role === "driver" ? "driver" : "customer"][lang]) || WA_PROMPT_TEXT[role === "driver" ? "driver" : "customer"].hi;
  return (
    <div data-whatsapp-optin-prompt className="fixed inset-0 z-[66] flex items-end" style={{ background: "rgba(15,27,45,0.55)" }}>
      <div className="w-full rounded-t-3xl px-5 pt-5 pb-5 shadow-md" style={{ background: "#FFFFFF", paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 20px)" }}>
        <div className="mx-auto mb-2.5 flex items-center justify-center rounded-full" style={{ width: 54, height: 54, background: "#25D366" }}>{WA_ICON}</div>
        <div className="text-center text-lg font-extrabold" style={{ color: "#0F1B2D" }}>{T.title}</div>
        <div className="text-center text-xs mt-1 mb-3" style={{ color: "#475569" }}>{T.lead}</div>
        <ul className="mb-3">
          {T.points.map((p) => (
            <li key={p} className="flex items-start gap-2 py-1.5 text-[13px] font-semibold" style={{ color: "#0F1B2D" }}><span style={{ color: "#16A34A" }}>✓</span><span>{p}</span></li>
          ))}
        </ul>
        <button type="button" data-whatsapp-optin-yes onClick={() => answer(true)} className="w-full rounded-xl py-3.5 text-[15px] font-extrabold text-white" style={{ background: "#25D366" }}>{T.yes}</button>
        <button type="button" data-whatsapp-optin-no onClick={() => answer(false)} className="w-full py-3 text-[13px] font-bold" style={{ color: "#475569" }}>{T.no}</button>
        <div className="text-center text-[11px]" style={{ color: "#64748B" }}>{T.fine}</div>
      </div>
    </div>
  );
}
