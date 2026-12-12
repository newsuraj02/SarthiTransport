// FARE ROUTES (owner 2026-12-13: every agreed fare filed under one route) -- Firestore rules regression test, run in the local emulator like access.mjs / helperTaught.mjs.
// fareRoutes is written ONLY by the server (Admin SDK bypasses rules); Admin may read, delete a route or REMOVE single fares from its map; nobody can create a route or add / change a fare from an app. Every line must say "ok".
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
const R = [["fareRoutes", "r1", { pickupName: "A", dropName: "B", fares: { b1: { fare: 3000, by: "driver" }, b2: { fare: 3400, by: "customer" } }, updatedAt: 1 }]];
await t("Admin reads the fare routes", R, () => getDoc(doc(adm(), "fareRoutes", "r1")), true);
await t("Admin deletes a whole route", R, () => deleteDoc(doc(adm(), "fareRoutes", "r1")), true);
await t("Admin removes ONE typo fare from a route", R, () => updateDoc(doc(adm(), "fareRoutes", "r1"), { fares: { b2: { fare: 3400, by: "customer" } } }), true);
await t("Admin cannot add a fare from the app", R, () => updateDoc(doc(adm(), "fareRoutes", "r1"), { fares: { b1: { fare: 3000, by: "driver" }, b2: { fare: 3400, by: "customer" }, b3: { fare: 1, by: "driver" } } }), false);
await t("Admin cannot rename a route from the app", R, () => updateDoc(doc(adm(), "fareRoutes", "r1"), { pickupName: "Z" }), false);
await t("Admin cannot create a route from the app (only the server writes)", [], () => setDoc(doc(adm(), "fareRoutes", "r2"), { fares: {} }), false);
await t("a driver cannot read the fare routes", R, () => getDoc(doc(drv("9100000001"), "fareRoutes", "r1")), false);
await t("a customer cannot read the fare routes", R, () => getDoc(doc(cus("8000000001"), "fareRoutes", "r1")), false);
await t("a driver cannot create / edit one", R, async () => { await setDoc(doc(drv("9100000001"), "fareRoutes", "r9"), { fares: {} }); }, false);
await t("a customer cannot delete one", R, () => deleteDoc(doc(cus("8000000001"), "fareRoutes", "r1")), false);
console.log(out.map((r) => r.join("  ")).join("\n")); await env.cleanup(); process.exit(out.some((r) => r[0] !== "ok  ") ? 1 : 0);
