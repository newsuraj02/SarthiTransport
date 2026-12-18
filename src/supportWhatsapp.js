// Owner 2026-12-18 (REPLACES the 2026-12-03 AiSensy number): chat SUPPORT runs on +91 79723 99892 (Meta / WhatsApp Business); +91 91852 20988 is the AiSensy number for onboarding messages (OTP, booking, new load, KYC) and the /wa/ enquiry links.
// The in-app "WhatsApp Support" buttons (Helpline, driver home, AI helper) open the support number with a ready-made message.
// ONE number + ONE text table, so the three buttons cannot drift. (The voice-call number ADMIN_PHONE is a different thing and is unchanged;
// the /wa/customer and /wa/driver redirects keep their own enquiry texts in functions/leadClick.js and stay on the AiSensy onboarding number.)
export const SUPPORT_WHATSAPP = "917972399892";
export const SUPPORT_WHATSAPP_TEXT = {
  en: "Hi, I need help with a booking",
  hi: "नमस्ते, मुझे बुकिंग में मदद चाहिए",
  mr: "नमस्कार, मला बुकिंगमध्ये मदत हवी आहे",
};
export const supportWhatsappUrl = (lang) => `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(SUPPORT_WHATSAPP_TEXT[lang] || SUPPORT_WHATSAPP_TEXT.hi)}`;
