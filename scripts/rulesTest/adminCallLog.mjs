// ADMIN CALL LOG (owner 2026-12-21, "Step 0") -- Firestore rules regression test for `adminCallLog`: ONLY Admin reads / writes it; customers, drivers and signed-out visitors never do.
// Run in the local emulator like roleLock.mjs (see access.mjs for how). Every line must say "ok".
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, setDoc, getDoc, updateDoc, deleteDoc } from "firebase/firestore";
const env = await initializeTestEnvironment({ projectId: "demo-test", firestore: { rules: readFileSync(new URL("../../firestore.rules", import.meta.url).pathname, "utf8"), host: "127.0.0.1", port: 8089 } });
const memo = new Map(); const fs = (k, mk) => { if (!memo.has(k)) memo.set(k, mk().firestore()); return memo.get(k); };
const cus = () => fs("c", () => env.authenticatedContext("c1", { email: "9100000001@customer.apnatransport.local" }));
const drv = () => fs("d", () => env.authenticatedContext("d1", { email: "9100000002@driver.apnatransport.local" }));
const adm = () => fs("a", () => env.authenticatedContext("a1", { admin: true }));
const anon = () => fs("n", () => env.unauthenticatedContext());
const seed = async () => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), "adminCallLog", "driver_9100000002"), { role: "driver", mobile: "9100000002", calls: 1, lastCallAt: 1 }); });
const out = []; const t = async (name, fn, expectOk) => { await env.clearFirestore(); await seed(); let ok; try { await fn(); ok = true; } catch { ok = false; } out.push([ok === expectOk ? "ok  " : "BUG?", name, ok ? "allowed" : "denied"]); };
const E = { role: "driver", mobile: "9100000002", calls: 2, lastCallAt: 2 };
await t("Admin reads the call log", () => getDoc(doc(adm(), "adminCallLog", "driver_9100000002")), true);
await t("Admin creates an entry", () => setDoc(doc(adm(), "adminCallLog", "customer_9100000001"), { ...E, role: "customer", mobile: "9100000001" }), true);
await t("Admin updates an entry", () => setDoc(doc(adm(), "adminCallLog", "driver_9100000002"), E, { merge: true }), true);
await t("Admin deletes an entry", () => deleteDoc(doc(adm(), "adminCallLog", "driver_9100000002")), true);
await t("a driver cannot read the log (not even their own entry)", () => getDoc(doc(drv(), "adminCallLog", "driver_9100000002")), false);
await t("a driver cannot write / erase their own entry", () => setDoc(doc(drv(), "adminCallLog", "driver_9100000002"), E), false);
await t("a driver cannot delete their entry", () => deleteDoc(doc(drv(), "adminCallLog", "driver_9100000002")), false);
await t("a customer cannot read the log", () => getDoc(doc(cus(), "adminCallLog", "driver_9100000002")), false);
await t("a customer cannot create an entry", () => setDoc(doc(cus(), "adminCallLog", "customer_9100000001"), E), false);
await t("a customer cannot update an entry", () => updateDoc(doc(cus(), "adminCallLog", "driver_9100000002"), { calls: 0 }), false);
await t("a signed-out visitor cannot read it", () => getDoc(doc(anon(), "adminCallLog", "driver_9100000002")), false);
await t("a signed-out visitor cannot write it", () => setDoc(doc(anon(), "adminCallLog", "driver_9100000002"), E), false);
console.log(out.map((r) => r.join("  ")).join("\n")); await env.cleanup(); process.exit(out.some((r) => r[0] !== "ok  ") ? 1 : 0);
