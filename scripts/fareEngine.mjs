// Loads what is LEFT of the fare / trip-money code out of src/App.jsx (pure JS between markers, no JSX) so it can be tested on its own.
// Owner 2026-12-29: the hidden fare FORMULA (calculateFare, the tier prices, diesel, market change, saved rates, the fare table) was DELETED -- the only price in the app is the
// estimate range (src/estimateFare.js, scripts/serverTests/estimateFare.cjs). What this loads is the weight ladder (DEFAULT_FARE_TIERS, no prices), the zone detection, halting / included
// days, the bill and the category -> tier mapping.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { extractBlock } from "./criteria.mjs";

export function loadFareEngine(root) {
  const app = readFileSync(join(root, "src/App.jsx"), "utf8").replace(/\r\n/g, "\n");
  const a = app.indexOf("export const FARE_TIER_MAX_KG_UNCAPPED");
  const bStart = app.indexOf("export function buildBill");
  const bEnd = app.indexOf("\n}\n", bStart) + 3;
  if (a < 0 || bStart < 0) throw new Error("fare engine markers not found");
  const region = app.slice(a, bEnd).replace(/^export\s+/gm, "");
  const hav = extractBlock(app, "haversineKm").replace(/^export\s+/, "");
  const sharedA = app.indexOf("// The vehicle tiers (by maxKg) a capacity category can hold"), sharedB = app.indexOf("// Firestore document IDs can't contain");
  const limitsLine = ["CUSTOMER_LIST_CATEGORY_KG"].map((n) => (app.match(new RegExp("^const " + n + " = \\[[^\\]]*\\];$", "m")) || [""])[0]).join("\n");
  if (sharedA < 0 || sharedB < sharedA || limitsLine.split("\n").some((l) => !l)) throw new Error("category tier markers not found");
  const shared = limitsLine + "\n" + app.slice(sharedA, sharedB).replace(/^export\s+/gm, "");
  return new Function(hav + "\n" + region + "\n" + shared + `; return { DEFAULT_FARE_TIERS, zoneFor, findFareTier, haltOf, includedDays, daysUsed, buildBill, customerCategoriesForTier, categoryTopTier,
    CUSTOMER_LIST_CATEGORY_KG, haltPerDayFor, KM_PER_DAY };`)();
}
