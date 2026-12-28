// ADMIN CALL LOG -- the pure part (owner 2026-12-21, "Step 0": a call log + a 48-hour cooldown notice for Admin's Call buttons).
// PURE (no Firebase, no React): src/adminCallLog.jsx writes / reads, this file decides. Tested by "ADMIN CALL LOG + 48 HOUR COOLDOWN NOTICE".
//
// What is kept, per person (Firestore `adminCallLog/{role}_{mobile}`, Admin-only): who was called, how many times, the last call, and how many today (India day).
// What the 48-hour rule does: it is a NOTICE, never a lock -- the Call button keeps working (Admin may have to ring back), the row just says "called 3 h ago -- wait 45 h".
// It records the TAP on a Call button (the phone's dialer opens); it cannot know whether the call connected or was answered.

export const CALL_COOLDOWN_HOURS = 48;
const HOUR = 3600000;
const IST_OFFSET_MS = 5.5 * HOUR;

export const callLogId = (role, mobile) => `${role === "customer" ? "customer" : "driver"}_${String(mobile || "").replace(/\D/g, "").slice(-10)}`;
export const istDay = (ms) => new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10);

// The next stored entry after one more tap. `prev` = the stored entry (or undefined).
export function nextCallEntry(prev, { role, mobile, name }, now = Date.now()) {
  const day = istDay(now);
  const sameDay = !!prev && prev.day === day;
  return {
    role: role === "customer" ? "customer" : "driver",
    mobile: String(mobile || "").replace(/\D/g, "").slice(-10),
    name: String(name || "").slice(0, 60),
    calls: (Number(prev && prev.calls) || 0) + 1,
    lastCallAt: now,
    day,
    callsToday: sameDay ? (Number(prev.callsToday) || 0) + 1 : 1,
  };
}

// What a row should say about a stored entry. null = never called.
export function callStatus(entry, now = Date.now()) {
  if (!entry || !(Number(entry.lastCallAt) > 0)) return null;
  const ageMs = Math.max(0, now - Number(entry.lastCallAt));
  const coolingDown = ageMs < CALL_COOLDOWN_HOURS * HOUR;
  const waitHours = coolingDown ? Math.ceil(CALL_COOLDOWN_HOURS - ageMs / HOUR) : 0;
  const today = entry.day === istDay(now) ? Number(entry.callsToday) || 0 : 0;
  return { calls: Number(entry.calls) || 0, callsToday: today, lastCallAt: Number(entry.lastCallAt), ageMs, coolingDown, waitHours };
}

// "3 h ago" / "2 days ago" in the three app languages.
export function agoText(ageMs, lang = "hi") {
  const mins = Math.floor(ageMs / 60000), hrs = Math.floor(ageMs / HOUR), days = Math.floor(ageMs / (24 * HOUR));
  const n = days >= 1 ? days : hrs >= 1 ? hrs : Math.max(1, mins);
  const unit = days >= 1 ? "d" : hrs >= 1 ? "h" : "m";
  const T = {
    en: { d: (x) => `${x} day${x === 1 ? "" : "s"} ago`, h: (x) => `${x} h ago`, m: (x) => `${x} min ago` },
    hi: { d: (x) => `${x} दिन पहले`, h: (x) => `${x} घंटे पहले`, m: (x) => `${x} मिनट पहले` },
    mr: { d: (x) => `${x} दिवसांपूर्वी`, h: (x) => `${x} तासांपूर्वी`, m: (x) => `${x} मिनिटांपूर्वी` },
  };
  return (T[lang] || T.hi)[unit](n);
}

// The one line shown under the number. `waitHours` is only mentioned while the 48-hour notice is on.
export function callChipText(status, lang = "hi") {
  if (!status) return "";
  const L = {
    en: { called: "Called", wait: (h) => `wait ${h} h`, times: (n) => `${n} call${n === 1 ? "" : "s"}`, today: (n) => `${n} today` },
    hi: { called: "कॉल किया", wait: (h) => `${h} घंटे रुकें`, times: (n) => `${n} बार`, today: (n) => `आज ${n}` },
    mr: { called: "कॉल केला", wait: (h) => `${h} तास थांबा`, times: (n) => `${n} वेळा`, today: (n) => `आज ${n}` },
  }[lang] || null;
  const l = L || { called: "कॉल किया", wait: (h) => `${h} घंटे रुकें`, times: (n) => `${n} बार`, today: (n) => `आज ${n}` };
  const parts = [`${l.called} ${agoText(status.ageMs, lang)}`, l.times(status.calls)];
  if (status.callsToday > 1) parts.push(l.today(status.callsToday));
  if (status.coolingDown) parts.push(l.wait(status.waitHours));
  return parts.join(" · ");
}

// ---- WHATSAPP 24-HOUR LOCK (owner 2026-12-28: "if whatsapp'd once cant message again for next 24 hours") ----
// The Admin WhatsApp button (src/AdminWhatsappButton.jsx) records the TAP in the same adminCallLog/{role}_{mobile} document (waLastAt / waCount) and then stays LOCKED for that person for
// WHATSAPP_LOCK_HOURS. It records the tap that opened the chat, not whether a message was typed or sent (the app cannot see inside WhatsApp). Unlike the 48-hour call notice this one is a lock;
// a double tap on the greyed button lifts it (the same escape the Call buttons have), so a mis-tap never costs a whole day.
export const WHATSAPP_LOCK_HOURS = 24;

export function whatsappStatus(entry, now = Date.now()) {
  const at = Number(entry && entry.waLastAt) || 0;
  if (!(at > 0)) return null;
  const ageMs = Math.max(0, now - at);
  const locked = ageMs < WHATSAPP_LOCK_HOURS * HOUR;
  return { lastAt: at, ageMs, locked, waitHours: locked ? Math.ceil(WHATSAPP_LOCK_HOURS - ageMs / HOUR) : 0, count: Number(entry.waCount) || 0 };
}

// The fields to merge into the stored entry after one WhatsApp tap.
export function nextWhatsappEntry(prev, { role, mobile, name }, now = Date.now()) {
  return {
    role: role === "customer" ? "customer" : "driver",
    mobile: String(mobile || "").replace(/\D/g, "").slice(-10),
    name: String(name || "").slice(0, 60),
    waLastAt: now,
    waCount: (Number(prev && prev.waCount) || 0) + 1,
  };
}

export function whatsappChipText(status, lang = "hi") {
  if (!status) return "";
  const L = {
    en: { done: "WhatsApp'd", wait: (h) => `wait ${h} h` },
    hi: { done: "व्हाट्सएप किया", wait: (h) => `${h} घंटे रुकें` },
    mr: { done: "व्हॉट्सअ‍ॅप केले", wait: (h) => `${h} तास थांबा` },
  }[lang] || { done: "व्हाट्सएप किया", wait: (h) => `${h} घंटे रुकें` };
  const parts = [`${L.done} ${agoText(status.ageMs, lang)}`];
  if (status.locked) parts.push(L.wait(status.waitHours));
  return parts.join(" · ");
}
