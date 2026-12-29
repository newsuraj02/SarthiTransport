// Runs the REAL functions/estimateFare.js (and the bid doc of functions/bidding.js) -- owner 2026-12-29 "estimate pricing + bid signal for drivers" (contract N142).
// Also compares the APP copy (src/estimateFare.js) with the SERVER copy on random cases. Every line must say "ok"; the exit code is 1 otherwise. verifyInvariants.mjs runs this file.
const path = require("path");
const E = require("../../functions/estimateFare.js");
const B = require("../../functions/bidding.js");
let bad = 0;
const ok = (n, c) => { if (!c) bad++; console.log(`${c ? "ok  " : "FAIL"}  ${n}`); };
const mid = (rates, kg, km) => (E.estimateFareRange({ rates, categoryKg: kg, distanceKm: km }) || {}).mid;

(async () => {
  const App = await import(require("url").pathToFileURL(path.join(__dirname, "../../src/estimateFare.js")).href);

  // --- the owner's list: 13 rows x 4 distances (his own worked-example table, one row per vehicle)
  const OWNER = [ // [category limit it maps to, base, perKm, mids at 3 / 10 / 25 / 50 km from the owner's table]
    [500, 195, 16, [195, 307, 547, 947]], [750, 245, 20, [245, 385, 685, 1185]], [1200, 370, 25, [370, 545, 920, 1545]], [1700, 460, 29, [460, 663, 1098, 1823]], [2000, 650, 32, [650, 874, 1354, 2154]],
    [2500, 760, 34, [760, 998, 1508, 2358]], [4000, 1450, 40, [1450, 1730, 2330, 3330]], [7500, 1450, 48, [1450, 1786, 2506, 3706]], [10000, 1950, 55, [1950, 2335, 3160, 4535]],
    [16000, 2600, 65, [2600, 3055, 4030, 5655]], [20000, 3400, 75, [3400, 3925, 5050, 6925]], [25000, 4200, 85, [4200, 4795, 6070, 8195]], [999999, 5200, 105, [5200, 5935, 7510, 10135]],
  ];
  ok("every number of the owner's list reproduces his worked-example table (13 vehicles x 3 / 10 / 25 / 50 km)", OWNER.every(([kg, , , mids]) => [3, 10, 25, 50].every((km, i) => mid(null, kg, km) === mids[i])));
  const ace = E.estimateFareRange({ rates: null, categoryKg: 750, distanceKm: 10 });
  ok("the owner's example: Tata Ace (750 kg), 10 km -> mid 385, range 350 - 460", ace.mid === 385 && ace.low === 350 && ace.high === 460);
  ok("17 categories, each with an active row; the 4 rows the owner's list lacked are interpolated and flagged 'toConfirm' (1000, 12000, 18000, 32000)",
    E.DEFAULT_ESTIMATE_RATES.vehicles.length === 17 && E.ESTIMATE_CATEGORY_KG.length === 17 && E.DEFAULT_ESTIMATE_RATES.vehicles.every((v) => v.active)
    && JSON.stringify(E.DEFAULT_ESTIMATE_RATES.vehicles.filter((v) => v.toConfirm).map((v) => v.kg)) === "[1000,12000,18000,32000]");
  const rows = E.DEFAULT_ESTIMATE_RATES.vehicles;
  ok("a heavier category never has a lower base or a lower per-km rate than a lighter one, except the owner's own equal-base 4000 / 7500 pair", rows.every((v, i) => i === 0 || (v.base >= rows[i - 1].base && v.perKm >= rows[i - 1].perKm)));
  ok("the estimate never falls as the distance grows, for every category", rows.every((v) => { let prev = 0; for (let km = 1; km <= 400; km++) { const m = mid(null, v.kg, km); if (m < prev) return false; prev = m; } return true; }));
  ok("0-3 km is the base fare exactly (no per-km before 3 km)", rows.every((v) => mid(null, v.kg, 1) === v.base && mid(null, v.kg, 3) === v.base));
  ok("the distance is the WHOLE-km number the customer sees (10.4 km -> 10, 10.6 km -> 11)", mid(null, 750, 10.4) === mid(null, 750, 10) && mid(null, 750, 10.6) === mid(null, 750, 11));

  // --- safety: nothing throws, unknown things give NO estimate (the screens then show nothing; booking still works)
  ok("no distance, zero / negative / junk distance, unknown or missing category -> no estimate, no crash", [[750, null], [750, 0], [750, -4], [750, "x"], [750, undefined], [null, 10], [undefined, 10], [123, 10], ["abc", 10]].every(([kg, km]) => E.estimateFareRange({ rates: null, categoryKg: kg, distanceKm: km }) === null));
  const off = { vehicles: [{ kg: 750, base: 245, perKm: 20, active: false }] };
  ok("an inactive vehicle shows no estimate; the others still do", E.estimateFareRange({ rates: off, categoryKg: 750, distanceKm: 10 }) === null && E.estimateFareRange({ rates: off, categoryKg: 500, distanceKm: 10 }) !== null);
  const edited = { lowPct: -20, highPct: 40, warnPct: 50, vehicles: [{ kg: 750, base: 300, perKm: 25, active: true }] };
  const ed = E.estimateFareRange({ rates: edited, categoryKg: 750, distanceKm: 13 });
  ok("Admin's edits take effect (base 300, 25/km, -20 % / +40 %): 13 km -> mid 550, range 440 - 770; the rows Admin did not send keep their defaults", ed.mid === 550 && ed.low === 440 && ed.high === 770 && ed.warnPct === 50 && mid(edited, 500, 10) === 307);
  const junk = E.normalizeEstimateRates({ lowPct: "abc", highPct: 99999, warnPct: -5, vehicles: [{ kg: 750, base: -50, perKm: "x" }, null, { kg: "q" }, 7] });
  ok("junk or out-of-range settings are clamped and never crash (lowPct stays <= 0, highPct <= 300, warnPct >= 0, base >= 0)", junk.lowPct === -10 && junk.highPct === 300 && junk.warnPct === 0 && junk.vehicles.length === 17 && junk.vehicles.find((v) => v.kg === 750).base === 0 && E.normalizeEstimateRates(undefined).vehicles.length === 17 && E.normalizeEstimateRates("zzz").lowPct === -10);

  // --- the driver's signal
  const e = E.estimateSnapshot(ace); // low 350, mid 385, high 460
  ok("a quote is tagged below / within / above the range (the edges are within)", E.estimateTag(e, 349) === "below" && E.estimateTag(e, 350) === "within" && E.estimateTag(e, 460) === "within" && E.estimateTag(e, 461) === "above" && E.estimateTag(null, 400) === null && E.estimateTag(e, "abc") === null && E.estimateTag(e, 0) === null);
  ok("the soft warning starts above range_high x 1.30 (460 -> 598): 598 is not warned, 599 is; a quote below the range is never warned", E.estimateWarnLimit(e) === 598 && !(599 <= 598) && App.estimateTooHigh(e, 598) === false && App.estimateTooHigh(e, 599) === true && App.estimateTooHigh(e, 100) === false && App.estimateTooHigh(null, 99999) === false);
  ok("quick chips = low, mid (nearest 10), high", JSON.stringify(App.estimateChips(e)) === "[350,390,460]" && App.estimateChips(null).length === 0);
  const tiny = App.estimateChips({ low: 100, mid: 100, high: 100 });
  ok("equal low / mid / high collapse to one chip", tiny.length === 1);

  // --- the stamp the server writes on a new booking (never trusts what the customer's phone wrote)
  const bk = { listCategoryKg: 750, distance: 10.2 };
  const p1 = E.planEstimateStamp({ booking: bk, rates: null });
  ok("a new booking gets its estimate (snapshot only: low / mid / high / km / category / warn %)", p1.write && JSON.stringify(Object.keys(p1.estimate).sort()) === JSON.stringify(["categoryKg", "distanceKm", "high", "low", "mid", "warnPct"]) && p1.estimate.low === 350 && p1.estimate.high === 460);
  ok("a booking that already carries the right estimate is not written again", E.planEstimateStamp({ booking: { ...bk, estimate: p1.estimate }, rates: null }).write === false);
  const tampered = E.planEstimateStamp({ booking: { ...bk, estimate: { low: 10, mid: 20, high: 30, distanceKm: 10, categoryKg: 750, warnPct: 30 } }, rates: null });
  ok("a phone-written estimate that differs is overwritten by the server's", tampered.write && tampered.estimate.low === 350);
  const rt = E.planEstimateStamp({ booking: { ...bk, returnTrip: true }, rates: null });
  ok("a ROUND TRIP is estimated for BOTH ways: distance x 2 (owner 2026-12-29), same as the app's screen", rt.write === true && rt.estimate.distanceKm === p1.estimate.distanceKm * 2 && rt.estimate.mid === mid(null, 750, p1.estimate.distanceKm * 2) && rt.estimate.mid > p1.estimate.mid);
  ok("a booking with no distance / no category gets nothing and nothing is written", E.planEstimateStamp({ booking: { listCategoryKg: 750 }, rates: null }).write === false && E.planEstimateStamp({ booking: { distance: 10 }, rates: null }).write === false && E.planEstimateStamp({ booking: null, rates: null }).write === false);
  ok("a leftover estimate on a booking that can no longer have one (vehicle switched off) is cleared", E.planEstimateStamp({ booking: { ...bk, estimate: p1.estimate }, rates: off }).write === true && E.planEstimateStamp({ booking: { ...bk, estimate: p1.estimate }, rates: off }).estimate === null);

  // --- the real trigger against a tiny fake Firestore
  const store = { "settings/main": { estimateRates: { highPct: 30 } } };
  const writes = [];
  const fakeDb = { collection: (c) => ({ doc: (id) => ({ get: async () => ({ exists: !!store[`${c}/${id}`], data: () => store[`${c}/${id}`] }) }) }) };
  const reg = E.register({ db: fakeDb, onDocumentCreated: (o, fn) => fn });
  await reg.stampBookingEstimate({ data: { data: () => ({ listCategoryKg: 750, distance: 10 }), ref: { update: async (p) => writes.push(p) } } });
  ok("the trigger writes `estimate` using Admin's CURRENT rates (high +30 % -> 385 x 1.3 = 500)", writes.length === 1 && writes[0].estimate.high === 500 && writes[0].estimate.low === 350);
  await reg.stampBookingEstimate({ data: { data: () => ({ listCategoryKg: 750 }), ref: { update: async (p) => writes.push(p) } } });
  await reg.stampBookingEstimate({ data: null });
  const boom = E.register({ db: { collection: () => { throw new Error("down"); } }, onDocumentCreated: (o, fn) => fn });
  let threw = false; try { await boom.stampBookingEstimate({ data: { data: () => ({ listCategoryKg: 750, distance: 10 }), ref: { update: async () => {} } } }); } catch { threw = true; }
  ok("the trigger writes nothing for a booking without a distance, ignores an empty event and never throws when Firestore is down", writes.length === 1 && !threw);

  // --- every quote records the estimate it was made against (calibration), including the tag
  const booking = { id: "B1", bidding: true, fareFlow: "agree", fare: null, status: "AwaitingDriver", customerMobile: "8000000001", pickupLat: 18.59, pickupLng: 73.74, distance: 10, listCategoryKg: 750, tierMaxKg: 750, weight: 750, estimate: e };
  const rad = (d) => (d * Math.PI) / 180;
  const haversineKm = (a, b2, c, d) => { const R = 6371, x = rad(c - a), y = rad(d - b2); const h = Math.sin(x / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(y / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const driver = { name: "Suresh", online: true, kyc: "Approved", blacklisted: false, vehicleSpec: { type: "Tata Ace", capacityKg: 750, vehicleNumber: "MH12AB1234" }, lastKnownLocation: { lat: 18.6, lng: 73.75 } };
  const ctx = { mine: [], fleetMine: () => [], hasLoadConflict: () => false, notificationLockHours: () => 0, haversineKm };
  const q = (fare, bk2 = booking) => B.planSubmitBid({ booking: bk2, driver, driverMobile: "9000000001", fare, ctx, now: 5 });
  const q1 = q(400), q2 = q(300), q3 = q(900);
  ok("a quote stores estimate low / mid / high / km / category and its tag (within / below / above)", q1.ok && q1.doc.estimateLow === 350 && q1.doc.estimateMid === 385 && q1.doc.estimateHigh === 460 && q1.doc.estimateDistanceKm === 10 && q1.doc.estimateCategoryKg === 750 && q1.doc.estimateTag === "within" && q2.doc.estimateTag === "below" && q3.doc.estimateTag === "above");
  const noEst = q(400, { ...booking, estimate: undefined });
  ok("a booking without an estimate (old booking, no distance) still takes a quote, with no estimate fields", noEst.ok && !("estimateLow" in noEst.doc) && !("estimateTag" in noEst.doc));
  ok("an above-estimate quote is NEVER refused (only nudged)", q3.ok && q(99999).ok);

  // --- the app copy and the server copy agree (mirrored code)
  let mism = 0; const seed = (s0) => () => (s0 = (s0 * 1664525 + 1013904223) >>> 0) / 4294967296; const rnd = seed(7);
  for (let i = 0; i < 4000; i++) {
    const kg = E.ESTIMATE_CATEGORY_KG[Math.floor(rnd() * 17)];
    const km = rnd() < 0.1 ? null : Math.round(rnd() * 3000) / 10;
    const rates = rnd() < 0.4 ? null : { lowPct: Math.round(-rnd() * 50), highPct: Math.round(rnd() * 80), warnPct: Math.round(rnd() * 90), vehicles: E.ESTIMATE_CATEGORY_KG.map((k) => ({ kg: k, base: Math.round(rnd() * 6000), perKm: Math.round(rnd() * 120 * 10) / 10, active: rnd() < 0.9 })) };
    const a = JSON.stringify(App.estimateFareRange({ rates, categoryKg: kg, distanceKm: km })), s2 = JSON.stringify(E.estimateFareRange({ rates, categoryKg: kg, distanceKm: km }));
    if (a !== s2) mism++;
    const est = E.estimateFareRange({ rates, categoryKg: kg, distanceKm: km }); const fare = Math.round(rnd() * 20000);
    if (App.estimateTag(est, fare) !== E.estimateTag(est, fare) || App.estimateWarnLimit(est) !== E.estimateWarnLimit(est)) mism++;
  }
  ok("the app's and the server's calculation agree on 4,000 random cases (range, tag, warning limit)", mism === 0);
  ok("the app's default rate table equals the server's", JSON.stringify(App.DEFAULT_ESTIMATE_RATES) === JSON.stringify(E.DEFAULT_ESTIMATE_RATES) && JSON.stringify(App.ESTIMATE_CATEGORY_KG) === JSON.stringify(E.ESTIMATE_CATEGORY_KG));
  process.exit(bad ? 1 : 0);
})().catch((err) => { console.error(err); process.exit(1); });
