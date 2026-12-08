// Owner 2026-12-08: "I want the list of users" -- Admin -> Settings -> More settings -> "Export user list" downloads ONE CSV (one row per phone number) of every
// customer / driver / transporter with the details a WhatsApp (AiSensy) flow needs. Pure: the Admin app passes in the rows it already has plus the app's REAL rules
// (driverKycBucket, getDriverKycMissing, isLikelyUninstalled), so the statuses always match the Admin lists.
// NEVER exported: photos / document links, registration numbers, money, locations, PINs, OTPs, tokens. NO WhatsApp opt-in column (consent comes from WhatsApp only).

export const CONTACT_COLUMNS = [
  "name", "phone", "role", "language", "signup_date", "last_active_date", "install_status",
  "kyc_status", "kyc_bucket", "kyc_missing", "duty", "vehicle_capacity_kg", "blocked",
  "trips_total", "trips_completed", "trips_cancelled", "last_trip_date", "ever_booked",
];

const ms = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : v && typeof v.seconds === "number" ? v.seconds * 1000 : typeof v === "number" && Number.isFinite(v) ? v : 0);
const day = (v) => { const t = ms(v); if (!t) return ""; return new Date(t + 5.5 * 3600e3).toISOString().slice(0, 10); }; // India date
const phone91 = (m) => { const d = String(m == null ? "" : m).replace(/\D/g, ""); return d.length >= 10 ? `91${d.slice(-10)}` : ""; };
const cell = (v) => { const s = String(v == null ? "" : v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const kycStatusOf = (d) => (d.fleetOwner ? (d.fleetSetupDone ? "Fleet set up" : "Fleet not set up") : d.kyc === "Approved" || d.kyc === "Rejected" || d.kyc === "Pending" ? d.kyc : (d.vehicleSpec ? "Pending" : "Not submitted"));

// rules = { driverKycBucket, getDriverKycMissing, isLikelyUninstalled }
export function buildContactRows({ drivers = [], customers = [], bookings = [] }, rules) {
  const byPhone = new Map();
  const upsert = (p) => { if (!byPhone.has(p)) byPhone.set(p, {}); return byPhone.get(p); };

  for (const d of drivers) {
    const p = phone91(d.mobile || d.id); if (!p) continue;
    const cap = Number(d.vehicleSpec && d.vehicleSpec.capacityKg) || 0;
    Object.assign(upsert(p), {
      name: d.name || "", phone: p, role: d.fleetOwner ? "transporter" : "driver", language: d.lang || d.language || d.preferredLang || "",
      signup_date: day(d.createdAt), last_active_date: day(d.lastActiveAt || (d.lastKnownLocation && d.lastKnownLocation.updatedAt) || d.fcmTokenSavedAt),
      install_status: d.blacklisted ? "blocked" : rules.isLikelyUninstalled(d) ? "inactive_14d" : "installed",
      kyc_status: kycStatusOf(d), kyc_bucket: rules.driverKycBucket(d), kyc_missing: rules.getDriverKycMissing(d).join("|"),
      duty: d.online ? "on" : "off", vehicle_capacity_kg: cap || "", blocked: d.blacklisted ? "yes" : "no",
    });
  }

  const trips = new Map();
  for (const b of bookings) {
    const p = phone91(b.customerMobile); if (!p) continue;
    const t = trips.get(p) || { total: 0, completed: 0, cancelled: 0, last: 0 };
    t.total += 1; if (b.status === "Completed") t.completed += 1; if (b.status === "Cancelled") t.cancelled += 1;
    t.last = Math.max(t.last, ms(b.createdAt) || ms(b.completedAt) || ms(b.acceptedAt)); trips.set(p, t);
  }
  for (const c of customers) {
    const p = phone91(c.mobile || c.id); if (!p) continue;
    const row = upsert(p); const had = !!row.role; const t = trips.get(p) || { total: 0, completed: 0, cancelled: 0, last: 0 };
    Object.assign(row, {
      name: row.name || c.name || "", phone: p, role: had ? `${row.role}+customer` : "customer",
      language: row.language || c.lang || c.language || c.preferredLang || "", signup_date: row.signup_date || day(c.createdAt),
      last_active_date: row.last_active_date || day(c.lastActiveAt),
      install_status: row.install_status || (c.blacklisted ? "blocked" : "installed"), blocked: row.blocked === "yes" || c.blacklisted ? "yes" : "no",
      trips_total: t.total, trips_completed: t.completed, trips_cancelled: t.cancelled, last_trip_date: day(t.last), ever_booked: t.total > 0 ? "yes" : "no",
    });
  }
  return [...byPhone.values()].sort((a, b) => (a.role < b.role ? -1 : a.role > b.role ? 1 : String(a.name).localeCompare(String(b.name))));
}

// BOM first so Excel shows Hindi / Marathi names correctly.
export const contactsToCsv = (rows) => "﻿" + [CONTACT_COLUMNS.join(","), ...rows.map((r) => CONTACT_COLUMNS.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
