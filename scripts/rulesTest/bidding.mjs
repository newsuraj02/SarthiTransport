// Firestore rules regression test for BIDDING + "no ride without a fare" (owner 2026-12-15), against the REAL firestore.rules in the local emulator.
// NOT part of `npm run verify:invariants` (needs Java + the emulator). To run, from any scratch folder:
//   npm i firebase-tools @firebase/rules-unit-testing@3 firebase@10
//   npx firebase emulators:exec --only firestore --project demo-test "node bidding.mjs"
// (copy this file in first; set RULES to the repo's firestore.rules; firebase.json there: { "firestore": { "rules": "<repo>/firestore.rules" }, "emulators": { "firestore": { "port": 8089 } } })
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, setDoc, updateDoc, getDoc, getDocs, query, where, collection } from "firebase/firestore";
const rulesPath = process.env.RULES || new URL("../../firestore.rules", import.meta.url).pathname;
const env = await initializeTestEnvironment({ projectId: "demo-test", firestore: { rules: readFileSync(rulesPath, "utf8"), host: "127.0.0.1", port: Number(process.env.FIRESTORE_EMULATOR_HOST?.split(":")[1] || 8089) } });
const results = [];
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)); // Firestore refuses undefined fields
const check = async (name, fn, expectOk, seed) => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async (c) => { const db = c.firestore(); await setDoc(doc(db, "settings", "main"), { agreedFareMode: true }); if (seed) await seed(db); }); let ok; try { await fn(); ok = true; } catch (e) { ok = false; } results.push([ok === expectOk ? "PASS" : "FAIL", name]); };
const cust = (m = "8000000001") => env.authenticatedContext("c" + m, { email: `${m}@customer.apnatransport.local` }).firestore();
const drv = (m = "9000000001") => env.authenticatedContext("d" + m, { email: `${m}@driver.apnatransport.local` }).firestore();
const newBooking = { customerMobile: "8000000001", status: "AwaitingDriver", pickup: "A", drop: "B", fare: null, systemFare: 2000, fareFlow: "agree", bidding: true, bids: [] };
const seedLoad = (extra = {}) => async (db) => setDoc(doc(db, "bookings", "B1"), clean({ ...newBooking, ...extra }));
// --- create
await check("customer creates a bidding / agreed-fare booking", () => setDoc(doc(cust(), "bookings", "B1"), newBooking), true);
await check("customer creates an OLD-style booking (a ready fare, no fareFlow) while the mode is ON -> refused", () => setDoc(doc(cust(), "bookings", "B1"), clean({ ...newBooking, fareFlow: undefined, bidding: undefined, fare: 2500 })), false);
await check("... but allowed when Admin switched the agreed-fare mode OFF", async () => { await setDoc(doc(cust(), "bookings", "B1"), clean({ ...newBooking, fareFlow: undefined, bidding: undefined, fare: 2500 })); }, true, async (db) => setDoc(doc(db, "settings", "main"), { agreedFareMode: false }));
// --- a driver can not claim a bidding load by himself
const claim = { status: "Ongoing", driverName: "Survesh", driverMobile: "9000000001", vehicle: "tempo", progress: 0 };
await check("driver claims a BIDDING load directly -> refused", () => updateDoc(doc(drv(), "bookings", "B1"), claim), false, seedLoad());
await check("driver claims an ordinary open load (not bidding) -> still allowed", () => updateDoc(doc(drv(), "bookings", "B1"), claim), true, seedLoad({ bidding: false }));
await check("driver declines a bidding load (declinedBy only) -> allowed", () => updateDoc(doc(drv(), "bookings", "B1"), { declinedBy: ["Survesh"] }), true, seedLoad());
await check("driver writes a fare onto a bidding load -> refused", () => updateDoc(doc(drv(), "bookings", "B1"), { fare: 1 }), false, seedLoad());
// --- starting a ride without a fare
const assigned = { status: "Ongoing", driverMobile: "9000000001", driverName: "S", fareFlow: "agree", fare: null };
await check("assigned driver sets loadingStartedAt while no fare is agreed -> refused", () => updateDoc(doc(drv(), "bookings", "B1"), { loadingStartedAt: Date.now() }), false, seedLoad(assigned));
await check("... or writes the fare / fareAgreedAt himself -> refused", () => updateDoc(doc(drv(), "bookings", "B1"), { fare: 1, fareAgreedAt: 1 }), false, seedLoad(assigned));
await check("assigned driver starts loading once the fare IS agreed -> allowed", () => updateDoc(doc(drv(), "bookings", "B1"), { loadingStartedAt: Date.now() }), true, seedLoad({ ...assigned, fare: 2500, fareAgreedAt: 1 }));
await check("a booking without fareFlow (older / Admin) still starts as before", () => updateDoc(doc(drv(), "bookings", "B1"), { loadingStartedAt: Date.now() }), true, seedLoad({ ...assigned, fareFlow: undefined, fare: 2500 }));
// --- bids are private
const bid = (d) => ({ bookingId: "B1", customerMobile: "8000000001", driverMobile: d, status: "open", fare: 2500 });
const seedBids = async (db) => { await seedLoad()(db); await setDoc(doc(db, "bookingBids", "B1__9000000001"), bid("9000000001")); await setDoc(doc(db, "bookingBids", "B1__9000000002"), bid("9000000002")); };
await check("the booking's customer reads his bids (scoped query)", () => getDocs(query(collection(cust(), "bookingBids"), where("customerMobile", "==", "8000000001"))), true, seedBids);
await check("a driver reads his OWN bid", () => getDoc(doc(drv("9000000001"), "bookingBids", "B1__9000000001")), true, seedBids);
await check("a driver reads ANOTHER driver's bid -> refused", () => getDoc(doc(drv("9000000001"), "bookingBids", "B1__9000000002")), false, seedBids);
await check("another customer reads the bids -> refused", () => getDocs(query(collection(cust("8999999999"), "bookingBids"), where("customerMobile", "==", "8000000001"))), false, seedBids);
await check("nobody but the server writes a bid (driver)", () => setDoc(doc(drv(), "bookingBids", "B1__9000000001"), bid("9000000001")), false, seedLoad());
await check("nobody but the server writes a bid (customer)", () => updateDoc(doc(cust(), "bookingBids", "B1__9000000001"), { fare: 1 }), false, seedBids);
for (const r of results) console.log(...r);
await env.cleanup();
process.exit(results.some((r) => r[0] === "FAIL") ? 1 : 0);
