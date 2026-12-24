// RIDES ARE NEVER DELETED (owner 2026-12-24) -- Firestore rules regression test: nobody (Admin, the booking's customer, the booking's driver, a signed-out visitor) can delete a booking.
// Run in the local emulator like roleLock.mjs (see access.mjs for how). Every line must say "ok". (Run 2026-12-24 in the real emulator: 6 ok.)
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, setDoc, getDoc, deleteDoc, updateDoc } from "firebase/firestore";
const env = await initializeTestEnvironment({ projectId: "demo-test", firestore: { rules: readFileSync(new URL("../../firestore.rules", import.meta.url).pathname, "utf8"), host: "127.0.0.1", port: 8089 } });
const memo = new Map(); const fs = (k, mk) => { if (!memo.has(k)) memo.set(k, mk().firestore()); return memo.get(k); };
const cus = () => fs("c", () => env.authenticatedContext("c1", { email: "9100000001@customer.apnatransport.local" }));
const drv = () => fs("d", () => env.authenticatedContext("d1", { email: "9100000002@driver.apnatransport.local" }));
const adm = () => fs("a", () => env.authenticatedContext("a1", { admin: true }));
const anon = () => fs("n", () => env.unauthenticatedContext());
const BK = { customerMobile: "9100000001", driverMobile: "9100000002", status: "Cancelled", pickup: "A", drop: "B" };
const seed = async () => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), "bookings", "B1"), BK); });
const out = []; const t = async (name, fn, expectOk) => { await env.clearFirestore(); await seed(); let ok; try { await fn(); ok = true; } catch { ok = false; } out.push([ok === expectOk ? "ok  " : "BUG?", name, ok ? "allowed" : "denied"]); };
await t("Admin CANNOT delete a booking", () => deleteDoc(doc(adm(), "bookings", "B1")), false);
await t("the booking's customer cannot delete it", () => deleteDoc(doc(cus(), "bookings", "B1")), false);
await t("the booking's driver cannot delete it", () => deleteDoc(doc(drv(), "bookings", "B1")), false);
await t("a signed-out visitor cannot delete it", () => deleteDoc(doc(anon(), "bookings", "B1")), false);
await t("Admin can still read a booking", () => getDoc(doc(adm(), "bookings", "B1")), true);
await t("Admin can still update a booking (e.g. cancel / fix)", () => updateDoc(doc(adm(), "bookings", "B1"), { note: "x" }), true);
console.log(out.map((r) => r.join("  ")).join("\n")); await env.cleanup(); process.exit(out.some((r) => r[0] !== "ok  ") ? 1 : 0);
