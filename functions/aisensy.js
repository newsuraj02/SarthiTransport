// WhatsApp messages through AiSensy API campaigns (owner 2026-12-03: "Add WhatsApp messages through AiSensy ... otp_login_v3, booking_confirmed_v2, driver_new_load_v2").
// Everything that decides how a WhatsApp message is built, judged and limited lives here, PURE (no Firebase; `fetch` is passed in), so scripts/serverTests/aisensy.cjs runs the real thing.
// The sibling of functions/smsGateway.js: same three kinds, same "never throws" sender, same config-from-Firestore shape. functions/aisensyFunctions.js does the Firestore / trigger wiring.
//
// THE REQUEST (what was VERIFIED from AiSensy's public pages -- via search results only; the docs sites could not be opened directly from the build sandbox):
//   POST https://backend.aisensy.com/campaign/t1/api/v2      Content-Type: application/json      (the API key travels INSIDE the body, there is no auth header)
//   body: { apiKey, campaignName (must be an API campaign whose status is Live), destination "91XXXXXXXXXX", userName, source, templateParams: [...] }
//   "templateParams: the length of the array must equal the number of variables of the campaign" (AiSensy). Authentication (OTP) template: the code goes in templateParams AND again in
//   the button parameters -- AiSensy's own Postman example for an Authentication template shows  buttons: [{ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: "<code>" }] }]
//   (Meta requires the code twice for copy-code templates).
// NOT VERIFIED (so the code is tolerant and says UNTESTED): the exact success / error reply bodies (judgeReply accepts any 2xx without an error marker), whether `paramsFallbackValue` / `media` exist
//   (they are NOT sent), and that the copy-code button wants sub_type "url" (taken from AiSensy's Postman example; Admin's "Send test WhatsApp" prints AiSensy's own reply, so a wrong shape shows up on the
//   first test and is fixed in ONE place: `buildRequest`).
// The API KEY is only ever the Firebase secret AISENSY_API_KEY -- never in Firestore, never in this file, never in a log (`redact`).

const KINDS = ["otp", "bookingConfirmed", "newLoad"];
// The campaign names are the template names (owner: "template has the same name") -- EXCEPT the OTP (2026-12-27): the old API campaign `otp_login_v3` is "TEMPLATE PAUSED" in AiSensy (so every WhatsApp OTP failed and the app fell back to Firebase, which
// shows the "I'm not a robot" check); the live one is the API campaign "OTP Login" (template otp_login_v4, Authentication, copy-code button). AiSensy wants the CAMPAIGN name, not the template name.
const DEFAULT_CAMPAIGN = { otp: "OTP Login", bookingConfirmed: "booking_confirmed_v2", newLoad: "driver_new_load_v2" };
// How many {{n}} variables each template carries (owner): OTP 1 (the code), booking confirmed 2 (driver name, vehicle number), new load 2 (pickup, drop).
const VAR_COUNT = { otp: 1, bookingConfirmed: 2, newLoad: 2 };
// Meta's category of each template (what the owner told us). Only the opt-in rule below depends on it.
const CATEGORY = { otp: "authentication", bookingConfirmed: "utility", newLoad: "utility" };
// OTP is requested by the person themselves (they typed their number to log in) -> no stored opt-in needed. Everything else is sent ONLY to someone who ticked the WhatsApp box.
const NEEDS_OPT_IN = { otp: false, bookingConfirmed: true, newLoad: true };

const DEFAULT_API_URL = "https://backend.aisensy.com/campaign/t1/api/v2";
const DEFAULT_DAILY_LIMIT = 200;      // booking confirmed + new load together, per India day
const DEFAULT_DAILY_OTP_LIMIT = 300;  // OTPs per India day (over it -> the app uses Firebase / SMS instead)
const SOURCE = "apna-transport-app";
const SEND_TIMEOUT_MS = 8000; // how long we wait for AiSensy to accept ONE message

const cleanMobile = (v) => String(v == null ? "" : v).replace(/\D/g, "").slice(-10);
const isIndianMobile = (m) => /^[6-9]\d{9}$/.test(String(m || ""));

// The India calendar day (IST = UTC + 5:30) as YYYYMMDD -- the key of the daily counter.
const dayKey = (now) => new Date(now + 5.5 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, "");

// A template variable: WhatsApp refuses empty values, newlines, tabs and 4+ spaces in a row; keep it short so the message reads well. -> "" when nothing is left.
function cleanParam(v, max = 60) {
  const s = String(v == null ? "" : v).replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max); const sp = cut.lastIndexOf(" ");
  return (sp > 12 ? cut.slice(0, sp) : cut).replace(/[,\-\s]+$/, "");
}

// Normalises the Firestore document `aisensyConfig/main` (never trusts its shape). EVERYTHING IS OFF unless Admin switched it on.
function normalizeConfig(doc) {
  const d = doc && typeof doc === "object" ? doc : {};
  const templates = {};
  for (const k of KINDS) {
    const t = (d.templates && d.templates[k]) || {};
    templates[k] = { enabled: t.enabled === true, campaignName: String(t.campaignName || "").trim() || DEFAULT_CAMPAIGN[k] };
  }
  const lim = (v, dflt) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 0 ? n : dflt; };
  return {
    apiUrl: String(d.apiUrl || "").trim() || DEFAULT_API_URL,
    dailyLimit: lim(d.dailyLimit, DEFAULT_DAILY_LIMIT), dailyOtpLimit: lim(d.dailyOtpLimit, DEFAULT_DAILY_OTP_LIMIT),
    otpTestedAt: Number(d.otpTestedAt) || 0, templates,
  };
}
// OTP over WhatsApp runs only while its switch is on AND a test OTP went through (like the SMS OTP): a wrong setup can never lock people out.
const otpActive = (cfg) => !!(cfg && cfg.templates.otp.enabled && cfg.otpTestedAt > 0);

// Is this message allowed to go out to this person?  `profile` = their customers/{m} or drivers/{m} document (or null).
// DEFAULT YES (owner 2026-12-21: "set everyone to default WhatsApp opt-in directly ... I want everyone to opt in by default"; REPLACES the 2026-12-03 rule "only whatsappOptIn === true"):
// every person who has an account is messaged UNLESS they switched it off. "Switched off" = a stored `whatsappOptIn: false` (the box / profile switch writes it when someone UNTICKS it,
// with `whatsappOptOutAt`; the one-time prompt's NO did too) or a set `whatsappOptOutAt`. (Owner 2026-12-21, second round: "leave the ones who opted out manually" -- so a stored FALSE
// is respected, including the unticked sign-up default of 2026-12-03 .. 2026-12-21, which cannot be told from a manual untick; those people are messaged again once they tick the box.)
// A profile with NO WhatsApp field at all (everyone who signed up before the box existed) is messaged. A number with no profile at all (an Admin-booked customer) gets nothing.
// NOTE: this is a business decision the owner took against the advice given (WhatsApp Business policy and India's DPDP Act expect an opt-in the person gave): if Meta / AiSensy
// restrict the number, EVERY WhatsApp message stops, the login OTP included.
const waOptedOut = (p) => !!(p && (p.whatsappOptOutAt || p.whatsappOptIn === false));
function optInVerdict(kind, profile) {
  if (!NEEDS_OPT_IN[kind]) return { ok: true };
  if (profile && !waOptedOut(profile)) return { ok: true };
  return { ok: false, reason: "no_opt_in", detail: profile ? "This person switched WhatsApp messages off." : "No account for this number." };
}

// The HTTP request. ONE place to adapt if AiSensy wants other field names / a different button shape.
function buildRequest(cfg, apiKey, { kind, to, userName, params }) {
  const body = { apiKey, campaignName: cfg.templates[kind].campaignName, destination: `91${to}`, userName: cleanParam(userName, 40) || "Apna Transport", source: SOURCE, templateParams: params };
  if (kind === "otp") body.buttons = [{ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: params[0] }] }]; // the code again, for the copy-code button
  return { url: cfg.apiUrl, init: { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) } };
}

// Never let the key leak into a message shown to Admin or written to a log.
const redact = (text, apiKey) => { const s = String(text == null ? "" : text); return apiKey ? s.split(String(apiKey)).join("[key]") : s; };

// AiSensy can answer HTTP 200 and still have refused the message in the body -- that is a failure too. Tolerant of unknown shapes (the real bodies were not seen).
function judgeReply(httpStatus, bodyText, apiKey) {
  const text = redact(String(bodyText == null ? "" : bodyText).slice(0, 600), apiKey);
  if (httpStatus < 200 || httpStatus >= 300) return { ok: false, detail: `HTTP ${httpStatus}: ${text}` };
  let j = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  if (j && typeof j === "object") {
    const bad = (v) => v === false || /^(false|fail|failed|failure|error|rejected)$/i.test(String(v == null ? "" : v));
    if (bad(j.success) || bad(j.status) || bad(j.result) || j.error || j.errors) return { ok: false, detail: `AiSensy refused it: ${text}` };
  } else if (/(^|[^a-z])(error|fail|failed|invalid|rejected|unauthori[sz]ed|not found|not live)([^a-z]|$)/i.test(text)) return { ok: false, detail: `AiSensy said: ${text}` };
  return { ok: true, detail: text };
}

// Sends ONE message. `fetchImpl` is `fetch`. NEVER throws. -> { ok, reason?, detail }
//   reason: bad_number | unknown_kind | disabled | no_api_key | bad_params | gateway | network
// `ignoreSwitch` is for Admin's test button (a test must work BEFORE the switch is turned on). Opt-in and the daily limit are the caller's business (they need Firestore).
async function sendAiSensy({ cfg, apiKey, kind, to, userName, params, fetchImpl, ignoreSwitch = false, timeoutMs = SEND_TIMEOUT_MS }) {
  if (!KINDS.includes(kind)) return { ok: false, reason: "unknown_kind", detail: `Unknown message kind "${kind}".` };
  const mobile = cleanMobile(to);
  if (!isIndianMobile(mobile)) return { ok: false, reason: "bad_number", detail: "That is not a valid Indian mobile number." };
  if (!ignoreSwitch && !(cfg && cfg.templates[kind].enabled)) return { ok: false, reason: "disabled", detail: `The "${kind}" WhatsApp message is switched off.` };
  if (!apiKey) return { ok: false, reason: "no_api_key", detail: "The AiSensy API key is not set (Firebase secret AISENSY_API_KEY)." };
  const list = (Array.isArray(params) ? params : []).map((p) => cleanParam(p));
  if (list.length !== VAR_COUNT[kind] || list.some((p) => !p)) return { ok: false, reason: "bad_params", detail: `"${kind}" needs ${VAR_COUNT[kind]} non-empty value(s), got ${list.length}.` };
  const req = buildRequest(cfg, apiKey, { kind, to: mobile, userName, params: list });
  try {
    // A slow AiSensy must not keep the person waiting: after SEND_TIMEOUT_MS the send counts as failed (nothing is stored), so the app moves on to SMS / Firebase at once.
    const init = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? { ...req.init, signal: AbortSignal.timeout(timeoutMs) } : req.init;
    const res = await fetchImpl(req.url, init);
    const verdict = judgeReply(res.status, await res.text(), apiKey);
    return verdict.ok ? { ok: true, detail: verdict.detail } : { ok: false, reason: "gateway", detail: verdict.detail };
  } catch (e) {
    return { ok: false, reason: "network", detail: redact(`Could not reach AiSensy: ${e && e.message}`, apiKey) };
  }
}

// The daily counter: given what is stored for today (`doc`) -> may one more message of this kind go out? Pure; the caller does the read-modify-write in a transaction.
// -> { ok, doc } (doc = what to store) | { ok:false, doc } (doc = the same document with `skipped` raised).  OTP has its own limit.
function planDaily(doc, cfg, kind, now) {
  const d = { sent: 0, otp: 0, skipped: 0, ...(doc && typeof doc === "object" ? doc : {}) };
  const isOtp = kind === "otp";
  const used = isOtp ? Number(d.otp) || 0 : Number(d.sent) || 0;
  const limit = isOtp ? cfg.dailyOtpLimit : cfg.dailyLimit;
  if (used >= limit) return { ok: false, doc: { ...d, skipped: (Number(d.skipped) || 0) + 1, updatedAt: now } };
  return { ok: true, doc: { ...d, ...(isOtp ? { otp: used + 1 } : { sent: used + 1 }), updatedAt: now } };
}

module.exports = { KINDS, DEFAULT_CAMPAIGN, VAR_COUNT, CATEGORY, NEEDS_OPT_IN, DEFAULT_API_URL, DEFAULT_DAILY_LIMIT, DEFAULT_DAILY_OTP_LIMIT, SOURCE, SEND_TIMEOUT_MS, cleanMobile, isIndianMobile, dayKey, cleanParam, normalizeConfig, otpActive, waOptedOut, optInVerdict, buildRequest, redact, judgeReply, sendAiSensy, planDaily };
