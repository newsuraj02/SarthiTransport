// Which WhatsApp message goes out when (pure; scripts/serverTests/aisensy.cjs). Owner 2026-12-03. The decisions are the SAME as the SMS ones (functions/smsEvents.js) and are REUSED from it:
// which drivers are "new load" targets (the ring's `ringTargets`, read-only), when "booking confirmed" fires, the short place names. Two differences, both on purpose:
//   * the "already messaged" marker is its own field (`waSentTo`), so SMS and WhatsApp never block each other and smsEvents / the SMS trigger stay untouched;
//   * WhatsApp shows Devanagari fine, so names and places are NOT forced to Latin letters (the DLT {#alphanumeric#} limit does not exist here) -- only blanks get a plain default word.
const ev = require("./smsEvents");
const { cleanMobile, isIndianMobile } = require("./smsGateway");

const text = (v, fallback, max = 30) => ev.shortText(v, max) || fallback;

// "New load": the ring's targets that have not been messaged on WhatsApp for this booking yet. -> { targets: [mobile...] }
const newLoadTargets = (after) => ev.newLoadTargets({ ...(after || {}), smsSentTo: after && after.waSentTo });
const newLoadParams = (b) => [text(b && b.pickup, "the pickup point"), text(b && b.drop, "the drop point")];

// "Booking confirmed": to the CUSTOMER when the pickup OTP is made (= a driver accepted). `driver` = the driver document (null for a fleet vehicle). -> { to, params:[driver, vehicle], userName } | null
function bookingConfirmed(booking, otpDoc, driver) {
  const to = cleanMobile((otpDoc && otpDoc.customerMobile) || (booking && booking.customerMobile));
  if (!isIndianMobile(to) || !otpDoc || !otpDoc.otp) return null;
  const name = text((booking && (booking.fleetDriverName || booking.driverName)) || (driver && driver.name), "your driver", 20);
  const plate = text((booking && booking.fleetVehicleNumber) || (driver && driver.vehicleSpec && driver.vehicleSpec.vehicleNumber), "assigned", 15);
  return { to, params: [name, plate], userName: (booking && booking.customerName) || "Customer" };
}

// "KYC reminder": "Dear <name>, ...": the driver's own name.
const kycParams = (driver) => [text(driver && driver.name, "Driver", 20)];

module.exports = { newLoadTargets, newLoadParams, bookingConfirmed, kycParams };
