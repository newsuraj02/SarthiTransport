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

// ADMIN NOTE (owner 2026-12-24: "add a note box to type in the remarks for each"): free text Admin types after a call ("will open the app tomorrow", "phone off").
// Kept on the SAME adminCallLog entry (field `note` + `noteAt`), so a call tap (nextCallEntry) never erases it. At most NOTE_MAX characters; empty text clears the note.
export const NOTE_MAX = 300;
export const cleanNote = (text) => String(text == null ? "" : text).replace(/\s+/g, " ").trim().slice(0, NOTE_MAX);
export function noteEntry({ role, mobile, name }, text, now = Date.now()) {
  return {
    role: role === "customer" ? "customer" : "driver",
    mobile: String(mobile || "").replace(/\D/g, "").slice(-10),
    name: String(name || "").slice(0, 60),
    note: cleanNote(text),
    noteAt: now,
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
