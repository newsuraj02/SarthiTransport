// ADMIN CALL LOG -- the screen / Firebase part (owner 2026-12-21, "Step 0"). The rules live in src/adminCallLogic.js (pure, tested).
// One shared live subscription to `adminCallLog` (Admin-only in firestore.rules); every Call button in the Admin Customers / Drivers / Uninstalled lists calls `logAdminCall`
// when it is tapped, and `CallChip` shows "Called 3 h ago · 2 calls · wait 45 h" under the number. Nothing here blocks, delays or replaces the phone's own dialer:
// a failed write is swallowed (the call still opens), and the existing round-robin "called" greying in those lists is untouched.
import React, { useEffect, useState } from "react";
import { subscribeCollection, mergeDoc } from "./firestoreStore";
import { callLogId, nextCallEntry, callStatus, callChipText, noteEntry, cleanNote, NOTE_MAX } from "./adminCallLogic.js";

let rows = {};            // id -> stored entry (shared by every chip)
let unsubscribe = null;
const listeners = new Set();

function ensureSubscription() {
  if (unsubscribe) return;
  unsubscribe = subscribeCollection("adminCallLog", (list) => {
    rows = Object.fromEntries(list.map((r) => [r.id, r]));
    listeners.forEach((f) => f(rows));
  }, null);
}

export function useAdminCallLog() {
  const [map, setMap] = useState(rows);
  useEffect(() => {
    listeners.add(setMap);
    ensureSubscription();
    setMap(rows);
    return () => {
      listeners.delete(setMap);
      if (!listeners.size && unsubscribe) { unsubscribe(); unsubscribe = null; rows = {}; }
    };
  }, []);
  return map;
}

// Called from a Call button's onClick. Fire-and-forget: the dialer opens whatever happens here.
export function logAdminCall(role, mobile, name) {
  try {
    const id = callLogId(role, mobile);
    if (!/_\d{10}$/.test(id)) return;
    const entry = nextCallEntry(rows[id], { role, mobile, name });
    rows = { ...rows, [id]: { ...rows[id], id, ...entry } }; // show it at once (a stored note stays); the snapshot confirms it
    listeners.forEach((f) => f(rows));
    mergeDoc("adminCallLog", id, entry).catch((e) => console.error("[adminCallLog]", e));
  } catch (e) { console.error("[adminCallLog]", e); }
}

// Saves (or clears, with empty text) Admin's remark for one person -- on the same entry as the call count, so a later call tap keeps it.
export async function saveAdminCallNote(role, mobile, name, text) {
  const id = callLogId(role, mobile);
  if (!/_\d{10}$/.test(id)) return false;
  const entry = noteEntry({ role, mobile, name }, text);
  rows = { ...rows, [id]: { ...rows[id], id, ...entry } };
  listeners.forEach((f) => f(rows));
  try { await mergeDoc("adminCallLog", id, entry); return true; } catch (e) { console.error("[adminCallLog note]", e); return false; }
}

const NOTE_T = {
  en: { add: "+ Note", edit: "Edit note", save: "Save", cancel: "Cancel", ph: "Remark, e.g. will open the app tomorrow", failed: "Could not save the note. Try again." },
  hi: { add: "+ नोट", edit: "नोट बदलें", save: "सेव", cancel: "रद्द", ph: "टिप्पणी, जैसे: कल ऐप खोलेंगे", failed: "नोट सेव नहीं हुआ। फिर कोशिश करें।" },
  mr: { add: "+ नोंद", edit: "नोंद बदला", save: "सेव्ह", cancel: "रद्द", ph: "टिप्पणी, उदा. उद्या अ‍ॅप उघडतील", failed: "नोंद सेव्ह झाली नाही. पुन्हा प्रयत्न करा." },
};

// The remark box under a person's call line: a small "+ Note" link; tap it, type, Save. A saved note shows in full (never cut) with an "Edit note" link.
function CallNote({ role, mobile, name, lang = "hi" }) {
  const map = useAdminCallLog();
  const saved = cleanNote((map[callLogId(role, mobile)] || {}).note);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const t = NOTE_T[lang] || NOTE_T.hi;
  const begin = () => { setDraft(saved); setFailed(false); setOpen(true); };
  const save = async () => {
    if (busy) return;
    setBusy(true);
    const ok = await saveAdminCallNote(role, mobile, name, draft);
    setBusy(false);
    if (ok) { setOpen(false); setFailed(false); } else setFailed(true);
  };
  if (open) {
    return (
      <div data-call-note-editor className="mt-1">
        <textarea data-call-note-input value={draft} onChange={(e) => setDraft(e.target.value.slice(0, NOTE_MAX))} rows={2} maxLength={NOTE_MAX} placeholder={t.ph}
          className="w-full rounded-md px-2 py-1.5 text-xs" style={{ border: "1.5px solid #D5DCE8", background: "#FFFFFF", color: "#0F1B2D" }} />
        <div className="mt-1 flex items-center gap-2">
          <button type="button" data-call-note-save onClick={save} disabled={busy} className="text-[11px] font-bold px-2.5 py-1 rounded-md text-white" style={{ background: busy ? "#9AA3B0" : "#0052CC" }}>{t.save}</button>
          <button type="button" data-call-note-cancel onClick={() => { setOpen(false); setFailed(false); }} className="text-[11px] font-semibold px-2 py-1" style={{ color: "#475569" }}>{t.cancel}</button>
          <span className="text-[10px]" style={{ color: "#94A3B8" }}>{draft.length}/{NOTE_MAX}</span>
        </div>
        {failed && <div className="mt-0.5 text-[10px] font-semibold" style={{ color: "#C62828" }}>{t.failed}</div>}
      </div>
    );
  }
  return (
    <div data-call-note className="mt-0.5">
      {saved && <div data-call-note-text className="text-[11px] break-words min-w-0 rounded px-1.5 py-1" style={{ background: "#F1F5FF", color: "#0F1B2D" }}>📝 {saved}</div>}
      <button type="button" data-call-note-open onClick={begin} className="text-[10px] font-bold underline" style={{ color: "#0052CC" }}>{saved ? t.edit : t.add}</button>
    </div>
  );
}

// The small line under a person's number. Amber while the 48-hour notice is on, grey after.
export function CallChip({ role, mobile, name, lang = "hi" }) {
  const map = useAdminCallLog();
  const status = callStatus(map[callLogId(role, mobile)]);
  return (
    <>
      {status && <CallChipLine status={status} lang={lang} />}
      <CallNote role={role} mobile={mobile} name={name} lang={lang} />
    </>
  );
}

function CallChipLine({ status, lang }) {
  return (
    <div data-call-chip data-call-cooling={status.coolingDown ? "1" : "0"} className="mt-0.5 inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded"
      style={{ background: status.coolingDown ? "#FFF4D6" : "#EEF2F7", color: status.coolingDown ? "#8A5A00" : "#475569" }}>
      {callChipText(status, lang)}
    </div>
  );
}
