// READ-ONLY owner script: which Meta-ad WhatsApp leads (AiSensy) have signed up in the app, and who is left to follow up.
// Writes NOTHING to Firestore or AiSensy. Output = three CSV files on your own computer.
//
// Usage (same way as whyNoDriver.js: admin key file, run inside scripts/):
//   1. AiSensy dashboard -> Contacts -> Export (it emails you a CSV).
//   2. cd scripts && npm install
//   3. node matchAdLeadsToUsers.js /path/to/serviceAccountKey.json /path/to/aisensy_contacts.csv [days=7]
//
// Matching is by the LAST 10 DIGITS of the mobile number. LIMIT (cannot be fixed by code): a person can chat on WhatsApp from one number and
// sign up in the app with another -- that person shows as "not signed up". Treat the follow-up list as "probably not signed up".

const fs = require("fs");
const path = require("path");

// ---- pure helpers (checked by scripts/serverTests if ever needed) ----
function last10(v) { const d = String(v == null ? "" : v).replace(/\D/g, ""); return d.length >= 10 ? d.slice(-10) : ""; }

function parseCsv(text) {
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); cur = ""; if (row.some((c) => c !== "")) rows.push(row); row = []; }
    else cur += ch;
  }
  row.push(cur); if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

function pickColumn(headers, words) {
  const h = headers.map((x) => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, ""));
  for (const w of words) { const i = h.findIndex((x) => x.includes(w)); if (i >= 0) return i; }
  return -1;
}

function toMs(v) {
  if (!v) return null;
  if (typeof v.toMillis === "function") return v.toMillis();
  if (typeof v === "object" && typeof v.seconds === "number") return v.seconds * 1000;
  const n = typeof v === "number" ? v : Date.parse(v);
  return Number.isFinite(n) ? n : null;
}

function csvCell(v) { const s = String(v == null ? "" : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
function writeCsv(file, header, rows) { fs.writeFileSync(file, [header.join(","), ...rows.map((r) => header.map((h) => csvCell(r[h])).join(","))].join("\n") + "\n"); }

// Approximate "KYC form missing something" for a driver document (display only, NOT the app's rule).
function driverNeedsKyc(d) {
  const kyc = String(d.kyc || "");
  const docs = d.docs || {};
  const hasPhoto = !!(docs.photo && docs.photo.url), hasDl = !!(docs.dl && docs.dl.url);
  const vs = d.vehicleSpec || {};
  const hasVehicle = !!(vs.type && vs.vehicleNumber && Number(vs.capacityKg) > 0);
  if (kyc === "Approved" && hasPhoto && hasDl && hasVehicle) return "";
  if (!hasPhoto || !hasDl || !hasVehicle) return "KYC form incomplete";
  return kyc === "Rejected" ? "KYC rejected" : "KYC waiting for approval";
}

function matchLeads(aisensyRows, usersByPhone, sinceMs) {
  const out = { signedUp: [], followUp: [], appOnly: [] };
  for (const c of aisensyRows) {
    const u = usersByPhone.get(c.phone10);
    if (c.isAd) {
      if (u) out.signedUp.push({ ...c, role: u.role, signedUpOn: u.createdOn, kycNote: u.kycNote });
      else out.followUp.push(c);
    } else if (u && u.createdMs != null && u.createdMs >= sinceMs) out.appOnly.push({ ...c, role: u.role, signedUpOn: u.createdOn });
  }
  return out;
}

module.exports = { last10, parseCsv, pickColumn, toMs, driverNeedsKyc, matchLeads };

// ---- main (only when run directly) ----
if (require.main === module) (async () => {
  const [, , keyArg, csvArg, daysArg] = process.argv;
  if (!keyArg || !csvArg) { console.error("Usage: node matchAdLeadsToUsers.js <serviceAccountKey.json> <aisensy_contacts.csv> [days=7]"); process.exit(1); }
  const days = Number(daysArg) > 0 ? Number(daysArg) : 7;
  const sinceMs = Date.now() - days * 86400000;
  const admin = require("firebase-admin");
  admin.initializeApp({ credential: admin.credential.cert(require(path.resolve(keyArg))) });
  const db = admin.firestore();

  const rows = parseCsv(fs.readFileSync(csvArg, "utf8"));
  if (rows.length < 2) { console.error("CSV has no rows."); process.exit(1); }
  const headers = rows[0];
  const iPhone = pickColumn(headers, ["phone", "mobile", "whatsappnumber", "number"]);
  const iSource = pickColumn(headers, ["source"]);
  const iName = pickColumn(headers, ["name"]);
  const iCreated = pickColumn(headers, ["createdon", "created", "addedon", "date"]);
  const iTags = pickColumn(headers, ["tag"]);
  console.log("CSV columns used -> phone:", headers[iPhone], "| source:", headers[iSource], "| name:", headers[iName], "| created:", headers[iCreated], "| tags:", headers[iTags]);
  if (iPhone < 0) { console.error("No phone column found in the CSV header: " + headers.join(" | ")); process.exit(1); }
  if (iSource < 0) console.warn("WARNING: no 'source' column -- every contact will be treated as NOT from an ad. Check the export.");

  const aisensy = []; const seen = new Set();
  for (const r of rows.slice(1)) {
    const phone10 = last10(r[iPhone]); if (!phone10 || seen.has(phone10)) continue; seen.add(phone10);
    const created = iCreated >= 0 ? toMs(r[iCreated]) : null;
    if (created != null && created < sinceMs) continue;
    const source = iSource >= 0 ? String(r[iSource] || "").trim() : "";
    aisensy.push({ phone10, name: iName >= 0 ? r[iName] : "", source, tags: iTags >= 0 ? r[iTags] : "", createdOn: created ? new Date(created).toISOString() : "", isAd: /^ad$/i.test(source) });
  }

  const usersByPhone = new Map();
  const [cs, ds] = await Promise.all([db.collection("customers").get(), db.collection("drivers").get()]);
  cs.forEach((doc) => { const d = doc.data(); const p = last10(d.mobile || doc.id); if (!p) return; const ms = toMs(d.createdAt); usersByPhone.set(p, { role: "Customer", createdMs: ms, createdOn: ms ? new Date(ms).toISOString() : "unknown", kycNote: "" }); });
  ds.forEach((doc) => { const d = doc.data(); const p = last10(d.mobile || doc.id); if (!p) return; const ms = toMs(d.createdAt); usersByPhone.set(p, { role: "Partner", createdMs: ms, createdOn: ms ? new Date(ms).toISOString() : "unknown", kycNote: driverNeedsKyc(d) }); });

  const res = matchLeads(aisensy, usersByPhone, sinceMs);
  const dir = path.dirname(path.resolve(csvArg));
  writeCsv(path.join(dir, "1_FOLLOW_UP_ad_leads_not_signed_up.csv"), ["phone10", "name", "tags", "createdOn"], res.followUp);
  writeCsv(path.join(dir, "2_ad_leads_signed_up.csv"), ["phone10", "name", "role", "signedUpOn", "kycNote"], res.signedUp);
  writeCsv(path.join(dir, "3_app_signups_not_from_ads.csv"), ["phone10", "name", "role", "signedUpOn"], res.appOnly);
  const kycFollow = res.signedUp.filter((x) => x.kycNote);
  console.log(`\nLast ${days} days: ${aisensy.length} AiSensy contacts, ${aisensy.filter((c) => c.isAd).length} from ads.`);
  console.log(`Ad leads NOT in the app (follow up): ${res.followUp.length}`);
  console.log(`Ad leads who signed up: ${res.signedUp.length}  (partners still needing KYC action: ${kycFollow.length})`);
  console.log(`App signups that did not come through an ad chat: ${res.appOnly.length}`);
  console.log("Files written next to the CSV. Nothing was changed in Firestore or AiSensy.");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
