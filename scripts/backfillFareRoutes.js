// OWNER SCRIPT (owner 2026-12-13): files the agreed fares that were entered BEFORE the "Agreed fares by route" list existed into `fareRoutes`, using the SAME rule the live
// Cloud Function uses (functions/agreedFare.js planFareRouteEntry). DRY RUN by default -- it writes NOTHING until you add --apply. Safe to run twice (an entry is keyed by its booking id).
//
// Usage:
//   cd scripts
//   npm install
//   node backfillFareRoutes.js /path/to/serviceAccountKey.json            (dry run: shows how many fares would be filed under how many routes)
//   node backfillFareRoutes.js /path/to/serviceAccountKey.json --apply    (writes)
//
// Honest limits: it reads every booking that has an agreed fare TODAY, so rides Admin already deleted are gone and cannot come back.
const path = require("path");
const A = require("../functions/agreedFare.js");

(async () => {
  const [, , keyPathArg, flag] = process.argv;
  if (!keyPathArg) { console.error("Usage: node backfillFareRoutes.js <serviceAccountKey.json> [--apply]"); process.exit(1); }
  const apply = flag === "--apply";
  const admin = require("firebase-admin");
  admin.initializeApp({ credential: admin.credential.cert(require(path.resolve(keyPathArg))) });
  const db = admin.firestore();
  const snap = await db.collection("bookings").where("fareFlow", "==", "agree").get();
  const agreed = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((b) => b.fareAgreedAt).sort((x, y) => Number(x.fareAgreedAt) - Number(y.fareAgreedAt));
  const rows = (await db.collection("fareRoutes").limit(3000).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
  let filed = 0, skipped = 0, newRoutes = 0; const touched = new Set(); const now = Date.now();
  for (const b of agreed) {
    const plan = A.planFareRouteEntry({ booking: b, rows, now });
    if (!plan.ok) { skipped++; continue; }
    if (rows.some((r) => r.id === plan.id && r.fares && r.fares[b.id])) continue; // already filed
    filed++; touched.add(plan.id); if (plan.isNew) newRoutes++;
    const at = rows.findIndex((r) => r.id === plan.id);
    if (at >= 0) rows[at] = { ...rows[at], ...plan.doc, fares: { ...(rows[at].fares || {}), ...plan.doc.fares } }; else rows.push({ id: plan.id, ...plan.doc });
    if (apply) await db.collection("fareRoutes").doc(plan.id).set(plan.doc, { merge: true });
  }
  console.log(`${agreed.length} bookings have an agreed fare. ${filed} fare(s) ${apply ? "FILED" : "would be filed"} under ${touched.size} route(s) (${newRoutes} new). ${skipped} skipped (no coordinates / no fare).`);
  if (!apply) console.log("Dry run only -- nothing was written. Add --apply to write.");
})().catch((e) => { console.error(e); process.exit(1); });
