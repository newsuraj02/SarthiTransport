// Runs the REAL AiSensy WhatsApp callables / triggers (functions/aisensyFunctions.js, wired in functions/index.js) and the real verifySmsOtp / otpSignIn against a fake Firestore + Auth + AiSensy HTTP
// (owner 2026-12-03). Every line must say "ok"; exit code 1 otherwise. verifyInvariants.mjs runs this file.
const Module = require("module");
const path = require("path");
const store = {};
const col = (n) => (store[n] ||= new Map());
const STAMP = { __ts: true };
class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } }
const applyPatch = (cur, patch) => { const out = { ...cur }; for (const [k, v] of Object.entries(patch)) { if (v && v.__union) out[k] = [...new Set([...(out[k] || []), ...v.__union])]; else if (k.includes(".")) { const [a, b] = k.split("."); out[a] = { ...(out[a] || {}), [b]: v }; } else out[k] = v; } return out; };
const mkRef = (name, id) => ({ __col: name, id, async get() { const d = col(name).get(id); return { exists: !!d, id, data: () => (d ? JSON.parse(JSON.stringify(d)) : undefined) }; },
  async set(data, opts) { col(name).set(id, opts && opts.merge ? applyPatch(col(name).get(id) || {}, data) : { ...data }); },
  async update(p) { if (!col(name).has(id)) throw new Error("no doc"); col(name).set(id, applyPatch(col(name).get(id), p)); },
  async create(d) { if (col(name).has(id)) { const e = new Error("exists"); e.code = 6; throw e; } col(name).set(id, { ...d }); } });
let txChain = Promise.resolve();
const fakeDb = {
  collection: (name) => ({ doc: (id) => mkRef(name, id), where() { return { where() { return { async get() { return { empty: true, docs: [] }; } }; }, async get() { return { empty: true, docs: [] }; } }; } }),
  // Real Firestore transactions are serialisable (a contended one is retried); the fake runs them one after another so five parallel sends cannot read the same counter.
  runTransaction(fn) { const run = txChain.then(() => fn({ get: (ref) => ref.get(), update: (ref, p) => ref.update(p), set: (ref, d) => ref.set(d) })); txChain = run.catch(() => {}); return run; },
  batch() { return { set() {}, update() {}, delete() {}, async commit() {} }; },
};
const users = new Map(); let uidN = 0; const created = [];
const real = Module._load;
Module._load = function (req) {
  if (req === "firebase-functions/v2/https") return { onCall: (o, fn) => fn, onRequest: (o, fn) => fn, HttpsError };
  if (req === "firebase-functions/v2/firestore") return { onDocumentCreated: (o, fn) => fn, onDocumentUpdated: (o, fn) => fn, onDocumentWritten: (o, fn) => fn };
  if (req === "firebase-functions/v2/scheduler") return { onSchedule: (o, fn) => fn };
  if (req === "firebase-functions/params") return { defineSecret: (n) => ({ value: () => (global.__noSecrets ? "" : "secret-" + n) }) };
  if (req === "firebase-admin/app") return { initializeApp: () => ({}) };
  if (req === "firebase-admin/firestore") return { getFirestore: () => fakeDb, FieldValue: { serverTimestamp: () => STAMP, increment: (n) => n, arrayUnion: (...a) => ({ __union: a }), delete: () => null }, Timestamp: { now: () => ({}), fromMillis: (m) => ({ toMillis: () => m }) } };
  if (req === "firebase-admin/auth") return { getAuth: () => ({
    getUserByEmail: async (e) => { if (users.has(e)) return { uid: users.get(e), email: e }; const x = new Error("nf"); x.code = "auth/user-not-found"; throw x; },
    createUser: async ({ email }) => { const uid = "u" + ++uidN; users.set(email, uid); created.push(email); return { uid }; },
    createCustomToken: async (uid, claims) => `token:${uid}:${claims && claims.email}`,
  }) };
  if (req.startsWith("firebase-") || req.startsWith("@google-cloud")) return new Proxy(function () {}, { get: (t, k) => (k === "then" ? undefined : () => ({})), apply: () => ({}) });
  return real.apply(this, arguments);
};

let T = 1_800_000_000_000; Date.now = () => T;
const calls = []; let reply = { status: 200, body: '{"success":"true","submitted_message_id":"m1"}' }; let netFail = false;
global.fetch = async (url, init) => { if (netFail) throw new Error("ECONNRESET"); const body = JSON.parse(init.body); calls.push({ url, init, body }); return { status: reply.status, text: async () => reply.body }; };
const fns = require(path.join(__dirname, "../../functions/index.js"));
let bad = 0; const ok = (n, c) => { if (!c) bad++; console.log(`${c ? "ok  " : "FAIL"}  ${n}`); };
const req = (data, extra = {}) => ({ data, rawRequest: { headers: { "x-forwarded-for": extra.ip || "1.1.1.1" } }, ...extra });
const admin = { auth: { token: { admin: true } } };
const KEY = "secret-AISENSY_API_KEY";
const cfg = (over = {}, t = {}) => col("aisensyConfig").set("main", { otpTestedAt: 5, templates: { otp: { enabled: true }, bookingConfirmed: { enabled: true }, newLoad: { enabled: true }, ...t }, ...over });
const dayDoc = () => { const k = new Date(T + 5.5 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, ""); return col("waDaily").get("day_" + k); };
const DAY = 25 * 3600 * 1000;
(async () => {
  for (const n of ["requestWhatsappOtp", "sendTestWhatsapp", "aisensyBookingConfirmed", "aisensyNewLoad", "requestSmsOtp", "smsNewLoad", "smsBookingConfirmed", "verifySmsOtp", "otpSignIn"]) ok(`${n} is exported`, typeof fns[n] === "function");

  // ALL OFF BY DEFAULT
  let r = await fns.requestWhatsappOtp(req({ mobile: "9876543210", role: "customer", mode: "signup" }));
  ok("no config at all -> wa_otp_off, nothing sent (the app goes on with SMS / Firebase)", r.reason === "wa_otp_off" && calls.length === 0);
  cfg({ otpTestedAt: 0 }); r = await fns.requestWhatsappOtp(req({ mobile: "9876543210", role: "customer", mode: "signup" }));
  ok("switch on but NEVER tested -> still off", r.reason === "wa_otp_off" && calls.length === 0);
  cfg({}, { otp: { enabled: false } }); r = await fns.requestWhatsappOtp(req({ mobile: "9876543210", role: "customer", mode: "signup" }));
  ok("tested but switched off -> off", r.reason === "wa_otp_off" && calls.length === 0);

  // the OTP
  cfg(); r = await fns.requestWhatsappOtp(req({ mobile: "12345", role: "customer", mode: "signup" })); ok("bad number refused", r.reason === "invalid_phone" && calls.length === 0);
  r = await fns.requestWhatsappOtp(req({ mobile: "9876543210", role: "customer", mode: "login" })); ok("login on a number with no account -> no_account, NO WhatsApp (no pumping)", r.reason === "no_account" && calls.length === 0);
  users.set("9111111111@customer.apnatransport.local", "uE"); r = await fns.requestWhatsappOtp(req({ mobile: "9111111111", role: "customer", mode: "signup" })); ok("sign-up on an existing number -> exists, NO WhatsApp", r.reason === "exists" && calls.length === 0);
  col("drivers").set("9222222222", { name: "D" }); r = await fns.requestWhatsappOtp(req({ mobile: "9222222222", role: "customer", mode: "signup" })); ok("number of the other app -> other_role, NO WhatsApp", r.reason === "other_role" && calls.length === 0);
  r = await fns.requestWhatsappOtp(req({ mobile: "9876543210", role: "customer", mode: "signup" }));
  const c0 = calls[0] && calls[0].body;
  ok("the OTP goes out through AiSensy: campaign name, 91 number, the code once as the variable", r.ok === true && r.channel === "whatsapp" && calls.length === 1 && c0.campaignName === "otp_login_v3" && c0.destination === "919876543210" && Array.isArray(c0.templateParams) && c0.templateParams.length === 1 && /^\d{6}$/.test(c0.templateParams[0]) && calls[0].url === "https://backend.aisensy.com/campaign/t1/api/v2" && calls[0].init.method === "POST");
  ok("the same code is repeated in the copy-code button parameters", JSON.stringify(c0.buttons) === JSON.stringify([{ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: c0.templateParams[0] }] }]));
  ok("the API key travels only inside the request body, taken from the secret", c0.apiKey === KEY);
  const code = c0.templateParams[0]; const stored = JSON.stringify(col("smsOtps").get("9876543210")) + JSON.stringify(col("aisensyConfig").get("main"));
  ok("only a salted hash is stored; neither the code nor the key is ever written to Firestore", !stored.includes(code) && !stored.includes(KEY) && stored.includes('"hash"'));
  r = await fns.requestWhatsappOtp(req({ mobile: "9876543210", role: "customer", mode: "signup" })); ok("a second tap inside 30 s is told to wait (the app never sends it that early), no second WhatsApp", r.reason === "wait" && calls.length === 1);
  let v = await fns.verifySmsOtp(req({ mobile: "9876543210", code: "000000" })); ok("a wrong code is refused by the existing verifier", v.reason === "wrong_code");
  v = await fns.verifySmsOtp(req({ mobile: "9876543210", code })); ok("the WhatsApp code is accepted by the existing verifySmsOtp -> one-time proof", v.ok === true && typeof v.proof === "string");
  const s = await fns.otpSignIn(req({ role: "customer", mode: "signup", mobile: "9876543210", proof: v.proof })); ok("otpSignIn signs the number up with that proof (nothing about sign-in changed)", s.ok === true && /9876543210@customer\.apnatransport\.local/.test(s.token));
  ok("the WhatsApp path never touches the SMS counters (smsOtps day_ / ip_ documents)", ![...col("smsOtps").keys()].some((k) => k.startsWith("day_") || k.startsWith("ip_")));

  // RESENDS STAY ON WHATSAPP (owner 2026-12-18): first send + 2 resends go by WhatsApp, only the 4th falls back to SMS / Firebase
  { const nr = calls.length; const q = () => fns.requestWhatsappOtp(req({ mobile: "9666666661", role: "customer", mode: "signup" }, { ip: "5.5.5.5" }));
    let a = await q(); T += 31000; let b = await q(); T += 31000; let c = await q(); T += 31000; let d = await q();
    ok("first send + two RESENDS all go out on WhatsApp (3 messages, each a new code)", a.ok && b.ok && c.ok && calls.length === nr + 3 && calls[nr].body.templateParams[0] !== calls[nr + 1].body.templateParams[0]);
    ok("the 4th request while the code is alive -> wa_resend (the app uses SMS / Firebase), no 4th WhatsApp", d.reason === "wa_resend" && calls.length === nr + 3);
    const lastCode = calls[nr + 2].body.templateParams[0]; const vv = await fns.verifySmsOtp(req({ mobile: "9666666661", code: calls[nr].body.templateParams[0] }));
    ok("only the NEWEST code works (an older WhatsApp code is refused)", vv.reason === "wrong_code" && (await fns.verifySmsOtp(req({ mobile: "9666666661", code: lastCode }))).ok === true);
    T += 11 * 60000; const e = await q(); ok("after the code expired a fresh request starts WhatsApp again", e.ok === true && calls.length === nr + 4); }
  { let sawSignal = false; const keep = global.fetch; global.fetch = async (url, init) => { sawSignal = !!init.signal; return keep(url, init); };
    const wa = require(path.join(__dirname, "../../functions/aisensy.js")); const cfgN = wa.normalizeConfig({ templates: { otp: { enabled: true } } });
    await wa.sendAiSensy({ cfg: cfgN, apiKey: "k", kind: "otp", to: "9876543210", userName: "x", params: ["123456"], fetchImpl: global.fetch }); ok("every AiSensy request carries a timeout signal (a slow AiSensy cannot hold the person up)", sawSignal === true);
    global.fetch = async (url, init) => new Promise((_, rej) => init.signal.addEventListener("abort", () => rej(new Error("aborted")))); const t0 = 0; const keepAlive = setInterval(() => {}, 10); // AbortSignal.timeout's timer is unref'd: keep the test process alive until it fires
    const slow = await wa.sendAiSensy({ cfg: cfgN, apiKey: "k", kind: "otp", to: "9876543210", userName: "x", params: ["123456"], fetchImpl: global.fetch, timeoutMs: 30 }); ok("a hung AiSensy request ends as a failure (network), never hangs", slow.ok === false && slow.reason === "network" && t0 === 0); clearInterval(keepAlive); global.fetch = keep; }

  // failures never lock anybody out (the app falls back)
  T += DAY; users.set("9444444444@customer.apnatransport.local", "uD"); const nb = calls.length;
  reply = { status: 200, body: '{"success":false,"message":"Campaign not Live"}' };
  r = await fns.requestWhatsappOtp(req({ mobile: "9444444444", role: "customer", mode: "login" }, { ip: "7.7.7.7" })); ok("an error hidden inside HTTP 200 -> wa_failed, nothing stored (fallback)", r.reason === "wa_failed" && !col("smsOtps").has("9444444444") && calls.length === nb + 1);
  reply = { status: 401, body: "unauthorized" }; r = await fns.requestWhatsappOtp(req({ mobile: "9444444444", role: "customer", mode: "login" }, { ip: "7.7.7.7" })); ok("HTTP 401 -> wa_failed (fallback)", r.reason === "wa_failed");
  reply = { status: 200, body: '{"success":"true"}' }; netFail = true; r = await fns.requestWhatsappOtp(req({ mobile: "9444444444", role: "customer", mode: "login" }, { ip: "7.7.7.7" })); ok("network failure -> wa_failed (fallback), no crash", r.reason === "wa_failed"); netFail = false;
  global.__noSecrets = true; const nk = calls.length; r = await fns.requestWhatsappOtp(req({ mobile: "9444444444", role: "customer", mode: "login" }, { ip: "7.7.7.7" })); ok("missing secret AISENSY_API_KEY -> wa_failed, no call at all", r.reason === "wa_failed" && calls.length === nk); global.__noSecrets = false;
  reply = { status: 400, body: `{"error":"bad apiKey ${KEY}"}` }; r = await fns.sendTestWhatsapp({ ...req({ kind: "newLoad", mobile: "9555555559" }), ...admin });
  ok("AiSensy's reply is shown to Admin with the key blanked out", r.ok === false && r.reason === "gateway" && /\[key\]/.test(r.detail) && !r.detail.includes(KEY)); reply = { status: 200, body: '{"success":"true"}' };

  // the daily OTP limit
  cfg({ dailyOtpLimit: 1 }); T += DAY; users.set("9333333331@customer.apnatransport.local", "u1"); users.set("9333333332@customer.apnatransport.local", "u2"); const n3 = calls.length;
  r = await fns.requestWhatsappOtp(req({ mobile: "9333333331", role: "customer", mode: "login" }, { ip: "6.6.6.1" })); const r2 = await fns.requestWhatsappOtp(req({ mobile: "9333333332", role: "customer", mode: "login" }, { ip: "6.6.6.2" }));
  ok("over the daily OTP limit -> wa_limit (fallback), skipped is counted, never an error", r.ok === true && r2.reason === "wa_limit" && calls.length === n3 + 1 && dayDoc().otp === 1 && dayDoc().skipped === 1);

  // Admin test button
  let e1; try { await fns.sendTestWhatsapp(req({ kind: "otp", mobile: "9555555559" })); } catch (e) { e1 = e.code; } ok("the test button needs Admin", e1 === "permission-denied");
  e1 = null; try { await fns.sendTestWhatsapp({ ...req({ kind: "nope", mobile: "9555555559" }), ...admin }); } catch (e) { e1 = e.code; } ok("an unknown kind is refused", e1 === "invalid-argument");
  col("aisensyConfig").clear(); const nt = calls.length;
  r = await fns.sendTestWhatsapp({ ...req({ kind: "bookingConfirmed", mobile: "9555555559" }), ...admin });
  ok("a test works while every switch is still OFF (that is the point), with the campaign's own two variables", r.ok === true && calls.length === nt + 1 && calls[nt].body.campaignName === "booking_confirmed_v2" && calls[nt].body.templateParams.length === 2);
  e1 = null; try { await fns.sendTestWhatsapp({ ...req({ kind: "kycReminder", mobile: "9555555559" }), ...admin }); } catch (e) { e1 = e.code; } ok("the KYC reminder message kind is gone (owner 2026-12-11)", e1 === "invalid-argument");
  r = await fns.sendTestWhatsapp({ ...req({ kind: "newLoad", mobile: "9555555559" }), ...admin }); ok("new load test uses driver_new_load_v2 with pickup + drop", r.ok && calls[calls.length - 1].body.campaignName === "driver_new_load_v2" && calls[calls.length - 1].body.templateParams.join("|") === "Pune|Mumbai");
  ok("the OTP switch stays locked until the OTP test succeeds", !(col("aisensyConfig").get("main") || {}).otpTestedAt);
  r = await fns.sendTestWhatsapp({ ...req({ kind: "otp", mobile: "9555555559" }), ...admin }); ok("the OTP test unlocks the OTP switch (otpTestedAt)", r.ok === true && col("aisensyConfig").get("main").otpTestedAt === T);
  global.__noSecrets = true; r = await fns.sendTestWhatsapp({ ...req({ kind: "otp", mobile: "9555555559" }), ...admin }); ok("a test without the secret names AISENSY_API_KEY", r.ok === false && r.reason === "no_api_key" && /AISENSY_API_KEY/.test(r.detail)); global.__noSecrets = false;

  // the KYC bulk button is gone (owner 2026-12-11): no callable, no kind
  ok("the bulk KYC WhatsApp callable is gone", !fns.sendBulkDriverWhatsapp && !fns.sendBulkDriverSms);
  { const wk = require(path.join(__dirname, "../../functions/aisensy.js")); ok("the KYC reminder kind is gone from the WhatsApp message kinds", !wk.KINDS.includes("kycReminder") && !("kycReminder" in wk.DEFAULT_CAMPAIGN) && !("kycReminder" in wk.NEEDS_OPT_IN));
    const c2 = wk.normalizeConfig({ dailyLimit: 2 }); let d = null; let okN = 0; for (let i = 0; i < 4; i++) { const pl = wk.planDaily(d, c2, "newLoad", T); d = pl.doc; if (pl.ok) okN++; }
    ok("daily limit 2 -> exactly 2 allowed, the rest skipped and counted (the limit logic the triggers use)", okN === 2 && d.sent === 2 && d.skipped === 2); }

  // DEFAULT YES (owner 2026-12-21): everybody with an account is messaged unless they switched it off
  { const wk = require(path.join(__dirname, "../../functions/aisensy.js")); const v = (k, p) => wk.optInVerdict(k, p).ok;
    ok("default yes: a profile with no WhatsApp field at all is messaged", v("newLoad", { name: "x" }) && v("bookingConfirmed", {}));
    ok("a stored whatsappOptIn false is respected as a manual opt-out (the old unticked default cannot be told apart)", !v("newLoad", { whatsappOptIn: false }) && !v("newLoad", { whatsappOptIn: false, whatsappOptInAt: null }) && v("newLoad", { whatsappOptIn: true }));
    ok("an explicit OFF is respected (whatsappOptOutAt, or NO to the prompt)", !v("newLoad", { whatsappOptOutAt: 5 }) && !v("bookingConfirmed", { whatsappOptIn: false, whatsappOptInAskedAt: 5 }) && wk.optInVerdict("newLoad", { whatsappOptOutAt: 5 }).reason === "no_opt_in");
    ok("ticking again clears the OFF (whatsappOptOutAt null)", v("newLoad", { whatsappOptIn: true, whatsappOptOutAt: null }));
    ok("a number with no account gets nothing; the OTP kind never needs consent", !v("newLoad", null) && !v("bookingConfirmed", undefined) && v("otp", null)); }

  // trigger: booking confirmed
  cfg(); col("customers").set("9123456789", { name: "Asha Patil", whatsappOptIn: true }); col("customers").set("9123456780", { name: "OptedOut", whatsappOptIn: false, whatsappOptOutAt: 1 });
  col("bookings").set("b1", { customerMobile: "9123456789", driverName: "Ravi", driverMobile: "9666666666", status: "Ongoing" }); col("drivers").set("9666666666", { name: "Ravi", vehicleSpec: { vehicleNumber: "MH12AB1234" } });
  let n0 = calls.length; await fns.aisensyBookingConfirmed({ params: { bookingId: "b1" }, data: { data: () => ({ otp: "4821", customerMobile: "9123456789" }) } });
  ok("booking confirmed -> the opted-in customer gets booking_confirmed_v2 with driver + vehicle (and NO pickup OTP in it)", calls.length - n0 === 1 && calls[n0].body.campaignName === "booking_confirmed_v2" && calls[n0].body.destination === "919123456789" && calls[n0].body.templateParams.join("|") === "Ravi|MH12AB1234" && calls[n0].body.userName === "Asha Patil" && !JSON.stringify(calls[n0].body).includes("4821"));
  col("bookings").set("b1x", { customerMobile: "9123456780", driverName: "Ravi", driverMobile: "9666666666", status: "Ongoing" }); n0 = calls.length; await fns.aisensyBookingConfirmed({ params: { bookingId: "b1x" }, data: { data: () => ({ otp: "1111", customerMobile: "9123456780" }) } }); ok("a customer who SWITCHED WhatsApp OFF gets nothing", calls.length === n0);
  col("bookings").set("b1y", { customerMobile: "9100000000", driverName: "Ravi", status: "Ongoing" }); n0 = calls.length; await fns.aisensyBookingConfirmed({ params: { bookingId: "b1y" }, data: { data: () => ({ otp: "1111", customerMobile: "9100000000" }) } }); ok("a customer with no account (Admin-booked) gets nothing", calls.length === n0);
  cfg({}, { bookingConfirmed: { enabled: false } }); n0 = calls.length; await fns.aisensyBookingConfirmed({ params: { bookingId: "b1" }, data: { data: () => ({ otp: "4821", customerMobile: "9123456789" }) } }); ok("switched off (the default) -> nothing", calls.length === n0);

  // trigger: new load (reads ringTargets, never writes the ring)
  cfg(); T += DAY;
  col("drivers").set("9700000001", { name: "Opt One", whatsappOptIn: true }); col("drivers").set("9700000002", { name: "Opted Out", whatsappOptOutAt: 1 }); col("drivers").set("9700000003", { name: "Opt Three", whatsappOptIn: true }); col("drivers").set("9700000004", { name: "Opt Four", whatsappOptIn: true });
  col("bookings").set("b2", { status: "AwaitingDriver", pickup: "Hinjewadi Phase 1, Pune, Maharashtra", drop: "मुंबई", ringTargets: ["9700000001", "9700000002"], smsSentTo: ["9700000001"] });
  const evt = (id) => ({ params: { bookingId: id }, data: { after: { data: () => JSON.parse(JSON.stringify(col("bookings").get(id))) } } });
  n0 = calls.length; await fns.aisensyNewLoad(evt("b2"));
  ok("new load -> only the ring target who has NOT switched it off is messaged, with pickup + drop (Devanagari allowed)", calls.length - n0 === 1 && calls[n0].body.destination === "919700000001" && calls[n0].body.campaignName === "driver_new_load_v2" && /^Hinjewadi/.test(calls[n0].body.templateParams[0]) && calls[n0].body.templateParams[1] === "मुंबई" && calls[n0].body.userName === "Opt One");
  ok("both targets are claimed in waSentTo (the SMS marker smsSentTo is not touched, the SMS trigger is independent)", JSON.stringify(col("bookings").get("b2").waSentTo.slice().sort()) === '["9700000001","9700000002"]' && JSON.stringify(col("bookings").get("b2").smsSentTo) === '["9700000001"]');
  n0 = calls.length; await fns.aisensyNewLoad(evt("b2")); ok("a second update messages nobody again", calls.length === n0);
  col("bookings").get("b2").ringTargets.push("9700000003"); n0 = calls.length; await fns.aisensyNewLoad(evt("b2")); ok("a driver added by a later escalation round is messaged (only him)", calls.length - n0 === 1 && calls[n0].body.destination === "919700000003");
  ok("the ring fields are never written by the WhatsApp code", JSON.stringify(col("bookings").get("b2").ringTargets) === '["9700000001","9700000002","9700000003"]' && !("alertedDriverMobiles" in col("bookings").get("b2")));
  col("bookings").set("b3", { status: "Ongoing", driverName: "X", ringTargets: ["9700000001"] }); n0 = calls.length; await fns.aisensyNewLoad(evt("b3")); ok("a taken booking is never messaged", calls.length === n0);
  cfg({}, { newLoad: { enabled: false } }); col("bookings").set("b4", { status: "AwaitingDriver", pickup: "A", drop: "B", ringTargets: ["9700000001"] }); n0 = calls.length; await fns.aisensyNewLoad(evt("b4"));
  ok("switched off (the default) -> nothing sent AND nothing claimed (switching it on later never replays old bookings)", calls.length === n0 && !col("bookings").get("b4").waSentTo);
  cfg({ dailyLimit: 1 }); T += DAY;
  col("bookings").set("b5", { status: "AwaitingDriver", pickup: "A", drop: "B", ringTargets: ["9700000001", "9700000003", "9700000004"] }); n0 = calls.length; await fns.aisensyNewLoad(evt("b5"));
  ok("daily limit 1 -> one driver messaged, the others skipped (counted), the trigger does not fail", calls.length - n0 === 1 && dayDoc().sent === 1 && dayDoc().skipped === 2);
  cfg(); global.__noSecrets = true; col("bookings").set("b6", { status: "AwaitingDriver", pickup: "A", drop: "B", ringTargets: ["9700000001"] }); n0 = calls.length; await fns.aisensyNewLoad(evt("b6")); ok("no secret -> nothing sent, no crash", calls.length === n0); global.__noSecrets = false;
  reply = { status: 200, body: '{"success":false}' }; T += DAY; col("bookings").set("b7", { status: "AwaitingDriver", pickup: "A", drop: "B", ringTargets: ["9700000001"] }); n0 = calls.length; let thrown = false; try { await fns.aisensyNewLoad(evt("b7")); } catch { thrown = true; } ok("an AiSensy refusal never throws out of the trigger", !thrown && calls.length - n0 === 1);
  console.log(bad ? `\n${bad} FAILED` : "\nALL OK"); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error("CRASH", e); process.exit(1); });
