// The merge + throttle core behind `subscribeQueries` (src/firestoreStore.js), kept free of any Firebase import so it can be tested on its own (owner 2026-12-31, speed: customer / driver
// phones load several SMALL queries of a collection instead of the whole collection, and are re-drawn at most once per `throttleMs`).
export function millisOf(v) {
  if (v && typeof v.toMillis === "function") return v.toMillis();
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

// `count` queries feed one merged list. `set(i, rows)` = query i answered (rows = [{ id, ... }]), `fail(i)` = query i failed (counts as answered, empty), `close()` stops everything.
// `onChange(rows)` is called only after EVERY query has answered once; rows are merged by id (a later query wins on a duplicate), newest first by `orderByField` (null = arrival order).
// The first list is sent at once; after that at most one list per `throttleMs` (a burst = one trailing list carrying the latest data).
export function createMergedList({ count, onChange, orderByField = "createdAt", throttleMs = 120, now = () => Date.now(), setTimer = setTimeout, clearTimer = clearTimeout }) {
  const results = Array.from({ length: count }, () => new Map());
  const answered = Array.from({ length: count }, () => false);
  let closed = false;
  let timer = null;
  let lastEmit = 0;
  const emitNow = () => {
    timer = null;
    if (closed || !answered.every(Boolean)) return;
    lastEmit = now();
    const merged = new Map();
    results.forEach((m) => m.forEach((v, id) => merged.set(id, v)));
    const rows = [...merged.values()];
    if (orderByField) rows.sort((a, b) => millisOf(b[orderByField]) - millisOf(a[orderByField]));
    onChange(rows);
  };
  const schedule = () => {
    if (closed || timer || !answered.every(Boolean)) return;
    const wait = lastEmit ? Math.max(0, throttleMs - (now() - lastEmit)) : 0;
    if (wait === 0) emitNow();
    else timer = setTimer(emitNow, wait);
  };
  return {
    set(i, rows) { results[i] = new Map((rows || []).map((r) => [r.id, r])); answered[i] = true; schedule(); },
    fail(i) { answered[i] = true; schedule(); },
    close() { closed = true; if (timer) clearTimer(timer); timer = null; },
  };
}
