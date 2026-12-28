// Owner 2026-12-18 (REPLACES the 2026-12-03 AiSensy number): chat SUPPORT runs on +91 79723 99892 (Meta / WhatsApp Business); +91 91852 20988 is the AiSensy number for onboarding messages (OTP, booking, new load, KYC) and the /wa/ enquiry links.
// The in-app "WhatsApp Support" buttons (Helpline, driver home, AI helper) open the support number.
// Owner 2026-12-28: "remove any default messages to the drivers and customer support button on their app" -> the link carries no pre-filled text any more: the chat opens EMPTY and the person writes what they need.
// ONE number, so the three buttons cannot drift. (The voice-call number ADMIN_PHONE is a different thing and is unchanged;
// the /wa/customer and /wa/driver redirects keep their own enquiry texts in functions/leadClick.js and stay on the AiSensy onboarding number.)
export const SUPPORT_WHATSAPP = "917972399892";
export const supportWhatsappUrl = () => `https://wa.me/${SUPPORT_WHATSAPP}`;
