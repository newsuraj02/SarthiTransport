// READ-ONLY owner script (owner 2026-12-13: "segregate the existing users from the app to send them KYC incomplete etc. messages directly").
// Sorts your customers and drivers into WhatsApp audiences and writes CSV files for AiSensy's contact import. It reads Firestore and writes ONLY files on your own computer:
// nothing is changed in Firestore, nothing is sent, nothing is uploaded to AiSensy.
//
// Usage (same way as whyNoDriver.js: admin key file, run inside scripts/):
//   cd scripts && npm install
//   node exportAppUsersForAiSensy.js /path/to/serviceAccountKey.json [outputFolder]
//
// CONSENT (owner 2026-12-21: default YES): everybody is written to the import files EXCEPT people who switched WhatsApp off in the app (whatsappOptOutAt, see functions/aisensy.js waOptedOut). Those are only COUNTED in REPORT.txt.
// Importing people who did not agree to WhatsApp messages into AiSensy, and then sending them marketing templates, breaks WhatsApp's rules and can lower your quality rating.
const fs = require("fs");
const path = require("path");
const { buildAudience, segmentCounts } = require("../functions/appAudience");

const csvCell = (v) => { const s = String(v == null ? "" : v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csvLine = (cols) => cols.map(csvCell).join(",");

// Pure: the files to write -> [{ name, text }] and the report text. (Tested by scripts/serverTests/appAudience.cjs.)
function buildFiles(people, stamp) {
  const importable = people.filter((p) => p.optedIn);
  const attrKeys = ["role", "kyc_state", "kyc_missing", "activity", "duty", "fleet_owner", "booked_count", "last_booking", "signup_date"];
  const files = [];
  const header = ["name", "phone", "tags", ...attrKeys];
  const row = (p) => [p.name || "Apna Transport user", "91" + p.mobile, p.tags.join(","), p.role, ...attrKeys.slice(1).map((k) => (p.attrs[k] == null ? "" : p.attrs[k]))];
  files.push({ name: "ALL_opted_in_people.csv", text: [csvLine(header), ...importable.map((p) => csvLine(row(p)))].join("\n") + "\n" });
  const tags = [...new Set(importable.flatMap((p) => p.tags))].sort();
  for (const t of tags) {
    const list = importable.filter((p) => p.tags.includes(t));
    files.push({ name: `seg_${t}.csv`, text: [csvLine(["name", "phone"]), ...list.map((p) => csvLine([p.name || "Apna Transport user", "91" + p.mobile]))].join("\n") + "\n" });
  }
  const counts = segmentCounts(people);
  const lines = [`WhatsApp audiences from the app, ${stamp}`, `People in total: ${people.length}. Agreed to WhatsApp (can be imported): ${importable.length}. Not agreed (NOT written to any file): ${people.length - importable.length}.`, "", "segment | total | can be imported | not agreed"];
  for (const t of Object.keys(counts).sort()) lines.push(`${t} | ${counts[t].total} | ${counts[t].optedIn} | ${counts[t].notOptedIn}`);
  lines.push("", "Nothing was changed in Firestore or AiSensy. Blocked, deleted and invalid numbers are left out of every count.");
  files.push({ name: "REPORT.txt", text: lines.join("\n") + "\n" });
  return files;
}

module.exports = { buildFiles, csvLine };

if (require.main === module) (async () => {
  const [, , keyArg, outArg] = process.argv;
  if (!keyArg) { console.error("Usage: node exportAppUsersForAiSensy.js <serviceAccountKey.json> [outputFolder]"); process.exit(1); }
  const admin = require("firebase-admin");
  admin.initializeApp({ credential: admin.credential.cert(require(path.resolve(keyArg))) });
  const db = admin.firestore();
  const [ds, cs, bs, dels] = await Promise.all([db.collection("drivers").get(), db.collection("customers").get(), db.collection("bookings").select("customerMobile", "createdAt", "acceptedAt").get(), db.collection("deletedAccounts").get().catch(() => ({ docs: [] }))]);
  const people = buildAudience({
    drivers: ds.docs.map((x) => ({ id: x.id, ...x.data() })), customers: cs.docs.map((x) => ({ id: x.id, ...x.data() })), bookings: bs.docs.map((x) => x.data()),
    deletedMobiles: dels.docs.map((x) => x.id), now: Date.now(),
  });
  const stamp = new Date().toISOString().slice(0, 10);
  const dir = path.resolve(outArg || path.join(process.cwd(), `aisensy_audience_${stamp}`));
  fs.mkdirSync(dir, { recursive: true });
  for (const f of buildFiles(people, stamp)) fs.writeFileSync(path.join(dir, f.name), f.text, "utf8");
  console.log(fs.readFileSync(path.join(dir, "REPORT.txt"), "utf8"));
  console.log("Files written to:", dir);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
