// Owner 2026-12-03: the in-app "WhatsApp Support" buttons (Helpline, driver home, AI helper) open the AiSensy Live Chat number with a ready-made message.
// ONE number + ONE text table, so the three buttons cannot drift. (The voice-call number ADMIN_PHONE is a different thing and is unchanged;
// the /wa/customer and /wa/driver redirects keep their own enquiry texts in functions/leadClick.js but use this same number.)
export const SUPPORT_WHATSAPP = "919185220988";
export const SUPPORT_WHATSAPP_TEXT = {
  en: "Hi, I need help with a booking",
  hi: "नमस्ते, मुझे बुकिंग में मदद चाहिए",
  mr: "नमस्कार, मला बुकिंगमध्ये मदत हवी आहे",
};
export const supportWhatsappUrl = (lang) => `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(SUPPORT_WHATSAPP_TEXT[lang] || SUPPORT_WHATSAPP_TEXT.hi)}`;
