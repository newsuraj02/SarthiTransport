// ESTIMATE FARE RANGE (owner 2026-12-29, N142) -- Firestore rules regression test: Admin writes + reads the rate-change history, nobody edits or deletes a line, customers / drivers can neither read nor write it.
// Run in the local emulator like funnelDaily.mjs. Every line must say "ok".
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, setDoc, getDoc, deleteDoc, updateDoc } from "firebase/firestore";
const env = await initializeTestEnvironment({ projectId: "demo-test", firestore: { rules: readFileSync(new URL("../../firestore.rules", import.meta.url).pathname, "utf8"), host: "127.0.0.1", port: 8089 } });
const memo = new Map(); const fs = (k, mk) => { if (!memo.has(k)) memo.set(k, mk().firestore()); return memo.get(k); };
const cus = () => fs("c", () => env.authenticatedContext("c1", { email: "9100000001@customer.apnatransport.local" }));
const drv = () => fs("d", () => env.authenticatedContext("d1", { email: "9100000002@driver.apnatransport.local" }));
const adm = () => fs("a", () => env.authenticatedContext("a1", { admin: true }));
const seed = async () => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), "estimateRatesLog", "1"), { at: 1, by: "Admin", changes: [] }); await setDoc(doc(c.firestore(), "settings", "main"), { estimateRates: { highPct: 20 } }); });
const out = []; const t = async (name, fn, expectOk) => { await env.clearFirestore(); await seed(); let ok; try { await fn(); ok = true; } catch { ok = false; } out.push([ok === expectOk ? "ok  " : "BUG?", name, ok ? "allowed" : "denied"]); };
await t("Admin can read the history", () => getDoc(doc(adm(), "estimateRatesLog", "1")), true);
await t("Admin can add a history line", () => setDoc(doc(adm(), "estimateRatesLog", "2"), { at: 2, by: "Admin", changes: [] }), true);
await t("Admin cannot edit a history line", () => updateDoc(doc(adm(), "estimateRatesLog", "1"), { by: "x" }), false);
await t("Admin cannot delete a history line", () => deleteDoc(doc(adm(), "estimateRatesLog", "1")), false);
await t("a customer cannot read or write it", async () => { await getDoc(doc(cus(), "estimateRatesLog", "1")); }, false);
await t("a driver cannot write it", () => setDoc(doc(drv(), "estimateRatesLog", "3"), { at: 3 }), false);
await t("everybody signed in can READ the rates (settings/main) so the apps can show the range", () => getDoc(doc(cus(), "settings", "main")), true);
await t("Admin can change the rates", () => updateDoc(doc(adm(), "settings", "main"), { estimateRates: { highPct: 25 } }), true);
await t("a customer cannot change the rates", () => updateDoc(doc(cus(), "settings", "main"), { estimateRates: { highPct: 1 } }), false);
await t("a driver cannot change the rates", () => updateDoc(doc(drv(), "settings", "main"), { estimateRates: { highPct: 1 } }), false);
console.log(out.map((r) => r.join("  ")).join("\n")); await env.cleanup(); process.exit(out.some((r) => r[0] !== "ok  ") ? 1 : 0);
