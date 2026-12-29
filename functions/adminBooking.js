// ADMIN SENDS A BIDDING REQUEST FOR A CUSTOMER (owner 2026-11-12, reworked 2026-12-16 and 2026-12-29).
// Admin phones a customer who has no app and sends the request to ONE driver / ONE transporter vehicle (functions/index.js adminRingDriver); he sends a fare, Admin picks it.
// No fare is calculated anywhere (the hidden formula was deleted 2026-12-29): the request carries only the vehicle tier (weight ladder) and the category.
// This file holds only the pure decisions (validation, who may be sent a request, the document shape) so they can be tested without Firebase.

const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function cleanMobile(v) {
  const s = String(v == null ? "" : v).replace(/\D/g, "");
  return s.length === 10 ? s : "";
}

// "YYYY-MM-DD HH:MM" (what the app's Advance bookings carry) or nothing.
function validScheduledFor(v) {
  if (v == null || v === "") return { ok: true, value: null };
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(v)) return { ok: false };
  const d = new Date(v.replace(" ", "T") + ":00");
  return Number.isNaN(d.getTime()) ? { ok: false } : { ok: true, value: v };
}

// -> { ok: true, v } | { ok: false, reason, message }
function validateAdminBookingInput(data) {
  const d = data || {};
  const customerMobile = cleanMobile(d.customerMobile);
  if (!customerMobile) return { ok: false, reason: "customer_mobile", message: "A 10-digit customer mobile number is required." };
  const fleetVehicleId = text(d.fleetVehicleId, 120) || null;
  const driverMobile = cleanMobile(d.driverMobile);
  if (!fleetVehicleId && !driverMobile) return { ok: false, reason: "driver_mobile", message: "Choose the driver who agreed on the call." };
  if (driverMobile && driverMobile === customerMobile) return { ok: false, reason: "same_number", message: "The customer and the driver cannot be the same number." };
  const customerName = text(d.customerName, 60);
  if (customerName.length < 2 || /^[\d\s]+$/.test(customerName)) return { ok: false, reason: "customer_name", message: "Enter the customer's name (letters only)." };
  const pickup = text(d.pickup, 300), drop = text(d.drop, 300);
  if (!pickup || !drop) return { ok: false, reason: "places", message: "Pickup and Drop are both required." };
  if (![d.pickupLat, d.pickupLng, d.dropLat, d.dropLng].every(isNum)) return { ok: false, reason: "coords", message: "Pick the Pickup and Drop from the suggestions so their places are known." };
  if (!isNum(d.tierMaxKg) || d.tierMaxKg <= 0) return { ok: false, reason: "category", message: "Choose the vehicle category." };
  if (!isNum(d.listCategoryKg) || d.listCategoryKg <= 0) return { ok: false, reason: "category", message: "Choose the vehicle category." };
  if (!isNum(d.distance) || d.distance < 0) return { ok: false, reason: "distance", message: "The distance is missing." };
  const sched = validScheduledFor(d.scheduledFor);
  if (!sched.ok) return { ok: false, reason: "schedule", message: "The Advance date is not valid." };
  // ROUND TRIP is only a flag now (owner 2026-12-29: no fare is calculated anywhere; the estimate range doubles the distance for a round trip).
  const returnTrip = d.returnTrip === true;
  return {
    ok: true,
    v: {
      customerMobile, customerName, driverMobile, fleetVehicleId, pickup, drop,
      pickupLat: d.pickupLat, pickupLng: d.pickupLng, dropLat: d.dropLat, dropLng: d.dropLng,
      pickupPlaceId: text(d.pickupPlaceId, 200) || null, dropPlaceId: text(d.dropPlaceId, 200) || null,
      placeLang: ["en", "hi", "mr"].includes(d.placeLang) ? d.placeLang : "en",
      tierMaxKg: d.tierMaxKg,
      listCategory: isNum(d.listCategory) ? d.listCategory : null, listCategoryKg: d.listCategoryKg,
      distance: d.distance, scheduledFor: sched.value,
      returnTrip,
    },
  };
}

// The driver must be someone Admin can really put a trip on: Approved, not blocked, has a vehicle, not a transporter (a transporter's trip needs a vehicle picked
// from his fleet -- that stays in his own app), and not already on a trip that clashes. `conflict` = whether the driver's own running trips clash with this one
// (the caller works that out with the same availability rule the ring uses). Returns a reason code or null.
function driverBlockReason(driver, conflict) {
  if (!driver) return "driver_not_found";
  if (driver.kyc !== "Approved") return "driver_not_approved";
  if (driver.blacklisted) return "driver_blocked";
  if (driver.fleetOwner) return "driver_is_transporter";
  if (!driver.vehicleSpec || !(Number(driver.vehicleSpec.capacityKg) > 0)) return "driver_no_vehicle";
  if (conflict) return "driver_busy";
  return null;
}

// A transporter's vehicle (owner 2026-11-12): the vehicle must be Approved + active with a capacity and driver details, its OWNER must be an Approved, unblocked transporter,
// and the VEHICLE (not the owner -- he may have several) must not be on a clashing trip. Returns a reason code or null.
function fleetBlockReason(vehicle, priv, owner, conflict) {
  if (!vehicle) return "vehicle_not_found";
  if (vehicle.kyc !== "Approved") return "vehicle_not_approved";
  if (vehicle.active === false) return "vehicle_inactive";
  if (!(Number(vehicle.capacityKg) > 0)) return "driver_no_vehicle";
  if (!priv || !String(priv.driverName || "").trim()) return "vehicle_no_driver_details";
  if (!owner) return "driver_not_found";
  if (owner.kyc !== "Approved") return "driver_not_approved";
  if (owner.blacklisted) return "driver_blocked";
  if (!owner.fleetOwner) return "owner_not_transporter";
  if (conflict) return "driver_busy";
  return null;
}

// AGREED FARE: an Admin-sent request starts with NO fare (`fare: null`, `fareFlow: "agree"`); no price is calculated anywhere (the hidden formula was deleted 2026-12-29), the server stamps the estimate range.
const fareFields = () => ({ fare: null, fareFlow: "agree" });

// ADMIN RINGS ONE DRIVER (owner 2026-11-27: "a Ring button ... which rings that particular driver"). Not a booking assigned by Admin: an OPEN request (AwaitingDriver) in the
// shape the customer's own request has, that only ONE driver's phone is rung for; the driver accepts it himself (his Accept = the ordinary one). `pendingDriverName` carries a
// placeholder ONLY while the document is created, so the new-load broadcast trigger (which skips a booking with a pendingDriverName) rings nobody else; the callable clears it
// right away. `adminRing` makes the escalation job leave it alone (no wider rounds), `adminRingMobile` says who was rung.
const ADMIN_RING_PLACEHOLDER = "admin-ring";
// BIDDING IS THE ONLY FORMAT (owner 2026-12-16: "ordinary driver follows the same bidding format only"): a ringed request is ALWAYS a bidding load (`bidding: true`, no fare, `bidCount: 0`). `ring` = { mobile, vehicleId } says WHO is rung: an ordinary driver's own mobile, or a transporter's OWNER mobile plus the ONE vehicle Admin picked
// (`adminRingFleetVehicleId`). Only that person may bid (planSubmitBid, with that vehicle), nobody else sees the request in his list, and Admin -- or the customer, if he has the app --
// picks the bid (adminAcceptBid / acceptBid); the picked bid writes the agreed fare.
function buildAdminRingDoc(v, stamp, ring = null) {
  const who = ring || { mobile: v.driverMobile, vehicleId: null };
  return {
    pickup: v.pickup, drop: v.drop, vehicle: null,
    tierMaxKg: v.tierMaxKg,
    ...(v.listCategory != null ? { listCategory: v.listCategory } : {}),
    listCategoryKg: v.listCategoryKg,
    weight: v.listCategoryKg, weightIsCapacity: true,
    distance: v.distance, status: "AwaitingDriver", bids: [], ...fareFields(),
    pendingDriverName: ADMIN_RING_PLACEHOLDER, pendingDriverMobile: null, pendingBidId: null,
    hours: 0, extraHourRate: 0, acceptedAt: stamp, createdAt: stamp,
    declinedBy: [],
    driverName: null, progress: 0,
    scheduledFor: v.scheduledFor || null,
    returnTrip: !!v.returnTrip,
    customerMobile: v.customerMobile, customerName: v.customerName,
    pickupLat: v.pickupLat, pickupLng: v.pickupLng, dropLat: v.dropLat, dropLng: v.dropLng,
    pickupPlaceId: v.pickupPlaceId, dropPlaceId: v.dropPlaceId, placeLang: v.placeLang,
    driverLocation: null,
    adminBooked: true, paymentBy: "customer", adminBookedAt: stamp,
    adminRing: true, adminRingMobile: who.mobile,
    bidding: true, bidCount: 0,
    ...(who.vehicleId ? { adminRingFleetVehicleId: who.vehicleId } : {}),
  };
}

module.exports = { buildAdminRingDoc, ADMIN_RING_PLACEHOLDER, validateAdminBookingInput, driverBlockReason, fleetBlockReason, cleanMobile };
