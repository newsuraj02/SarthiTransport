// DAILY FUNNEL SNAPSHOT (owner 2026-12-25) -- Firestore rules regression test: only Admin reads funnelDaily; nobody can write it from an app (the Cloud Function uses the Admin SDK, not the rules).
// Run in the local emulator like noRideDelete.mjs. Every line must say "ok".
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, setDoc, getDoc, deleteDoc } from "firebase/firestore";
const env = await initializeTestEnvironment({ projectId: "demo-test", firestore: { rules: readFileSync(new URL("../../firestore.rules", import.meta.url).pathname, "utf8"), host: "127.0.0.1", port: 8089 } });
const memo = new Map(); const fs = (k, mk) => { if (!memo.has(k)) memo.set(k, mk().firestore()); return memo.get(k); };
const cus = () => fs("c", () => env.authenticatedContext("c1", { email: "9100000001@customer.apnatransport.local" }));
const drv = () => fs("d", () => env.authenticatedContext("d1", { email: "9100000002@driver.apnatransport.local" }));
const adm = () => fs("a", () => env.authenticatedContext("a1", { admin: true }));
const anon = () => fs("n", () => env.unauthenticatedContext());
const seed = async () => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), "funnelDaily", "2026-12-25"), { day: "2026-12-25", requests: { total: 3 } }); });
const out = []; const t = async (name, fn, expectOk) => { await env.clearFirestore(); await seed(); let ok; try { await fn(); ok = true; } catch { ok = false; } out.push([ok === expectOk ? "ok  " : "BUG?", name, ok ? "allowed" : "denied"]); };
await t("Admin can read a day", () => getDoc(doc(adm(), "funnelDaily", "2026-12-25")), true);
await t("a customer cannot read it", () => getDoc(doc(cus(), "funnelDaily", "2026-12-25")), false);
await t("a driver cannot read it", () => getDoc(doc(drv(), "funnelDaily", "2026-12-25")), false);
await t("a signed-out visitor cannot read it", () => getDoc(doc(anon(), "funnelDaily", "2026-12-25")), false);
await t("Admin cannot write it from the app", () => setDoc(doc(adm(), "funnelDaily", "2026-12-26"), { day: "2026-12-26" }), false);
await t("a customer cannot write it", () => setDoc(doc(cus(), "funnelDaily", "2026-12-26"), { day: "2026-12-26" }), false);
await t("Admin cannot delete it from the app", () => deleteDoc(doc(adm(), "funnelDaily", "2026-12-25")), false);
console.log(out.map((r) => r.join("  ")).join("\n")); await env.cleanup(); process.exit(out.some((r) => r[0] !== "ok  ") ? 1 : 0);
