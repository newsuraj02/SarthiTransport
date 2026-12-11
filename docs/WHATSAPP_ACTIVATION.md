# WhatsApp through AiSensy — BUILT, NOT DEPLOYED, NEVER SENT (owner 2026-12-03)

> **2026-12-11 (owner): the KYC reminder (SMS and WhatsApp), Admin's bulk KYC buttons and the delivery ticks were REMOVED from the app and the functions (contract N81). Read every KYC-reminder line below as history; do not activate or re-register it.**


**To recall this: tell Claude "activate WhatsApp" (or "continue the AiSensy setup"). Claude must read THIS file first, then follow the standing rule in CLAUDE.md
("BRUTAL HONESTY + FULL CONSEQUENCES BEFORE ANY PLAN") before touching anything.** Branch: `claude/aisensy-whatsapp` (not merged into the dev branch, nothing deployed).

## 1. Where things stand
- Code finished, all repo checks pass, tested ONLY against a FAKE AiSensy and a fake Firestore (`scripts/serverTests/aisensy.cjs`). **No real message was ever sent. The AiSensy request format was
  taken from AiSensy's public pages through web search only — the docs sites were not reachable from the build machine, so the exact reply bodies and the copy-code button shape are UNVERIFIED.**
- Four API campaigns (owner says all Live, template name = campaign name): `otp_login_v3` (1 variable: the code; Authentication, copy-code button), `booking_confirmed_v2` (driver name, vehicle number),
  `driver_new_load_v2` (pickup, drop), `driver_kyc_reminder_v2` (driver name; Meta classed it Marketing).
- EVERYTHING IS OFF: each message has its own switch in Admin -> Settings -> More settings -> "WhatsApp (AiSensy)", default off. The OTP switch is also locked until a test OTP WhatsApp succeeded.
- The SMS code, the ring and GPS were not edited. Firebase Phone Auth is still the last fallback for the login OTP.

## 2. The bad news first
1. **Nobody who already has an account will receive booking-confirmed, new-load or KYC-reminder WhatsApp messages until they tick "I agree to receive WhatsApp messages" in My Profile.** That is deliberate
   (Meta's opt-in rule; the KYC reminder is Marketing class), but it means the very drivers you most want to remind (incomplete KYC, old accounts) get nothing at first. New sign-ups see the box
   (unticked). Admin's WhatsApp KYC button reports "N skipped: did not agree".
2. **A customer Admin booked for without an account never gets "booking confirmed"** (no profile, no consent).
3. **The login OTP by WhatsApp cannot tell whether the number is on WhatsApp.** AiSensy only answers "accepted". So: the FIRST OTP goes on WhatsApp; if the person taps Resend within 10 minutes it goes by
   SMS (if switched on) or Firebase Phone Auth. A person on a number without WhatsApp waits ~30 s for the resend button. The OTP screen text still says the code was "sent" (it does not say WhatsApp) — UNTESTED how that reads.
4. **Cost is real and I do not know the numbers.** Meta charges per delivered template message by category (Authentication / Utility / Marketing) and AiSensy has a plan fee plus any per-message charge. Find
   out both before switching anything on. New load = one message per ring target per booking (30 drivers x 100 bookings = 3,000 messages a day); the daily limit (default 200 / day for booking + new load + KYC together,
   300 / day for OTP) is the brake: once reached, further messages are SKIPPED (counted in Settings, "Today: n / limit"), they are not queued.
5. **Meta can re-classify a template.** If `booking_confirmed_v2` or `driver_new_load_v2` is turned into Marketing, the price rises and Meta's frequency caps may block messages. Nothing here detects that.
6. **No delivery / read receipts.** Admin sees "accepted by AiSensy" only. A WhatsApp that AiSensy accepted but Meta never delivered looks identical to a delivered one. The old SMS ticks are not touched.
7. **If AiSensy is down or the key is wrong, the messages silently stop** (Cloud Functions logs `[aisensy]` lines; the login OTP falls back at once, nothing else does).

## 3. What I could not verify (UNTESTED — expect the first test to need a fix)
- The real success / error reply of `https://backend.aisensy.com/campaign/t1/api/v2` (the code treats HTTP non-2xx, `success:false/"false"`, `status:failed`, `error`, `errors`, or error words in plain text as a failure).
- That the copy-code OTP template wants `buttons: [{type:"button", sub_type:"url", index:"0", parameters:[{type:"text", text:<code>}]}]` (taken from AiSensy's Postman example for an Authentication template).
  If the test OTP fails or arrives without the copy button, send Claude the reply shown under the test button and the cURL AiSensy shows on the campaign page; the shape lives in ONE place (`buildRequest` in `functions/aisensy.js`).
- The exact variable order of each campaign (the code sends: OTP [code]; booking [driver name, vehicle number]; new load [pickup, drop]; KYC [driver name]). Open each campaign in AiSensy and check {{1}}, {{2}}.
- That `userName` / `source` are accepted as sent, how Devanagari names look inside the templates, and real phones (no real device saw anything).

## 4. Activation procedure (in this order)
| # | Step | Who | What can go wrong |
|---|---|---|---|
| 1 | In AiSensy open each of the four API campaigns: status Live, the template approved, note the variables. Copy the API key (Manage -> API Key / Developer). | owner | Wrong campaign name / not Live = "Campaign not found" style errors. |
| 2 | `firebase functions:secrets:set AISENSY_API_KEY` (paste the key when asked; never in chat). | owner | A functions deploy WITHOUT this secret set fails or asks for it. |
| 3 | Merge / check out the branch, `npm run build`, then `firebase deploy --only functions` (answer N to any "delete functions you do not recognise" prompt; the four inert MSG91 secrets must stay), THEN `firebase deploy --only hosting`, THEN `firebase deploy --only firestore:rules` (rules last). | owner | Hosting before functions: the Admin card cannot test. Rules before the others are harmless here. |
| 4 | Admin -> Settings -> More settings -> WhatsApp (AiSensy): check the campaign names, set the daily limits you can afford, type your own number, press **Send test WhatsApp** on each of the four (save first: tests use the last SAVED settings). | owner (+ Claude if a reply looks wrong) | The first test of each is the real verification of this whole feature. |
| 5 | Only after the test OTP arrived (and shows the copy-code button) the OTP switch unlocks: tick it, Save, log in on a second phone. Watch that a resend arrives by SMS / Firebase. | owner | If WhatsApp ever fails, people still get SMS / Firebase. |
| 6 | Switch the other messages on ONE at a time (booking confirmed first), watch `Today: n / limit` and the AiSensy dashboard for a day each. | owner | Cost climbs fast with New load. |
| 7 | Ask drivers / customers to tick the box in My Profile (Admin can announce it in Notify). Nothing is sent to anyone who has not. | owner | Without this the three non-OTP messages reach almost nobody. |

## 5. What it does once active
- OTP: first request by WhatsApp, resend / failure / limit / switch off -> SMS (if on) -> Firebase. The code is checked by the existing `verifySmsOtp` / `otpSignIn` (nothing about the check changed).
- Booking confirmed: to the customer when a driver accepts (driver name + vehicle number; never the pickup OTP). Needs the customer's opt-in.
- New load: to every driver the ring chose (`ringTargets`, read only), each once per booking; needs the driver's opt-in; the ring itself is unchanged.
- KYC reminder: Admin -> Drivers -> KYC -> Incomplete -> "WhatsApp reminder" (opted-in drivers only, "already messaged today" is remembered per device like the SMS button).

## 6. Limits, rollback
- Limits: `dailyLimit` (booking + new load + KYC) and `dailyOtpLimit`, per India day, in Admin; over the limit = skipped + counted, never an error; the next day starts at zero.
- Switch off: untick the message in Admin and Save (or remove the key secret). OTP then goes straight to SMS / Firebase.
- Sent messages cannot be recalled.

## 7. Pointers
Contracts N76, N77 (`docs/SYSTEM_CONTRACTS.md`), CLAUDE.md "WHATSAPP THROUGH AISENSY", invariants "WHATSAPP (AISENSY) MESSAGES ..." and "WHATSAPP OPT-IN ...";
code `functions/aisensy.js`, `aisensyEvents.js`, `aisensyFunctions.js`, `scripts/serverTests/aisensy.cjs`, `src/AdminAiSensySettings.jsx`, `src/WhatsappOptIn.jsx`, `src/phoneOtp.js`.
