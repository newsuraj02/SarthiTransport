# AiSensy contact export (owner 2026-12-08)

One CSV with every customer, driver and transporter, to import into AiSensy (Contacts -> Import) so flows can be built by each person's status.
**The file holds personal data. Upload it to AiSensy only, never commit or share it, and delete your copy afterwards.**

## How to get it (no deploy needed)
On your PC, in the project folder, with a Firebase service-account key (the same one used for `driverSupplyReport.js`; keep it out of the repo):
```
cd scripts
npm install
node exportContactsForAiSensy.js C:\path\to\serviceAccountKey.json
```
It writes `aisensy-contacts-YYYY-MM-DD.csv` in the current folder (`--out name.csv` to choose a name). It is READ-ONLY: it writes nothing to Firebase.
The KYC and install rules are the REAL functions read from `src/App.jsx`, so the statuses always match the Admin lists. Re-run it whenever you want fresh data (a CSV is a snapshot).

## Columns
| Column | Meaning |
|---|---|
| `name` | The person's name as saved |
| `phone` | 91XXXXXXXXXX (AiSensy's format) |
| `role` | `customer`, `driver`, `transporter` (fleet owner) or `driver+customer` / `transporter+customer` (a number that holds both) |
| `language` | App language if the profile has one (can be empty) |
| `signup_date`, `last_active_date` | India dates, YYYY-MM-DD |
| `install_status` | `installed`, `inactive_14d` (no sign of life for 14 days = probably uninstalled), `blocked` |
| `kyc_status` | Driver: `Approved`, `Pending`, `Rejected`, `Not submitted`; transporter: `Fleet set up` / `Fleet not set up`; customer: empty |
| `kyc_bucket` | The Admin KYC list: `complete`, `pending` (everything uploaded, waiting for Admin), `incomplete` (missing something or rejected) |
| `kyc_missing` | What is missing, separated by `|`: `photo`, `dl` (licence), `vehicleName`, `vehicleNumber`, `capacityKg`, `fleetVehicle` |
| `duty` | Driver duty switch: `on` / `off` |
| `vehicle_capacity_kg` | The driver's vehicle weight |
| `vehicle_category_limit_kg` | The customer-list category the vehicle belongs to (500 / 700 / 1000 / 1200 / 1700 / 2000 / 2500 / 4000 / 7500 / 10000 / 20000 / 25000 / 32000, `above_32000`) |
| `blocked` | `yes` / `no` |
| `trips_total`, `trips_completed`, `trips_cancelled`, `last_trip_date`, `ever_booked` | Customers only (counted from the bookings) |

## NOT in the file, on purpose
Photos, licence and other document images or links, vehicle registration numbers, wallet / bonus / withdrawal money, locations, PINs, OTPs, push tokens.
There is **no WhatsApp opt-in column**: consent is collected on WhatsApp / in AiSensy, not in the app (owner 2026-12-08).

## Flows this makes possible (examples)
* Drivers with `kyc_bucket = incomplete` and `kyc_missing` containing `dl` -> "upload your licence".
* `kyc_bucket = pending` for a few days -> reassure the driver Admin is checking.
* `kyc_bucket = complete`, `duty = off`, `install_status = installed` -> "switch duty on to get loads".
* `install_status = inactive_14d` -> a win-back message.
* Customers with `ever_booked = no` and an old `signup_date` -> "book your first trip".

## Importing into AiSensy (UNTESTED -- AiSensy's import screen could not be opened from here)
1. AiSensy -> Contacts -> Import (CSV). Map `phone` to the phone field and `name` to the name field.
2. Map the other columns as **custom attributes** (create the attribute names first if AiSensy asks). Tags can be created from `role`.
3. Test with 10 rows first. Check: the phone format is accepted, Hindi / Marathi names look right, and how many attributes / contacts your plan allows.
4. **Importing a number does NOT make it opted in.** Only message people who have opted in on WhatsApp; use AiSensy's opt-in handling for that.

## Keeping it clean
* A person who asks to delete their data (the privacy page promises 7 days) must also be deleted in AiSensy.
* The export is a one-off snapshot. Statuses change daily; re-export before each campaign.
