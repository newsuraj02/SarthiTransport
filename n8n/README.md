# n8n for Apna Transport (owner 2026-12-22)

Four importable workflows + ONE read-only data function (`n8nFeed`, `functions/n8nFeed.js`).
**Status: built and tested against fake data only. Nothing here has been imported into a real n8n, deployed, or tried with a real Telegram / AiSensy account.**

## Bad news first

1. **"Everything that uses a third party" does NOT move into n8n.** OTP login, Maps / Places address suggestions, the load ring (FCM push), the KYC photo check (Gemini), the helper (Claude), spoken announcements (Text-to-Speech) all answer a person IN THE MOMENT inside the app. Putting n8n in the middle adds a delay and a second place to break. They stay in the app.
2. **What n8n does here is WATCH and NUDGE.** Workflow 1: a morning summary on your phone. Workflow 2: an alert when a third party or your sites stop working. Workflow 3: an alert when a load has no fare after 10 minutes. Workflow 4: a KYC reminder to drivers through AiSensy.
3. **It will not create bookings.** Nothing here changes why customers do not book. Use Admin -> Bookings -> Customer activity (furthest step per customer) for that.
4. **Personal data leaves Google.** Workflow 4 receives driver names + mobile numbers in n8n (on Hostinger). n8n keeps run history by default: set it to NOT save successful runs, or prune often. Your Privacy Policy does not mention n8n -- I did not edit legal text.
5. **A leaked feed token exposes up to 50 names + numbers per call (100 a day).** Treat it like a password (see "If the token leaks").
6. **WhatsApp marketing messages cost money.** The KYC template is Marketing category: about Rs 0.86-1.09 per message (sources disagree) + GST. The file sends at most 10 a day (about Rs 9-11 a day) and the feed refuses more than 100 a day over ALL campaigns. Your AiSensy credit (about Rs 525) is shared with the login OTP: if it runs out, WhatsApp OTP stops and logins fall back to SMS / Firebase.
7. **n8n runs OUTSIDE your safety net.** Invariants, the criteria lock and the morning / night scan cover the repo and Cloud Functions, not what someone edits in the n8n screen. The files in `n8n/workflows` are the source of truth: export your workflows every week and compare. Nothing detects drift automatically.
8. **UNTESTED, and I do not know:** that these files import cleanly into YOUR n8n version (node parameter names change between versions); that the Telegram node, the Header Auth and the Custom Auth credentials behave as written (Custom Auth must merge `apiKey` into the JSON body -- if AiSensy answers "invalid key", this is the first place to look); AiSensy's real reply for the KYC template; Hostinger's n8n price and run limits; whether "run once while testing" keeps the "already told" memory (it does NOT -- that memory only exists when the workflow is Active).

## How the pieces fit

```
Firebase data  --(only this one function, token-protected, read-only)-->  n8n  -->  Telegram (you)  /  AiSensy (drivers)
```

`n8nFeed` (asia-south1) answers `GET ?report=summary | thirdparty | waiting | segment` and `POST ?report=mark`. It decides **in tested code** who may be messaged: nobody who switched WhatsApp off (the app's own consent rule), nobody blocked or deleted, nobody already messaged under that campaign in the last 7 days, never more than 50 per call or 100 per India day. n8n needs **no Firebase key** and can write **one thing only**: the "already messaged" mark (`n8nSent`).

## Third-party map (what the repo really uses)

| Third party | Used for | In n8n? |
|---|---|---|
| Firebase (Firestore, Auth, Storage, Functions, FCM push) | everything | Read through the feed only. Watchdog uses the app's own hourly scan. |
| Google Maps / Places / Geocoding (`MAPS_KEY`) | maps, address suggestions | **Stays in app.** n8n cannot see its quota: set a **budget alert in Google Cloud Billing** (I have not checked your billing setup). |
| Google Input Tools | Hindi / Marathi address spelling | Stays in app. |
| Google Cloud Text-to-Speech | spoken announcements, helper voice | Stays in app. |
| Gemini (`GEMINI_API_KEY`) | KYC photo check | Stays in app. Check usage in Google AI Studio. |
| Anthropic Claude (`ANTHROPIC_API_KEY`) | helper (paused in the app), change-log "Resolve" | Stays in app. Set a spend limit in the Anthropic console. |
| AiSensy | login OTP, booking confirmed, new load | OTP / booking / new load **stay in the app** (Admin switches, daily limits). **Workflow 4** adds the KYC reminder. Watchdog reports today's counts and any skipped (limit) messages. **Credit balance is NOT watched** -- I do not know an AiSensy API for it; check the dashboard. |
| Airtel DLT SMS | SMS OTP / messages (parked until Airtel answers) | Stays in app. |
| GitHub (API + raw) | the scan checks latest commit vs live build | Seen through the scan. |
| Google Play, Meta SDK | force update, install ads | Nothing to automate here. |
| MSG91 | removed 2026-11-25 (inert secrets only) | none |
| Exotel | **not in the app** (searched code + history 2026-12-22) | none |
| Telegram | NEW: how n8n tells YOU things (free; AiSensy cannot message you outside 24 h without an approved template) | n8n only |

## Not built, on purpose

- **Meta ads -> sheet:** needs a Meta access token (they expire; Meta's rules not checked) and nobody has said which numbers matter.
- **Exotel calls:** no account / plan confirmed; call-type and DLT questions still open; not in the app.
- **Idle-customer WhatsApp:** no approved AiSensy template exists for it (a new one needs Meta approval, days).
- **New-load WhatsApp "backup":** the app already sends it from the ring list; a second sender would double messages.
- **OTP:** stays in the app.

## Setup, in order (who does what)

**You, on your PC (cmd):**
```
cd C:\Users\ASUS\SarthiTransport_new
git checkout claude/app-from-document-njzc58
git pull
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
firebase functions:secrets:set N8N_FEED_TOKEN
firebase deploy --only functions
```
The first `node` line prints a long random string: copy it, paste it when `secrets:set` asks for the value, and keep it for step 2 (do not paste it into chat). The deploy prints the URL of `n8nFeed`; it should be `https://asia-south1-sarthi-transport-74865.cloudfunctions.net/n8nFeed` -- if it differs, change the `url` in the HTTP nodes. No hosting or rules deploy is needed.

**You, in n8n (Hostinger):**
1. Credentials (Credentials -> Add):
   - **Apna Transport feed token** -- type *Header Auth*; Name `x-feed-token`; Value = the string from above.
   - **Apna Transport Telegram bot** -- type *Telegram API*; create a bot with @BotFather in Telegram, paste its token. Send your bot any message, then open `https://api.telegram.org/bot` + your token + `/getUpdates` in a browser; your chat id is the number after `"chat":{"id":`.
   - **AiSensy API key (Custom Auth)** -- type *Custom Auth*; JSON `{"body": {"apiKey": "YOUR_AISENSY_KEY"}}` (only needed for workflow 4).
2. Workflows -> Import from file: the four files in `n8n/workflows`. In every Telegram node replace `REPLACE_WITH_YOUR_TELEGRAM_CHAT_ID`; make sure each node shows the credential above.
3. Run **1, 2, 3 by hand** (Execute workflow). 1 must send you the summary; 2 sends nothing while all is fine; 3 sends nothing when no load waits. Then switch them to **Active**.
4. Workflow 4 ships with `MODE = "OFF"`. Test: open the "Mode (EDIT THIS)" box, set `MODE = "TEST"` and `TEST_NUMBER` = your own number, run by hand, check your phone gets the template. Only then set `MODE = "LIVE"` and Activate. Watch the first LIVE run's Telegram report.
5. Settings -> do not save successful execution data (point 4 above).

## If the token leaks / something goes wrong

- New token: `firebase functions:secrets:set N8N_FEED_TOKEN` (new value), `firebase deploy --only functions`, then update the n8n credential. The old token stops working at once.
- Stop everything: deactivate the workflows in n8n. Nothing in the app depends on them.
- A driver complains about a message: Admin cannot "unsend"; they can switch WhatsApp off in My Profile and the feed will skip them from the next run.

## Cost of the feed itself

`summary` and `segment` read every driver, customer and booking document once per call (once a day each here). `waiting` and `thirdparty` read only a few documents. I do not know your document counts; at a few thousand documents this is far below Firestore's free daily reads.
