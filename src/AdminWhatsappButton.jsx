// ADMIN WHATSAPP BUTTON (owner 2026-12-28: "the Whatsapp button on every customer and driver row in the Admin panel. it must not write any default message on whatsapp").
// ONE small green button, placed beside the Call button of every Admin customer / driver row. It opens a plain chat with that person: the link is wa.me/91<10 digits>
// and carries no pre-filled text -- nothing is pre-typed, Admin writes the message. Nothing is sent by the app. No valid 10-digit number = no button.
// 24-HOUR LOCK (owner 2026-12-28: "if whatsapp'd once cant message again for next 24 hours"): the tap is recorded per person (src/adminCallLog.jsx) and the button turns grey and stops
// opening WhatsApp for WHATSAPP_LOCK_HOURS; a double tap on the grey button lifts the lock (same escape as the Call buttons).
import { MessageCircle } from "lucide-react";
import { useAdminCallLog, logAdminWhatsapp, unlockAdminWhatsapp, whatsappStatusFor } from "./adminCallLog.jsx";
import { whatsappChipText } from "./adminCallLogic.js";

export const adminWhatsappUrl = (mobile) => {
  const m = String(mobile || "").replace(/\D/g, "").slice(-10);
  return m.length === 10 ? `https://wa.me/91${m}` : "";
};

// role = "customer" | "driver" (the same key the call log uses); compact = the small round button of the dense rows, default = the 40 px square of the Customers / Drivers lists.
export default function AdminWhatsappButton({ mobile, role = "driver", name = "", compact = false, lang = "hi" }) {
  const map = useAdminCallLog();
  const href = adminWhatsappUrl(mobile);
  if (!href) return null;
  const cls = compact ? "shrink-0 p-2 rounded-full flex items-center justify-center" : "shrink-0 p-2.5 rounded-lg flex items-center justify-center";
  const size = compact ? 14 : 16;
  const st = whatsappStatusFor(map, role, mobile);
  if (st && st.locked) {
    const why = whatsappChipText(st, lang);
    return (
      <div data-admin-whatsapp data-wa-locked="1" role="img" aria-label={why} title={why} onDoubleClick={() => unlockAdminWhatsapp(role, mobile)} className={cls} style={{ background: "#9AA3B0" }}>
        <MessageCircle size={size} color="#FFFFFF" />
      </div>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" data-admin-whatsapp aria-label="WhatsApp" onClick={() => logAdminWhatsapp(role, mobile, name)} className={cls} style={{ background: "#25D366" }}>
      <MessageCircle size={size} color="#FFFFFF" />
    </a>
  );
}
