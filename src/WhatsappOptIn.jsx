// WhatsApp consent box (owner 2026-12-03, AiSensy). UNTICKED by default and never required: nobody is blocked from signing up for refusing it.
// Saved as `whatsappOptIn` (true / false) + `whatsappOptInAt` (ms, or null) on the customer's / driver's own profile. The server (functions/aisensy.js `optInVerdict`) sends booking-confirmed, new-load and
// booking-confirmed / new-load WhatsApp messages ONLY to profiles with whatsappOptIn === true; the login OTP is the person's own request and needs no stored consent.
// One component + one text table, shared by the customer sign-up, the driver sign-up and both profile screens, so the wording cannot drift.
import React from "react";
// (No import of the colour tokens from App.jsx: App.jsx imports THIS file, and a statically imported component must not import App back. Same values as C.paper / C.line / C.inkSoft.)

export const WA_OPT_IN_TEXT = {
  en: "I agree to receive WhatsApp messages from Apna Transport (booking updates, new loads and reminders). I can switch this off any time in my profile.",
  hi: "मैं अपना ट्रांसपोर्ट से WhatsApp मैसेज (बुकिंग अपडेट, नए लोड और रिमाइंडर) पाने के लिए सहमत हूँ। मैं इसे कभी भी अपनी प्रोफ़ाइल में बंद कर सकता/सकती हूँ।",
  mr: "मी अपना ट्रान्सपोर्टकडून WhatsApp मेसेज (बुकिंग अपडेट, नवीन लोड आणि रिमाइंडर) घेण्यास सहमत आहे. मी हे केव्हाही माझ्या प्रोफाइलमध्ये बंद करू शकतो/शकते.",
};
export const waOptInFields = (checked) => ({ whatsappOptIn: !!checked, whatsappOptInAt: checked ? Date.now() : null });

export default function WhatsappOptIn({ lang = "hi", checked, onChange }) {
  return (
    <label data-whatsapp-optin className="flex items-start gap-2 cursor-pointer rounded-lg p-2.5" style={{ background: "#FFFFFF", border: "1px solid #D5DCE8" }}>
      <input type="checkbox" data-whatsapp-optin-box checked={!!checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 shrink-0" style={{ width: 18, height: 18 }} />
      <span className="text-[11px] font-semibold leading-snug" style={{ color: "#475569" }}>{WA_OPT_IN_TEXT[lang] || WA_OPT_IN_TEXT.hi}</span>
    </label>
  );
}
