// ADMIN CALL LOG -- the screen / Firebase part (owner 2026-12-21, "Step 0"). The rules live in src/adminCallLogic.js (pure, tested).
// One shared live subscription to `adminCallLog` (Admin-only in firestore.rules); every Call button in the Admin Customers / Drivers / Uninstalled lists calls `logAdminCall`
// when it is tapped, and `CallChip` shows "Called 3 h ago · 2 calls · wait 45 h" under the number. Nothing here blocks, delays or replaces the phone's own dialer:
// a failed write is swallowed (the call still opens), and the existing round-robin "called" greying in those lists is untouched.
import { useEffect, useState } from "react";
import { subscribeCollection, mergeDoc } from "./firestoreStore";
import { callLogId, nextCallEntry, callStatus, callChipText, whatsappStatus, nextWhatsappEntry, whatsappChipText } from "./adminCallLogic.js";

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
    rows = { ...rows, [id]: { ...rows[id], id, ...entry } }; // show it at once; the snapshot confirms it
    listeners.forEach((f) => f(rows));
    mergeDoc("adminCallLog", id, entry).catch((e) => console.error("[adminCallLog]", e));
  } catch (e) { console.error("[adminCallLog]", e); }
}

// WHATSAPP 24-HOUR LOCK (owner 2026-12-28). The tap is written to the same Admin-only document (waLastAt / waCount) and ALSO kept on this device (localStorage), so the lock holds
// even if the write is refused or the rules are not deployed yet; the stronger of the two stamps wins. A double tap on the locked button lifts it (waLastAt 0).
const WA_LOCAL_KEY = "sarthi_admin_wa_lock";
const readLocal = () => { try { return JSON.parse(localStorage.getItem(WA_LOCAL_KEY) || "{}") || {}; } catch { return {}; } };
const writeLocal = (id, at) => { try { const m = readLocal(); if (at > 0) m[id] = at; else delete m[id]; localStorage.setItem(WA_LOCAL_KEY, JSON.stringify(m)); } catch { /* storage full / blocked: the stored copy still works */ } };

export function whatsappStatusFor(map, role, mobile) {
  const id = callLogId(role, mobile);
  const stored = map[id] || {};
  const at = Math.max(Number(stored.waLastAt) || 0, Number(readLocal()[id]) || 0);
  return at > 0 ? whatsappStatus({ ...stored, waLastAt: at }) : null;
}

export function logAdminWhatsapp(role, mobile, name) {
  try {
    const id = callLogId(role, mobile);
    if (!/_\d{10}$/.test(id)) return;
    const entry = nextWhatsappEntry(rows[id], { role, mobile, name });
    writeLocal(id, entry.waLastAt);
    rows = { ...rows, [id]: { ...rows[id], id, ...entry } };
    listeners.forEach((f) => f(rows));
    mergeDoc("adminCallLog", id, entry).catch((e) => console.error("[adminCallLog]", e));
  } catch (e) { console.error("[adminCallLog]", e); }
}

export function unlockAdminWhatsapp(role, mobile) {
  try {
    const id = callLogId(role, mobile);
    if (!/_\d{10}$/.test(id)) return;
    writeLocal(id, 0);
    rows = { ...rows, [id]: { ...rows[id], id, waLastAt: 0 } };
    listeners.forEach((f) => f(rows));
    mergeDoc("adminCallLog", id, { waLastAt: 0 }).catch((e) => console.error("[adminCallLog]", e));
  } catch (e) { console.error("[adminCallLog]", e); }
}

// The small line under a person's number. Amber while the 48-hour notice is on, grey after.
export function CallChip({ role, mobile, lang = "hi" }) {
  const map = useAdminCallLog();
  const status = callStatus(map[callLogId(role, mobile)]);
  const wa = whatsappStatusFor(map, role, mobile);
  return (
    <>
      {status && <CallChipLine status={status} lang={lang} />}
      {wa && (
        <div data-wa-chip data-wa-locked={wa.locked ? "1" : "0"} className="mt-0.5 ml-1 inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded"
          style={{ background: wa.locked ? "#E3F7EA" : "#EEF2F7", color: wa.locked ? "#0B6B35" : "#475569" }}>
          {whatsappChipText(wa, lang)}
        </div>
      )}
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
