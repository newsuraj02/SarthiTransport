// READ-ONLY admin script (owner 2026-12-24: "measure the funnel -- the last 30 days: installs, sign-ups, booking attempts, requests that got quotes, requests that
// expired with no driver"). It writes NOTHING.
//
// Usage (on your PC, with the admin key like driverSupplyReport.js):
//   cd scripts
//   npm install
//   node funnel30Days.js C:\path\to\serviceAccountKey.json            (last 30 days)
//   node funnel30Days.js C:\path\to\serviceAccountKey.json --days 14  (another window)
//
// WHAT IT CAN SEE
//   SIGN-UPS ........ customers whose profile was created in the window (customers.createdAt)  -- Firestore
//   SCREEN FUNNEL ... Customer activity sessions (customerFlow): how far each customer got -- opened, Pickup, vehicle, Drop, day, Book tapped, booked. Counted per CUSTOMER by
//                     the furthest step of any try in the window (same rule as Admin -> Bookings -> Customer activity).
//   REQUESTS ........ bookings created in the window, and what became of each: got quotes / driver booked / completed / cancelled / still searching.
// WHAT IT CANNOT SEE (said plainly)
//   INSTALLS ........ not stored in Firestore. Read "Installs" (and "Users") from Google Play Console -> Statistics for the same dates. Meta / Google ad installs are in their dashboards.
//   EXPIRED REQUESTS  since 2026-12-24 an unmatched request is CANCELLED after one hour (reason expired_no_driver) and KEPT with its quotes, so from that date on it is counted exactly
//                     ("cancelled, no driver"). Requests made BEFORE that date were deleted and leave no record: the script still estimates those as "sessions that reached Booked" minus
//                     "bookings still in the database" -- ROUGH, an upper bound, not a count.
//   Quotes on those old deleted requests are gone, so "got quotes" only covers requests still in the database.
//   FROM 2026-12-25 the nightly Cloud Function funnelDailySnapshot also writes one count-only record per day (Admin -> Bookings -> Daily funnel).

const path = require("path");

const DAY = 86400000;
const tsMs = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : v && v.seconds ? v.seconds * 1000 : Number(v) || 0);
const STAGES = ["opened", "pickup", "vehicle", "drop", "day", "book_tapped", "booked"]; // same order as src/customerFlow.js FLOW_STAGES
const rankOf = (s) => (s && (s.booked || s.stage === "booked") ? STAGES.length - 1 : Math.max(0, STAGES.indexOf(s && s.stage)));

// Pure: raw documents -> funnel numbers.
function funnel({ customers, sessions, bookings }, now = Date.now(), days = 30) {
  const from = now - days * DAY;
  const signups = customers.filter((c) => tsMs(c.createdAt) >= from).length;

  // Screen funnel: the furthest stage per customer among their sessions that started in the window.
  const best = new Map();
  sessions.filter((s) => tsMs(s.startedAt) >= from).forEach((s) => {
    const m = String(s.mobile || String(s.id || "").split("_")[0] || "");
    if (!m) return;
    best.set(m, Math.max(best.get(m) || 0, rankOf(s)));
  });
  const customersTried = best.size;
  const reached = STAGES.map((name, i) => ({ stage: name, customers: [...best.values()].filter((r) => r >= i).length }));
  const bookedSessions = sessions.filter((s) => tsMs(s.startedAt) >= from && (s.booked || s.stage === "booked")).length;

  // Requests that still exist.
  const reqs = bookings.filter((b) => tsMs(b.createdAt) >= from && !b.adminBooked && !b.adminRing);
  const gotQuotes = (b) => !!b.firstBidAt || Number(b.bidCount) > 0 || b.fareSource === "bid" || b.autoBooked === true;
  const assigned = (b) => !!(b.driverMobile || b.driverName || b.fleetVehicleId);
  const r = {
    total: reqs.length,
    gotQuotes: reqs.filter(gotQuotes).length,
    driverBooked: reqs.filter(assigned).length,
    autoBooked: reqs.filter((b) => b.autoBooked === true).length,
    completed: reqs.filter((b) => b.status === "Completed").length,
    cancelledAfterDriver: reqs.filter((b) => b.status === "Cancelled" && assigned(b)).length,
    cancelledNoDriver: reqs.filter((b) => b.status === "Cancelled" && !assigned(b)).length,
    stillSearching: reqs.filter((b) => b.status === "AwaitingDriver" && !assigned(b)).length,
    searchingNoQuotes: reqs.filter((b) => b.status === "AwaitingDriver" && !assigned(b) && !gotQuotes(b)).length,
    toldNoDriver: reqs.filter((b) => !!b.noDriverNoticeAt).length,
  };
  const expiredEstimate = Math.max(0, bookedSessions - reqs.length);
  return { days, signups, customersTried, reached, bookedSessions, requests: r, expiredEstimate };
}

const pct = (a, b) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "-");

async function main() {
  const [, , keyPathArg, ...rest] = process.argv;
  if (!keyPathArg) { console.error("Usage: node funnel30Days.js <serviceAccountKey.json> [--days N]"); process.exit(1); }
  const di = rest.indexOf("--days");
  const days = di >= 0 && Number(rest[di + 1]) > 0 ? Number(rest[di + 1]) : 30;
  const admin = require("firebase-admin");
  admin.initializeApp({ credential: admin.credential.cert(require(path.resolve(keyPathArg))) });
  const db = admin.firestore();
  const all = async (name) => (await db.collection(name).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
  const [customers, sessions, bookings] = await Promise.all([all("customers"), all("customerFlow"), all("bookings")]);
  const f = funnel({ customers, sessions, bookings }, Date.now(), days);

  console.log(`CUSTOMER FUNNEL, last ${f.days} days   (customers in the database: ${customers.length})`);
  console.log("\n1. INSTALLS ....... not in Firestore: read it from Google Play Console -> Statistics (same dates), and from the Meta / Google ad dashboards.");
  console.log(`2. SIGN-UPS ....... ${f.signups}   (customer profiles created in the window)`);
  console.log(`\n3. WHERE CUSTOMERS STOP (Customer activity; each customer counted once, by the furthest step of any try)`);
  const names = { opened: "opened the booking screen", pickup: "entered a Pickup", vehicle: "picked a vehicle", drop: "entered a Drop", day: "chose the day (Advance)", book_tapped: "tapped Send", booked: "request sent" };
  f.reached.forEach((x, i) => console.log(`   ${String(x.customers).padStart(5)}  ${names[x.stage].padEnd(28)} ${i === 0 ? "" : pct(x.customers, f.reached[0].customers) + " of those who opened"}`));
  console.log(`   (${f.customersTried} customers had at least one try; ${f.bookedSessions} tries ended with a request sent)`);
  const q = f.requests;
  console.log(`\n4. REQUESTS STILL IN THE DATABASE (created in the window, not Admin-made): ${q.total}`);
  console.log(`   got at least one quote ........ ${q.gotQuotes}  (${pct(q.gotQuotes, q.total)})`);
  console.log(`   a driver was booked ........... ${q.driverBooked}  (${pct(q.driverBooked, q.total)})   of which auto-booked by the 2-minute rule: ${q.autoBooked}`);
  console.log(`   completed trips ............... ${q.completed}  (${pct(q.completed, q.total)})`);
  console.log(`   cancelled after a driver ...... ${q.cancelledAfterDriver}`);
  console.log(`   cancelled with no driver ...... ${q.cancelledNoDriver}`);
  console.log(`   still searching right now ..... ${q.stillSearching}  (of which no quote yet: ${q.searchingNoQuotes})`);
  console.log(`   customer was told "no driver" . ${q.toldNoDriver}`);
  console.log(`\n5. EXPIRED WITH NO DRIVER BEFORE 24 DEC 2026 (those were deleted after 1 hour, so not countable; later ones show above as cancelled, no driver): rough upper bound ${f.expiredEstimate}  = tries that ended "request sent" (${f.bookedSessions}) minus requests still stored (${q.total}).`);
  console.log("   An Admin delete or a wipe also lowers the stored number, so read this as a ceiling, not a count.");

  // DIAGNOSTICS (no names, no numbers): is the data this report reads complete? A tiny Customer-activity count next to many sign-ups means the tracking is not capturing, or someone deleted it.
  const dateOf = (v) => (v ? new Date(tsMs(v)).toLocaleDateString("en-IN") : "-");
  const range = (list, key) => { const t = list.map((x) => tsMs(x[key])).filter((x) => x > 0).sort((a, b) => a - b); return t.length ? `${dateOf(t[0])} to ${dateOf(t[t.length - 1])}` : "none"; };
  const customersWithFlow = new Set(sessions.map((x) => String(x.mobile || String(x.id || "").split("_")[0]))).size;
  console.log("\nDIAGNOSTICS (is the data complete?)");
  console.log(`   customers ever .................. ${customers.length}   (created ${range(customers, "createdAt")}; ${customers.filter((c) => !tsMs(c.createdAt)).length} without a created date)`);
  console.log(`   Customer-activity tries ever .... ${sessions.length}   from ${customersWithFlow} customers   (started ${range(sessions, "startedAt")})`);
  console.log(`   bookings ever stored ............ ${bookings.length}   (created ${range(bookings, "createdAt")}; ${bookings.filter((b) => !tsMs(b.createdAt)).length} without a created date)`);
  const st = {}; bookings.forEach((b) => { st[b.status || "?"] = (st[b.status || "?"] || 0) + 1; });
  console.log(`   bookings by status .............. ${Object.entries(st).map(([k, v]) => `${k} ${v}`).join(", ") || "none"}`);
  const last = sessions.slice().sort((a, b) => tsMs(b.startedAt) - tsMs(a.startedAt))[0];
  if (last) console.log(`   newest try's field names ........ ${Object.keys(last).filter((k) => k !== "events").join(", ")}`);
}

module.exports = { funnel };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
