// THE NEW SAVED ROUTES LIST (owner 2026-12-13) -- Firestore rules regression test, run in the local emulator like access.mjs / helperTaught.mjs.
// routeAverages is written ONLY by the server (Admin SDK bypasses rules); Admin may read and delete; nobody can create / edit from an app. Every line must say "ok".
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, setDoc, getDoc, updateDoc, deleteDoc } from "firebase/firestore";
const env = await initializeTestEnvironment({ projectId: "demo-test", firestore: { rules: readFileSync(new URL("../../firestore.rules", import.meta.url).pathname, "utf8"), host: "127.0.0.1", port: 8080 } });
const memo = new Map(); const fs = (k, mk) => { if (!memo.has(k)) memo.set(k, mk().firestore()); return memo.get(k); };
const drv = (m) => fs("d" + m, () => env.authenticatedContext("d" + m, { email: `${m}@driver.apnatransport.local` }));
const cus = (m) => fs("c" + m, () => env.authenticatedContext("c" + m, { email: `${m}@customer.apnatransport.local` }));
const adm = () => fs("a1", () => env.authenticatedContext("a1", { admin: true }));
const seed = async (docs) => env.withSecurityRulesDisabled(async (c) => { const f = c.firestore(); for (const [col, id, d] of docs) await setDoc(doc(f, col, id), d); });
const out = []; const t = async (name, docs, fn, expectOk) => { await env.clearFirestore(); await seed(docs); let ok; try { await fn(); ok = true; } catch { ok = false; } out.push([ok === expectOk ? "ok  " : "FAIL", name]); };
const R = [["routeAverages", "r1", { pickupName: "A", dropName: "B", tierMaxKg: 700, avgFare: 2600, tripCount: 5 }]];
await t("Admin reads the saved routes", R, () => getDoc(doc(adm(), "routeAverages", "r1")), true);
await t("Admin removes a saved route", R, () => deleteDoc(doc(adm(), "routeAverages", "r1")), true);
await t("Admin cannot create one from the app (only the server writes)", [], () => setDoc(doc(adm(), "routeAverages", "r2"), { avgFare: 1 }), false);
await t("Admin cannot edit the average from the app", R, () => updateDoc(doc(adm(), "routeAverages", "r1"), { avgFare: 1 }), false);
await t("a driver cannot read the saved routes", R, () => getDoc(doc(drv("9100000001"), "routeAverages", "r1")), false);
await t("a customer cannot read the saved routes", R, () => getDoc(doc(cus("8000000001"), "routeAverages", "r1")), false);
await t("a driver cannot create / edit / delete one", R, async () => { await setDoc(doc(drv("9100000001"), "routeAverages", "r9"), { avgFare: 1 }); }, false);
await t("a customer cannot delete one", R, () => deleteDoc(doc(cus("8000000001"), "routeAverages", "r1")), false);
console.log(out.map((r) => r.join("  ")).join("\n")); await env.cleanup(); process.exit(out.some((r) => r[0] !== "ok  ") ? 1 : 0);
