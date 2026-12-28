// ADMIN WHATSAPP BUTTON (owner 2026-12-28: "the Whatsapp button on every customer and driver row in the Admin panel. it must not write any default message on whatsapp").
// ONE small green button, placed beside the Call button of every Admin customer / driver row. It opens a plain chat with that person: the link is wa.me/91<10 digits>
// and carries no pre-filled text -- nothing is pre-typed, Admin writes the message. Nothing is sent, logged or stored by the app. No valid 10-digit number = no button.
import { MessageCircle } from "lucide-react";

export const adminWhatsappUrl = (mobile) => {
  const m = String(mobile || "").replace(/\D/g, "").slice(-10);
  return m.length === 10 ? `https://wa.me/91${m}` : "";
};

// compact = the small round button of the dense rows (Live Dashboard pages, transporter owners); default = the 40 px square of the Customers / Drivers lists.
export default function AdminWhatsappButton({ mobile, compact = false }) {
  const href = adminWhatsappUrl(mobile);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" data-admin-whatsapp aria-label="WhatsApp"
      className={compact ? "shrink-0 p-2 rounded-full flex items-center justify-center" : "shrink-0 p-2.5 rounded-lg flex items-center justify-center"}
      style={{ background: "#25D366" }}>
      <MessageCircle size={compact ? 14 : 16} color="#FFFFFF" />
    </a>
  );
}
