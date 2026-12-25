# APPLIED 2026-12-25 -- corrected wording for the Terms and the Privacy Policy (owner: "Apply legal draft")

**Status: APPLIED to `public/terms.html`, `meta-pages/terms.html` (identical), `public/privacy.html` (EN + HI), `public/delete-data.html` and `meta-pages/delete-data.html` (identical); dates now "December 2026". NOT deployed yet (needs `firebase deploy --only hosting`, and the website build for the website copies). The text below is what was proposed; the retention sentence was applied in its HONEST form (rides kept, the booking record can still carry the name and mobile number; the draft's "name removed" promise was NOT used because it is not true). Still open for the owner: the driver wallet "Minimum 500" note vs "no commission", and a lawyer's read.** Original header: These are legal documents; the owner decides, and should have a lawyer or at least a careful second reader look at them before they go live. I am not a lawyer and this is not legal advice.

## Why this exists
The review of "why customers are not booking" (2026-12-25) pointed out, correctly, that the Terms and the Privacy Policy describe a different product from the website, the Play listing and the app:

| What the app / website / Play say today | What the Terms / Privacy say today |
|---|---|
| No price before booking; drivers send their own fare; the customer picks one (or the best is booked after 2 minutes) | Terms 3: "Fares are shown before you book. The fare you see on the vehicle list is the fare for that booking" |
| Free for customers and drivers, no commission | Terms 4: "A platform commission may apply and is handled through the in-app wallet"; Privacy: "commission deducted", "calculate and collect the platform's commission" |
| Sign-in is number + OTP | Terms 2: "keep your PIN private" |
| An unmatched request is closed after 1 hour; **no ride is ever deleted** (owner 2026-12-24) | Privacy "Delete your data": "Completed trip records ... retained for up to 1 year after deletion" -- the app now keeps every ride, including unfinished and expired ones, with no deletion date |

A customer or driver who reads the Terms sees the opposite of the website. That is a trust problem and also a legal one (a document that contradicts the real service is easy to challenge).

## Proposed replacements

### Terms, section 2 (Accounts)
Replace: "...and keep your PIN private."
With: "...and keep your phone and the one-time passwords (OTP) sent to it private."

### Terms, section 3 (Customers), first bullet
Replace: "Fares are shown before you book. The fare you see on the vehicle list is the fare for that booking; waiting or halting charges, if any, are shown separately on the final bill."
With: "Apna Transport does not set the fare. After you send a request, nearby drivers send their own fares and you choose one. If you do not choose within 2 minutes of the first fare, the app books the best available fare for you. The fare is agreed between you and the driver and is paid to the driver directly. Any waiting or halting charge must be agreed with the driver."

(Note: "best available fare" is the app's real rule -- cheapest among drivers within about 30 minutes, else the nearest. Say so if you want that stated exactly.)

### Terms, section 4 (Drivers), commission bullet
Replace: "A platform commission may apply and is handled through the in-app wallet."
With: "Apna Transport does not charge a commission on the trip fare. The fare is agreed with the customer and paid to you directly." 
**Owner decision needed first:** the driver app still shows a wallet with a "Minimum 500 balance required" note (`settings/main.minWallet`). Either remove / explain that note in the app, or keep a sentence here that explains the wallet. Do not publish "no commission" next to a wallet requirement that a driver can read as a deposit.

### Terms, new bullet in section 1 or 5 (what Apna Transport is)
Add: "Apna Transport is a platform that connects customers and independent drivers. We are not a transporter or carrier and do not carry the goods ourselves; the transport is a contract between the customer and the driver."
(The website already says this -- "mediator, not a carrier / not liable" -- so this only makes the Terms agree with it.)

### Privacy Policy, "Wallet and transaction records"
Replace: "commission deducted, bonus credited, wallet recharge requests, and withdrawal requests."
With the version that is true on the day it is published. If there is no commission: "bonus credited, wallet recharge requests and withdrawal requests, where the wallet is used."

### Privacy Policy, "How we use your data"
Remove: "To calculate and collect the platform's commission, and to process wallet recharges/withdrawals." (or reduce it to "to process wallet recharges / withdrawals, where the wallet is used").

### Privacy Policy, "Delete your account and data" -- retention sentence
Replace: "Completed trip records (pickup/drop, fare, dates) are retained for up to 1 year after deletion for accounting, tax, and dispute-resolution purposes..."
With wording that matches what the system does since 2026-12-24: "Trip records (pickup, drop, fare, dates and status, including requests that were cancelled or expired) are kept after your account is deleted, with your name and contact details removed where the law allows, for accounting, tax and dispute-resolution purposes."
**Owner decision needed:** the system keeps rides with no end date. A fixed retention period (e.g. 1 year, then anonymise) would be a different feature (a scheduled job); until it exists, do not promise one. Also check whether "your name and contact details removed" is true: today a deleted account's rides keep the customer name / mobile written on the booking (N126), so either build that anonymising step or do not say it.

## Also found while reading (not part of the contradiction, but wrong or stale)
* Terms 2: "One phone number can hold one customer account and one driver account." Since 2026-11-12 a number holds ONE role only (numbers that already had both keep working).
* Terms 4: "Keep your location and notifications on while you are on duty so loads can reach you." Still true; fine.
* The Terms are dated Nov 2026; update the date when changed.

## How to publish once approved
1. Edit `public/terms.html` and `public/privacy.html`, and keep `meta-pages/terms.html` identical to `public/terms.html` (an invariant fails otherwise).
2. `npm run criteria:accept -- "why"` (the files are fingerprinted), then `npm run build` and `npm run verify:invariants`.
3. `firebase deploy --only hosting` (the app site; Play Console and Meta point at these addresses, so no store change is needed unless the link changes).
4. The website copies them unchanged at build time (`node website/build.mjs`, then `firebase deploy --only hosting --config firebase.website.json`).
