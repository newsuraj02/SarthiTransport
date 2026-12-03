// WhatsApp (AiSensy) Cloud Functions (owner 2026-12-03). Wired into functions/index.js as `Object.assign(exports, require("./aisensyFunctions")(deps))`, exactly like functions/smsFunctions.js (which it mirrors and
// which is NOT edited): the dependencies are passed in, the rules live in aisensy.js / aisensyEvents.js / smsOtp.js / smsEvents.js (pure, tested), this file only reads / writes Firestore and calls AiSensy.
//   requestWhatsappOtp        -- the sign-up / login OTP by WhatsApp (used by the app only while Admin switched "WhatsApp OTP" on after a successful test; otherwise / on any failure the app uses SMS, then Firebase)
//                                The code is CHECKED by the existing verifySmsOtp (same hashed `smsOtps` document, same proof, same otpSignIn) -- nothing about the OTP check changed.
//   sendTestWhatsapp          -- Admin's "Send test WhatsApp" (works while the switch is still off; shows AiSensy's own reply)
//   sendBulkDriverWhatsapp    -- Admin's KYC reminder button (opted-in drivers only)
//   aisensyBookingConfirmed   -- trigger: the customer gets "booking confirmed" when a driver accepts (the pickup OTP is made)
//   aisensyNewLoad            -- trigger: drivers the ring chose (`ringTargets`, READ ONLY -- the frozen ring code is not touched) get "new load"
// EVERY switch is OFF until Admin turns it on. The API key is the Firebase secret AISENSY_API_KEY only. A failed / skipped WhatsApp never blocks a login, a booking or the ring.
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onDocumentCreated, onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { defineSecret } = require("firebase-functions/params");
const crypto = require("crypto");
const wa = require("./aisensy");
const ev = require("./aisensyEvents");
const otp = require("./smsOtp");

const AISENSY_API_KEY = defineSecret("AISENSY_API_KEY");
const SECRETS = [AISENSY_API_KEY];
const REGION = "asia-south1";

module.exports = function register({ db, FieldValue, lookupMobileRoles, mobileHasRoleAccount }) {
  const out = {};
  const loadConfig = async () => { const s = await db.collection("aisensyConfig").doc("main").get(); return wa.normalizeConfig(s.exists ? s.data() : null); };
  const apiKey = () => { try { return String(AISENSY_API_KEY.value() || "").trim(); } catch { return ""; } };
  const send = (cfg, kind, to, userName, params, opts = {}) => wa.sendAiSensy({ cfg, apiKey: apiKey(), kind, to, userName, params, fetchImpl: fetch, ...opts });
  const isAdmin = (request) => request.auth && request.auth.token && request.auth.token.admin === true;
  const ipKey = (request) => { const raw = request.rawRequest || {}; const ip = String((raw.headers && raw.headers["x-forwarded-for"]) || raw.ip || "unknown").split(",")[0].trim(); return "waip_" + crypto.createHash("sha1").update(ip).digest("hex").slice(0, 24); };
  const readDoc = async (c, id) => { try { const s = await db.collection(c).doc(String(id)).get(); return s.exists ? s.data() : null; } catch (e) { console.error(`[aisensy] read ${c}/${id} failed:`, e.message); return null; } };

  // The daily limit: one counter document per India day, bumped inside a transaction. Over the limit = the message is skipped (and counted as skipped), never an error.
  const reserveSlot = async (cfg, kind) => {
    const ref = db.collection("waDaily").doc("day_" + wa.dayKey(Date.now()));
    try {
      return await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const plan = wa.planDaily(snap.exists ? snap.data() : null, cfg, kind, Date.now());
        if (snap.exists) tx.update(ref, plan.doc); else tx.set(ref, plan.doc);
        return plan.ok;
      });
    } catch (e) { console.error("[aisensy] daily counter failed:", e.message); return false; } // cannot count = do not send (the limit is a safety net)
  };

  // ONE guarded send used by the triggers and the bulk button: switch -> key -> opt-in -> daily limit -> AiSensy. `profile` = the recipient's customers / drivers document.
  // -> { ok, reason?, detail? }   reason: disabled | no_api_key | no_opt_in | over_limit | bad_params | bad_number | gateway | network
  const guardedSend = async (cfg, kind, to, profile, userName, params) => {
    if (!cfg.templates[kind].enabled) return { ok: false, reason: "disabled", detail: `The "${kind}" WhatsApp message is switched off.` };
    if (!apiKey()) return { ok: false, reason: "no_api_key", detail: "The AiSensy API key is not set (Firebase secret AISENSY_API_KEY)." };
    const oi = wa.optInVerdict(kind, profile); if (!oi.ok) return oi;
    if (!(await reserveSlot(cfg, kind))) { console.warn(`[aisensy] daily limit reached, ${kind} to ${String(to).slice(-4)} skipped`); return { ok: false, reason: "over_limit", detail: "The daily WhatsApp sending limit is reached." }; }
    const r = await send(cfg, kind, to, userName, params);
    if (!r.ok) console.error(`[aisensy] ${kind}: ${r.reason}: ${String(r.detail).slice(0, 220)}`);
    return r;
  };

  // ---- OTP ----
  out.requestWhatsappOtp = onCall({ region: REGION, secrets: SECRETS }, async (request) => {
    const { mobile: rawMobile, role, mode } = request.data || {};
    const mobile = wa.cleanMobile(rawMobile);
    const toRole = role === "driver" ? "driver" : "customer";
    const toMode = mode === "signup" ? "signup" : "login";
    const cfg = await loadConfig();
    // Off until Admin has tested it and switched it on: the app then simply goes on with SMS / Firebase Phone Auth.
    if (!wa.otpActive(cfg)) return { ok: false, reason: "wa_otp_off" };
    if (!wa.isIndianMobile(mobile)) return { ok: false, reason: "invalid_phone" };
    if (!apiKey()) return { ok: false, reason: "wa_failed" };
    try {
      const roles = await lookupMobileRoles(toRole, (rr) => mobileHasRoleAccount(mobile, rr));
      if (toMode === "login" && !roles.exists) return { ok: false, reason: roles.otherRoleExists ? "other_role" : "no_account" };
      if (toMode === "signup" && roles.exists) return { ok: false, reason: "exists" };
      if (toMode === "signup" && roles.otherRoleExists) return { ok: false, reason: "other_role" };
    } catch (e) { console.error("[requestWhatsappOtp] role lookup failed:", e.message); return { ok: false, reason: "error" }; }
    const now = Date.now();
    const col = db.collection("smsOtps"); // the SAME hashed-code documents the SMS OTP uses, so verifySmsOtp / otpSignIn check a WhatsApp code with no change
    try {
      const [ipSnap, numSnap] = await Promise.all([col.doc(ipKey(request)).get(), col.doc(mobile).get()]);
      const ip = otp.planIp(ipSnap.exists ? ipSnap.data() : null, now);
      if (!ip.ok) return { ok: false, reason: "too_many" };
      const numDoc = numSnap.exists ? numSnap.data() : null;
      // A number that is NOT on WhatsApp (or a message that never arrives) cannot be detected from here, and AiSensy only says "accepted". So a RESEND while the WhatsApp code is still alive
      // goes by another channel (SMS if it is on, else Firebase) -- the person is never stuck waiting for a WhatsApp message that is not coming.
      if (numDoc && numDoc.waAt && now - Number(numDoc.waAt) < otp.OTP_TTL_MS) return { ok: false, reason: "wa_resend" };
      const plan = otp.planSend(numDoc, now);
      if (!plan.ok) return { ok: false, reason: plan.reason, waitSec: plan.waitSec };
      if (!(await reserveSlot(cfg, "otp"))) return { ok: false, reason: "wa_limit" };
      const code = otp.newCode();
      const sent = await send(cfg, "otp", mobile, "Apna Transport", [code]);
      if (!sent.ok) { console.error(`[requestWhatsappOtp] AiSensy: ${sent.reason}: ${String(sent.detail).slice(0, 220)}`); return { ok: false, reason: "wa_failed" }; }
      await Promise.all([
        col.doc(mobile).set({ ...otp.afterSend(numDoc, now, { mobile, code }), waAt: now }),
        col.doc(ipKey(request)).set({ sends: ip.sends, updatedAt: now }),
      ]);
      return { ok: true, channel: "whatsapp", expiresInSec: otp.OTP_TTL_MS / 1000, resendInSec: otp.RESEND_GAP_MS / 1000 };
    } catch (e) { console.error("[requestWhatsappOtp] failed:", e.message); return { ok: false, reason: "error" }; }
  });

  // ---- Admin ----
  out.sendTestWhatsapp = onCall({ region: REGION, secrets: SECRETS }, async (request) => {
    if (!isAdmin(request)) throw new HttpsError("permission-denied", "Admin access required.");
    const { kind, mobile } = request.data || {};
    if (!wa.KINDS.includes(kind)) throw new HttpsError("invalid-argument", "Unknown message kind.");
    const cfg = await loadConfig();
    const sample = { otp: ["123456"], bookingConfirmed: ["Test Driver", "MH12AB1234"], newLoad: ["Pune", "Mumbai"], kycReminder: ["Test Driver"] }[kind];
    // A test works while the switch is still off, ignores the opt-in and the daily limit (it goes only to the number Admin typed).
    const r = await send(cfg, kind, mobile, "Apna Transport Test", sample, { ignoreSwitch: true });
    if (r.ok && kind === "otp") await db.collection("aisensyConfig").doc("main").set({ otpTestedAt: Date.now() }, { merge: true });
    return r.ok ? { ok: true, detail: r.detail } : { ok: false, reason: r.reason, detail: r.detail };
  });

  out.sendBulkDriverWhatsapp = onCall({ region: REGION, secrets: SECRETS, timeoutSeconds: 300 }, async (request) => {
    if (!isAdmin(request)) throw new HttpsError("permission-denied", "Admin access required.");
    const { kind, mobiles } = request.data || {};
    const list = [...new Set((Array.isArray(mobiles) ? mobiles : []).map(wa.cleanMobile).filter(wa.isIndianMobile))].slice(0, 500);
    if (!list.length) throw new HttpsError("invalid-argument", "mobiles is required.");
    if (kind !== "kycIncomplete") return { ok: false, sent: 0, requested: list.length, reason: "no_template", detail: "Only the KYC reminder has a WhatsApp template." };
    const cfg = await loadConfig();
    if (!cfg.templates.kycReminder.enabled) return { ok: false, sent: 0, requested: list.length, reason: "disabled", detail: "The KYC reminder WhatsApp message is switched off in Admin -> Settings -> WhatsApp (AiSensy)." };
    if (!apiKey()) return { ok: false, sent: 0, requested: list.length, reason: "no_api_key", detail: "The AiSensy API key is not set (Firebase secret AISENSY_API_KEY)." };
    let sent = 0, noOptIn = 0, overLimit = 0; let failure = null;
    for (let i = 0; i < list.length; i += 5) {
      await Promise.all(list.slice(i, i + 5).map(async (m) => {
        const d = await readDoc("drivers", m);
        const r = await guardedSend(cfg, "kycReminder", m, d, (d && d.name) || "Driver", ev.kycParams(d));
        if (r.ok) sent++; else if (r.reason === "no_opt_in") noOptIn++; else if (r.reason === "over_limit") overLimit++; else failure = { reason: r.reason, detail: String(r.detail || "").slice(0, 220) };
      }));
    }
    return { ok: sent > 0, sent, requested: list.length, skippedNoOptIn: noOptIn, skippedOverLimit: overLimit, ...(failure ? failure : {}) };
  });

  // ---- Triggers ----
  out.aisensyBookingConfirmed = onDocumentCreated({ document: "bookingOtps/{bookingId}", region: REGION, secrets: SECRETS }, async (event) => {
    try {
      const otpDoc = event.data && event.data.data();
      const bSnap = await db.collection("bookings").doc(event.params.bookingId).get();
      if (!bSnap.exists) return;
      const b = bSnap.data();
      const dSnap = b.driverMobile && !b.fleetBooking ? await db.collection("drivers").doc(String(b.driverMobile)).get() : null;
      const msg = ev.bookingConfirmed(b, otpDoc, dSnap && dSnap.exists ? dSnap.data() : null);
      if (!msg) return;
      const cfg = await loadConfig();
      if (!cfg.templates.bookingConfirmed.enabled) return;
      const customer = await readDoc("customers", msg.to);
      await guardedSend(cfg, "bookingConfirmed", msg.to, customer, (customer && customer.name) || msg.userName, msg.params);
    } catch (e) { console.error("[aisensyBookingConfirmed] failed:", e.message); }
  });

  out.aisensyNewLoad = onDocumentUpdated({ document: "bookings/{bookingId}", region: REGION, secrets: SECRETS, timeoutSeconds: 120 }, async (event) => {
    try {
      const after = event.data && event.data.after.data();
      const { targets } = ev.newLoadTargets(after);
      if (!targets.length) return;
      const cfg = await loadConfig();
      if (!cfg.templates.newLoad.enabled) return; // off: nothing is claimed, so switching it on later never replays old bookings
      const ref = db.collection("bookings").doc(event.params.bookingId);
      // Claim first (a retry / the next update never messages the same driver twice), then send. Drivers with no opt-in are claimed too, so they are not looked at again on every update.
      const claimed = await db.runTransaction(async (tx) => {
        const cur = (await tx.get(ref)).data();
        const { targets: t2 } = ev.newLoadTargets(cur);
        if (!t2.length) return [];
        tx.update(ref, { waSentTo: FieldValue.arrayUnion(...t2.slice(0, 60)) });
        return t2.slice(0, 60);
      });
      const params = ev.newLoadParams(after);
      for (let i = 0; i < claimed.length; i += 5) await Promise.all(claimed.slice(i, i + 5).map(async (m) => { const d = await readDoc("drivers", m); await guardedSend(cfg, "newLoad", m, d, (d && d.name) || "Driver", params); }));
    } catch (e) { console.error("[aisensyNewLoad] failed:", e.message); }
  });

  return out;
};
