// N8N DATA FEED (owner 2026-12-22: "help me create the flow on n8n for everything that uses 3rd party in the app").
// ONE HTTPS function, `n8nFeed`, that n8n calls with a shared secret. n8n therefore needs NO Firebase / service-account key: it can only read the few reports below and
// can only write one thing (the "already messaged" mark), so a mistake or a stolen n8n login cannot touch bookings, wallets or accounts.
//
//   GET  ?report=summary                       counts + the loads nobody has quoted yet + latest scan + today's WhatsApp counters (no names, no numbers)
//   GET  ?report=waiting                       only the requests with no fare after 10 minutes (cheap: safe to ask every few minutes)
//   GET  ?report=thirdparty                    the WhatsApp (AiSensy) switches / limits / today's counters + the latest scan's Infrastructure findings
//   GET  ?report=segment&tag=..&campaign=..    who may be messaged next: ONLY people who did not switch WhatsApp off (the app's one consent rule, appAudience /
//                                              aisensy.waOptedOut), not messaged under this campaign within `cooldownDays`, at most `limit` (hard cap 50) and never
//                                              more than DAILY_CAP (100) people per India day over ALL campaigns
//   POST ?report=mark   {campaign, mobiles[]}  records "messaged" (collection n8nSent) so the next run skips them
//
// Everything that DECIDES (who is opted out, who is blocked / deleted, who was already messaged, the daily cap) is HERE, in tested code -- n8n only moves the result on.
// Pure functions are exported for scripts/serverTests/n8nFeed.cjs; the HTTP wrapper is at the bottom.
const crypto = require("crypto");
const { buildAudience, segmentCounts } = require("./appAudience");
const { cleanMobile, isIndianMobile } = require("./smsGateway");
const aisensy = require("./aisensy");

const HARD_LIMIT = 50;        // most people one segment call can return
const DEFAULT_LIMIT = 20;
const DAILY_CAP = 100;        // most people the feed will hand out per India day, ALL campaigns together (a runaway workflow cannot message everybody)
const MAX_MARK = 100;
const DEFAULT_COOLDOWN_DAYS = 7;
const NO_QUOTE_MIN = 10;      // a request nobody has sent a fare for after this many minutes is "waiting"
const MAX_NO_QUOTE_LIST = 20;
const ALLOWED_TAGS = ["app_driver", "app_customer", "drv_kyc_incomplete", "drv_kyc_pending", "drv_kyc_complete", "drv_kyc_rejected", "drv_inactive_14d", "drv_offline_approved", "drv_transporter", "cus_never_booked", "cus_booked", "cus_inactive_30d"];

const timeMs = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : v instanceof Date ? v.getTime() : typeof v === "number" && Number.isFinite(v) ? v : 0);

// Constant-time token check. An unset / short secret NEVER lets anybody in.
function tokenOk(provided, expected) {
  const a = String(provided == null ? "" : provided), b = String(expected == null ? "" : expected);
  if (b.length < 16 || !a) return false;
  const ha = crypto.createHash("sha256").update(a).digest(), hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

const cleanCampaign = (v) => { const s = String(v == null ? "" : v).trim().toLowerCase(); return /^[a-z0-9_]{3,40}$/.test(s) ? s : ""; };
const cleanTag = (v) => { const s = String(v == null ? "" : v).trim(); return ALLOWED_TAGS.includes(s) ? s : ""; };
const clampInt = (v, lo, hi, dflt) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };

const heartbeatRuns = (hb) => {
  const out = [];
  for (const label of ["lastMorningRun", "lastNightRun", "lastPulseRun", "lastManualRun"]) {
    const at = timeMs(hb && hb[`${label}At`]);
    if (!at) continue;
    out.push({ label: label.replace(/^last|Run$/g, "").toLowerCase(), at, status: String((hb && hb[`${label}Status`]) || ""), summary: String((hb && hb[`${label}Summary`]) || "").slice(0, 300), findings: Array.isArray(hb && hb[`${label}Findings`]) ? hb[`${label}Findings`] : [] });
  }
  return out.sort((x, y) => y.at - x.at);
};

// What the scan last said -- newest run first. No names / numbers (the heartbeat document is public-read for the same reason).
function scanSummary(hb, now) {
  const runs = heartbeatRuns(hb);
  const newest = runs[0] || null;
  return {
    newestRun: newest ? { label: newest.label, at: newest.at, status: newest.status, summary: newest.summary, ageHours: Math.round(((now - newest.at) / 3600000) * 10) / 10 } : null,
    runs: runs.map((r) => ({ label: r.label, at: r.at, status: r.status, summary: r.summary })),
    infraFindings: newest ? newest.findings.filter((f) => f && f.area === "Infrastructure").slice(0, 10).map((f) => ({ id: String(f.id || ""), title: String(f.title || "").slice(0, 200), detail: String(f.detail || "").slice(0, 300) })) : [],
    criticalFindings: newest ? newest.findings.filter((f) => f && f.sev === "critical").slice(0, 10).map((f) => ({ id: String(f.id || ""), title: String(f.title || "").slice(0, 200) })) : [],
  };
}

function whatsappSummary(cfg, daily) {
  const c = cfg || aisensy.normalizeConfig(null);
  const d = daily || {};
  return {
    switches: Object.fromEntries(Object.keys(c.templates || {}).map((k) => [k, c.templates[k].enabled === true])),
    dailyLimit: c.dailyLimit, dailyOtpLimit: c.dailyOtpLimit,
    today: { sent: Number(d.sent) || 0, otp: Number(d.otp) || 0, skipped: Number(d.skipped) || 0 },
  };
}

// Loads waiting for a first fare: still AwaitingDriver, nobody on it, no fare (bid) yet, older than NO_QUOTE_MIN minutes.
function loadsWithoutQuote(bookings, now) {
  const out = [];
  for (const b of bookings) {
    if (!b || b.status !== "AwaitingDriver") continue;
    if (b.driverMobile || b.driverName || b.pendingDriverName || b.fleetVehicleId) continue;
    const created = timeMs(b.createdAt) || timeMs(b.acceptedAt);
    if (!created) continue;
    const ageMin = Math.floor((now - created) / 60000);
    if (ageMin < NO_QUOTE_MIN || (Number(b.bidCount) || 0) > 0) continue;
    out.push({ id: String(b.id || ""), ageMin, categoryKg: Number(b.listCategoryKg) || null, advance: !!b.scheduledFor, roundTrip: !!b.returnTrip });
  }
  return out.sort((a, b) => b.ageMin - a.ageMin).slice(0, MAX_NO_QUOTE_LIST);
}

function buildSummary({ drivers = [], customers = [], bookings = [], deletedMobiles = [], heartbeat = null, config = null, waToday = null, now = Date.now() }) {
  const people = buildAudience({ drivers, customers, bookings, deletedMobiles, now });
  const seg = segmentCounts(people);
  const count = (t, k = "total") => (seg[t] ? seg[t][k] : 0);
  const since = now - 24 * 3600000;
  const byStatus = {};
  let last24h = 0;
  for (const b of bookings) { if ((timeMs(b.createdAt) || 0) >= since) { last24h++; byStatus[b.status || "unknown"] = (byStatus[b.status || "unknown"] || 0) + 1; } }
  const noQuote = loadsWithoutQuote(bookings, now);
  return {
    at: now, day: aisensy.dayKey(now),
    drivers: { total: count("app_driver"), kycComplete: count("drv_kyc_complete"), kycPending: count("drv_kyc_pending"), kycIncomplete: count("drv_kyc_incomplete"), inactive14d: count("drv_inactive_14d"), offDutyApproved: count("drv_offline_approved"), transporters: count("drv_transporter"), blocked: drivers.filter((d) => d && d.blacklisted).length },
    customers: { total: count("app_customer"), neverBooked: count("cus_never_booked"), booked: count("cus_booked"), inactive30d: count("cus_inactive_30d") },
    bookings: { last24h, byStatus, waitingForFirstFare: noQuote.length, waitingList: noQuote },
    whatsapp: whatsappSummary(config, waToday),
    scan: scanSummary(heartbeat, now),
    // how many of each group the WhatsApp feed may reach (people who did not switch WhatsApp off) -- NOT a message count
    reachable: Object.fromEntries(Object.keys(seg).map((t) => [t, seg[t].optedIn])),
  };
}

// Who to message next. `sent` = Map(mobile -> last "messaged" ms) for THIS campaign; `sentToday` = people already handed out today under ANY campaign.
function pickSegment({ people = [], tag, sent = new Map(), sentToday = 0, cooldownDays = DEFAULT_COOLDOWN_DAYS, limit = DEFAULT_LIMIT, now = Date.now() }) {
  const t = cleanTag(tag);
  if (!t) return { ok: false, error: "bad_tag", people: [] };
  const cool = clampInt(cooldownDays, 1, 365, DEFAULT_COOLDOWN_DAYS) * 86400000;
  const remainingToday = Math.max(0, DAILY_CAP - (Number(sentToday) || 0));
  const want = Math.min(clampInt(limit, 1, HARD_LIMIT, DEFAULT_LIMIT), remainingToday);
  let matching = 0, notReachable = 0, already = 0;
  const free = [];
  for (const p of people) {
    if (!p.tags.includes(t)) continue;
    matching++;
    if (!p.optedIn) { notReachable++; continue; }
    const last = sent.get(p.mobile) || 0;
    if (last && now - last < cool) { already++; continue; }
    free.push(p);
  }
  free.sort((a, b) => (a.mobile < b.mobile ? -1 : 1));
  return {
    ok: true, tag: t, matching, notReachable, alreadyMessaged: already, available: free.length, remainingToday, capReached: remainingToday === 0,
    people: free.slice(0, want).map((p) => ({ mobile: p.mobile, name: p.name, role: p.role, attrs: p.attrs })),
  };
}

// The mobiles of a mark request that are real Indian mobiles, once each, at most MAX_MARK.
function cleanMarkList(mobiles) {
  const out = [], seen = new Set();
  for (const m of Array.isArray(mobiles) ? mobiles : []) { const c = cleanMobile(m); if (c && isIndianMobile(c) && !seen.has(c)) { seen.add(c); out.push(c); } if (out.length >= MAX_MARK) break; }
  return out;
}

// ---------------- HTTP wrapper ----------------
function register({ db, FieldValue, onRequest }) {
  const { defineSecret } = require("firebase-functions/params");
  const N8N_FEED_TOKEN = defineSecret("N8N_FEED_TOKEN");
  const out = {};

  const loadAudienceData = async () => {
    const [d, c, b, del] = await Promise.all([
      db.collection("drivers").get(),
      db.collection("customers").get(),
      db.collection("bookings").select("customerMobile", "createdAt", "acceptedAt", "status", "driverMobile", "driverName", "pendingDriverName", "fleetVehicleId", "bidCount", "listCategoryKg", "scheduledFor", "returnTrip").get(),
      db.collection("deletedAccounts").select().get(),
    ]);
    return {
      drivers: d.docs.map((x) => ({ id: x.id, ...x.data() })),
      customers: c.docs.map((x) => ({ id: x.id, ...x.data() })),
      bookings: b.docs.map((x) => ({ id: x.id, ...x.data() })),
      deletedMobiles: del.docs.map((x) => x.id),
    };
  };
  const readDoc = async (col, id) => { try { const s = await db.collection(col).doc(id).get(); return s.exists ? s.data() : null; } catch (e) { console.error(`[n8nFeed] read ${col}/${id} failed:`, e.message); return null; } };

  out.n8nFeed = onRequest({ region: "asia-south1", cors: false, secrets: [N8N_FEED_TOKEN], timeoutSeconds: 120, memory: "256MiB" }, async (req, res) => {
    res.set("Cache-Control", "no-store");
    let expected = ""; try { expected = String(N8N_FEED_TOKEN.value() || ""); } catch { /* unset */ }
    if (!tokenOk(req.get("x-feed-token"), expected)) { res.status(401).json({ ok: false, error: "unauthorized" }); return; }
    const report = String((req.query && req.query.report) || "");
    const now = Date.now();
    try {
      if (req.method === "GET" && (report === "summary" || report === "thirdparty")) {
        const [hb, cfgDoc, daily] = await Promise.all([readDoc("systemHealth", "heartbeat"), readDoc("aisensyConfig", "main"), readDoc("waDaily", "day_" + aisensy.dayKey(now))]);
        const config = aisensy.normalizeConfig(cfgDoc);
        if (report === "thirdparty") { res.json({ ok: true, at: now, whatsapp: whatsappSummary(config, daily), scan: scanSummary(hb, now) }); return; }
        const data = await loadAudienceData();
        res.json({ ok: true, ...buildSummary({ ...data, heartbeat: hb, config, waToday: daily, now }) });
        return;
      }
      if (req.method === "GET" && report === "waiting") {
        // Cheap: only the requests still waiting for a driver (a handful of documents), so n8n can ask every few minutes.
        const snap = await db.collection("bookings").where("status", "==", "AwaitingDriver").get();
        const list = loadsWithoutQuote(snap.docs.map((x) => ({ id: x.id, ...x.data() })), now);
        res.json({ ok: true, at: now, minutes: NO_QUOTE_MIN, count: list.length, list });
        return;
      }
      if (req.method === "GET" && report === "segment") {
        const campaign = cleanCampaign(req.query.campaign);
        if (!campaign) { res.status(400).json({ ok: false, error: "bad_campaign" }); return; }
        const data = await loadAudienceData();
        const people = buildAudience({ ...data, now });
        const [sentSnap, todaySnap] = await Promise.all([db.collection("n8nSent").where("campaign", "==", campaign).get(), db.collection("n8nSent").where("day", "==", aisensy.dayKey(now)).get()]);
        const sent = new Map(sentSnap.docs.map((x) => [x.data().mobile, timeMs(x.data().at)]));
        const result = pickSegment({ people, tag: req.query.tag, sent, sentToday: todaySnap.size, cooldownDays: req.query.cooldownDays, limit: req.query.limit, now });
        res.status(result.ok ? 200 : 400).json({ ...result, campaign });
        return;
      }
      if (req.method === "POST" && report === "mark") {
        const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
        const campaign = cleanCampaign(body.campaign);
        const mobiles = cleanMarkList(body.mobiles);
        if (!campaign || !mobiles.length) { res.status(400).json({ ok: false, error: "bad_request" }); return; }
        const day = aisensy.dayKey(now);
        const batch = db.batch();
        for (const m of mobiles) batch.set(db.collection("n8nSent").doc(`${campaign}_${m}`), { campaign, mobile: m, day, at: FieldValue.serverTimestamp() });
        await batch.commit();
        res.json({ ok: true, marked: mobiles.length });
        return;
      }
      res.status(404).json({ ok: false, error: "unknown_report" });
    } catch (e) {
      console.error("[n8nFeed]", e.message);
      res.status(500).json({ ok: false, error: "server_error" });
    }
  });
  return out;
}

module.exports = { HARD_LIMIT, DAILY_CAP, NO_QUOTE_MIN, ALLOWED_TAGS, tokenOk, cleanCampaign, cleanTag, scanSummary, whatsappSummary, loadsWithoutQuote, buildSummary, pickSegment, cleanMarkList, register };
