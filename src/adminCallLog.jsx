// ADMIN CALL LOG -- the screen / Firebase part (owner 2026-12-21, "Step 0"). The rules live in src/adminCallLogic.js (pure, tested).
// One shared live subscription to `adminCallLog` (Admin-only in firestore.rules); every Call button in the Admin Customers / Drivers / Uninstalled lists calls `logAdminCall`
// when it is tapped, and `CallChip` shows "Called 3 h ago · 2 calls · wait 45 h" under the number. Nothing here blocks, delays or replaces the phone's own dialer:
// a failed write is swallowed (the call still opens), and the existing round-robin "called" greying in those lists is untouched.
import React, { useEffect, useState } from "react";
import { subscribeCollection, mergeDoc } from "./firestoreStore";
import { callLogId, nextCallEntry, callStatus, callChipText } from "./adminCallLogic.js";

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

// The small line under a person's number. Amber while the 48-hour notice is on, grey after.
export function CallChip({ role, mobile, name, lang = "hi" }) {
  const map = useAdminCallLog();
  const status = callStatus(map[callLogId(role, mobile)]);
  return (
    <>
      {status && <CallChipLine status={status} lang={lang} />}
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
