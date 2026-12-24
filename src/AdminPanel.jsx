// Admin-only screens, split into their own module (and lazy-loaded from
// App.jsx via React.lazy) so a customer or driver never downloads any of
// this -- 16 screens, ~2,800 lines, previously bundled into the single
// shared App.jsx chunk regardless of role. Nothing here changed logic-
// wise; this is a straight move, verified with a scope analysis (espree +
// eslint-scope) that every free identifier referenced below is covered by
// one of the imports here.
import React, { useState, useEffect, useRef } from "react";
import { useAppBadge, badgeTotal } from "./appBadge.js";
import { RATE_TOOLS_ACTIVE } from "./rateTools.js";
import CountPill from "./CountPill.jsx";
import {
  Activity, AlertTriangle, BarChart3, Bell, Calculator, CalendarCheck, Camera, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Clock,
  ClipboardList, Download, Eye, EyeOff, Fuel, History, LayoutDashboard, MapPin, MapPinned,
  MessageCircle, Phone, Plus, Settings2, Truck, UserCircle2, Users,
  Wallet, XCircle,
} from "lucide-react";
import { GoogleMap, MarkerF, PolylineF } from "@react-google-maps/api";
import { useGoogleMaps } from "./googleMapsContext.jsx";
import { AdminFleetVehicles } from "./FleetOwner.jsx";
import { groupTransporters } from "./transporters.js";
import { onAuthStateChanged, signInWithEmailAndPassword } from "firebase/auth";
import { BOOKING_GROUP_KEYS, groupLiveBookings } from "./bookingGroups";
import AdminBookForCustomer from "./AdminBookForCustomer.jsx";
import AdminPickupOtp, { needsAdminPickupOtp } from "./AdminPickupOtp.jsx";
import { useBackHandler } from "./backButton.js";
import AdminSmsSettings from "./AdminSmsSettings.jsx";
import AdminAiSensySettings from "./AdminAiSensySettings.jsx";
import SettingsDropdown from "./SettingsDropdown.jsx";
import SearchableList, { ListSearchBox, noMatchText } from "./AdminSearchableList.jsx";
import { needsListSearch, filterByQuery, matchesQuery, personSearchText, bookingSearchText } from "./adminListSearch.js";
import AdminCustomerFlow from "./AdminCustomerFlow.jsx";
import AdminHelperLog from "./AdminHelperLog.jsx";
import AdminSwitchRole from "./AdminSwitchRole.jsx";
import { logAdminCall, CallChip } from "./adminCallLog.jsx";
import { buildContactRows, contactsToCsv } from "./contactsExport.js";
import { adminFirebaseAuth, sendAdminNotification, resolveChangeLogEntry, createCsvDownloadLink, runHealthCheckNow } from "./firebaseClient";
import { createDoc, removeDoc, removeDocFields, subscribeDoc } from "./firestoreStore";
import {
  C, DEFAULT_EXPENSE_CATEGORIES, DIESEL_BASELINE_PRICE_PER_LITRE, DIESEL_MILEAGE_BY_TIER_MAX_KG, EN_LABELS, FARE_TIER_MAX_KG_UNCAPPED, MR_LABELS,
  NEARBY_MAP_DEFAULT_CENTER, useDrivingRoute, PLAY_STORE_URL, calculateFare,
  describeAdminRateSaveError,
  syncRouteDistance, formatTripKm, fareKmText, formatKgLabel, bookingCategoryText, vehicleCategoryText, customerListCategoryOptions, vehicleTypeKeyForName, findExactAdminRoute, findFareTier, fmt, genId, geocodeAddress,
  suggestPerTonRate, tonRouteTotal, clampTonsToCapacity, routeFixedRate, categoryLoadCapacityKg,
  getRouteScaleRatio, getAdminRouteOverride, buildRouteFareTable, categoryRouteFare, customerCategoriesForTier, customerListCategoryName, customerListCategoryLabel, customerListCategoryCount, categoryTopTier, gpsStatus, marketAdjustFactor, clampMarketAdjustPct, MARKET_ADJUST_MIN_PCT, MARKET_ADJUST_MAX_PCT, MARKET_ADJUST_STEP_PCT, greetingWord, haversineKm, installedDrivers, zoneFor,
  isFutureAdvance, isLikelyUninstalled, localDateKey, getDriverKycMissing,
  monoFont, normalizeRouteText, pad2, partitionDriversByInstallStatus, partitionDriversByInstallAndKyc, kycProblemText, isDriverKycComplete, driverKycBucket, driverDutyBucket,
  sanitizeForDocId, usePersistedState, uploadPhoto, KycDocThumb,
  LocationField, PhotoPicker, RouteLine, ReturnTripTag, SafeImage, StatTile,
} from "./App.jsx";
import VehicleModelPicker from "./VehicleModelPicker.jsx";
import { resolveVehicleChoice, savedVehicleChoice, keepSavedVehicle } from "./vehicleModels.js";

// ADMIN'S DRIVER EDIT FORMS USE THE SAME VEHICLE PICKER AS THE DRIVER KYC FORM (owner 2026-11-10: "make this consistent throughout the Admin and Driver, in every form where category is
// entered"): company -> model (weight from the sheet), or "my model is not listed" + a weight category, or "keep the current vehicle" (only offered while the saved weight is sane).
// No free vehicle-type dropdown and no typed weight. adminVehiclePatch turns the pick into what is saved (null = nothing valid picked yet; { keep: true } = leave type + weight as they are).
function adminVehicleDraft(d, vehicleTypes) {
  const t = (vehicleTypes || []).find((v) => v.key === d.vehicleSpec?.type);
  const savedName = t ? (t.labelEn || t.label) : (d.vehicleSpec?.type || "");
  const savedKg = Number(d.vehicleSpec?.capacityKg) || 0;
  const def = savedVehicleChoice({ name: savedName, kg: savedKg }, customerListCategoryOptions("en")); // the saved vehicle is PRE-SELECTED in the list (owner 2026-12-09: no "Keep my current vehicle" row)
  return { savedName, savedKg, vehicleChoice: def.choice, vehicleCategory: def.categoryIndex };
}
function adminPickedVehicle(draft) {
  const saved = { name: draft.savedName, kg: draft.savedKg };
  return resolveVehicleChoice(draft.vehicleChoice || "", { categoryOptions: customerListCategoryOptions("en"), categoryIndex: draft.vehicleCategory, saved }) || (!draft.vehicleChoice ? keepSavedVehicle(saved) : null);
}
function adminVehiclePatch(draft, vehicleTypes, addVehicleType) {
  const picked = adminPickedVehicle(draft);
  if (!picked) return null;
  if (!draft.vehicleChoice || draft.vehicleChoice === "saved") return { keep: true }; // nothing picked and the saved vehicle is sane = leave type + weight as they are
  return { type: vehicleTypeKeyForName(picked.name, picked.kg, vehicleTypes, addVehicleType), capacityKg: picked.kg, vehicleCompany: picked.company || null, vehicleModel: picked.model || null };
}
function AdminVehiclePick({ draft, setDraft, lang }) {
  return (
    <VehicleModelPicker lang={lang} choice={draft.vehicleChoice} setChoice={(v) => setDraft((p) => ({ ...p, vehicleChoice: v }))} categoryIndex={draft.vehicleCategory} setCategoryIndex={(i) => setDraft((p) => ({ ...p, vehicleCategory: i }))}
      categoryOptions={customerListCategoryOptions(lang)} saved={{ name: draft.savedName, kg: draft.savedKg }} resolved={adminPickedVehicle(draft)}
      inputCls="w-full rounded-lg px-2.5 py-2 text-sm outline-none" inputStyle={{ background: C.paper, border: `1px solid ${C.line}`, color: C.ink }}
      labelColor={C.inkSoft} requiredColor={C.safety} okColor={C.success} />
  );
}

// Owner rule (2026-10-13): every vehicle's current status shows directly
// on the live map -- colour of the truck + a legend with counts.
const VEHICLE_STATUS_STALE_MS = 5 * 60 * 1000;
const VEHICLE_STATUS = {
  trip: { color: "#E8590C", hi: "ट्रिप पर", en: "On trip", mr: "ट्रिपवर" },
  free: { color: "#1B873F", hi: "खाली (ड्यूटी पर)", en: "Free (on duty)", mr: "मोकळी (ड्युटीवर)" },
  stale: { color: "#C62828", hi: "ड्यूटी पर, GPS बंद", en: "On duty, no GPS", mr: "ड्युटीवर, GPS बंद" },
  off: { color: "#9AA3B0", hi: "ड्यूटी बंद", en: "Off duty", mr: "ड्युटी बंद" },
};
function vehicleStatusOf(d, bookings, now) {
  const onTrip = (bookings || []).some((b) => b.status === "Ongoing" && (b.driverMobile && d.mobile ? b.driverMobile === d.mobile : (!!d.name && b.driverName === d.name)));
  if (onTrip) return "trip";
  if (!d.online) return "off";
  const age = now - (d.lastKnownLocation?.updatedAt || 0);
  return age > VEHICLE_STATUS_STALE_MS ? "stale" : "free";
}
function statusTruckIcon(color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 34 34">` +
    `<g transform="translate(6,11)" stroke="#fff" stroke-width="1.2" paint-order="stroke">` +
    `<rect x="0" y="0" width="14" height="8" rx="1.2" fill="${color}"/>` +
    `<path d="M14 2h5.5L22 6v2H14z" fill="${color}"/>` +
    `<circle cx="4.5" cy="9" r="2.1" fill="${color}"/>` +
    `<circle cx="17.5" cy="9" r="2.1" fill="${color}"/>` +
    `</g></svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new window.google.maps.Size(34, 34),
    anchor: new window.google.maps.Point(17, 17),
  };
}

// Owner 2026-11-03 (handwritten note): a booked vehicle that has not reached the customer yet shows the ROAD it is taking
// to the pickup point (blue dot). Read-only; uses the app's shared driving-route hook.
function AdminTripRoad({ driver, booking, mapsOk, mapsKey }) {
  const from = driver.lastKnownLocation && { lat: driver.lastKnownLocation.lat, lng: driver.lastKnownLocation.lng };
  const to = booking.pickupLat != null && booking.pickupLng != null ? { lat: Number(booking.pickupLat), lng: Number(booking.pickupLng) } : null;
  const road = useDrivingRoute(from, to, mapsOk, mapsKey);
  if (!to) return null;
  return (
    <>
      {road.path && <PolylineF path={road.path} options={{ strokeColor: "#0052CC", strokeOpacity: 0.85, strokeWeight: 4, clickable: false }} />}
      <MarkerF position={to} title={booking.pickup || ""} icon={{ path: window.google.maps.SymbolPath.CIRCLE, scale: 7, fillColor: "#0052CC", fillOpacity: 1, strokeColor: "#fff", strokeWeight: 2 }} />
    </>
  );
}

// TRIP ROUTES + DETAILS ON THE LIVE MAP (owner 2026-11-04: "show the route for the trip and tapping it will show the details of the ride").
// Added as NEW pieces beside AdminLiveMap; the frozen GPS / marker code inside AdminLiveMap is not edited -- AdminLiveMap only mounts these.
// Every running trip (Ongoing, not a future advance) is drawn pickup -> drop along the road (dashed grey-blue until loading starts, solid orange
// once the trip is under way), with a green P and a red D; tapping the route, either marker or the truck opens the ride card below the map.
const TRIP_ROUTE_CACHE = new Map(); // "lat,lng|lat,lng" -> path (one Directions call per route per session)
const MAX_TRIP_ROUTES_ON_MAP = 25;
function tripsOnMap(bookings) {
  return (bookings || []).filter((b) => b.status === "Ongoing" && [b.pickupLat, b.pickupLng, b.dropLat, b.dropLng].every((v) => v != null && Number.isFinite(Number(v))) && (!b.scheduledFor || b.loadingStartedAt)).slice(0, MAX_TRIP_ROUTES_ON_MAP);
}
function useTripRoute(from, to, isLoaded) {
  const key = from && to ? `${from.lat},${from.lng}|${to.lat},${to.lng}` : null;
  const [path, setPath] = useState(() => (key && TRIP_ROUTE_CACHE.get(key)) || null);
  useEffect(() => {
    if (!key || !isLoaded || !window.google?.maps) return undefined;
    if (TRIP_ROUTE_CACHE.has(key)) { setPath(TRIP_ROUTE_CACHE.get(key)); return undefined; }
    let cancelled = false;
    new window.google.maps.DirectionsService().route({ origin: from, destination: to, travelMode: window.google.maps.TravelMode.DRIVING }, (result, status) => {
      if (cancelled) return;
      if (status === "OK" && result?.routes?.[0]) { const pts = result.routes[0].overview_path.map((q) => ({ lat: q.lat(), lng: q.lng() })); TRIP_ROUTE_CACHE.set(key, pts); setPath(pts); }
    });
    return () => { cancelled = true; };
  }, [key, isLoaded]); // eslint-disable-line react-hooks/exhaustive-deps
  return path;
}
function tripPhase(b) { return b.returnStartedAt ? "returning" : b.loadingStartedAt ? "running" : "toPickup"; }
function AdminTripRouteLine({ booking, driver, selected, onSelect, mapsOk }) {
  const from = { lat: Number(booking.pickupLat), lng: Number(booking.pickupLng) };
  const to = { lat: Number(booking.dropLat), lng: Number(booking.dropLng) };
  const road = useTripRoute(from, to, mapsOk);
  const path = road || [from, to]; // straight line until (or if never) the road route arrives
  const started = !!booking.loadingStartedAt;
  const pin = (fill, text) => ({ icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: selected ? 11 : 9, fillColor: fill, fillOpacity: 1, strokeColor: "#FFFFFF", strokeWeight: 2 }, label: { text, color: "#FFFFFF", fontSize: "10px", fontWeight: "800" } });
  const pos = driver?.lastKnownLocation && driver.lastKnownLocation.lat != null ? { lat: driver.lastKnownLocation.lat, lng: driver.lastKnownLocation.lng } : null;
  return (
    <>
      <PolylineF path={path} onClick={() => onSelect(booking.id)} options={{ strokeColor: started ? "#E8590C" : "#7C8DB5", strokeOpacity: started ? 0.9 : 0.8, strokeWeight: selected ? 7 : 4, zIndex: selected ? 5 : 2, clickable: true }} />
      <PolylineF path={path} onClick={() => onSelect(booking.id)} options={{ strokeColor: "#000000", strokeOpacity: 0.01, strokeWeight: 22, zIndex: 1, clickable: true }} />
      <MarkerF position={from} onClick={() => onSelect(booking.id)} title={booking.pickup || ""} {...pin("#1B873F", "P")} zIndex={selected ? 9 : 4} />
      <MarkerF position={to} onClick={() => onSelect(booking.id)} title={booking.drop || ""} {...pin("#C62828", "D")} zIndex={selected ? 9 : 4} />
      {pos && <MarkerF position={pos} onClick={() => onSelect(booking.id)} zIndex={20} icon={{ path: window.google.maps.SymbolPath.CIRCLE, scale: 20, fillColor: "#000000", fillOpacity: 0.01, strokeOpacity: 0 }} />}
    </>
  );
}
// Fleet owners (owner 2026-11-08): the owner's own record has no vehicle number, so lists show the fleet instead.
function fleetTag(b) { return b && b.fleetBooking && b.fleetVehicleNumber ? ` · 🚛 ${b.fleetVehicleNumber}` : ""; }
function driverPlateText(d, lang) {
  if (d?.fleetOwner) {
    const n = Number(d.fleetVehicleCount) || 0;
    return `🚛 ${lang === "en" ? "Fleet" : lang === "mr" ? "फ्लीट" : "फ्लीट"} · ${n} ${lang === "en" ? (n === 1 ? "vehicle" : "vehicles") : lang === "mr" ? "गाड्या" : "गाड़ियाँ"}`;
  }
  return d?.vehicleSpec?.vehicleNumber || "—";
}
function AdminTripDetailCard({ booking, driver, lang, onClose }) {
  const T = (en, hi, mr) => (lang === "en" ? en : lang === "mr" ? mr : hi);
  const phase = tripPhase(booking);
  const phaseLabel = phase === "returning" ? T("Returning to pickup", "पिकअप पर वापस आ रहे हैं", "पिकअपकडे परत येत आहे") : phase === "running" ? T("Trip in progress", "ट्रिप चल रही है", "ट्रिप सुरू आहे") : T("Heading to pickup", "पिकअप की ओर जा रहे हैं", "पिकअपकडे जात आहे");
  const loc = driver?.lastKnownLocation && driver.lastKnownLocation.lat != null ? driver.lastKnownLocation : null;
  const target = phase === "toPickup" ? { lat: Number(booking.pickupLat), lng: Number(booking.pickupLng) } : phase === "returning" ? { lat: Number(booking.pickupLat), lng: Number(booking.pickupLng) } : { lat: Number(booking.dropLat), lng: Number(booking.dropLng) };
  const toGoKm = loc ? haversineKm(loc.lat, loc.lng, target.lat, target.lng) : null;
  const row = (label, value) => (value ? <div className="text-[11px] mb-0.5" style={{ color: C.inkSoft }}><b style={{ color: C.ink }}>{label}:</b> {value}</div> : null);
  const spec = driver?.vehicleSpec || {};
  const accepted = booking.acceptedAt?.toDate ? booking.acceptedAt.toDate() : null;
  return (
    <div data-trip-card className="absolute left-2 right-2 bottom-2 rounded-xl p-3 shadow-md max-h-[55%] overflow-y-auto" style={{ background: C.paper, border: `1.5px solid ${C.line}`, zIndex: 30 }}>
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div className="min-w-0">
          <div className="text-xs font-extrabold" style={{ color: C.ink }}>{T("Ride", "राइड", "राइड")} #{booking.id} {booking.returnTrip && <ReturnTripTag lang={lang} />}</div>
          <div className="text-[11px] font-bold" style={{ color: phase === "toPickup" ? "#7C8DB5" : "#E8590C" }}>● {phaseLabel}{toGoKm != null ? ` · ${toGoKm < 10 ? toGoKm.toFixed(1) : Math.round(toGoKm)} ${T("km to go (straight line)", "किमी बाकी (सीधी दूरी)", "किमी बाकी (सरळ अंतर)")}` : ""}</div>
        </div>
        <button type="button" data-trip-card-close onClick={onClose} className="shrink-0 text-[11px] font-bold px-2 py-1 rounded-lg" style={{ background: "#E5EAF2", color: C.ink }}>{T("Close", "बंद करें", "बंद करा")}</button>
      </div>
      {row(T("Pickup", "पिकअप", "पिकअप"), booking.pickup)}
      {row(T("Drop", "ड्रॉप", "ड्रॉप"), booking.drop)}
      {booking.fleetBooking && row(T("Fleet trip - owner", "फ्लीट ट्रिप - ओनर", "फ्लीट ट्रिप - ओनर"), [booking.ownerName, booking.driverMobile].filter(Boolean).join(" · "))}
      {row(T("Driver", "ड्राइवर", "ड्रायव्हर"), [booking.driverName, booking.fleetBooking ? booking.fleetDriverMobile : booking.driverMobile].filter(Boolean).join(" · "))}
      {row(T("Vehicle", "गाड़ी", "गाडी"), booking.fleetBooking ? booking.fleetVehicleNumber : [spec.vehicleName, spec.vehicleNumber, spec.capacityKg ? vehicleCategoryText(spec.capacityKg, lang) : ""].filter(Boolean).join(" · "))}
      {row(T("Customer", "ग्राहक", "ग्राहक"), [booking.customerName, booking.customerMobile].filter(Boolean).join(" · "))}
      {row(T("Category", "श्रेणी", "श्रेणी"), bookingCategoryText(booking, lang))}
      {row(T("Distance", "दूरी", "अंतर"), booking.distance ? formatTripKm(booking.distance, lang) : "")}
      {row(T("Fare", "भाड़ा", "भाडे"), booking.fare ? `${fmt(booking.fare)}${booking.returnTrip && booking.oneWayFare != null && booking.returnFare != null ? ` (${fmt(booking.oneWayFare)} + ${T("return", "वापसी", "परतीचे")} ${fmt(booking.returnFare)})` : ""}` : "")}
      {row(T("Accepted", "स्वीकार किया", "स्वीकारले"), accepted ? accepted.toLocaleString(lang === "en" ? "en-IN" : lang === "mr" ? "mr-IN" : "hi-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "")}
      {row(T("Scheduled for", "निर्धारित", "ठरलेले"), booking.scheduledFor)}
      <div className="flex gap-2 mt-2">
        {(booking.fleetBooking ? booking.fleetDriverMobile : booking.driverMobile) && <a href={`tel:+91${booking.fleetBooking ? booking.fleetDriverMobile : booking.driverMobile}`} className="flex-1 text-center text-[11px] font-bold py-2 rounded-lg text-white" style={{ background: C.metallicGreen }}>📞 {T("Call driver", "ड्राइवर को कॉल", "ड्रायव्हरला कॉल")}</a>}
        {booking.fleetBooking && booking.driverMobile && <a href={`tel:+91${booking.driverMobile}`} className="flex-1 text-center text-[11px] font-bold py-2 rounded-lg text-white" style={{ background: C.orange || C.navy }}>📞 {T("Call owner", "ओनर को कॉल", "ओनरला कॉल")}</a>}
        {booking.customerMobile && <a href={`tel:+91${booking.customerMobile}`} className="flex-1 text-center text-[11px] font-bold py-2 rounded-lg text-white" style={{ background: C.navy }}>📞 {T("Call customer", "ग्राहक को कॉल", "ग्राहकाला कॉल")}</a>}
      </div>
    </div>
  );
}

let adminLiveMapView = null; // the Admin's own zoom / centre on the Live Map, kept for this session (see AdminLiveMap)

function AdminLiveMap({ drivers, bookings = [], lang = "hi" }) {
  const { isLoaded, hasKey } = useGoogleMaps();
  const [mapInstance, setMapInstance] = useState(null);
  const [selectedTripId, setSelectedTripId] = useState(null); // trip routes + ride card (owner 2026-11-04)
  const installed = installedDrivers(drivers);
  const located = installed.filter((d) => d.lastKnownLocation?.lat != null && d.lastKnownLocation?.lng != null);
  const neverLocated = installed.filter((d) => d.lastKnownLocation?.lat == null || d.lastKnownLocation?.lng == null);
  const online = located.filter((d) => d.online);
  const offline = located.filter((d) => !d.online);
  const center = online[0]?.lastKnownLocation || offline[0]?.lastKnownLocation || NEARBY_MAP_DEFAULT_CENTER;

  // Owner 2026-11-18 ("In Admin Live map, Map zoom in/out stays constant, dont readjust"): the map is framed ONCE (the first time it has vehicles to show), never again --
  // a GPS update, a vehicle going on / off duty or a re-render no longer moves or zooms it. The view the Admin leaves it in is remembered (`adminLiveMapView`) so reopening
  // the screen keeps it too; the zoom +/- buttons and dragging work as before.
  const framedRef = useRef(false);
  useEffect(() => {
    if (!mapInstance || !window.google?.maps || framedRef.current) return;
    if (adminLiveMapView) { mapInstance.setCenter(adminLiveMapView.center); mapInstance.setZoom(adminLiveMapView.zoom); framedRef.current = true; return; }
    if (located.length === 0) return;
    const bounds = new window.google.maps.LatLngBounds();
    located.forEach((d) => bounds.extend({ lat: d.lastKnownLocation.lat, lng: d.lastKnownLocation.lng }));
    mapInstance.fitBounds(bounds, 48);
    framedRef.current = true;
  }, [mapInstance, located.length]);
  useEffect(() => {
    if (!mapInstance || !window.google?.maps) return undefined;
    const l = mapInstance.addListener("idle", () => {
      if (!framedRef.current) return; // ignore the idle that follows the very first framing
      const c = mapInstance.getCenter(); const z = mapInstance.getZoom();
      if (c && z != null) adminLiveMapView = { center: { lat: c.lat(), lng: c.lng() }, zoom: z };
    });
    return () => l.remove();
  }, [mapInstance]);

  const mapTrips = tripsOnMap(bookings);
  const selectedTrip = mapTrips.find((b) => b.id === selectedTripId) || null;
  const tripDriverOf = (b) => installed.find((d) => (b.driverMobile && d.mobile ? d.mobile === b.driverMobile : !!d.name && d.name === b.driverName)) || null;
  const staleMinutes = (d) => Math.round((Date.now() - (d.lastKnownLocation?.updatedAt || 0)) / 60000);
  const statusNow = Date.now();
  const statusOf = (d) => vehicleStatusOf(d, bookings, statusNow);
  const statusLabel = (k) => VEHICLE_STATUS[k][lang === "en" ? "en" : lang === "mr" ? "mr" : "hi"];
  const markerTitle = (d) => `${d.name || d.mobile} · ${statusLabel(statusOf(d))} · ${staleMinutes(d)}${lang === "en" ? "m ago" : " मिनट पहले"}`;
  const statusCounts = located.reduce((acc, d) => { const k = statusOf(d); acc[k] = (acc[k] || 0) + 1; return acc; }, {});
  const statusLegend = (
    <div data-map-legend className="rounded-lg px-2.5 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5" style={{ background: "#FFFFFF", border: "1px solid #ddd" }}>
      {["trip", "free", "stale", "off"].map((k) => (
        <span key={k} className="text-[10px] font-bold flex items-center gap-1" style={{ color: "#222" }}>
          <span style={{ width: 9, height: 9, borderRadius: 9, background: VEHICLE_STATUS[k].color, display: "inline-block" }} />
          {statusLabel(k)}: {statusCounts[k] || 0}
        </span>
      ))}
      {/* Open loads: how many alerted phones confirmed the ring
          (functions/index.js ringAck). Red when none have. */}
      {(bookings || []).filter((b) => b.status === "AwaitingDriver" && (b.alertedDriverMobiles || []).length).slice(0, 4).map((b) => {
        const sent = b.alertedDriverMobiles.length;
        const got = b.ringDeliveredCount || 0;
        return (
          <span key={b.id} className="text-[10px] font-bold mt-0.5" style={{ color: got ? "#1B873F" : "#C62828" }}>
            🔔 {(b.pickup || "").split(",")[0].slice(0, 14)}: {got}/{sent} {lang === "en" ? "rang" : "फ़ोन बजे"}
          </span>
        );
      })}
    </div>
  );

  // Shared by both render branches below so the two never drift apart
  // again the way the tile/map mismatch did before. neverLocated is
  // called out separately since those drivers have no pin on this map at
  // all -- there's nothing to plot without a coordinate.
  const mapSummaryLabel =
    `${online.length} ${lang === "en" ? "online" : "ऑनलाइन"}` +
    (offline.length > 0 ? ` · ${offline.length} ${lang === "en" ? "offline" : "ऑफलाइन"}` : "") +
    (neverLocated.length > 0 ? ` · ${neverLocated.length} ${lang === "en" ? "no location yet" : "अभी तक लोकेशन नहीं"}` : "");

  // Owner 2026-11-18 ("the indicators must be above the map not inside the map box"): the vehicle counts, the "N online" summary and the trip-route hint sit in a block
  // ABOVE the map (`data-map-indicators`), in normal flow, so nothing is drawn over the map itself (only the map's own zoom buttons / the selected-trip card are).
  const indicators = (
    <div data-map-indicators className="mb-2 space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full" style={{ background: C.navy, color: "#fff" }}>{mapSummaryLabel}</span>
        {mapTrips.length > 0 && !selectedTrip && (
          <span data-trip-hint className="text-[11px] font-bold px-2.5 py-1 rounded-full" style={{ background: "#FFFFFF", border: "1px solid #ddd", color: "#222" }}>
            🛣 {mapTrips.length} {lang === "en" ? "trip route(s) — tap a route for details" : lang === "mr" ? "ट्रिप मार्ग — तपशीलासाठी मार्गावर टॅप करा" : "ट्रिप रूट — विवरण के लिए रूट पर टैप करें"}
          </span>
        )}
      </div>
      {statusLegend}
    </div>
  );

  if (!hasKey || !isLoaded) {
    const scale = 900;
    const toXY = (lat, lng) => ({ x: 50 + (lng - center.lng) * scale, y: 50 - (lat - center.lat) * scale });
    return (
      <div>
      {indicators}
      <div className="relative overflow-hidden rounded-lg" style={{ height: "60vh", background: "#E5E5E5" }}>
        <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
          {Array.from({ length: 8 }).map((_, i) => <line key={"h" + i} x1="0" y1={i * 14} x2="100" y2={i * 14} stroke="#D8D8D8" strokeWidth="0.4" />)}
          {Array.from({ length: 8 }).map((_, i) => <line key={"v" + i} x1={i * 14} y1="0" x2={i * 14} y2="100" stroke="#D8D8D8" strokeWidth="0.4" />)}
          {located.map((d) => {
            const p = toXY(d.lastKnownLocation.lat, d.lastKnownLocation.lng);
            if (p.x < 2 || p.x > 98 || p.y < 2 || p.y > 98) return null;
            return <circle key={d.mobile || d.id} cx={p.x} cy={p.y} r="2.2" fill={VEHICLE_STATUS[statusOf(d)].color} stroke="#fff" strokeWidth="0.6"><title>{markerTitle(d)}</title></circle>;
          })}
        </svg>
      </div>
      </div>
    );
  }

  return (
    <div>
    {indicators}
    <div className="relative rounded-lg overflow-hidden" style={{ height: "60vh" }}>
      <GoogleMap
        mapContainerStyle={{ width: "100%", height: "100%" }}
        onLoad={setMapInstance}
        options={{ streetViewControl: false, mapTypeControl: false, fullscreenControl: false, zoomControl: true, clickableIcons: false }}
      >
        {located.map((d) => (
          <MarkerF key={d.mobile || d.id} position={{ lat: d.lastKnownLocation.lat, lng: d.lastKnownLocation.lng }} icon={statusTruckIcon(VEHICLE_STATUS[statusOf(d)].color)} title={markerTitle(d)} />
        ))}
        {located.map((d) => {
          const bk = statusOf(d) === "trip" ? (bookings || []).find((b) => b.status === "Ongoing" && !b.loadingStartedAt && (b.driverMobile && d.mobile ? b.driverMobile === d.mobile : (!!d.name && b.driverName === d.name))) : null;
          return bk ? <AdminTripRoad key={"road-" + (d.mobile || d.id)} driver={d} booking={bk} mapsOk={isLoaded} mapsKey={hasKey} /> : null;
        })}
        {mapTrips.map((b) => (
          <AdminTripRouteLine key={"trip-" + b.id} booking={b} driver={tripDriverOf(b)} selected={selectedTripId === b.id} onSelect={setSelectedTripId} mapsOk={isLoaded} />
        ))}
      </GoogleMap>
      {selectedTrip && <AdminTripDetailCard booking={selectedTrip} driver={tripDriverOf(selectedTrip)} lang={lang} onClose={() => setSelectedTripId(null)} />}
    </div>
    </div>
  );
}

export function AdminLogin({ onVerified, lang, onBack }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const inputCls = "w-full rounded-lg px-3 py-3 text-sm outline-none";
  const inputStyle = { background: C.paper, border: `1px solid ${C.line}`, color: C.ink };

  // A real, persisted Firebase Auth session (not a locally-stored flag) —
  // refreshing the page or reopening the app skips straight past this form
  // if already signed in, same as Customer/Driver already do.
  useEffect(() => {
    if (!adminFirebaseAuth) { setChecking(false); return; }
    const unsub = onAuthStateChanged(adminFirebaseAuth, (user) => {
      setChecking(false);
      // false here (a silently-restored session, not a password just typed
      // THIS visit) is what makes AdminPinLock actually show on a fresh
      // app open — see the root component's adminUnlocked state.
      if (user) onVerified(false);
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async () => {
    if (!adminFirebaseAuth || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await signInWithEmailAndPassword(adminFirebaseAuth, email.trim(), password);
      onVerified(true);
    } catch (e) {
      console.error(e);
      // Firebase folds "no such user" and "wrong password" into the same
      // generic invalid-credential code (to avoid leaking which one it
      // was) — but operation-not-allowed / configuration errors are
      // distinct and mean something needs fixing in Firebase Console
      // rather than the typed-in credentials, so surface those separately.
      if (e?.code === "auth/operation-not-allowed") {
        setError(lang === "en" ? "Email/Password sign-in isn't enabled yet in Firebase Console (Authentication → Sign-in method)." : lang === "mr" ? "Firebase Console मध्ये Email/Password साइन-इन अजून चालू नाही (Authentication → Sign-in method)." : "Firebase Console में Email/Password साइन-इन अभी चालू नहीं है (Authentication → Sign-in method)।");
      } else if (e?.code === "auth/too-many-requests") {
        setError(lang === "en" ? "Too many attempts — please wait a while before trying again." : lang === "mr" ? "खूप जास्त प्रयत्न — कृपया थोड्या वेळाने पुन्हा प्रयत्न करा." : "बहुत ज़्यादा कोशिशें — कृपया थोड़ी देर बाद फिर कोशिश करें।");
      } else if (e?.code === "auth/network-request-failed") {
        setError(lang === "en" ? "Network error — check your internet connection." : lang === "mr" ? "नेटवर्क त्रुटी — तुमचे इंटरनेट कनेक्शन तपासा." : "नेटवर्क त्रुटि — अपना इंटरनेट कनेक्शन जांचें।");
      } else if (e?.code === "auth/invalid-email") {
        setError(lang === "en" ? "That doesn't look like a valid email address." : lang === "mr" ? "हा वैध ईमेल पत्ता वाटत नाही." : "यह एक मान्य ईमेल पता नहीं लगता।");
      } else {
        setError(
          (lang === "en" ? "Incorrect email or password" : lang === "mr" ? "ईमेल किंवा पासवर्ड चुकीचा आहे" : "ईमेल या पासवर्ड गलत है")
          + (e?.code ? ` (${e.code})` : "")
        );
      }
    }
    setSubmitting(false);
  };

  if (checking) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-xs" style={{ color: C.inkSoft }}>{lang === "en" ? "Checking your session..." : lang === "mr" ? "तुमचे सेशन तपासले जात आहे..." : "आपका सेशन जांचा जा रहा है..."}</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center px-8 py-10 relative">
      {onBack && (
        <button onClick={onBack} className="absolute top-4 left-4 flex items-center gap-1 p-3 rounded-full shadow-sm" style={{ background: C.marigold, color: "#000000", border: `1.5px solid ${C.marigoldDeep}` }}>
          <ChevronLeft size={18} strokeWidth={3} />
        </button>
      )}
      <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={{ background: C.navy }}>
        <LayoutDashboard size={26} color="#FFFFFF" />
      </div>
      <h2 className="text-lg font-bold mb-1" style={{ color: C.ink }}>{lang === "en" ? "Admin Login" : lang === "mr" ? "अ‍ॅडमिन लॉगिन" : "एडमिन लॉगिन"}</h2>
      <p className="text-xs text-center mb-6" style={{ color: C.inkSoft }}>{lang === "en" ? "Authorized personnel only" : lang === "mr" ? "फक्त अधिकृत व्यक्तींनीच पुढे जावे" : "सिर्फ अधिकृत व्यक्ति ही आगे बढ़ें"}</p>

      <div className="w-full space-y-3">
        <input className={inputCls} style={inputStyle} placeholder={lang === "en" ? "Admin email / ID" : lang === "mr" ? "अ‍ॅडमिन ईमेल / आयडी" : "एडमिन ईमेल / आईडी"} value={email}
          onChange={(e) => { setEmail(e.target.value); setError(""); }} />
        <div className="relative">
          <input type={showPassword ? "text" : "password"} className={inputCls} style={{ ...inputStyle, paddingRight: 40 }} placeholder={lang === "en" ? "Password" : lang === "mr" ? "पासवर्ड" : "पासवर्ड"} value={password}
            onChange={(e) => { setPassword(e.target.value); setError(""); }} />
          <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute top-1/2 -translate-y-1/2 right-3" style={{ color: C.inkSoft }}
            aria-label={lang === "en" ? (showPassword ? "Hide password" : "Show password") : lang === "mr" ? (showPassword ? "पासवर्ड लपवा" : "पासवर्ड दाखवा") : (showPassword ? "पासवर्ड छुपाएं" : "पासवर्ड दिखाएं")}>
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        {error && (
          <div className="text-[11px] text-center font-semibold" style={{ color: C.safety }}>
            {error}
          </div>
        )}
        <button onClick={submit} disabled={!email.trim() || !password.trim() || submitting} className="w-full rounded-lg py-4 font-bold text-base"
          style={{ background: email.trim() && password.trim() && !submitting ? C.marigold : "#E5EAF2", color: email.trim() && password.trim() && !submitting ? "#000000" : "#9AA3B0" }}>
          {submitting ? (lang === "en" ? "Logging in..." : lang === "mr" ? "लॉगिन होत आहे..." : "लॉगिन हो रहा है...") : (lang === "en" ? "Login" : lang === "mr" ? "लॉगिन करा" : "लॉगिन करें")}
        </button>
      </div>
    </div>
  );
}

export function AdminPinLock({ adminPin, setAdminPin, lang, onUnlocked, onUseFallback }) {
  const [step, setStep] = useState(adminPin ? "enter" : "setup"); // setup | confirm | enter
  const [value, setValue] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [error, setError] = useState("");

  const onChange = (raw) => {
    const digits = raw.replace(/\D/g, "").slice(0, 4);
    setError("");
    setValue(digits);
    if (digits.length !== 4) return;

    if (step === "setup") {
      setFirstPin(digits);
      setValue("");
      setStep("confirm");
    } else if (step === "confirm") {
      if (digits !== firstPin) {
        setError(lang === "en" ? "PINs don't match — start again." : lang === "mr" ? "PIN जुळत नाहीत — पुन्हा सुरू करा." : "PIN मेल नहीं खाते — फिर से शुरू करें।");
        setValue(""); setFirstPin(""); setStep("setup");
        return;
      }
      setAdminPin(digits);
      onUnlocked();
    } else {
      if (digits === adminPin) { onUnlocked(); return; }
      setError(lang === "en" ? "Wrong PIN." : lang === "mr" ? "चुकीचा PIN." : "गलत PIN।");
      setValue("");
    }
  };

  const heading = step === "setup"
    ? (lang === "en" ? "Set up an Admin PIN" : lang === "mr" ? "अ‍ॅडमिन PIN सेट करा" : "एडमिन PIN सेट करें")
    : step === "confirm"
    ? (lang === "en" ? "Confirm your PIN" : lang === "mr" ? "तुमचा PIN कन्फर्म करा" : "अपना PIN कन्फर्म करें")
    : (lang === "en" ? "Admin Locked" : lang === "mr" ? "अ‍ॅडमिन लॉक्ड" : "एडमिन लॉक्ड");
  const subtext = step === "setup"
    ? (lang === "en" ? "Choose a 4-digit PIN to quickly unlock the Admin app next time — this stays on this device only." : lang === "mr" ? "पुढच्या वेळी अ‍ॅडमिन अ‍ॅप पटकन अनलॉक करण्यासाठी 4-अंकी PIN निवडा — हे फक्त या डिव्हाइसवर राहील." : "अगली बार एडमिन ऐप जल्दी अनलॉक करने के लिए 4 अंकों का PIN चुनें — यह सिर्फ इस डिवाइस पर रहेगा।")
    : step === "confirm"
    ? (lang === "en" ? "Enter the same PIN again." : lang === "mr" ? "तोच PIN पुन्हा टाका." : "वही PIN फिर से डालें।")
    : (lang === "en" ? "Enter your PIN to continue." : lang === "mr" ? "पुढे जाण्यासाठी तुमचा PIN टाका." : "जारी रखने के लिए अपना PIN डालें।");

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-8 py-10 text-center">
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4" style={{ background: C.navy }}>
        <LayoutDashboard size={26} color="#FFFFFF" />
      </div>
      <h2 className="text-lg font-bold mb-1" style={{ color: C.ink }}>{heading}</h2>
      <p className="text-xs mb-6" style={{ color: C.inkSoft }}>{subtext}</p>

      <div className="w-full space-y-3">
        <input key={step} type="password" inputMode="numeric" autoFocus value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg py-4 text-center text-2xl font-black outline-none"
          style={{ background: C.bg, border: `1.5px solid ${C.line}`, color: C.ink, letterSpacing: 10, fontFamily: monoFont }}
          placeholder="••••" />
        {error && <div className="text-[11px] font-semibold" style={{ color: C.safety }}>{error}</div>}
        {step === "enter" && (
          <button onClick={onUseFallback} className="w-full rounded-lg py-4 font-bold text-base" style={{ background: C.paper, border: `1.5px solid ${C.line}`, color: C.inkSoft }}>
            {lang === "en" ? "Forgot PIN? Use password instead" : lang === "mr" ? "PIN विसरलात? त्याऐवजी पासवर्ड वापरा" : "PIN भूल गए? इसके बजाय पासवर्ड इस्तेमाल करें"}
          </button>
        )}
      </div>
    </div>
  );
}

// MORNING / EVENING SCAN TILE (owner 2026-11-03: "inform Admin even the slightest of change"). Always visible on the Live Dashboard:
// the latest scan (morning 9:00, night 23:00, or "Run scan now"), what it found, EVERY change it detected since the previous scan
// (rules, functions, builds, settings), and which build is live vs the latest commit. Reads systemHealth/heartbeat (prop) and
// systemHealth/changeFeed; written by functions/index.js runDailyHealthCheck (9:00, 23:00, hourly :30 pulse, Run scan now) and auditTripAccepted (instant). Never contains names or phone numbers.
function ScanStatusTile({ systemHealth, lang }) {
  const T = (en, hi, mr) => (lang === "en" ? en : lang === "mr" ? mr : hi);
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [runMsg, setRunMsg] = useState("");
  const [feed, setFeed] = useState([]);
  useEffect(() => subscribeDoc("systemHealth", "changeFeed", (d) => setFeed(Array.isArray(d?.entries) ? d.entries : [])), []);
  // Is THIS device running the newest deployed build? (2026-11-03, "the app seems to get back to its older self": an old cached bundle looks
  // exactly like a lost fix.) The bundle carries its own commit (vite `define`); the live /build.json is fetched fresh.
  const [liveCommit, setLiveCommit] = useState(null);
  useEffect(() => {
    let off = false;
    fetch(`/build.json?_=${Date.now()}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (!off && j && j.commit) setLiveCommit(j.commit); }).catch(() => {});
    return () => { off = true; };
  }, []);
  const myCommit = typeof __BUNDLE_COMMIT__ !== "undefined" ? __BUNDLE_COMMIT__ : null;
  const olderBuild = !!(liveCommit && myCommit && myCommit !== "unknown" && liveCommit !== "unknown" && liveCommit !== myCommit);
  const atOf = (k) => (systemHealth?.[`${k}At`]?.toMillis ? systemHealth[`${k}At`].toMillis() : null);
  const latest = ["lastMorningRun", "lastNightRun", "lastManualRun", "lastPulseRun"].map((k) => ({ k, at: atOf(k) })).filter((r) => r.at).sort((a, b) => b.at - a.at)[0] || null;
  const status = latest ? systemHealth[`${latest.k}Status`] : null;
  const summary = latest ? systemHealth[`${latest.k}Summary`] : "";
  const findings = latest && Array.isArray(systemHealth[`${latest.k}Findings`]) ? systemHealth[`${latest.k}Findings`] : [];
  const changes = latest && Array.isArray(systemHealth[`${latest.k}Changes`]) ? systemHealth[`${latest.k}Changes`] : [];
  const notes = latest && Array.isArray(systemHealth[`${latest.k}Notes`]) ? systemHealth[`${latest.k}Notes`] : [];
  const staleHours = latest ? (Date.now() - latest.at) / 3600000 : null;
  // The hourly pulse is the dead-man signal: once it has ever run, 2.5 h of silence means the scan has stopped; before that, 26 h (morning/night only).
  const pulseSeen = !!atOf("lastPulseRun");
  const stale = staleHours == null || staleHours > (pulseSeen ? 2.5 : 26);
  const color = stale ? C.marigoldDeep : status === "pass" ? C.success : C.safety;
  const when = latest ? new Date(latest.at).toLocaleString(lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : null;
  const label = !latest ? T("Morning/evening scan — hasn't run yet", "सुबह/शाम स्कैन — अभी तक नहीं चला", "सकाळ/संध्याकाळ स्कॅन — अजून चालले नाही")
    : stale ? T(`Scan — last ran ${when}, may have stopped`, `स्कैन — आख़िरी बार ${when} को चला, शायद रुक गया`, `स्कॅन — शेवटचे ${when} ला चालले, कदाचित थांबले`)
    : status === "pass" ? T(`Scan passed — ${when}`, `स्कैन पास — ${when}`, `स्कॅन पास — ${when}`)
    : T(`Scan found problems — ${when}`, `स्कैन में समस्याएँ मिलीं — ${when}`, `स्कॅनमध्ये समस्या आढळल्या — ${when}`);
  const sevColor = { critical: C.safety, high: C.marigoldDeep, info: C.inkSoft };
  const run = async () => {
    if (running) return; setRunning(true); setRunMsg("");
    const r = await runHealthCheckNow();
    setRunMsg(r?.ok ? T("Scan finished.", "स्कैन पूरा हुआ।", "स्कॅन पूर्ण झाले.") : T("Could not run the scan — try again.", "स्कैन नहीं चल सका — फिर कोशिश करें।", "स्कॅन चालवता आले नाही — पुन्हा प्रयत्न करा."));
    setRunning(false);
  };
  const feedShown = feed.slice(0, 12);
  return (
    <div data-scan-tile className="w-full rounded-xl p-3 mb-3" style={{ background: C.paper, border: `1.5px solid ${color}` }}>
      <button type="button" onClick={() => setOpen((v) => !v)} className="w-full flex items-center gap-2 text-left">
        {stale ? <AlertTriangle size={16} color={color} /> : status === "pass" ? <CheckCircle2 size={16} color={color} /> : <XCircle size={16} color={color} />}
        <div className="flex-1 min-w-0">
          <div className="text-xs font-bold" style={{ color: C.ink }}>{label}</div>
          {summary && !stale && <div className="text-[10px] mt-0.5" style={{ color: C.inkSoft }}>{summary}</div>}
        </div>
        <span className="text-[10px] font-bold" style={{ color: C.inkSoft }}>{open ? T("Hide", "छुपाएँ", "लपवा") : T("Details", "विवरण", "तपशील")}</span>
      </button>
      {olderBuild && (
        <div data-scan-older-build className="mt-2 rounded-lg px-2 py-1.5 text-[11px] font-bold" style={{ background: "#FFF4D6", color: C.ink, border: `1px solid ${C.marigoldDeep}` }}>
          {T(`This device is running an OLDER build (${myCommit}) than the live app (${liveCommit}). Tap Refresh (top right) to load the latest.`, `इस डिवाइस पर पुराना बिल्ड (${myCommit}) चल रहा है, लाइव ऐप (${liveCommit}) नया है। नवीनतम के लिए Refresh दबाएँ।`, `या डिव्हाइसवर जुना बिल्ड (${myCommit}) चालू आहे, लाइव्ह अॅप (${liveCommit}) नवीन आहे. नवीनतम साठी Refresh दाबा.`)}
        </div>
      )}
      {open && (
        <div className="mt-2 space-y-2">
          {findings.length > 0 && (
            <div data-scan-findings>
              <div className="text-[10px] font-bold mb-1" style={{ color: C.ink }}>{T("Problems found", "मिली समस्याएँ", "आढळलेल्या समस्या")}</div>
              {findings.map((f, i) => (
                <div key={i} className="text-[11px] mb-1 pl-2" style={{ borderLeft: `3px solid ${sevColor[f.sev] || C.inkSoft}`, color: C.ink }}>
                  <span className="font-bold" style={{ color: sevColor[f.sev] || C.inkSoft }}>{String(f.sev || "").toUpperCase()}</span> · {f.title}
                  {f.detail ? <div className="text-[10px]" style={{ color: C.inkSoft }}>{f.detail}</div> : null}
                </div>
              ))}
            </div>
          )}
          <div data-scan-changes>
            <div className="text-[10px] font-bold mb-1" style={{ color: C.ink }}>{T("Changes detected in this scan", "इस स्कैन में मिले बदलाव", "या स्कॅनमध्ये आढळलेले बदल")}</div>
            {changes.length ? changes.map((c, i) => <div key={i} className="text-[11px] mb-0.5" style={{ color: C.ink }}>• {c}</div>) : <div className="text-[11px]" style={{ color: C.inkSoft }}>{T("No change since the previous scan.", "पिछले स्कैन के बाद कोई बदलाव नहीं।", "मागील स्कॅननंतर कोणताही बदल नाही.")}</div>}
          </div>
          {feedShown.length > 0 && (
            <div data-scan-feed>
              <div className="text-[10px] font-bold mb-1" style={{ color: C.ink }}>{T("Recent changes (all scans)", "हाल के बदलाव (सभी स्कैन)", "अलीकडील बदल (सर्व स्कॅन)")}</div>
              {feedShown.map((e, i) => <div key={i} className="text-[10px] mb-0.5" style={{ color: C.inkSoft }}>{new Date(e.at).toLocaleString(lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} · {e.text}</div>)}
            </div>
          )}
          <div data-scan-build className="text-[10px]" style={{ color: C.inkSoft }}>
            {T("Live app build", "लाइव ऐप बिल्ड", "लाइव्ह अॅप बिल्ड")}: <b>{systemHealth?.hostingCommit || T("unknown (no stamp)", "अज्ञात (स्टैम्प नहीं)", "अज्ञात (स्टॅम्प नाही)")}</b>{systemHealth?.hostingBuiltAt ? ` · ${new Date(systemHealth.hostingBuiltAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}{systemHealth?.hostingDirty ? " · UNCOMMITTED CODE" : ""}
            {" · "}{T("Latest commit", "नवीनतम कमिट", "नवीनतम कमिट")}: <b>{systemHealth?.repoHead || "?"}</b>
            {" · "}{T("Functions", "फ़ंक्शन्स", "फंक्शन्स")}: <b>{systemHealth?.functionsCommit || "?"}</b>
          </div>
          {notes.map((n, i) => <div key={i} className="text-[10px]" style={{ color: C.inkSoft }}>ℹ {n}</div>)}
          <div className="flex items-center gap-2">
            <button type="button" onClick={run} disabled={running} className="rounded-lg px-3 py-1.5 text-[11px] font-bold text-white" style={{ background: C.blue || "#0052CC", opacity: running ? 0.6 : 1 }}>
              {running ? T("Scanning…", "स्कैन हो रहा है…", "स्कॅन सुरू आहे…") : T("Run scan now", "अभी स्कैन चलाएँ", "आत्ता स्कॅन चालवा")}
            </button>
            {runMsg && <span className="text-[10px]" style={{ color: C.inkSoft }}>{runMsg}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

function AdminFleet({ drivers, customers, bookings, tripLog, expenses, minWallet, lang, onNavigate, onLogout, toggleBlacklist, updateDriverKyc, updateDriverVehicleSpec, vehicleTypes, addVehicleType, bugs, systemHealth }) {
  const readyOnlineDrivers = drivers.filter((d) => d.online && d.kyc === "Approved" && !d.blacklisted);
  // Single partition, used for every installed/uninstalled/blacklisted
  // count on this dashboard (see partitionDriversByInstallStatus) -- these
  // three groups are guaranteed to sum to drivers.length by construction,
  // with a loud console.error if that's ever somehow not true. Nothing
  // below should re-derive "uninstalled"/"installed" with its own
  // separate filter again -- that duplication is exactly what caused the
  // Total Drivers/tabs/Live Map/uninstalled-tile numbers to disagree
  // before.
  const { installed: installedDriversList, uninstalled: uninstalledDrivers, blacklisted: blacklistedDrivers } = partitionDriversByInstallStatus(drivers);
  // The dashboard's four-way install + KYC split (owner 2026-11-10): installed + KYC done / installed + KYC not done / uninstalled / installed with wrong details.
  const instKyc = partitionDriversByInstallAndKyc(drivers, vehicleTypes);
  // Owner rule (2026-10-27): the Uninstalled page holds ONLY the drivers
  // inactive 14+ days (uninstalledDrivers); Blocked drivers have their own
  // tile + page ("blocked" in detailPages) -- they used to be folded into
  // the Uninstalled page, mixing two unrelated lists. AdminDriverList (and
  // its search) is installed-only, so the Blocked page is the only place to
  // see a blacklisted driver and Unblock them.
  // A driver doc is created automatically the instant anyone verifies OTP
  // on the Driver login screen (see "My own driver profile" below) -- a
  // bare stub (kyc: null, vehicleSpec: null) with no real driver signal at
  // all, so a person who only ever actually used the Customer side can
  // still end up with one of these sitting in the list above. Owner
  // request (2026-10-23): rather than filtering/splitting the list by
  // role, just tag each row so admin can see at a glance who they're
  // actually calling. Submitting vehicleSpec at least once is the real
  // "I signed up to drive" signal; absent that, it's tagged Customer only
  // if this same mobile number genuinely has a customer account -- a
  // driver stub with no vehicleSpec AND no customer doc either (never
  // really signed up as anything) still reads as Driver, since that's
  // the only record that exists for them.
  const inactiveDriverRoleTag = (d) => {
    if (d.vehicleSpec) return "driver";
    return (customers || []).some((c) => c.mobile === d.mobile) ? "customer" : "driver";
  };
  // Matches AdminLiveMap's own "located" count exactly (installed,
  // non-blacklisted, has a lastKnownLocation) -- this tile's number and
  // what the map shows after tapping it must never diverge again.
  const liveMapLocatedCount = installedDriversList.filter((d) => d.lastKnownLocation?.lat != null && d.lastKnownLocation?.lng != null).length;
  // Everyone else approved-but-not-online, split by isLikelyUninstalled
  // (see its own comment) so admin can tell "toggled off, still around" from
  // "gone quiet long enough to probably not have the app anymore" instead of
  // one undifferentiated "not online" bucket.
  const notReadyApprovedDrivers = drivers.filter((d) => !d.online && d.kyc === "Approved" && !d.blacklisted);
  const offDutyDrivers = notReadyApprovedDrivers.filter((d) => !isLikelyUninstalled(d));
  const lowWalletDrivers = drivers.filter((d) => d.online && !d.blacklisted && d.wallet < minWallet);
  // New customer signups today, and drivers still inside their 30-day free
  // trial — both derived live from createdAt, same source of truth as
  // everywhere else trial/signup timing is used in the app.
  // Today's new driver signups. "New Registrations" is deliberately just
  // a today's-signup-volume counter, same createdAt-based approach as
  // newCustomersToday -- actually
  // reviewing/approving those signups now happens entirely in the
  // Drivers tab (see AdminDriverList), not through this tile.
  // Owner-reported (2026-10-19): Google Ads showed conversions (installs)
  // accumulating over whatever window a campaign report covers, but the
  // dashboard only ever had a "today" counter -- no way to actually check
  // whether those installs turned into real signups on the days they
  // happened, since checking "New Registrations" the morning after always
  // just shows that day's count starting fresh at 0. This gives the real,
  // per-day picture over an admin-chosen From/To range (trendFrom/trendTo
  // state, defaulting to the last 7 days), customer/driver signups grouped
  // by the date their record was actually created, so it can be lined up
  // directly against Google Ads' own date-ranged spend/conversion graph.
  // Declared here (not down near the other useState calls) because the
  // "Cannot access before initialization" TDZ error fires if a `const`
  // declared later in the component is referenced by code earlier in the
  // same function body -- this whole block depends on trendFrom/trendTo.
  const toDateInputStr = (d) => localDateKey(d);
  const [trendFrom, setTrendFrom] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 6); return toDateInputStr(d); });
  const [trendTo, setTrendTo] = useState(() => toDateInputStr(new Date()));
  const REGISTRATION_TREND_MAX_DAYS = 92; // ~3 months -- a sane cap so a huge range doesn't render thousands of rows
  const dateKey = (ts) => {
    const d = ts?.toDate ? ts.toDate() : null;
    return d ? localDateKey(d) : null;
  };
  const registrationTrendRangeInvalid = !trendFrom || !trendTo || trendFrom > trendTo;
  const registrationTrendTooWide = !registrationTrendRangeInvalid
    && (new Date(trendTo) - new Date(trendFrom)) / 86400000 + 1 > REGISTRATION_TREND_MAX_DAYS;
  // Owner request (2026-10-19): merged into the "New Registrations" view --
  // each day row shows the ACTUAL people who signed up (name/mobile, plus
  // status for drivers: form not completed, or their real kyc value once
  // it is), not just a count, so this holds the real records per day, not
  // just totals. Newest day first, matching how the merged view reads it.
  const registrationTrend = (() => {
    if (registrationTrendRangeInvalid || registrationTrendTooWide) return [];
    const days = [];
    const cursor = new Date(trendFrom);
    const end = new Date(trendTo);
    while (cursor <= end) {
      days.push({ key: toDateInputStr(cursor), label: cursor.toLocaleDateString(lang === "en" ? "en-IN" : lang === "mr" ? "mr-IN" : "hi-IN", { day: "numeric", month: "short", year: "numeric" }), customers: [], drivers: [] });
      cursor.setDate(cursor.getDate() + 1);
    }
    const byKey = Object.fromEntries(days.map((d) => [d.key, d]));
    (customers || []).forEach((c) => { const k = dateKey(c.createdAt); if (byKey[k]) byKey[k].customers.push(c); });
    (drivers || []).forEach((d) => { const k = dateKey(d.createdAt); if (byKey[k]) byKey[k].drivers.push(d); });
    return days.reverse();
  })();

  // Tapping one of the "drill-down" tiles opens a dedicated full page (with
  // its own Back button) showing the live record list behind that count —
  // a separate screen, not an inline panel on the dashboard itself.
  const [detailView, setDetailView] = useState(null);
  useBackHandler(!!detailView, () => setDetailView(null), 10); // Android Back = the page's back arrow (owner 2026-11-13)
  const [regSearch, setRegSearch] = useState(""); // New Registrations search bar (owner 2026-11-23: only when more than 20 people are in the chosen range)

  const [approvalExpandedId, setApprovalExpandedId] = useState(null);
  const [approvalEditingId, setApprovalEditingId] = useState(null);
  const [confirmRejectId, setConfirmRejectId] = useState(null);
  const [approvalEditDraft, setApprovalEditDraft] = useState(null);
  const [approvalEditError, setApprovalEditError] = useState("");
  const startApprovalEdit = (d) => {
    setApprovalEditingId(d.id);
    setApprovalEditDraft({
      ...adminVehicleDraft(d, vehicleTypes),
      vehicleNumber: d.vehicleSpec?.vehicleNumber || "",
    });
    setApprovalEditError("");
  };
  const cancelApprovalEdit = () => { setApprovalEditingId(null); setApprovalEditDraft(null); setApprovalEditError(""); };
  const saveApprovalEdit = async (d) => {
    const vehiclePatch = adminVehiclePatch(approvalEditDraft, vehicleTypes, addVehicleType);
    if (!approvalEditDraft.vehicleNumber.trim() || !vehiclePatch) {
      setApprovalEditError(lang === "en" ? "Vehicle number and the vehicle (company + model, or weight category) are required." : lang === "mr" ? "गाडी नंबर आणि योग्य क्षमता आवश्यक आहे." : "गाड़ी नंबर और सही क्षमता आवश्यक है।");
      return;
    }
    // same re-approval rule as the Drivers list (owner 2026-11-25): an Admin edit of an Incomplete driver sends it back to Pending approval
    const reapprove = driverKycBucket(d) === "incomplete" && d.kyc !== "Pending" && d.kyc !== "Rejected";
    await updateDriverVehicleSpec(d.id, {
      ...(vehiclePatch.keep ? {} : vehiclePatch),
      vehicleNumber: approvalEditDraft.vehicleNumber.trim().toUpperCase(),
    });
    if (reapprove) await updateDriverKyc?.(d.id, "Pending");
    cancelApprovalEdit();
  };
  const approvalDocLabels = lang === "en"
    ? { photo: "Driver Photo", dl: "Driving License" }
    : lang === "mr"
    ? { photo: "ड्रायव्हर फोटो", dl: "ड्रायव्हिंग लायसन्स" }
    : { photo: "ड्राइवर फोटो", dl: "ड्राइविंग लाइसेंस" };

  // "Called this round" tracking for Uninstalled/Blocked (see
  // detailPages.uninstalled) -- owner request (2026-10-24, revised): once
  // someone here gets called, admin can't call that same number again
  // until EVERY other callable (non-blacklisted) entry in the list has
  // also been called -- a full round-robin rather than a fixed time
  // window. The moment the last not-yet-called entry is called, the whole
  // round resets and everyone becomes callable again immediately. A
  // called entry still sinks to the bottom so admin works down the list
  // in order without repeats.
  const [uninstalledCalledMap, setUninstalledCalledMap] = usePersistedState("sarthi_uninstalledCalled", {});
  const uninstalledCallableMobiles = uninstalledDrivers.map((d) => d.mobile).filter(Boolean);
  const markUninstalledCalled = (mobile) => setUninstalledCalledMap((prev) => {
    const next = { ...prev, [mobile]: true };
    const roundComplete = uninstalledCallableMobiles.length > 0 && uninstalledCallableMobiles.every((m) => next[m]);
    return roundComplete ? {} : next;
  });
  // Owner request (2026-10-25): a double-tap on a cooldown-disabled Call
  // control re-enables just that one entry immediately, without waiting
  // for the rest of the round to finish and without affecting anyone
  // else's cooldown state.
  const unmarkUninstalledCalled = (mobile) => setUninstalledCalledMap((prev) => {
    const next = { ...prev };
    delete next[mobile];
    return next;
  });
  const uninstalledCallCooldownActive = (mobile) => !!uninstalledCalledMap[mobile];

  // Which side of the merged New Registrations screen is showing — see
  // detailView === "newRegistrations" below. Defaults to Driver since KYC
  // approval (the thing that actually needs admin action) lives there;
  // Customer is purely informational.

  const statusMeta = lang === "en"
    ? { Bidding: { label: "Awaiting bids", color: "#FFFFFF", bg: C.marigoldDeep }, Ongoing: { label: "Ongoing", color: "#FFFFFF", bg: C.marigoldDeep }, Completed: { label: "Completed", color: "#FFFFFF", bg: C.success }, Cancelled: { label: "Cancelled", color: "#FFFFFF", bg: C.safety } }
    : { Bidding: { label: "बिड बाकी", color: "#FFFFFF", bg: C.marigoldDeep }, Ongoing: { label: "चालू", color: "#FFFFFF", bg: C.marigoldDeep }, Completed: { label: "पूर्ण", color: "#FFFFFF", bg: C.success }, Cancelled: { label: "रद्द", color: "#FFFFFF", bg: C.safety } };
  const recentActivity = (bookings || []).slice(0, 5);
  const activityTime = (b) => (b.createdAt?.toDate ? b.createdAt.toDate().toLocaleTimeString(lang === "en" ? "en-IN" : lang === "mr" ? "mr-IN" : "hi-IN", { hour: "2-digit", minute: "2-digit" }) : "—");

  // Dashboard charts (Install vs Uninstall, Bookings by Status, Earnings vs
  // Expenses) -- each "Change time range" button cycles the same 7/30/90
  // day window used elsewhere in this app (see AdminFinance/AdminFleet's
  // other range controls), independently per chart.
  const [bookingChartRangeDays, setBookingChartRangeDays] = useState(7);
  const [financeChartRangeDays, setFinanceChartRangeDays] = useState(7);
  const cycleRangeDays = (setter) => setter((d) => (d === 7 ? 30 : d === 30 ? 90 : 7));

  // Each drill-down tile's dedicated detail page: title, empty-state
  // message, the live items array, and how to render one row.
  // One row of the three install + KYC lists (owner 2026-11-10): number, name, mobile, vehicle, the reason line, and a Call button.
  const kycBucketRow = (d, i, reasonText, reasonColor = C.inkSoft) => (
    <div key={d.id} data-kyc-bucket-row className="rounded-lg p-2.5 flex items-center justify-between gap-2" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold" style={{ background: C.bg, color: C.inkSoft }}>{i + 1}</span>
          <div className="text-xs font-bold break-words min-w-0" style={{ color: C.ink }}>{d.name}</div>
        </div>
        <div className="text-[11px] mt-0.5" style={{ color: C.inkSoft, fontFamily: monoFont }}>{d.mobile}{driverPlateText(d, lang) && driverPlateText(d, lang) !== "—" ? ` · ${driverPlateText(d, lang)}` : ""}<span className="ml-1.5 align-middle"></span></div>
        {reasonText ? <div className="text-[10px] font-bold mt-0.5" style={{ color: reasonColor }}>{reasonText}</div> : null}
      </div>
      {d.mobile && <a href={`tel:${d.mobile}`} className="shrink-0 p-2 rounded-full" style={{ background: C.navy }} aria-label="Call"><Phone size={14} color="#FFFFFF" /></a>}
    </div>
  );
  // Owner 2026-12-17: the Live Dashboard install pages list the lightest vehicle first (the weight the driver entered; no weight = last; ties keep their order).
  const byEnteredWeight = (arr) => arr.map((d, n) => ({ d, n, kg: Number(d.vehicleSpec?.capacityKg) > 0 ? Number(d.vehicleSpec.capacityKg) : Infinity })).sort((a, b) => (a.kg === b.kg ? a.n - b.n : a.kg < b.kg ? -1 : 1)).map((r) => r.d);
  const detailPages = {
    online: {
      title: lang === "en" ? "Online — ready for bookings" : lang === "mr" ? "ऑनलाइन — बुकिंगसाठी तयार" : "ऑनलाइन — बुकिंग के लिए तैयार",
      emptyMsg: lang === "en" ? "No drivers currently online." : lang === "mr" ? "अजून कोणताही ड्रायव्हर ऑनलाइन नाही." : "अभी कोई ड्राइवर ऑनलाइन नहीं है।",
      items: readyOnlineDrivers,
      renderItem: (d) => (
        <div key={d.id} className="rounded-lg p-2.5 flex items-center justify-between" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
          <div className="text-xs font-bold" style={{ color: C.ink }}>{d.name}</div>
          <div className="text-[11px]" style={{ color: C.inkSoft, fontFamily: monoFont }}>{driverPlateText(d, lang)}</div>
        </div>
      ),
    },
    offDuty: {
      title: lang === "en" ? "Off duty" : lang === "mr" ? "ऑफ ड्युटी" : "ऑफ ड्यूटी",
      emptyMsg: lang === "en" ? "No approved driver is currently off duty." : lang === "mr" ? "सध्या कोणताही अप्रूव्ह्ड ड्रायव्हर ऑफ ड्युटीवर नाही." : "फिलहाल कोई अप्रूव्ड ड्राइवर ऑफ ड्यूटी पर नहीं है।",
      items: offDutyDrivers,
      renderItem: (d) => (
        <div key={d.id} className="rounded-lg p-2.5 flex items-center justify-between" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
          <div>
            <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: C.ink }}>{d.name}</div>
            <div className="text-[11px]" style={{ color: C.inkSoft, fontFamily: monoFont }}>{driverPlateText(d, lang)}</div>
          </div>
        </div>
      ),
    },
    installKycDone: {
      title: lang === "en" ? "Installed - KYC done" : lang === "mr" ? "इन्स्टॉल - KYC पूर्ण" : "इंस्टॉल - KYC पूरा",
      emptyMsg: lang === "en" ? "No driver is in this group yet." : lang === "mr" ? "या गटात अजून कोणीही नाही." : "इस समूह में अभी कोई नहीं है।",
      items: byEnteredWeight(instKyc.kycDone),
      renderItem: (d, i) => kycBucketRow(d, i, ""),
    },
    installKycNotDone: {
      title: lang === "en" ? "Installed - KYC not done" : lang === "mr" ? "इन्स्टॉल - KYC बाकी" : "इंस्टॉल - KYC बाकी",
      emptyMsg: lang === "en" ? "No driver is in this group." : lang === "mr" ? "या गटात कोणीही नाही." : "इस समूह में कोई नहीं है।",
      headerExtra: <p className="text-[11px] font-semibold mb-3 -mt-1.5" style={{ color: C.inkSoft }}>{lang === "en" ? "Has not filled the KYC form yet, or filled it correctly and is waiting for your approval." : lang === "mr" ? "KYC फॉर्म अजून भरला नाही, किंवा योग्य भरला असून तुमच्या अप्रूव्हलची वाट पाहत आहे." : "KYC फॉर्म अभी नहीं भरा, या सही भरकर आपके अप्रूवल का इंतज़ार है।"}</p>,
      items: byEnteredWeight(instKyc.kycNotDone),
      renderItem: (d, i) => kycBucketRow(d, i, d.vehicleSpec ? (lang === "en" ? "Filled - waiting for approval" : lang === "mr" ? "भरले - अप्रूव्हलची वाट" : "भरा हुआ - अप्रूवल बाकी") : (lang === "en" ? "Form not filled" : lang === "mr" ? "फॉर्म भरला नाही" : "फॉर्म नहीं भरा"), d.vehicleSpec ? C.marigoldDeep : C.safety),
    },
    installWrongDetails: {
      title: lang === "en" ? "Installed - wrong details" : lang === "mr" ? "इन्स्टॉल - चुकीची माहिती" : "इंस्टॉल - गलत जानकारी",
      emptyMsg: lang === "en" ? "Nobody has wrong details." : lang === "mr" ? "कोणाचीही माहिती चुकीची नाही." : "किसी की जानकारी गलत नहीं है।",
      headerExtra: <p className="text-[11px] font-semibold mb-3 -mt-1.5" style={{ color: C.inkSoft }}>{lang === "en" ? "Filled the form but wrongly: rejected, a mandatory item missing, or a vehicle weight that cannot be real (under 300 kg or over 35 ton). Call them to correct it." : lang === "mr" ? "फॉर्म भरला पण चुकीचा: नाकारलेला, आवश्यक माहिती राहिलेली, किंवा अशक्य वजन (300 किग्रॅ पेक्षा कमी / 35 टनांपेक्षा जास्त). त्यांना कॉल करून दुरुस्त करायला सांगा." : "फॉर्म भरा पर गलत: रिजेक्ट, ज़रूरी चीज़ बाकी, या असंभव वज़न (300 किग्रा से कम / 35 टन से ज़्यादा)। उन्हें कॉल करके सुधरवाएँ।"}</p>,
      items: byEnteredWeight(instKyc.wrongDetails),
      renderItem: (d, i) => kycBucketRow(d, i, kycProblemText(instKyc.problems[d.mobile || d.id], lang), C.safety),
    },
    uninstalled: {
      title: lang === "en" ? "Uninstalled" : lang === "mr" ? "अनइन्स्टॉल्ड" : "अनइंस्टॉल्ड",
      emptyMsg: lang === "en" ? "No driver has gone quiet this long." : lang === "mr" ? "कोणताही ड्रायव्हर इतका काळ गप्प नाही." : "कोई भी ड्राइवर इतने दिन से खामोश नहीं है।",
      headerExtra: (
        <>
          <p className="text-[11px] font-bold mb-3 -mt-1.5" style={{ color: "#eb6834" }}>
            {lang === "en" ? "Inactive 14+ days" : lang === "mr" ? "14+ दिवस निष्क्रिय" : "14+ दिन से निष्क्रिय"}
            <span className="font-semibold" style={{ color: C.inkSoft }}>{lang === "en" ? " — no app open, live GPS or push activity" : lang === "mr" ? " — अ‍ॅप उघडणे, लाइव्ह GPS किंवा पुश अ‍ॅक्टिव्हिटी नाही" : " — ऐप खुला नहीं, लाइव GPS या पुश गतिविधि नहीं"}</span>
          </p>
        </>
      ),
      // An entry still on its call cooldown sinks to the bottom so admin can
      // work down the list without re-calling the same person twice in the
      // same window. (The "blocked" page below reuses this row renderer for
      // its Unblock button.)
      items: byEnteredWeight(uninstalledDrivers).sort((a, b) => Number(uninstalledCallCooldownActive(a.mobile)) - Number(uninstalledCallCooldownActive(b.mobile))),
      renderItem: (d, i) => {
        const onCooldown = uninstalledCallCooldownActive(d.mobile);
        const roleTag = inactiveDriverRoleTag(d);
        return (
          <div key={d.id} className="rounded-lg p-2.5 flex items-center justify-between gap-2" style={{ background: C.paper, border: `1px solid ${d.blacklisted ? C.safety : C.line}`, opacity: onCooldown ? 0.6 : 1 }}>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold" style={{ background: C.bg, color: C.inkSoft }}>{i + 1}</span>
                <div className="text-xs font-bold break-words min-w-0" style={{ color: C.ink }}>{d.name}</div>
                <span className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: roleTag === "customer" ? C.marigoldDeep : C.navy, color: "#fff" }}>
                  {roleTag === "customer"
                    ? (lang === "en" ? "Customer" : lang === "mr" ? "कस्टमर" : "कस्टमर")
                    : (lang === "en" ? "Driver" : lang === "mr" ? "ड्रायव्हर" : "ड्राइवर")}
                </span>
              </div>
              <div className="text-[10px] flex items-center gap-1.5" style={{ color: C.inkSoft, fontFamily: monoFont }}>{d.mobile}</div>
              <div className="text-[11px]" style={{ color: C.inkSoft, fontFamily: monoFont }}>{driverPlateText(d, lang)}</div>
              <CallChip role="driver" mobile={d.mobile} name={d.name} lang={lang} />
            </div>
            {d.blacklisted ? (
              <button onClick={() => toggleBlacklist(d.mobile || d.id)} className="shrink-0 text-xs font-bold px-3 py-2 rounded-lg text-white" style={{ background: C.success }}>
                {lang === "en" ? "Unblock" : lang === "mr" ? "अनब्लॉक करा" : "अनब्लॉक करें"}
              </button>
            ) : onCooldown ? (
              <div onDoubleClick={() => unmarkUninstalledCalled(d.mobile)} className="shrink-0 flex flex-col items-center gap-0.5">
                <div className="p-2 rounded-full flex items-center justify-center" style={{ background: "#E5EAF2" }}>
                  <Phone size={14} color="#9AA3B0" />
                </div>
                <div className="flex items-center gap-0.5">
                  <CheckCircle2 size={12} color={C.success} />
                  <span className="text-[9px] font-bold" style={{ color: C.inkSoft }}>
                    {lang === "en" ? "Called" : lang === "mr" ? "कॉल केले" : "कॉल किया"}
                  </span>
                </div>
              </div>
            ) : (
              <a href={`tel:+91${d.mobile}`} onClick={() => { markUninstalledCalled(d.mobile); logAdminCall("driver", d.mobile, d.name); }} className="shrink-0 p-2 rounded-full flex items-center justify-center" style={{ background: C.success }}>
                <Phone size={14} color="#FFFFFF" />
              </a>
            )}
          </div>
        );
      },
    },
    blocked: {
      title: lang === "en" ? "Blocked" : lang === "mr" ? "ब्लॉक्ड" : "ब्लॉक्ड",
      emptyMsg: lang === "en" ? "No driver is blocked." : lang === "mr" ? "कोणताही ड्रायव्हर ब्लॉक्ड नाही." : "कोई भी ड्राइवर ब्लॉक्ड नहीं है।",
      items: blacklistedDrivers,
      renderItem: (d, i) => detailPages.uninstalled.renderItem(d, i),
    },
    lowWallet: {
      title: lang === "en" ? "Online drivers below min. wallet" : lang === "mr" ? "किमान वॉलेटपेक्षा कमी — ऑनलाइन ड्रायव्हर" : "न्यूनतम वॉलेट से कम — ऑनलाइन ड्राइवर",
      emptyMsg: lang === "en" ? "No online driver is below the minimum wallet balance." : lang === "mr" ? "कोणताही ऑनलाइन ड्रायव्हर किमान वॉलेटपेक्षा कमी नाही." : "कोई भी ऑनलाइन ड्राइवर न्यूनतम वॉलेट से कम नहीं है।",
      items: lowWalletDrivers,
      renderItem: (d) => (
        <div key={d.id} className="rounded-lg p-2.5 flex items-center justify-between" style={{ background: C.paper, border: `1px solid ${C.safety}` }}>
          <div className="text-xs font-bold" style={{ color: C.ink }}>{d.name}</div>
          <div className="text-[11px] font-bold" style={{ color: C.safety, fontFamily: monoFont }}>{fmt(d.wallet)}</div>
        </div>
      ),
    },
  };

  // "New Registrations" -> Customer stays a plain informational,
  // today-only list (a customer registration has no pending/incomplete
  // state, so "today" is the only meaningful scope there). Driver is the
  // KYC approval queue (the registration lists below, `canDecide`) -- Approve/Reject/Edit
  // live here now, not in the Drivers tab.
  if (detailView === "liveMap") {
    return (
      <div>
        <button onClick={() => setDetailView(null)} className="flex items-center gap-1 mb-3 p-3 rounded-full shadow-sm" style={{ background: C.marigold, color: "#000000", border: `1.5px solid ${C.marigoldDeep}` }}>
          <ChevronLeft size={18} strokeWidth={3} />
        </button>
        <h2 className="text-lg font-extrabold mb-3" style={{ color: C.ink }}>{lang === "en" ? "Live Map" : lang === "mr" ? "लाइव्ह मॅप" : "लाइव मैप"}</h2>
        <AdminLiveMap drivers={drivers} bookings={bookings} lang={lang} />
      </div>
    );
  }

  if (detailView === "newRegistrations") {
    const setQuickRange = (days) => {
      const start = new Date(); start.setDate(start.getDate() - (days - 1));
      setTrendFrom(toDateInputStr(start));
      setTrendTo(toDateInputStr(new Date()));
    };
    // Which quick-range button (if any) matches the current From/To --
    // highlights that one as "selected"; if From/To was hand-edited (or
    // simply doesn't land on any of 7/30/90 days ending today) none of the
    // three light up, and the From/To date inputs above are the only
    // indication of the active range.
    const selectedQuickRangeDays = [7, 30, 90].find((days) => {
      const start = new Date(); start.setDate(start.getDate() - (days - 1));
      return trendFrom === toDateInputStr(start) && trendTo === toDateInputStr(new Date());
    }) ?? null;
    // Owner request (2026-10-19): merged the old fixed-7-days "Registrations
    // (7 Days)" view into this one -- From/To range picker up top, grouped
    // by the date each person actually signed up instead of a flat "today
    // only" list. Customer/Driver tab toggle deliberately removed per
    // follow-up request -- one combined list per date instead, each row
    // tagged Customer or Driver. Driver rows carry Approve/Reject (plus an
    // expand-to-view-documents and Edit, same pattern as AdminDriverList's
    // own expanded card) using the approvalExpandedId/
    // approvalEditingId state declared above -- this is the only place in
    // the app driver KYC can be approved/rejected.
    const rangeCustomersTotal = registrationTrend.reduce((sum, d) => sum + d.customers.length, 0);
    const rangeDriversTotal = registrationTrend.reduce((sum, d) => sum + d.drivers.length, 0);
    const regTotal = rangeCustomersTotal + rangeDriversTotal;
    const regBar = needsListSearch(regTotal);
    const shownTrend = regBar && regSearch.trim()
      ? registrationTrend.map((d) => ({ ...d, customers: filterByQuery(d.customers, regSearch, personSearchText), drivers: filterByQuery(d.drivers, regSearch, personSearchText) }))
      : registrationTrend;
    const regShown = shownTrend.reduce((sum, d) => sum + d.customers.length + d.drivers.length, 0);
    const driverStatusBadge = (d) => {
      if (!d.vehicleSpec) return { text: lang === "en" ? "Form not completed" : lang === "mr" ? "फॉर्म पूर्ण नाही" : "फॉर्म पूरा नहीं", bg: "#E5EAF2", color: C.inkSoft };
      if (d.kyc === "Rejected") return { text: lang === "en" ? "Rejected" : lang === "mr" ? "नाकारले" : "रिजेक्टेड", bg: C.safety, color: "#FFFFFF" };
      // owner 2026-11-15: "Form completed" was shown for drivers whose documents, vehicle number and weight were all empty (a profile with a vehicle record but nothing in it) -- never again:
      // a driver with ANY mandatory item missing reads "Documents missing", whatever the KYC status says (same single definition as the driver app).
      if (!isDriverKycComplete(d)) return { text: lang === "en" ? "Documents missing" : lang === "mr" ? "कागदपत्रे अपूर्ण" : "दस्तावेज़ अधूरे", bg: "#D92D20", color: "#FFFFFF" };
      if (d.kyc === "Approved") return { text: lang === "en" ? "Approved" : lang === "mr" ? "अप्रूव्ह्ड" : "अप्रूव्ड", bg: C.metallicGreen, color: "#FFFFFF" };
      return { text: lang === "en" ? "Form completed — Pending" : lang === "mr" ? "फॉर्म पूर्ण — प्रलंबित" : "फॉर्म पूरा — लंबित", bg: C.marigoldDeep, color: "#FFFFFF" };
    };
    return (
      <div>
        <button onClick={() => setDetailView(null)} className="flex items-center gap-1 mb-3 p-3 rounded-full shadow-sm" style={{ background: C.marigold, color: "#000000", border: `1.5px solid ${C.marigoldDeep}` }}>
          <ChevronLeft size={18} strokeWidth={3} />
        </button>
        <h2 className="text-base font-bold mb-1" style={{ color: C.ink }}>{lang === "en" ? "New Registrations" : lang === "mr" ? "नवीन रजिस्ट्रेशन" : "नए रजिस्ट्रेशन"}</h2>
        <p className="text-xs mb-3" style={{ color: C.inkSoft }}>
          {lang === "en" ? "Line this up against Google Ads' own date-ranged spend/conversions graph to check whether installs are actually turning into real signups." :
            lang === "mr" ? "इंस्टॉल्स खरोखर साइनअपमध्ये बदलत आहेत का हे तपासण्यासाठी हे Google Ads च्या डेट-रेंज खर्च/कन्व्हर्जन ग्राफशी जुळवा." :
            "यह देखने के लिए कि इंस्टॉल वाकई साइनअप में बदल रहे हैं या नहीं, इसे Google Ads के अपने डेट-रेंज खर्च/कन्वर्शन ग्राफ से मिलाएं।"}
        </p>
        <div className="flex gap-2 mb-2">
          <div className="flex-1">
            <label className="text-[10px] font-bold block mb-1" style={{ color: C.inkSoft }}>{lang === "en" ? "From" : lang === "mr" ? "पासून" : "से"}</label>
            <input type="date" value={trendFrom} max={trendTo || undefined} onChange={(e) => setTrendFrom(e.target.value)}
              className="w-full rounded-lg py-2.5 px-2 text-xs font-bold" style={{ background: C.paper, border: `1.5px solid ${C.line}`, color: C.ink }} />
          </div>
          <div className="flex-1">
            <label className="text-[10px] font-bold block mb-1" style={{ color: C.inkSoft }}>{lang === "en" ? "To" : lang === "mr" ? "पर्यंत" : "तक"}</label>
            <input type="date" value={trendTo} min={trendFrom || undefined} max={toDateInputStr(new Date())} onChange={(e) => setTrendTo(e.target.value)}
              className="w-full rounded-lg py-2.5 px-2 text-xs font-bold" style={{ background: C.paper, border: `1.5px solid ${C.line}`, color: C.ink }} />
          </div>
        </div>
        <div className="flex gap-2 mb-4">
          {[[7, lang === "en" ? "7 days" : lang === "mr" ? "7 दिवस" : "7 दिन"], [30, lang === "en" ? "30 days" : lang === "mr" ? "30 दिवस" : "30 दिन"], [90, lang === "en" ? "90 days" : lang === "mr" ? "90 दिवस" : "90 दिन"]].map(([days, label]) => {
            const selected = selectedQuickRangeDays === days;
            return (
              <button key={days} onClick={() => setQuickRange(days)} className="flex-1 rounded-lg py-2 text-[11px] font-bold" style={{ background: selected ? C.navy : C.bg, border: `1px solid ${selected ? C.navy : C.line}`, color: selected ? "#FFFFFF" : C.inkSoft }}>
                {label}
              </button>
            );
          })}
        </div>
        {registrationTrendRangeInvalid ? (
          <p className="text-xs text-center py-10" style={{ color: C.safety }}>
            {lang === "en" ? "Pick a valid range — \"From\" must be on or before \"To\"." : lang === "mr" ? "वैध रेंज निवडा — \"पासून\" हे \"पर्यंत\" च्या आधी किंवा त्याच दिवशी असावे." : "सही रेंज चुनें — \"से\" की तारीख \"तक\" से पहले या उसी दिन होनी चाहिए।"}
          </p>
        ) : registrationTrendTooWide ? (
          <p className="text-xs text-center py-10" style={{ color: C.safety }}>
            {lang === "en" ? `Pick a shorter range — up to ${REGISTRATION_TREND_MAX_DAYS} days at a time.` : lang === "mr" ? `कमी कालावधी निवडा — एका वेळी जास्तीत जास्त ${REGISTRATION_TREND_MAX_DAYS} दिवस.` : `कम अवधि चुनें — एक बार में अधिकतम ${REGISTRATION_TREND_MAX_DAYS} दिन।`}
          </p>
        ) : rangeCustomersTotal + rangeDriversTotal === 0 ? (
          <p className="text-xs text-center py-10" style={{ color: C.inkSoft }}>{lang === "en" ? "No signups in this range." : lang === "mr" ? "या रेंजमध्ये कोणताही साइनअप नाही." : "इस रेंज में कोई साइनअप नहीं।"}</p>
        ) : (() => {
          // One running count across the whole filtered range (not reset
          // per date) so every entry shown on this page -- customer or
          // driver, whichever date it fell on -- gets its own position
          // number, same as every other list on this screen.
          let installRowNum = 0;
          return (
          <div className="space-y-3">
            {regBar && <ListSearchBox value={regSearch} onChange={setRegSearch} lang={lang} shown={regShown} total={regTotal} />}
            {regBar && regSearch.trim() && regShown === 0 && <p className="text-xs text-center py-6" style={{ color: C.inkSoft }}>{noMatchText(lang)}</p>}
            {shownTrend.filter((d) => d.customers.length > 0 || d.drivers.length > 0).map((d) => (
              <div key={d.key}>
                <div className="text-xs font-bold mb-1.5" style={{ color: C.inkSoft }}>{d.label}</div>
                <div className="space-y-1.5">
                  {d.customers.map((c) => {
                    installRowNum += 1;
                    const num = installRowNum;
                    return (
                    <div key={c.id} className="rounded-lg p-2.5 flex items-center justify-between" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold" style={{ background: C.bg, color: C.inkSoft }}>{num}</span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold break-words min-w-0" style={{ color: C.ink }}>{c.name}</div>
                          <div className="text-[10px] break-words min-w-0" style={{ color: C.inkSoft, fontFamily: monoFont }}>{c.mobile}</div>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0" style={{ color: "#FFFFFF", background: C.navy }}>
                        {lang === "en" ? "Customer" : lang === "mr" ? "कस्टमर" : "कस्टमर"}
                      </span>
                    </div>
                    );
                  })}
                  {d.drivers.map((dr) => {
                    installRowNum += 1;
                    const num = installRowNum;
                    const badge = driverStatusBadge(dr);
                    const expanded = approvalExpandedId === dr.id;
                    const editing = approvalEditingId === dr.id;
                    const canDecide = !!dr.vehicleSpec && (dr.kyc === "Pending" || dr.kyc === "Rejected");
                    return (
                      <div key={dr.id} className="rounded-lg p-3" style={{ border: `1px solid ${C.line}`, background: C.paper }}>
                        <button onClick={() => setApprovalExpandedId(expanded ? null : dr.id)} className="w-full flex items-center justify-between gap-2 text-left">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold" style={{ background: C.bg, color: C.inkSoft }}>{num}</span>
                            <div className="min-w-0">
                              <div className="text-sm font-bold break-words min-w-0" style={{ color: C.ink }}>{dr.name}</div>
                              <div className="text-xs break-words min-w-0" style={{ color: C.inkSoft, fontFamily: monoFont }}>{dr.vehicleSpec?.vehicleNumber ? `${dr.vehicleSpec.vehicleNumber} · ` : ""}{dr.mobile}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ color: "#FFFFFF", background: C.navy }}>
                              {lang === "en" ? "Driver" : lang === "mr" ? "ड्रायव्हर" : "ड्राइवर"}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ color: badge.color, background: badge.bg }}>{badge.text}</span>
                          </div>
                        </button>

                        {expanded && dr.vehicleSpec && !editing && (
                          <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${C.line}` }}>
                            <div className="text-[11px] font-semibold mb-1.5" style={{ color: C.inkSoft }}>{lang === "en" ? "Submitted documents:" : lang === "mr" ? "जमा केलेली कागदपत्रे:" : "जमा किए गए दस्तावेज़:"}</div>
                            <div className="grid grid-cols-2 gap-2 mb-2">
                              {Object.entries(approvalDocLabels).map(([key, label]) => {
                                const doc = dr.docs?.[key];
                                return <KycDocThumb key={key} url={doc?.url} label={label} lang={lang} fileName={`${dr.name}-${key}.jpg`} />;
                              })}
                            </div>
                            {dr.vehicleSpec?.photo && (
                              <>
                                <div className="text-[11px] font-semibold mb-1.5" style={{ color: C.inkSoft }}>{lang === "en" ? "Vehicle photos:" : lang === "mr" ? "गाडीचा फोटो:" : "गाड़ी की फोटो:"}</div>
                                <div className="grid grid-cols-2 gap-2 mb-2">
                                  {dr.vehicleSpec?.photo && <KycDocThumb url={dr.vehicleSpec.photo.url} label={lang === "en" ? "Vehicle - Front" : lang === "mr" ? "गाडी - पुढे" : "गाड़ी - आगे"} lang={lang} fileName={`${dr.name}-vehicle-front.jpg`} />}
                                </div>
                              </>
                            )}
                            <div className="text-[11px] mb-2" style={{ color: C.ink }}>
                              <b>{lang === "en" ? "Vehicle number" : lang === "mr" ? "गाडी नंबर" : "गाड़ी नंबर"}:</b> <span style={{ fontFamily: monoFont }}>{dr.vehicleSpec.vehicleNumber || "—"}</span><br />
                              <b>{lang === "en" ? "Capacity" : lang === "mr" ? "क्षमता" : "क्षमता"}:</b> {dr.vehicleSpec.capacityKg ? vehicleCategoryText(dr.vehicleSpec.capacityKg, lang) : "—"}
                            </div>
                            <button onClick={() => startApprovalEdit(dr)} className="text-[11px] font-bold underline mb-1" style={{ color: C.navy }}>
                              {lang === "en" ? "Edit details" : lang === "mr" ? "माहिती बदला" : "विवरण बदलें"}
                            </button>
                          </div>
                        )}

                        {expanded && !dr.vehicleSpec && (
                          <p className="text-[11px] mt-2 pt-2" style={{ color: C.inkSoft, borderTop: `1px solid ${C.line}` }}>
                            {lang === "en" ? "KYC form not submitted yet." : lang === "mr" ? "KYC फॉर्म अजून सबमिट झाला नाही." : "KYC फॉर्म अभी जमा नहीं हुआ।"}
                          </p>
                        )}

                        {expanded && editing && approvalEditDraft && (
                          <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${C.line}` }}>
                            <div className="grid grid-cols-2 gap-2 mb-2">
                              <div className="col-span-2" data-admin-vehicle-picker><AdminVehiclePick draft={approvalEditDraft} setDraft={setApprovalEditDraft} lang={lang} /></div>
                              <label className="text-[11px]">
                                <span className="block mb-1 font-semibold" style={{ color: C.inkSoft }}>{lang === "en" ? "Vehicle number" : lang === "mr" ? "गाडी नंबर" : "गाड़ी नंबर"}</span>
                                <input value={approvalEditDraft.vehicleNumber} onChange={(e) => setApprovalEditDraft((p) => ({ ...p, vehicleNumber: e.target.value }))}
                                  className="w-full rounded-lg px-2.5 py-2 text-sm outline-none" style={{ background: C.paper, border: `1px solid ${C.line}`, color: C.ink }} />
                              </label>
                              
                            </div>
                            {approvalEditError && <p className="text-[11px] mb-2" style={{ color: C.safety }}>{approvalEditError}</p>}
                            <div className="flex justify-end gap-2">
                              <button onClick={cancelApprovalEdit} className="rounded-lg px-4 py-2.5 text-sm font-bold" style={{ background: C.bg, color: C.inkSoft, border: `1px solid ${C.line}` }}>
                                {lang === "en" ? "Cancel" : lang === "mr" ? "रद्द" : "रद्द"}
                              </button>
                              <button onClick={() => saveApprovalEdit(dr)} className="rounded-lg px-5 py-2.5 text-sm font-bold text-white" style={{ background: C.metallicGreen }}>
                                {lang === "en" ? "Save changes" : lang === "mr" ? "बदल सेव्ह करा" : "बदलाव सेव करें"}
                              </button>
                            </div>
                          </div>
                        )}

                        {canDecide && confirmRejectId === dr.id && (
                          <div className="flex items-center gap-2 mt-2 pt-2" style={{ borderTop: `1px solid ${C.line}` }}>
                            <span className="text-[11px] flex-1" style={{ color: C.safety }}>
                              {lang === "en" ? "Reject this KYC?" : lang === "mr" ? "हे KYC नाकारायचे?" : "यह KYC रिजेक्ट करें?"}
                            </span>
                            <button onClick={() => { updateDriverKyc(dr.mobile, "Rejected"); setConfirmRejectId(null); }} className="rounded-lg px-3 py-2 text-xs font-bold text-white" style={{ background: C.safety }}>
                              {lang === "en" ? "Yes, reject" : lang === "mr" ? "हो, नाकारा" : "हाँ, रिजेक्ट करें"}
                            </button>
                            <button onClick={() => setConfirmRejectId(null)} className="rounded-lg px-3 py-2 text-xs font-bold" style={{ color: C.inkSoft, background: C.bg, border: `1px solid ${C.line}` }}>
                              {lang === "en" ? "Cancel" : lang === "mr" ? "रद्द" : "रद्द"}
                            </button>
                          </div>
                        )}
                        {canDecide && confirmRejectId !== dr.id && !isDriverKycComplete(dr) && (
                          <p data-admin-cannot-approve className="mt-2 pt-2 text-xs font-extrabold" style={{ borderTop: `1px solid ${C.line}`, color: "#D92D20" }}>
                            {lang === "en" ? "Cannot approve: documents / details are missing. Ask the driver to complete the KYC first." : lang === "mr" ? "मंजूर करता येत नाही: कागदपत्रे / माहिती अपूर्ण आहे. आधी ड्रायव्हरला KYC पूर्ण करायला सांगा." : "अप्रूव नहीं कर सकते: दस्तावेज़ / जानकारी अधूरी है। पहले ड्राइवर से KYC पूरी करवाएँ।"}
                          </p>
                        )}
                        {canDecide && confirmRejectId !== dr.id && (
                          <div className="flex gap-2 mt-2 pt-2" style={{ borderTop: `1px solid ${C.line}` }}>
                            <button onClick={() => setConfirmRejectId(dr.id)} className="flex-1 rounded-lg py-2.5 text-sm font-bold" style={{ background: C.paper, color: C.safety, border: `1.5px solid ${C.safety}` }}>
                              {lang === "en" ? "Reject" : lang === "mr" ? "नाकारा" : "रिजेक्ट करें"}
                            </button>
                            <button data-admin-approve onClick={() => updateDriverKyc(dr.mobile, "Approved")} disabled={!isDriverKycComplete(dr)} className="flex-1 rounded-lg py-2.5 text-sm font-bold text-white" style={{ background: isDriverKycComplete(dr) ? C.metallicGreen : "#9AA3B0" }}>
                              {lang === "en" ? "Approve" : lang === "mr" ? "अप्रूव्ह करा" : "अप्रूव करें"}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          );
        })()}
      </div>
    );
  }

  if (detailView) {
    const page = detailPages[detailView];
    return (
      <div>
        <button onClick={() => setDetailView(null)} className="flex items-center gap-1 mb-3 p-3 rounded-full shadow-sm" style={{ background: C.marigold, color: "#000000", border: `1.5px solid ${C.marigoldDeep}` }}>
          <ChevronLeft size={18} strokeWidth={3} />
        </button>
        <h2 className="text-lg font-extrabold mb-3" style={{ color: C.ink }}>{page.title}</h2>
        {page.headerExtra}
        {page.items.length === 0 ? (
          <p className="text-xs text-center py-10" style={{ color: C.inkSoft }}>{page.emptyMsg}</p>
        ) : (
          <SearchableList items={page.items} renderItem={page.renderItem} textOf={personSearchText} lang={lang} />
        )}
      </div>
    );
  }

  // Change Log alert card — sits at the top of the Live Dashboard exactly
  // where the old standalone Bug Tracker card used to live, per explicit
  // request that "if anything comes up... inform the Admin on the Live
  // Dashboard, just where the bug tracker was placed before." Only renders
  // when there's actually something open (including anything the daily
  // health-check Routine logs here) -- tapping it jumps straight into
  // the Change Log tab (AdminBugTracker).
  const openChangeLogCount = (bugs || []).filter((b) => b.status !== "fixed").length;
  const criticalChangeLogCount = (bugs || []).filter((b) => b.status !== "fixed" && (b.severity === "critical" || b.severity === "high")).length;

  // (The always-visible morning/evening scan tile is ScanStatusTile below -- it reads systemHealth/* directly.)

  // --- Installs + KYC (four horizontal bars, owner 2026-11-10) -- one bar per bucket of partitionDriversByInstallAndKyc.
  const installKycMax = Math.max(instKyc.kycDone.length, instKyc.kycNotDone.length, instKyc.uninstalled.length, instKyc.wrongDetails.length, 1);
  const installKycBars = [
    { key: "kycDone", view: "installKycDone", list: instKyc.kycDone, color: "#1f9d55",
      label: lang === "en" ? "Installed · KYC done" : lang === "mr" ? "इन्स्टॉल · KYC पूर्ण" : "इंस्टॉल · KYC पूरा",
      sub: lang === "en" ? "Approved, all details present" : lang === "mr" ? "अप्रूव्ह्ड, सर्व माहिती आहे" : "अप्रूव्ड, पूरी जानकारी" },
    { key: "kycNotDone", view: "installKycNotDone", list: instKyc.kycNotDone, color: "#2a78d6",
      label: lang === "en" ? "Installed · KYC not done" : lang === "mr" ? "इन्स्टॉल · KYC बाकी" : "इंस्टॉल · KYC बाकी",
      sub: lang === "en" ? "Form not filled / waiting approval" : lang === "mr" ? "फॉर्म नाही / अप्रूव्हल बाकी" : "फॉर्म नहीं / अप्रूवल बाकी" },
    { key: "uninstalled", view: "uninstalled", list: instKyc.uninstalled, color: "#eb6834",
      label: lang === "en" ? "Uninstalled" : lang === "mr" ? "अनइन्स्टॉल" : "अनइंस्टॉल",
      sub: lang === "en" ? "Inactive 14+ days" : lang === "mr" ? "14+ दिवस निष्क्रिय" : "14+ दिन से निष्क्रिय" },
    { key: "wrongDetails", view: "installWrongDetails", list: instKyc.wrongDetails, color: "#c0392b",
      label: lang === "en" ? "Installed · wrong details" : lang === "mr" ? "इन्स्टॉल · चुकीची माहिती" : "इंस्टॉल · गलत जानकारी",
      sub: lang === "en" ? "Rejected, incomplete or impossible weight" : lang === "mr" ? "नाकारलेले, अपूर्ण किंवा अशक्य वजन" : "रिजेक्ट, अधूरा या असंभव वज़न" },
  ].map((b) => ({ ...b, count: b.list.length, pct: Math.round((b.list.length / installKycMax) * 100) }));

  // --- Bookings by Status (vertical columns) -- real counts over the
  // selected window, scoped by createdAt like every other "today/this
  // period" tile on this dashboard. Completed is deliberately excluded from
  // this chart (it dwarfs the rest and defeats the comparison) but is still
  // the real total shown in full on the Bookings tab via "View Details".
  const bookingChartSince = (() => {
    const d = new Date();
    d.setDate(d.getDate() - (bookingChartRangeDays - 1));
    d.setHours(0, 0, 0, 0);
    return d;
  })();
  const bookingsInChartRange = (bookings || []).filter((b) => {
    const d = b.createdAt?.toDate ? b.createdAt.toDate() : null;
    return d && d >= bookingChartSince;
  });
  const BOOKING_STATUS_BARS_DEF = [
    { key: "Ongoing", label: lang === "en" ? "Ongoing" : lang === "mr" ? "चालू" : "चालू", color: "#2a78d6",
      count: bookingsInChartRange.filter((b) => b.status === "Ongoing").length },
    { key: "Bidding", label: lang === "en" ? "Searching" : lang === "mr" ? "शोध सुरू" : "खोज जारी", color: "#eb6834",
      count: bookingsInChartRange.filter((b) => b.status === "Bidding").length },
    { key: "Cancelled", label: lang === "en" ? "Cancelled" : lang === "mr" ? "रद्द" : "रद्द", color: "#eda100",
      count: bookingsInChartRange.filter((b) => b.status === "Cancelled").length },
    { key: "Advance", label: lang === "en" ? "Advance" : lang === "mr" ? "अ‍ॅडव्हान्स" : "एडवांस", color: "#e87ba4",
      count: bookingsInChartRange.filter((b) => isFutureAdvance(b.scheduledFor) && b.status !== "Cancelled" && b.status !== "Completed").length },
  ];
  const BOOKING_BAR_MAX_PX = 96;
  const bookingBarMaxCount = Math.max(...BOOKING_STATUS_BARS_DEF.map((b) => b.count), 1);
  const bookingChartBars = BOOKING_STATUS_BARS_DEF.map((b) => ({
    ...b,
    barPx: Math.max(10, Math.round(BOOKING_BAR_MAX_PX * (b.count / bookingBarMaxCount))),
  }));

  // --- Earnings vs Expenses (line chart) -- real tripLog fares vs real
  // AdminExpenses entries, grouped by calendar day over the selected
  // window. One shared y-axis (never dual-axis -- see the dataviz skill):
  // Expenses reading low/flat against Earnings' scale is the accurate
  // story (healthy margin), not something to "fix" with a second axis.
  const dayKey = (d) => localDateKey(d);
  const financeDays = (() => {
    const out = [];
    for (let i = financeChartRangeDays - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      out.push({ key: dayKey(d), label: d.toLocaleDateString(lang === "en" ? "en-IN" : lang === "mr" ? "mr-IN" : "hi-IN", { day: "numeric", month: "short" }) });
    }
    return out;
  })();
  const earningsByDay = {};
  (tripLog || []).forEach((t) => {
    if (t.status !== "Ongoing" && t.status !== "Completed") return;
    const d = t.createdAt?.toDate ? t.createdAt.toDate() : null;
    if (!d) return;
    const k = dayKey(d);
    earningsByDay[k] = (earningsByDay[k] || 0) + (Number(t.fare) || 0);
  });
  const expensesByDay = {};
  (expenses || []).forEach((e) => {
    if (!e.date) return;
    expensesByDay[e.date] = (expensesByDay[e.date] || 0) + (Number(e.amount) || 0);
  });
  const financeEarningsSeries = financeDays.map((d) => earningsByDay[d.key] || 0);
  const financeExpensesSeries = financeDays.map((d) => expensesByDay[d.key] || 0);
  const niceCeil = (v) => {
    if (v <= 0) return 10;
    const exp = Math.floor(Math.log10(v));
    const base = Math.pow(10, exp);
    const mult = v / base;
    const niceMult = mult <= 1 ? 1 : mult <= 2 ? 2 : mult <= 5 ? 5 : 10;
    return niceMult * base;
  };
  const financeAxisMax = niceCeil(Math.max(...financeEarningsSeries, ...financeExpensesSeries, 1));
  // Plot area x:36-296 y:20(=max)-100(=0) within a 300x120 viewBox -- same
  // geometry on every range, since preserveAspectRatio="none" stretches it
  // to the container's real width regardless of point count.
  const financeValToY = (v) => 100 - (v / financeAxisMax) * 80;
  const financeIdxToX = (i, n) => (n <= 1 ? 36 : 36 + (296 - 36) * (i / (n - 1)));
  const toPoints = (series) => series.map((v, i) => `${financeIdxToX(i, series.length).toFixed(1)},${financeValToY(v).toFixed(1)}`).join(" ");
  const financeEarningsPoints = toPoints(financeEarningsSeries);
  const financeExpensesPoints = toPoints(financeExpensesSeries);
  // Thin the x-axis day labels so 30/90-day ranges don't crowd -- at most
  // ~7 evenly spaced labels regardless of range.
  const financeLabelCount = Math.min(financeDays.length, 7);
  const financeLabelIdx = new Set(
    Array.from({ length: financeLabelCount }, (_, i) => Math.round(i * (financeDays.length - 1) / Math.max(1, financeLabelCount - 1)))
  );
  const financeVisibleLabels = financeDays.map((d, i) => ({ ...d, show: financeLabelIdx.has(i) }));
  return (
    <div>
      <ScanStatusTile systemHealth={systemHealth} lang={lang} />
      {openChangeLogCount > 0 && (
        <button onClick={() => onNavigate("changelog")} className="w-full rounded-xl p-4 mb-5 shadow-sm text-left" style={{ background: criticalChangeLogCount > 0 ? C.safety : C.marigold, border: `1.5px solid ${criticalChangeLogCount > 0 ? C.safety : C.marigoldDeep}` }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-sm font-bold" style={{ color: criticalChangeLogCount > 0 ? "#FFFFFF" : "#000000" }}>
              <ClipboardList size={16} /> {lang === "en" ? "Change Log needs attention" : lang === "mr" ? "चेंज लॉगकडे लक्ष द्या" : "चेंज लॉग पर ध्यान दें"}
            </div>
            <span className="text-xs font-black px-2.5 py-1 rounded-full" style={{ background: criticalChangeLogCount > 0 ? "#FFFFFF" : C.marigoldDeep, color: criticalChangeLogCount > 0 ? C.safety : "#FFFFFF" }}>
              {openChangeLogCount}
            </span>
          </div>
          <p className="text-[11px] font-semibold mt-1" style={{ color: criticalChangeLogCount > 0 ? "#FFFFFF" : "#000000" }}>
            {lang === "en" ? `${openChangeLogCount} open (${criticalChangeLogCount} high/critical) — tap to review in Change Log` : lang === "mr" ? `${openChangeLogCount} उघड्या (${criticalChangeLogCount} हाय/क्रिटिकल) — Change Log मध्ये पाहण्यासाठी टॅप करा` : `${openChangeLogCount} खुले (${criticalChangeLogCount} हाई/क्रिटिकल) — Change Log में देखने के लिए टैप करें`}
          </p>
        </button>
      )}
      {/* Live Map -- the one KPI tile kept from the old stat-tile grid,
          restyled full-width/horizontal (title + subtitle + chevron) and
          shorter vertically instead of the square StatTile shape. */}
      <button onClick={() => setDetailView("liveMap")} className="w-full rounded-xl p-4 mb-5 shadow-sm flex items-center justify-between gap-3 text-left" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
        <div>
          <div className="text-sm font-bold flex items-center gap-1.5" style={{ color: C.ink }}>
            {/* Green dot = at least one driver is sharing a live location. */}
            <span className={`inline-block rounded-full ${liveMapLocatedCount > 0 ? "live-pulse" : ""}`} style={{ width: 8, height: 8, background: liveMapLocatedCount > 0 ? C.success : C.line }} />
            {lang === "en" ? "Live Map" : lang === "mr" ? "लाइव्ह मॅप" : "लाइव मैप"}
          </div>
          <div className="text-xs mt-0.5" style={{ color: C.inkSoft }}>{liveMapLocatedCount} {lang === "en" ? "drivers online right now" : lang === "mr" ? "ड्रायव्हर सध्या ऑनलाइन आहेत" : "ड्राइवर अभी ऑनलाइन हैं"}</div>
        </div>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.navy} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
      </button>

      {/* Installs + KYC -- four horizontal bars (owner 2026-11-10: replaces the old two-bar install / uninstall card): installed + KYC done, installed + KYC not done,
          uninstalled, installed with wrong details. Real counts from partitionDriversByInstallAndKyc; blocked drivers have their own tile below. */}
      <div data-install-kyc-card className="rounded-xl p-4 mb-5 shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
        <div className="text-sm font-bold mb-3" style={{ color: C.ink }}>{lang === "en" ? "Drivers: installs and KYC" : lang === "mr" ? "ड्रायव्हर्स: इन्स्टॉल्स आणि KYC" : "ड्राइवर: इंस्टॉल और KYC"}</div>
        <div className="flex flex-col gap-3">
          {installKycBars.map((b) => (
            <div key={b.key} data-install-kyc-bar={b.key} className="flex items-center gap-2">
              <span className="shrink-0 flex flex-col" style={{ width: 112, color: C.inkSoft }}>
                <span className="text-[10.5px] font-bold leading-tight">{b.label}</span>
                <span className="text-[9px] font-semibold leading-tight">{b.sub}</span>
              </span>
              <div className="flex-1 rounded-full overflow-hidden" style={{ height: 14, background: "#E8EDF5" }}>
                <div className="rounded-full" style={{ height: "100%", width: `${b.pct}%`, background: b.color }} title={`${b.count}`} />
              </div>
              <span className="shrink-0 text-[10.5px] font-extrabold text-right" style={{ width: 28, color: C.ink, fontFamily: monoFont }}>{b.count}</span>
              <button onClick={() => setDetailView(b.view)} className="shrink-0 text-[10px] font-bold underline">
                <span style={{ color: b.color }}>{lang === "en" ? "Details" : lang === "mr" ? "तपशील" : "विवरण"}</span>
              </button>
            </div>
          ))}
        </div>
        <button onClick={() => setDetailView("newRegistrations")} className="mt-3 text-[10px] font-bold underline" style={{ color: C.inkSoft }}>{lang === "en" ? "New registrations" : lang === "mr" ? "नवीन नोंदणी" : "नई रजिस्ट्रेशन"}</button>
      </div>

      {/* Blocked -- same full-width horizontal tile as Live Map; opens the
          Blocked page (blacklisted drivers + Unblock). Owner rule 2026-10-27:
          Blocked drivers no longer live inside the Uninstalled page. */}
      <button onClick={() => setDetailView("blocked")} className="w-full rounded-xl p-4 mb-5 shadow-sm flex items-center justify-between gap-3 text-left" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
        <div>
          <div className="text-sm font-bold flex items-center gap-1.5" style={{ color: C.ink }}>
            <span className="inline-block rounded-full" style={{ width: 8, height: 8, background: blacklistedDrivers.length > 0 ? C.safety : C.line }} />
            {lang === "en" ? "Blocked" : lang === "mr" ? "ब्लॉक्ड" : "ब्लॉक्ड"}
          </div>
          <div className="text-xs mt-0.5" style={{ color: C.inkSoft }}>{blacklistedDrivers.length} {lang === "en" ? "drivers blocked" : lang === "mr" ? "ड्रायव्हर ब्लॉक्ड आहेत" : "ड्राइवर ब्लॉक्ड हैं"}</div>
        </div>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.navy} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
      </button>

      {/* Customers -- how many have installed the app (owner 2026-11-10: "as there is a drivers section in the dashboard, add a customer section, just how many
          people have installed the app"). A customer account only exists once someone has installed the app and signed up, so the count is every customer
          account; customers are not tracked for inactivity the way drivers are (no last-seen stamp), so there is no uninstalled split here. Opens the Customers tab. */}
      <button data-customers-installed-tile onClick={() => onNavigate("customers")} className="w-full rounded-xl p-4 mb-5 shadow-sm flex items-center justify-between gap-3 text-left" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
        <div>
          <div className="text-sm font-bold flex items-center gap-1.5" style={{ color: C.ink }}>
            <span className="inline-block rounded-full" style={{ width: 8, height: 8, background: C.success }} />
            {lang === "en" ? "Customers" : lang === "mr" ? "ग्राहक" : "कस्टमर"}
          </div>
          <div className="text-xs mt-0.5" style={{ color: C.inkSoft }}><b data-customers-installed-count style={{ color: C.ink }}>{(customers || []).length}</b> {lang === "en" ? "customers have installed the app" : lang === "mr" ? "ग्राहकांनी अ‍ॅप इन्स्टॉल केले आहे" : "कस्टमर ने ऐप इंस्टॉल किया है"}</div>
        </div>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.navy} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
      </button>

      {/* Bookings by Status -- vertical columns, real counts from bookings
          over the selected window. Completed excluded (dwarfs the rest);
          still shown in full on the Bookings tab via View Details. */}
      <div className="rounded-xl p-4 mb-5 shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
        <div className="flex items-center justify-between mb-3">
          <div className="text-sm font-bold" style={{ color: C.ink }}>{lang === "en" ? "Bookings by Status" : lang === "mr" ? "स्टेटसनुसार बुकिंग्स" : "स्टेटस के अनुसार बुकिंग"}</div>
          <div className="flex items-center gap-2.5">
            <button onClick={() => cycleRangeDays(setBookingChartRangeDays)} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold" style={{ border: `1px solid ${C.line}`, color: C.inkSoft }}>
              <Clock size={11} /> {bookingChartRangeDays} {lang === "en" ? "Days" : lang === "mr" ? "दिवस" : "दिन"}
            </button>
            <button onClick={() => onNavigate("bookings")} className="text-[11px] font-bold underline" style={{ color: C.navy }}>
              {lang === "en" ? "View Details" : lang === "mr" ? "तपशील पहा" : "विवरण देखें"}
            </button>
          </div>
        </div>
        <div className="flex items-end gap-5" style={{ height: 132, paddingLeft: 4 }}>
          {bookingChartBars.map((b) => (
            <div key={b.key} className="flex flex-col items-center gap-1.5">
              <span className="text-[11px] font-extrabold" style={{ color: C.ink }}>{b.count}</span>
              <div style={{ width: 24, height: b.barPx, background: b.color, borderRadius: "8px 8px 0 0" }} title={`${b.label}: ${b.count}`} />
              <span className="text-[10px] font-bold" style={{ color: C.inkSoft }}>{b.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Earnings vs Expenses -- line chart, real tripLog fares vs real
          AdminExpenses entries, grouped by day over the selected window.
          Single shared y-axis (never dual-axis). */}
      <div className="rounded-xl p-4 mb-5 shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
        <div className="flex items-center justify-between mb-1">
          <div className="text-sm font-bold" style={{ color: C.ink }}>{lang === "en" ? "Earnings vs Expenses" : lang === "mr" ? "कमाई वि खर्च" : "कमाई बनाम खर्च"}</div>
          <div className="flex items-center gap-2.5">
            <button onClick={() => cycleRangeDays(setFinanceChartRangeDays)} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold" style={{ border: `1px solid ${C.line}`, color: C.inkSoft }}>
              <Clock size={11} /> {financeChartRangeDays} {lang === "en" ? "Days" : lang === "mr" ? "दिवस" : "दिन"}
            </button>
            <button onClick={() => onNavigate("finance")} className="text-[11px] font-bold underline" style={{ color: C.navy }}>
              {lang === "en" ? "View Details" : lang === "mr" ? "तपशील पहा" : "विवरण देखें"}
            </button>
          </div>
        </div>
        <div className="flex gap-3.5 mb-1.5">
          <span className="flex items-center gap-1.5 text-[10.5px] font-bold" style={{ color: C.inkSoft }}>
            <span className="inline-block rounded-full" style={{ width: 8, height: 8, background: "#2a78d6" }} />
            {lang === "en" ? "Earnings" : lang === "mr" ? "कमाई" : "कमाई"}
          </span>
          <span className="flex items-center gap-1.5 text-[10.5px] font-bold" style={{ color: C.inkSoft }}>
            <span className="inline-block rounded-full" style={{ width: 8, height: 8, background: "#eb6834" }} />
            {lang === "en" ? "Expenses" : lang === "mr" ? "खर्च" : "खर्च"}
          </span>
        </div>
        <svg width="100%" height="120" viewBox="0 0 300 120" preserveAspectRatio="none" style={{ overflow: "visible" }}>
          <text x="32" y="24" textAnchor="end" fontSize="9" fill="#9AA3B0">{fmt(financeAxisMax)}</text>
          <text x="32" y="64" textAnchor="end" fontSize="9" fill="#9AA3B0">{fmt(financeAxisMax / 2)}</text>
          <text x="32" y="104" textAnchor="end" fontSize="9" fill="#9AA3B0">0</text>
          <line x1="36" y1="20" x2="296" y2="20" stroke="#E8EDF5" strokeWidth="1" />
          <line x1="36" y1="60" x2="296" y2="60" stroke="#E8EDF5" strokeWidth="1" />
          <line x1="36" y1="100" x2="296" y2="100" stroke="#9AA3B0" strokeWidth="1" />
          <polyline points={financeEarningsPoints} fill="none" stroke="#2a78d6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={financeExpensesPoints} fill="none" stroke="#eb6834" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          {financeEarningsSeries.map((v, i) => {
            const n = financeEarningsSeries.length;
            const x = (n <= 1 ? 36 : 36 + (296 - 36) * (i / (n - 1))).toFixed(1);
            return <circle key={`e${i}`} cx={x} cy={financeValToY(v).toFixed(1)} r="4.5" fill="#2a78d6" stroke="#FFFFFF" strokeWidth="2"><title>{`${financeDays[i].label}: ${fmt(v)}`}</title></circle>;
          })}
          {financeExpensesSeries.map((v, i) => {
            const n = financeExpensesSeries.length;
            const x = (n <= 1 ? 36 : 36 + (296 - 36) * (i / (n - 1))).toFixed(1);
            return <circle key={`x${i}`} cx={x} cy={financeValToY(v).toFixed(1)} r="4.5" fill="#eb6834" stroke="#FFFFFF" strokeWidth="2"><title>{`${financeDays[i].label}: ${fmt(v)}`}</title></circle>;
          })}
        </svg>
        <div className="flex justify-between" style={{ paddingLeft: "12%" }}>
          {financeVisibleLabels.map((d) => (
            <span key={d.key} className="text-[9px] font-semibold" style={{ color: "#9AA3B0", opacity: d.show ? 1 : 0 }}>{d.label}</span>
          ))}
        </div>
      </div>

      <div className="rounded-xl p-4 shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
        <div className="text-sm font-bold mb-2 flex items-center gap-1.5" style={{ color: C.ink }}><Activity size={16} /> {lang === "en" ? "Recent Activity" : lang === "mr" ? "अलीकडील हालचाल" : "हाल की गतिविधि"}</div>
        {recentActivity.length === 0 ? (
          <p className="text-[11px]" style={{ color: C.inkSoft }}>{lang === "en" ? "No activity yet." : lang === "mr" ? "अजून कोणतीही हालचाल नाही." : "अभी तक कोई गतिविधि नहीं।"}</p>
        ) : (
          <div className="space-y-1.5">
            {recentActivity.map((b) => {
              const sm = statusMeta[b.status] || statusMeta.Bidding;
              return (
                <div key={b.id} className="rounded-lg p-2.5 flex items-center justify-between gap-2" style={{ background: C.bg }}>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold break-words min-w-0" style={{ color: C.ink }}>{b.returnTrip ? "↩ " : ""}{b.pickup} → {b.drop}</div>
                    <div className="text-[10px]" style={{ color: C.inkSoft }}>{b.driverName ? `${b.driverName}${fleetTag(b)} · ` : ""}{activityTime(b)}</div>
                  </div>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0" style={{ color: sm.color, background: sm.bg }}>{sm.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <button onClick={onLogout} className="w-full mt-5 rounded-lg py-3.5 text-base font-semibold flex items-center justify-center gap-1.5" style={{ color: C.safety, background: C.paper, border: `1.5px solid ${C.safety}` }}>
        <XCircle size={14} /> {lang === "en" ? "Logout" : lang === "mr" ? "लॉगआउट" : "लॉगआउट"}
      </button>
    </div>
  );
}

// Booked today / Cancelled today / Advance bookings -- moved out of the
// Live Dashboard's drill-down tiles (see AdminFleet) into their own
// top-level tab. Same isToday/isFutureAdvance-based derivations and the
// same RouteLine-based row rendering as before, just given a permanent
// home instead of a tap-to-drill-down page.
// DELETE RIDES RIGHT FROM THE BOOKINGS LISTS (owner 2026-11-25: "cant even delete the todays ride or advance ride at all ... be brutal"): a ride of ANY status -- today's, Advance, open, running --
// can be deleted from where it is listed. ONE ride at a time (owner 2026-11-25: "just keep the delete individual button only" -- the per-list "Delete all N" buttons were removed); two taps (a confirm step), then the server removes the ride together
// with what hangs off it (functions/rideDelete.js, mode "ids"); a failure shows its real reason.
function DeleteRideControls({ ids, onDelete, lang }) {
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (!onDelete || !ids.length) return null;
  const n = ids.length;
  const go = async () => {
    setBusy(true); setErr("");
    try { await onDelete(ids); setStep(0); }
    catch (e) { console.error("[deleteRides]", e); setErr(String((e && e.message) || e).slice(0, 160)); }
    finally { setBusy(false); }
  };
  return (
    <div data-delete-ride-controls="one" className="mt-1.5">
      {step === 0 ? (
        <button type="button" data-delete-ride-start onClick={() => setStep(1)} className="px-2.5 py-1 text-[11px] rounded-lg font-bold" style={{ color: C.safety, border: `1.5px solid ${C.safety}`, background: "#FFF1F1" }}>
          {(lang === "en" ? "Delete this ride" : lang === "mr" ? "ही राइड डिलीट करा" : "यह राइड डिलीट करें")}
        </button>
      ) : (
        <div className="rounded-lg p-2" style={{ border: `1.5px solid ${C.safety}`, background: "#FFF1F1" }}>
          <p className="text-[11px] font-bold mb-1.5" style={{ color: C.safety }}>
            {lang === "en" ? `Permanently delete ${n === 1 ? "this ride" : `${n} rides`} from everywhere (customer, driver, Admin, earnings)? It cannot be undone.`
              : lang === "mr" ? `${n === 1 ? "ही राइड" : `${n} राइड`} सगळीकडून (ग्राहक, ड्रायव्हर, अ‍ॅडमिन, कमाई) कायमची डिलीट करायची? परत येणार नाही.`
              : `${n === 1 ? "यह राइड" : `${n} राइड`} हर जगह से (ग्राहक, ड्राइवर, एडमिन, कमाई) हमेशा के लिए डिलीट करें? वापस नहीं आएगी।`}
          </p>
          {err && <p data-delete-ride-error className="text-[11px] font-bold mb-1.5" style={{ color: C.safety }}>{err}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => { setStep(0); setErr(""); }} className="flex-1 rounded-lg py-1.5 text-xs font-bold" style={{ background: C.bg, color: C.inkSoft, border: `1px solid ${C.line}` }}>{lang === "en" ? "No" : "नहीं"}</button>
            <button type="button" data-delete-ride-confirm disabled={busy} onClick={go} className="flex-1 rounded-lg py-1.5 text-xs font-bold text-white" style={{ background: C.safety }}>
              {busy ? (lang === "en" ? "Deleting…" : "डिलीट हो रहा है…") : (lang === "en" ? "Yes, delete" : lang === "mr" ? "हो, डिलीट करा" : "हाँ, डिलीट करें")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminBookings({ flowSessions, deleteCustomerFlowSessions, bookings, tripLog, lang, drivers, fleetVehicles, fleetPrivate, fareTiers, adminRouteFares, dieselPricePerLitre, returnPct, deleteRideIds }) {
  const [bookForCustomer, setBookForCustomer] = useState(null); // the prefill (from Customer activity) of the open "Book for this customer" sheet, or null
  const [customerActivityOpen, setCustomerActivityOpen] = useState(false);
  const [openLiveGroup, setOpenLiveGroup] = useState(null); // the ONE live group (Current / Current Return / Advance / Advance Return) whose list is open (owner 2026-11-23); null = all closed
  const isToday = (ts) => {
    const d = ts?.toDate ? ts.toDate() : null;
    if (!d) return false;
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  };
  const statusMeta = lang === "en"
    ? { Bidding: { label: "Awaiting bids", color: "#FFFFFF", bg: C.marigoldDeep }, Ongoing: { label: "Ongoing", color: "#FFFFFF", bg: C.marigoldDeep }, Completed: { label: "Completed", color: "#FFFFFF", bg: C.success }, Cancelled: { label: "Cancelled", color: "#FFFFFF", bg: C.safety } }
    : { Bidding: { label: "बिड बाकी", color: "#FFFFFF", bg: C.marigoldDeep }, Ongoing: { label: "चालू", color: "#FFFFFF", bg: C.marigoldDeep }, Completed: { label: "पूर्ण", color: "#FFFFFF", bg: C.success }, Cancelled: { label: "रद्द", color: "#FFFFFF", bg: C.safety } };
  // "Booked today" previously counted every Ongoing/Completed trip ever
  // logged (no date filter) despite the label — scoped to today like the
  // other trip-based tiles.
  const bookedTodayList = tripLog.filter((t) => (t.status === "Ongoing" || t.status === "Completed") && isToday(t.createdAt));
  const cancelledTodayList = (bookings || []).filter((b) => b.status === "Cancelled" && isToday(b.cancelledAt));
  // Any not-yet-finished booking scheduled for a future date, regardless of
  // whether it's still awaiting bids or already has a driver assigned.
  const advanceBookingsList = (bookings || []).filter((b) => isFutureAdvance(b.scheduledFor) && b.status !== "Cancelled" && b.status !== "Completed");

  // FOUR LIVE GROUPS (owner 2026-11-12): Current, Current Return, Advance, Advance Return -- every booking that is not finished yet, each row with the customer's
  // name, mobile and a Call button (the booking already carries customerName / customerMobile, so it fills in by itself, live).
  const groupTitles = {
    current: lang === "en" ? "Current" : lang === "mr" ? "करंट" : "करन्ट",
    currentReturn: lang === "en" ? "Current Return" : lang === "mr" ? "करंट रिटर्न" : "करन्ट रिटर्न",
    advance: lang === "en" ? "Advance" : lang === "mr" ? "अ‍ॅडव्हान्स" : "एडवांस",
    advanceReturn: lang === "en" ? "Advance Return" : lang === "mr" ? "अ‍ॅडव्हान्स रिटर्न" : "एडवांस रिटर्न",
  };
  const liveGroups = groupLiveBookings(bookings);
  const liveRow = (b) => (
    <div key={b.id} data-live-booking={b.id} className="rounded-lg p-2.5" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
      <RouteLine pickup={b.pickup} drop={b.drop} lang={lang} returnTrip={!!b.returnTrip} />
      <div className="flex items-center justify-between gap-2 mt-1.5">
        <div className="min-w-0">
          <div className="text-xs font-bold break-words min-w-0" style={{ color: C.ink }}>{b.customerName || (lang === "en" ? "Customer" : lang === "mr" ? "ग्राहक" : "ग्राहक")}</div>
          <div className="text-[11px]" style={{ color: C.inkSoft }}>{b.customerMobile || "—"}</div>
        </div>
        {b.customerMobile && (
          <a href={`tel:+91${b.customerMobile}`} data-live-booking-call className="shrink-0 p-2.5 rounded-lg flex items-center justify-center" style={{ background: C.success, color: "#FFFFFF" }} aria-label="Call"><Phone size={16} /></a>
        )}
      </div>
      <div className="text-[11px] mt-1" style={{ color: C.inkSoft }}>
        {b.scheduledFor ? `${b.scheduledFor} · ` : ""}{b.driverName || (lang === "en" ? "No driver yet" : lang === "mr" ? "ड्रायव्हर अजून नाही" : "अभी ड्राइवर नहीं")}{fleetTag(b)}{fareKmText(b, lang) ? ` · ${fareKmText(b, lang)}` : ""} · {statusMeta[b.status]?.label || (b.status === "AwaitingDriver" ? (lang === "en" ? "Searching" : lang === "mr" ? "शोधत आहे" : "खोज जारी") : b.status)}
      </div>
      <AdminFareInfo b={b} lang={lang} />
      {needsAdminPickupOtp(b) && <AdminPickupOtp bookingId={b.id} lang={lang} />}
    </div>
  );
  const liveSections = BOOKING_GROUP_KEYS.map((key) => ({
    key: `live-${key}`,
    title: groupTitles[key],
    emptyMsg: lang === "en" ? "Nothing live in this group." : lang === "mr" ? "या गटात सध्या काही नाही." : "इस समूह में अभी कुछ नहीं है।",
    items: liveGroups[key],
    renderItem: liveRow,
  }));

  // ALL RIDES, EVERY STATUS (owner 2026-11-25: "it's not showing the delete button for every booking in the bookings tab"): the four live groups + today's lists only show SOME bookings
  // (a ride finished before today, or with an unusual status, was in none of them, so it could never be deleted from here). This list holds EVERY booking, newest first, each with its Delete.
  const ALL_RIDES_SHOWN = 300;
  const rideMs = (b) => (b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : Number(b.createdAt) || 0);
  const allRides = [...(bookings || [])].sort((a, b) => rideMs(b) - rideMs(a));
  const allRidesSection = {
    key: "all-rides",
    title: lang === "en" ? "All rides · every status" : lang === "mr" ? "सर्व राइड · प्रत्येक स्थिती" : "सभी राइड · हर स्थिति",
    emptyMsg: lang === "en" ? "No rides." : lang === "mr" ? "कोणतीही राइड नाही." : "कोई राइड नहीं।",
    count: allRides.length,
    note: allRides.length > ALL_RIDES_SHOWN ? (lang === "en" ? `Showing the newest ${ALL_RIDES_SHOWN} of ${allRides.length} rides.` : lang === "mr" ? `${allRides.length} पैकी नवीन ${ALL_RIDES_SHOWN} राइड दाखवत आहे.` : `${allRides.length} में से नई ${ALL_RIDES_SHOWN} राइड दिखा रहे हैं।`) : null,
    items: allRides.slice(0, ALL_RIDES_SHOWN),
    renderItem: (b) => (
      <div key={b.id} data-all-ride={b.id} className="rounded-lg p-2.5" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
        <RouteLine pickup={b.pickup} drop={b.drop} lang={lang} returnTrip={!!b.returnTrip} />
        <div className="flex items-center justify-between gap-2 mt-1.5 flex-wrap">
          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full" style={{ background: statusMeta[b.status]?.bg || C.inkSoft, color: statusMeta[b.status]?.color || "#FFFFFF" }}>{statusMeta[b.status]?.label || b.status || "—"}</span>
          <span className="text-[10px] font-semibold" style={{ color: C.inkSoft }}>{rideMs(b) ? new Date(rideMs(b)).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true }) : "—"}{b.scheduledFor ? ` · 📅 ${b.scheduledFor}` : ""}</span>
        </div>
        <div className="text-[11px] mt-1 break-words" style={{ color: C.inkSoft }}>{b.customerName || "—"} {b.customerMobile ? `· ${b.customerMobile}` : ""} · {b.driverName || (lang === "en" ? "No driver" : lang === "mr" ? "ड्रायव्हर नाही" : "ड्राइवर नहीं")}{fleetTag(b)} · {fareKmText(b, lang)}</div>
      </div>
    ),
  };

  const sections = [
    ...liveSections,
    {
      key: "booked",
      title: lang === "en" ? "Booked today" : lang === "mr" ? "आज किती गाड्या बुक झाल्या" : "आज कितनी गाड़ियां बुक हुईं",
      emptyMsg: lang === "en" ? "No vehicles booked today yet." : lang === "mr" ? "आज अद्याप कोणतीही गाडी बुक झाली नाही." : "आज तक कोई गाड़ी बुक नहीं हुई।",
      items: bookedTodayList,
      renderItem: (t) => (
        <div key={t.id} className="rounded-lg p-2.5" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
          <RouteLine pickup={t.pickup} drop={t.drop} lang={lang} />
          <div className="text-[11px] mt-1" style={{ color: C.inkSoft }}>{t.driverName || "—"}{fleetTag(t)} · {fareKmText(t, lang)} · {statusMeta[t.status]?.label || t.status}</div>
        </div>
      ),
    },
    {
      key: "cancelled",
      title: lang === "en" ? "Cancelled today" : lang === "mr" ? "आज रद्द झाल्या" : "आज रद्द हुईं",
      emptyMsg: lang === "en" ? "Nothing cancelled today." : lang === "mr" ? "आज काहीही रद्द झाले नाही." : "आज कुछ भी रद्द नहीं हुआ।",
      items: cancelledTodayList,
      renderItem: (b) => (
        <div key={b.id} className="rounded-lg p-2.5" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
          <RouteLine pickup={b.pickup} drop={b.drop} lang={lang} returnTrip={!!b.returnTrip} />
          <div className="text-[11px] mt-1" style={{ color: C.inkSoft }}>{b.driverName || (lang === "en" ? "No driver assigned" : lang === "mr" ? "कोणताही ड्रायव्हर निश्चित झाला नाही" : "कोई ड्राइवर तय नहीं हुआ")}{fleetTag(b)}{fareKmText(b, lang) ? ` · ${fareKmText(b, lang)}` : ""}</div>
        </div>
      ),
    },
    {
      key: "advance",
      title: lang === "en" ? "Total advance bookings" : lang === "mr" ? "एकूण अ‍ॅडव्हान्स बुकिंग" : "कुल एडवांस बुकिंग",
      emptyMsg: lang === "en" ? "No advance bookings yet." : lang === "mr" ? "अजून कोणतीही अ‍ॅडव्हान्स बुकिंग नाही." : "अभी तक कोई एडवांस बुकिंग नहीं है।",
      items: advanceBookingsList,
      renderItem: (b) => (
        <div key={b.id} className="rounded-lg p-2.5" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
          <RouteLine pickup={b.pickup} drop={b.drop} lang={lang} returnTrip={!!b.returnTrip} />
          <div className="text-[11px] mt-1" style={{ color: C.inkSoft }}>{b.scheduledFor} · {b.driverName || (lang === "en" ? "Awaiting bids" : lang === "mr" ? "बोलीची वाट पाहत आहे" : "बोली का इंतज़ार")}{fleetTag(b)}{fareKmText(b, lang) ? ` · ${fareKmText(b, lang)}` : ""}</div>
        </div>
      ),
    },
    allRidesSection,
  ];

  return (
    <div className="space-y-5">
      {/* CUSTOMER ACTIVITY (owner 2026-11-12): every tap / step the customers make, even unfinished, in the four categories -- see src/AdminCustomerFlow.jsx. */}
      <button type="button" data-admin-customer-activity-btn onClick={() => setCustomerActivityOpen(true)} className="w-full rounded-xl py-3 text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm" style={{ background: C.paper, color: C.navy, border: `2px solid ${C.navy}` }}>
        <Eye size={16} /> {lang === "en" ? "Customer activity (every tap)" : lang === "mr" ? "ग्राहक हालचाल (प्रत्येक टॅप)" : "ग्राहक गतिविधि (हर टैप)"} · {(flowSessions || []).length}
      </button>
      {customerActivityOpen && <AdminCustomerFlow sessions={flowSessions || []} bookings={bookings} lang={lang} onBookFor={(pf) => setBookForCustomer(pf)} onDeleteSessions={deleteCustomerFlowSessions} onClose={() => setCustomerActivityOpen(false)} />}
      {bookForCustomer && <AdminBookForCustomer prefill={bookForCustomer} drivers={drivers} fleetVehicles={fleetVehicles} fleetPrivate={fleetPrivate} bookings={bookings} fareTiers={fareTiers} adminRouteFares={adminRouteFares} dieselPricePerLitre={dieselPricePerLitre} returnPct={returnPct} lang={lang} onClose={() => setBookForCustomer(null)} />}
      {sections.map((s) => {
        // The four live groups are DROPDOWNS (owner 2026-11-23: "the list needs to be in the dropdown and only one of them is open at a time"): closed by default, a tap on the header opens
        // that group's list and closes the one that was open, a tap on the open one closes it. Booked today / Cancelled today / Total advance bookings stay plain lists.
        const isGroup = s.key.startsWith("live-");
        const open = !isGroup || openLiveGroup === s.key;
        return (
        <div key={s.key} data-booking-section={s.key} data-booking-group={isGroup ? "" : undefined} data-open={isGroup ? String(open) : undefined} className="rounded-xl shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
          {isGroup ? (
            <button type="button" data-booking-group-toggle aria-expanded={open} onClick={() => setOpenLiveGroup(open ? null : s.key)} className="w-full flex items-center justify-between gap-2 p-4 text-left">
              <h3 className="text-sm font-bold min-w-0 break-words" style={{ color: C.ink }}>{s.title}</h3>
              <span className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-black px-2.5 py-1 rounded-full" style={{ background: C.bg, color: C.inkSoft }}>{s.items.length}</span>
                <ChevronDown size={18} color={C.ink} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
              </span>
            </button>
          ) : (
            <div className="flex items-center justify-between p-4 pb-0 mb-3">
              <h3 className="text-sm font-bold" style={{ color: C.ink }}>{s.title}</h3>
              <span className="text-xs font-black px-2.5 py-1 rounded-full" style={{ background: C.bg, color: C.inkSoft }}>{s.count ?? s.items.length}</span>
            </div>
          )}
          {open && (
            <div data-booking-group-list={isGroup ? "" : undefined} className="px-4 pb-4">
              {s.items.length === 0 ? (
                <p className="text-xs text-center py-6" style={{ color: C.inkSoft }}>{s.emptyMsg}</p>
              ) : (
                <>
                  {s.note && <p data-ride-list-note className="text-[11px] font-semibold mb-2" style={{ color: C.inkSoft }}>{s.note}</p>}
                  <SearchableList items={s.items} renderItem={(it) => (<div key={it.id}>{s.renderItem(it)}<DeleteRideControls ids={[it.id]} onDelete={deleteRideIds} lang={lang} /></div>)} textOf={bookingSearchText} lang={lang} />
                </>
              )}
            </div>
          )}
        </div>
        );
      })}
    </div>
  );
}

const BUG_SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };
const BUG_SEVERITY_COLOR = { critical: C.safety, high: C.safety, medium: C.marigoldDeep, low: C.inkSoft };
const BUG_SEVERITY_LABEL = { critical: "Critical", high: "High", medium: "Medium", low: "Low" };
// Broadened from a pure bug log into a general Change Log per explicit
// request -- every change worth remembering (a bug fix, a UI tweak, a
// Maps/permissions config change, a new feature) gets an entry here, not
// just defects. `type` is purely a filter/label; the underlying "bugs"
// Firestore collection and BUG_TRACKER_SEED array are unchanged, just no
// longer bug-only in what they hold.
const CHANGE_TYPE_LABEL = { bug: "Bug", feature: "Feature", ui: "UI", config: "Config", security: "Security" };
const CHANGE_TYPE_COLOR = { bug: C.safety, feature: C.navy, ui: C.marigoldDeep, config: C.metallicGreen, security: "#8B0000" };

// fixedAt is written three different ways -- a live Firestore write via
// serverTimestamp() comes back as a real Firestore Timestamp object (with
// .seconds/.nanoseconds, or a .toMillis() method depending on SDK path),
// some other live write path stamps a plain ms number directly, and
// BUG_TRACKER_SEED's own entries just carry a plain "YYYY-MM-DD" string --
// this normalizes all three into ms so sorting/aging/display all agree.
// A Timestamp object used to fall through to `new Date(timestampObject)`,
// which silently produces Invalid Date (NaN) rather than throwing -- the
// old NaN-guard then returned 0 (epoch), which is why "Fixed 20737 days
// ago" showed up for every entry actually fixed via this write path: that
// IS Date.now() - epoch in days.
function fixedAtMs(b) {
  if (typeof b.fixedAt === "number") return b.fixedAt;
  if (b.fixedAt && typeof b.fixedAt.toMillis === "function") return b.fixedAt.toMillis();
  if (b.fixedAt && typeof b.fixedAt.seconds === "number") {
    return b.fixedAt.seconds * 1000 + Math.floor((b.fixedAt.nanoseconds || 0) / 1e6);
  }
  if (b.fixedAt) {
    const t = new Date(b.fixedAt).getTime();
    return Number.isNaN(t) ? 0 : t;
  }
  return 0;
}
// How long a fix stays in the "Recently Fixed" group before falling back
// to "Fixed Earlier" -- see the Recently/Earlier split in AdminBugTracker.
const RECENT_FIX_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
// "3d ago"/"2w ago" style phrasing so a fix's age reads at a glance
// instead of everyone having to mentally diff today's date against an
// ISO string -- same reasoning as the Recently/Earlier grouping itself.
// Plain day count, always -- no week/month rollup and no "today"/
// "yesterday" special-casing, per explicit request to just use numbers.
function relativeFixedLabel(ms, lang) {
  const days = Math.max(0, Math.floor((Date.now() - ms) / (24 * 60 * 60 * 1000)));
  if (lang === "en") return `${days} day${days === 1 ? "" : "s"} ago`;
  if (lang === "mr") return `${days} ${days === 1 ? "दिवसापूर्वी" : "दिवसांपूर्वी"}`;
  return `${days} दिन पहले`;
}

// Admin's internal Change Log (see AdminSettings, where this now lives) —
// a running record of what's actually changed in this app: bugs found and
// fixed, features added, UI tweaks, config/permissions changes. Seeded
// once per new entry with BUG_TRACKER_SEED and added to over time via the
// form below. Nothing here is customer/driver-facing.
// A fixed Change Log entry's own card -- pulled out of AdminBugTracker
// since it's now rendered from two separate groups (Recently Fixed /
// Fixed Earlier, see RECENT_FIX_WINDOW_MS) instead of one flat list.
// Simpler than the open-entry card: no severity border/badge, no
// resolving state (only an open entry can be mid-resolve), just the
// title, type-free summary, resolution note, and a relative "Nd/w/mo
// ago" fixedAt label (see relativeFixedLabel) next to the exact date.
function FixedChangeLogCard({ b, lang, setBugStatus }) {
  return (
    <div className="rounded-xl p-3" style={{ background: C.paper, border: `1.5px solid ${C.line}`, opacity: 0.7 }}>
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs font-bold" style={{ color: C.ink }}>
          {b.number != null && <span style={{ color: C.inkSoft }}>#{b.number} </span>}
          {b.title}
        </div>
        <span className="text-[9px] font-black px-2 py-0.5 rounded-full shrink-0" style={{ background: C.success, color: "#FFFFFF" }}>
          {lang === "en" ? "FIXED" : lang === "mr" ? "फिक्स्ड" : "फिक्स्ड"}
        </span>
      </div>
      {b.area && <div className="text-[10px] font-semibold mt-0.5" style={{ color: C.marigoldDeep }}>{b.area}</div>}
      {b.resolutionNote && <p className="text-[10px] italic mt-1" style={{ color: C.inkSoft }}>{b.resolutionNote}</p>}
      <div className="flex items-center justify-between mt-2">
        <span className="text-[10px]" style={{ color: C.inkSoft }}>
          {lang === "en" ? "Found" : lang === "mr" ? "सापडले" : "मिला"} {b.foundAt || "—"}
          {b.fixedAt && ` · ${lang === "en" ? "Fixed" : lang === "mr" ? "फिक्स्ड" : "फिक्स्ड"} ${relativeFixedLabel(fixedAtMs(b), lang)} (${fixedAtMs(b) ? new Date(fixedAtMs(b)).toISOString().slice(0, 10) : b.fixedAt})`}
        </span>
        <button onClick={() => setBugStatus(b.id, "open")} className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg" style={{ background: C.paper, color: C.inkSoft, border: `1px solid ${C.line}` }}>
          {lang === "en" ? "Reopen" : lang === "mr" ? "पुन्हा उघडा" : "फिर से खोलें"}
        </button>
      </div>
    </div>
  );
}

function AdminBugTracker({ bugs, setBugStatus, addBug, lang }) {
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState({ title: "", description: "", area: "", severity: "medium", type: "bug" });
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [resolvingId, setResolvingId] = useState(null);
  // OLD ENTRIES TUCKED AWAY (owner 2026-11-03, handwritten note: "in the Change Log remove the old changes, list the new"): the page
  // opens with open items + RECENTLY fixed ones only; everything fixed earlier sits behind one "Old changes (N)" button. Nothing is
  // deleted -- a search, a # jump or a type filter still looks through the old ones too.
  const [showOld, setShowOld] = useState(false);
  const q = query.trim().toLowerCase();
  // A pure number in the search box means "jump to #N" -- an EXACT match
  // on that entry's permanent number (see addBug's own comment), not a
  // substring search, so typing "7" surfaces #7 only and not #17/#27/#71
  // too. Anything else still does the normal substring text search.
  const isNumberSearch = q.length > 0 && /^\d+$/.test(q);
  const filtered = (bugs || []).filter((b) => {
    if (typeFilter !== "all" && (b.type || "bug") !== typeFilter) return false;
    if (!q) return true;
    if (isNumberSearch) return String(b.number ?? "") === q;
    return [b.title, b.description, b.area].some((f) => (f || "").toLowerCase().includes(q));
  });
  // Open/resolving entries sort by severity (worst first), same as
  // before. Fixed entries now sort by HOW RECENTLY they were fixed
  // (newest first) instead of severity -- severity stops being the
  // useful axis once something's actually fixed; recency is what tells
  // an admin scanning the log "what did we just fix" vs "what's been
  // settled for a while". Split further into Recently Fixed / Fixed
  // Earlier groups at render time (RECENT_FIX_WINDOW_MS) so that
  // distinction is visible at a glance, not just in sort order.
  const openSorted = filtered.filter((b) => b.status !== "fixed")
    .sort((a, b) => (BUG_SEVERITY_ORDER[a.severity] ?? 9) - (BUG_SEVERITY_ORDER[b.severity] ?? 9));
  const fixedSorted = filtered.filter((b) => b.status === "fixed")
    .sort((a, b) => fixedAtMs(b) - fixedAtMs(a));
  const recentlyFixed = fixedSorted.filter((b) => Date.now() - fixedAtMs(b) <= RECENT_FIX_WINDOW_MS);
  const fixedEarlier = fixedSorted.filter((b) => Date.now() - fixedAtMs(b) > RECENT_FIX_WINDOW_MS);
  const submit = () => {
    if (!draft.title.trim()) return;
    addBug({ title: draft.title.trim(), description: draft.description.trim(), area: draft.area.trim(), severity: draft.severity, type: draft.type });
    setDraft({ title: "", description: "", area: "", severity: "medium", type: "bug" });
    setShowForm(false);
  };
  // Resolve now runs server-side (see functions/index.js:
  // resolveChangeLogEntry) instead of the browser flipping status itself —
  // the function marks the entry "resolving" immediately (every admin
  // session sees it live, not just this tab), runs any real registered
  // data remedy against live Firestore data, then has Claude verify/report
  // and settles the entry on "fixed" or back to "open" with a note either
  // way. resolvingId here is just an immediate local lock against a
  // double-click while the call is in flight -- b.status === "resolving"
  // (from Firestore) is what actually tracks progress across sessions.
  const resolve = async (b) => {
    setResolvingId(b.id);
    try {
      await resolveChangeLogEntry(b.id);
    } catch (e) {
      console.error("[resolve]", e);
    }
    setResolvingId(null);
  };
  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold" style={{ color: C.ink }}>{lang === "en" ? "Change Log" : lang === "mr" ? "चेंज लॉग" : "चेंज लॉग"}</h2>
        <button onClick={() => setShowForm((v) => !v)} className="flex items-center gap-1 text-xs font-bold px-3 py-2 rounded-lg" style={{ background: C.marigoldDeep, color: "#FFFFFF" }}>
          <Plus size={13} /> {lang === "en" ? "Log a change" : lang === "mr" ? "बदल नोंदवा" : "बदलाव दर्ज करें"}
        </button>
      </div>
      <input value={query} onChange={(e) => setQuery(e.target.value)}
        placeholder={lang === "en" ? "Search changes, or type a # to jump to it..." : lang === "mr" ? "बदल शोधा, किंवा थेट जाण्यासाठी # टाका..." : "बदलाव खोजें, या सीधे जाने के लिए # डालें..."}
        className="w-full rounded-lg px-3 py-2.5 text-xs outline-none mb-2" style={{ border: `1px solid ${C.line}`, color: C.ink, background: C.paper }} />
      <div className="flex gap-1.5 mb-3 overflow-x-auto pb-0.5">
        {["all", ...Object.keys(CHANGE_TYPE_LABEL)].map((t) => (
          <button key={t} onClick={() => setTypeFilter(t)} className="shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold"
            style={{ background: typeFilter === t ? C.navy : C.bg, color: typeFilter === t ? "#fff" : C.inkSoft, border: `1px solid ${typeFilter === t ? C.navy : C.line}` }}>
            {t === "all" ? (lang === "en" ? "All" : lang === "mr" ? "सर्व" : "सभी") : CHANGE_TYPE_LABEL[t]}
          </button>
        ))}
      </div>
      {showForm && (
        <div className="rounded-xl p-3 mb-4 space-y-2" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
          <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder={lang === "en" ? "Title" : lang === "mr" ? "शीर्षक" : "शीर्षक"}
            className="w-full rounded-lg px-3 py-2 text-xs outline-none" style={{ border: `1px solid ${C.line}`, color: C.ink }} />
          <textarea value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} rows={3} placeholder={lang === "en" ? "What changed, and why" : lang === "mr" ? "काय बदलले, आणि का" : "क्या बदला, और क्यों"}
            className="w-full rounded-lg px-3 py-2 text-xs outline-none" style={{ border: `1px solid ${C.line}`, color: C.ink }} />
          <input value={draft.area} onChange={(e) => setDraft({ ...draft, area: e.target.value })} placeholder={lang === "en" ? "Area (e.g. Driver KYC)" : lang === "mr" ? "क्षेत्र (उदा. ड्रायव्हर KYC)" : "क्षेत्र (जैसे ड्राइवर KYC)"}
            className="w-full rounded-lg px-3 py-2 text-xs outline-none" style={{ border: `1px solid ${C.line}`, color: C.ink }} />
          <div className="flex gap-1.5 flex-wrap">
            {Object.keys(CHANGE_TYPE_LABEL).map((t) => (
              <button key={t} onClick={() => setDraft({ ...draft, type: t })} className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold"
                style={{ background: draft.type === t ? CHANGE_TYPE_COLOR[t] : C.bg, color: draft.type === t ? "#FFFFFF" : C.inkSoft, border: `1.5px solid ${CHANGE_TYPE_COLOR[t]}` }}>
                {CHANGE_TYPE_LABEL[t]}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            {Object.keys(BUG_SEVERITY_LABEL).map((s) => (
              <button key={s} onClick={() => setDraft({ ...draft, severity: s })} className="flex-1 rounded-lg py-2 text-[11px] font-bold"
                style={{ background: draft.severity === s ? BUG_SEVERITY_COLOR[s] : C.bg, color: draft.severity === s ? "#FFFFFF" : C.inkSoft, border: `1.5px solid ${BUG_SEVERITY_COLOR[s]}` }}>
                {BUG_SEVERITY_LABEL[s]}
              </button>
            ))}
          </div>
          <button onClick={submit} disabled={!draft.title.trim()} className="w-full rounded-lg py-2.5 text-sm font-bold"
            style={{ background: draft.title.trim() ? C.metallicGreen : "#E5EAF2", color: draft.title.trim() ? "#fff" : "#9AA3B0" }}>
            {lang === "en" ? "Save" : lang === "mr" ? "सेव्ह करा" : "सेव करें"}
          </button>
        </div>
      )}
      {filtered.length === 0 ? (
        <p className="text-xs text-center py-10" style={{ color: C.inkSoft }}>{q || typeFilter !== "all" ? (lang === "en" ? "Nothing matches." : lang === "mr" ? "काहीही जुळत नाही." : "कुछ भी मेल नहीं खाता।") : (lang === "en" ? "No changes logged yet." : lang === "mr" ? "अजून कोणताही बदल नोंदवलेला नाही." : "अभी तक कोई बदलाव दर्ज नहीं हुआ।")}</p>
      ) : (
        <div className="space-y-2">
          {openSorted.map((b) => {
            const type = b.type || "bug";
            const resolving = resolvingId === b.id || b.status === "resolving";
            return (
              <div key={b.id} className="rounded-xl p-3" style={{ background: C.paper, border: `1.5px solid ${BUG_SEVERITY_COLOR[b.severity] || C.line}` }}>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-bold" style={{ color: C.ink }}>
                    {b.number != null && <span style={{ color: C.inkSoft }}>#{b.number} </span>}
                    {b.title}
                  </div>
                  <span className="text-[9px] font-black px-2 py-0.5 rounded-full shrink-0" style={{ background: resolving ? C.marigoldDeep : (BUG_SEVERITY_COLOR[b.severity] || C.inkSoft), color: "#FFFFFF" }}>
                    {resolving ? (lang === "en" ? "RESOLVING…" : lang === "mr" ? "सोडवत आहे…" : "हल हो रहा है…") : (BUG_SEVERITY_LABEL[b.severity] || b.severity || "").toUpperCase()}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded" style={{ background: CHANGE_TYPE_COLOR[type] || C.inkSoft, color: "#fff" }}>{CHANGE_TYPE_LABEL[type] || type}</span>
                  {b.area && <div className="text-[10px] font-semibold" style={{ color: C.marigoldDeep }}>{b.area}</div>}
                </div>
                {b.resolutionNote && <p className="text-[10px] italic mt-1" style={{ color: C.inkSoft }}>{b.resolutionNote}</p>}
                <div className="flex items-center justify-between mt-2">
                  <span className="text-[10px]" style={{ color: C.inkSoft }}>
                    {lang === "en" ? "Found" : lang === "mr" ? "सापडले" : "मिला"} {b.foundAt || "—"}
                  </span>
                  <div className="flex items-center gap-2">
                    {/* Manual fallback -- only shown when not mid-resolve,
                        for exactly the case where the automated Resolve
                        (resolveChangeLogEntry -> Claude) is broken (e.g.
                        the ANTHROPIC_API_KEY/model call itself failing)
                        and the admin already knows this is genuinely fine
                        and just wants to clear it, same as before Resolve
                        called Claude at all. */}
                    {!resolving && (
                      <button onClick={() => setBugStatus(b.id, "fixed", lang === "en" ? "Marked fixed manually by admin (automated check unavailable)." : lang === "mr" ? "अ‍ॅडमिनने मॅन्युअली फिक्स्ड मार्क केले (ऑटोमेटेड चेक उपलब्ध नाही)." : "एडमिन द्वारा मैन्युअली फिक्स्ड मार्क किया गया (ऑटोमेटेड चेक उपलब्ध नहीं)।")}
                        className="text-[10px] font-semibold underline" style={{ color: C.inkSoft }}>
                        {lang === "en" ? "Mark fixed manually" : lang === "mr" ? "मॅन्युअली फिक्स्ड मार्क करा" : "मैन्युअली फिक्स्ड मार्क करें"}
                      </button>
                    )}
                    <button onClick={() => resolve(b)} disabled={resolving} className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg" style={{ background: C.metallicGreen, color: "#FFFFFF", opacity: resolving ? 0.6 : 1 }}>
                      {resolving ? (lang === "en" ? "Resolving…" : lang === "mr" ? "सोडवत आहे…" : "हल हो रहा है…") : (lang === "en" ? "Resolve" : lang === "mr" ? "सोडवा" : "हल करें")}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {/* Fixed entries split into two groups (RECENT_FIX_WINDOW_MS)
              instead of one undifferentiated pile at the bottom -- per
              explicit request, there was previously no way to tell a fix
              from this morning apart from one from a month ago without
              reading every single date by hand. */}
          {recentlyFixed.length > 0 && (
            <>
              <div className="pt-2 pb-0.5 text-[10px] font-black uppercase tracking-wide" style={{ color: C.inkSoft }}>
                {lang === "en" ? "Recently Fixed" : lang === "mr" ? "अलीकडे फिक्स्ड" : "हाल ही में फिक्स्ड"}
              </div>
              {recentlyFixed.map((b) => (
                <FixedChangeLogCard key={b.id} b={b} lang={lang} setBugStatus={setBugStatus} />
              ))}
            </>
          )}
          {fixedEarlier.length > 0 && (
            <>
              {!q && typeFilter === "all" && (
                <button type="button" data-old-changes onClick={() => setShowOld((v) => !v)} className="w-full rounded-lg py-2.5 text-xs font-bold mt-1" style={{ background: C.bg, color: C.inkSoft, border: `1px solid ${C.line}` }}>
                  {showOld
                    ? (lang === "en" ? "Hide old changes" : lang === "mr" ? "जुने बदल लपवा" : "पुराने बदलाव छुपाएँ")
                    : (lang === "en" ? `Old changes (${fixedEarlier.length})` : lang === "mr" ? `जुने बदल (${fixedEarlier.length})` : `पुराने बदलाव (${fixedEarlier.length})`)}
                </button>
              )}
              {(showOld || q || typeFilter !== "all") && (
                <>
                  <div className="pt-2 pb-0.5 text-[10px] font-black uppercase tracking-wide" style={{ color: C.inkSoft }}>
                    {lang === "en" ? "Fixed Earlier" : lang === "mr" ? "आधी फिक्स्ड" : "पहले फिक्स्ड"}
                  </div>
                  {fixedEarlier.map((b) => (
                    <FixedChangeLogCard key={b.id} b={b} lang={lang} setBugStatus={setBugStatus} />
                  ))}
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// Percent-difference judgment between a driver's own submitted quote and
// the system's resolved rate for the same route+tier -- the guide's own
// judge() (section 9): within ±15% is a reasonable real-world quote
// (green), 15-30% off is worth a second look (amber), 30%+ is probably a
// mistake or a driver testing the form (red). Never used to adjust
// anything automatically -- purely a signal for Admin's own eyes.
function judgeRate(driverQuote, systemRate) {
  if (!systemRate) return null;
  const diff = ((driverQuote - systemRate) / systemRate) * 100;
  const a = Math.abs(diff);
  return { diff, a, cls: a <= 15 ? "ok" : a <= 30 ? "warn" : "bad" };
}
const JUDGE_COLOR = { ok: C.success, warn: C.marigoldDeep, bad: C.safety };

// THE NEW SAVED ROUTES (owner 2026-12-13: "Create a new Saved Route (Admin) to save the route fare prices that we are going to fetch from the bookings and average those to save the rate in
// database"): one row per route + vehicle category = the average of the newest (up to) 5 completed agreed-fare trips (at least 3; the server, functions/agreedFare.js planRouteAverage).
// For Admin's information ONLY: no fare reads this list. Remove = deletes the row; the next completed trip on that route writes it again.
// FARE ROUTES (owner 2026-12-13: "a separate saved route for the new fare system which grasps every fare price entered during the booking ... a single entry for same / similar pickup drop
// location and under it different price applied to it under the dropdown"): ONE row per route (pickup AND drop each within 3 km), a dropdown with EVERY agreed fare filed under it --
// written only by the server (recordAgreedFareRoute); Admin may delete a route or remove a single typo fare. Information only: no fare calculation reads it.
function AdminFareRoutes({ fareRoutes, lang }) {
  const T = (en, hi, mr) => (lang === "en" ? en : lang === "mr" ? mr : hi);
  const [boxOpen, setBoxOpen] = useState(false); // the whole list sits in one closed box (owner 2026-12-12: the list got too long)
  const [openId, setOpenId] = useState(null);
  const [confirm, setConfirm] = useState(null); // `route:<id>` or `fare:<id>:<bookingId>`
  const rows = [...(fareRoutes || [])].filter((r) => r && r.fares && Object.keys(r.fares).length > 0).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const entriesOf = (r) => Object.entries(r.fares || {}).map(([bookingId, e]) => ({ bookingId, ...e })).sort((x, y) => (y.at || 0) - (x.at || 0));
  const when = (ms) => { if (!ms) return ""; const d = new Date(ms); const p2 = (n) => String(n).padStart(2, "0"); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  return (
    <div data-fare-routes className="mb-6 rounded-2xl" style={{ background: C.paper, border: `2px solid ${C.line}` }}>
      <button type="button" data-fare-routes-toggle onClick={() => setBoxOpen((o) => !o)} className="w-full flex items-center justify-between gap-2 p-3 text-left">
        <span className="text-base font-extrabold" style={{ color: C.ink }}>{T("Agreed fare", "तय किराया", "ठरलेले भाडे")} · {rows.length}</span>
        <ChevronDown size={20} color={C.inkSoft} className="shrink-0" style={{ transform: boxOpen ? "rotate(180deg)" : "none" }} />
      </button>
      {boxOpen && (
      <div data-fare-routes-body className="px-3 pb-3">
      <p className="text-[11px] mb-3" style={{ color: C.inkSoft }}>
        {T("Every fare agreed on a call is filed here, one row per route (same or similar Pickup and Drop, within 3 km). Open a row to see the different prices applied to it. For information only -- it does not set any price.",
          "कॉल पर तय हुआ हर किराया यहाँ दर्ज होता है, हर रूट की एक पंक्ति (एक जैसे पिकअप और ड्रॉप, 3 किमी के भीतर)। उस पर लगे अलग-अलग भाव देखने के लिए पंक्ति खोलें। सिर्फ़ जानकारी के लिए -- यह कोई भाव तय नहीं करता।",
          "कॉलवर ठरलेले प्रत्येक भाडे येथे नोंदवले जाते, प्रत्येक रूटची एक ओळ (सारखे पिकअप आणि ड्रॉप, 3 किमीच्या आत). त्यावर लावलेले वेगवेगळे दर पाहण्यासाठी ओळ उघडा. फक्त माहितीसाठी -- हे कोणताही दर ठरवत नाही.")}
      </p>
      {rows.length === 0 ? (
        <p data-fare-routes-empty className="text-xs text-center py-8 rounded-xl" style={{ color: C.inkSoft, background: C.paper, border: `1px solid ${C.line}` }}>
          {T("No fare filed yet. A route appears here as soon as a customer and a driver agree a fare on a new booking.", "अभी कोई किराया दर्ज नहीं है। नई बुकिंग पर ग्राहक और ड्राइवर के किराया तय करते ही रूट यहाँ दिखेगा।", "अजून कोणतेही भाडे नोंदवलेले नाही. नवीन बुकिंगवर ग्राहक आणि ड्रायव्हरने भाडे ठरवताच रूट येथे दिसेल.")}
        </p>
      ) : (
        <SearchableList items={rows} lang={lang}
          placeholder={T("Search by pickup or drop...", "पिकअप या ड्रॉप से खोजें...", "पिकअप किंवा ड्रॉपने शोधा...")}
          textOf={(r) => [r.pickupName, r.dropName].filter(Boolean).join(" ")}
          renderItem={(r) => {
            const list = entriesOf(r), fares = list.map((e) => e.fare), open = openId === r.id;
            return (
              <div key={r.id} data-fare-route-row className="rounded-xl mb-2" style={{ background: C.paper, border: `1.5px solid ${C.line}` }}>
                <button type="button" data-fare-route-toggle onClick={() => { setOpenId(open ? null : r.id); setConfirm(null); }} className="w-full flex items-start justify-between gap-2 p-3 text-left">
                  <span className="min-w-0">
                    <span className="block text-xs font-bold break-words" style={{ color: C.ink }}>{r.pickupName}</span>
                    <span className="block text-xs font-bold break-words" style={{ color: C.ink }}>→ {r.dropName}</span>
                    <span className="block text-[11px] mt-0.5" style={{ color: C.inkSoft }}>
                      {list.length} {T(list.length === 1 ? "fare" : "fares", "किराये", "भाडी")} · {fmt(Math.min(...fares))}{Math.min(...fares) !== Math.max(...fares) ? ` – ${fmt(Math.max(...fares))}` : ""}{r.estimatedKm != null ? ` · ${formatTripKm(r.estimatedKm, lang)}` : ""}
                    </span>
                  </span>
                  <ChevronDown size={18} color={C.inkSoft} className="shrink-0 mt-1" style={{ transform: open ? "rotate(180deg)" : "none" }} />
                </button>
                {open && (
                  <div data-fare-route-fares className="px-3 pb-3 space-y-1.5">
                    {list.map((e) => {
                      const key = `fare:${r.id}:${e.bookingId}`;
                      return (
                        <div key={e.bookingId} data-fare-route-fare className="rounded-lg px-2.5 py-2" style={{ background: C.bg, border: `1px solid ${C.line}` }}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-base font-black" style={{ color: C.navy }}>{fmt(e.fare)}</span>
                            <span className="text-[11px] font-semibold text-right break-words min-w-0" style={{ color: C.inkSoft }}>{when(e.at)}</span>
                          </div>
                          <div className="text-[11px] mt-0.5 break-words" style={{ color: C.inkSoft }}>
                            {(e.categoryKg || e.tierMaxKg) ? vehicleCategoryText(e.categoryKg || e.tierMaxKg, lang) : ""}
                            {" · "}{T("entered by", "डाला", "टाकले")} {e.by === "customer" ? T("customer", "ग्राहक ने", "ग्राहकाने") : T("driver", "ड्राइवर ने", "ड्रायव्हरने")}
                            {e.returnTrip ? ` · ${T("Round trip", "राउंड ट्रिप", "राउंड ट्रिप")}` : ""}{e.adminBooked ? ` · ${T("Admin booked", "एडमिन ने बुक किया", "अ‍ॅडमिनने बुक केले")}` : ""}
                          </div>
                          <div className="flex items-center justify-end gap-2 mt-1">
                            {confirm === key ? (
                              <>
                                <button onClick={() => { removeDocFields("fareRoutes", r.id, [`fares.${e.bookingId}`]).catch((err) => console.error(err)); setConfirm(null); }} className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg" style={{ background: C.safety, color: "#fff" }}>{T("Yes, remove this fare", "हाँ, यह किराया हटाएँ", "होय, हे भाडे काढा")}</button>
                                <button onClick={() => setConfirm(null)} className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg" style={{ background: "#E5EAF2", color: C.ink }}>{T("No", "नहीं", "नाही")}</button>
                              </>
                            ) : (
                              <button onClick={() => setConfirm(key)} className="text-[11px] font-bold px-2.5 py-1 rounded-lg" style={{ color: C.safety, border: `1px solid ${C.safety}` }}>{T("Remove fare", "किराया हटाएँ", "भाडे काढा")}</button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    <div className="flex items-center justify-end gap-2 pt-1">
                      {confirm === `route:${r.id}` ? (
                        <>
                          <button onClick={() => { removeDoc("fareRoutes", r.id).catch((err) => console.error(err)); setConfirm(null); setOpenId(null); }} className="text-xs font-bold px-3 py-2 rounded-lg" style={{ background: C.safety, color: "#fff" }}>{T("Yes, delete this route", "हाँ, यह रूट हटाएँ", "होय, हा रूट काढा")}</button>
                          <button onClick={() => setConfirm(null)} className="text-xs font-bold px-3 py-2 rounded-lg" style={{ background: "#E5EAF2", color: C.ink }}>{T("No", "नहीं", "नाही")}</button>
                        </>
                      ) : (
                        <button onClick={() => setConfirm(`route:${r.id}`)} className="text-xs font-bold px-3 py-1.5 rounded-lg" style={{ color: C.safety, border: `1px solid ${C.safety}` }}>{T("Delete route", "रूट हटाएँ", "रूट काढा")}</button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          }} />
      )}
      </div>
      )}
    </div>
  );
}

function AdminRouteAverages({ routeAverages, fareTiers, lang }) {
  const T = (en, hi, mr) => (lang === "en" ? en : lang === "mr" ? mr : hi);
  const [confirmId, setConfirmId] = useState(null);
  const rows = [...(routeAverages || [])].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const when = (ms) => { if (!ms) return ""; const d = new Date(ms); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };
  return (
    <div data-route-averages>
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-base font-extrabold" style={{ color: C.ink }}>{T("Saved Routes", "सेव किए रूट्स", "सेव्ह केलेले रूट्स")} · {rows.length}</h3>
      </div>
      <p className="text-[11px] mb-3" style={{ color: C.inkSoft }}>
        {T("Average of the agreed fares of the last 5 completed trips on the same route and vehicle category (needs at least 3 trips). For information only -- it does not set any price.",
          "एक ही रूट और गाड़ी की श्रेणी की पिछली 5 पूरी हुई ट्रिप के तय किराये का औसत (कम से कम 3 ट्रिप चाहिए)। सिर्फ जानकारी के लिए — इससे कोई भाड़ा तय नहीं होता।",
          "एकाच रूट आणि गाडी श्रेणीच्या शेवटच्या 5 पूर्ण ट्रिपच्या ठरलेल्या भाड्याची सरासरी (किमान 3 ट्रिप लागतात). फक्त माहितीसाठी — यामुळे कोणताही दर ठरत नाही.")}
      </p>
      {rows.length === 0 ? (
        <p data-route-averages-empty className="text-xs text-center py-8 rounded-xl" style={{ color: C.inkSoft, background: C.paper, border: `1px solid ${C.line}` }}>
          {T("No route saved yet. A route appears after 3 completed trips with an agreed fare on it.", "अभी कोई रूट सेव नहीं है। किसी रूट पर तय किराये वाली 3 पूरी ट्रिप होने पर वह यहाँ दिखेगा।", "अजून कोणताही रूट सेव्ह नाही. तय भाड्याच्या 3 पूर्ण ट्रिप झाल्यावर रूट येथे दिसेल.")}
        </p>
      ) : (
        <SearchableList items={rows} lang={lang}
          placeholder={T("Search by pickup or drop...", "पिकअप या ड्रॉप से खोजें...", "पिकअप किंवा ड्रॉपने शोधा...")}
          textOf={(r) => [r.pickupName, r.dropName].filter(Boolean).join(" ")}
          renderItem={(r) => (
            <div key={r.id} data-route-average-row className="rounded-xl p-3 mb-2" style={{ background: C.paper, border: `1.5px solid ${C.line}` }}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold break-words" style={{ color: C.ink }}>{r.pickupName}</div>
                  <div className="text-xs font-bold break-words" style={{ color: C.ink }}>→ {r.dropName}</div>
                  <div className="text-[11px] mt-0.5 break-words" style={{ color: C.inkSoft }}>{savedRateCategoryText(r, fareTiers, lang)}{r.estimatedKm != null ? ` · ${formatTripKm(r.estimatedKm, lang)}` : ""}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-lg font-black" style={{ color: C.navy }}>{fmt(r.avgFare)}</div>
                  <div className="text-[10px] font-bold" style={{ color: C.inkSoft }}>{T("average", "औसत", "सरासरी")}</div>
                </div>
              </div>
              <div className="text-[11px] mt-1.5" style={{ color: C.inkSoft }}>
                {T(`Average of ${r.tripCount} agreed fares`, `${r.tripCount} तय किरायों का औसत`, `${r.tripCount} ठरलेल्या भाड्यांची सरासरी`)} · {T("lowest", "सबसे कम", "सर्वात कमी")} {fmt(r.minFare)} · {T("highest", "सबसे ज़्यादा", "सर्वात जास्त")} {fmt(r.maxFare)}
                {r.updatedAt ? ` · ${when(r.updatedAt)}` : ""}
              </div>
              <div className="flex items-center justify-end gap-2 mt-2">
                {confirmId === r.id ? (
                  <>
                    <button onClick={() => { removeDoc("routeAverages", r.id).catch((e) => console.error(e)); setConfirmId(null); }} className="text-xs font-bold px-3 py-2 rounded-lg" style={{ color: "#fff", background: C.safety }}>{T("Remove", "हटाएं", "काढा")}</button>
                    <button onClick={() => setConfirmId(null)} className="text-xs font-bold px-3 py-2 rounded-lg" style={{ color: C.inkSoft, background: C.paper, border: `1px solid ${C.line}` }}>{T("Cancel", "रद्द करें", "रद्द करा")}</button>
                  </>
                ) : (
                  <button onClick={() => setConfirmId(r.id)} className="text-[11px] font-bold px-3 py-2 rounded-lg" style={{ color: C.safety, background: C.paper, border: `1px solid ${C.safety}` }}>{T("Remove", "हटाएं", "काढा")}</button>
                )}
              </div>
            </div>
          )} />
      )}
    </div>
  );
}

// Rates & Diesel tab -- the diesel price control (moved out of the Live
// Dashboard's "Driver Ride Entries" drill-down tile, see AdminFleet) plus
// AdminRouteFares below it. Persistent tab now, not a drill-down, so no
// Back button here.
// AGREED FARE (owner 2026-12-12, contract N87): the Admin-only view of a booking's fares while the "agree the fare" mode is on -- the hidden system fare, the typical fare of the last 5 comparable
// trips, the fare the customer / driver agreed on, and the flags (far above / below the typical fare; the "wrong fare reported" tag was removed 2026-12-12). Nothing is shown for a booking made the normal way.
function AdminFareInfo({ b, lang }) {
  if (!b || b.fareFlow !== "agree") return null;
  const T = (en, hi, mr) => (lang === "en" ? en : lang === "mr" ? mr : hi);
  const by = b.fareEnteredBy === "customer" ? T("customer", "ग्राहक", "ग्राहक") : T("driver", "ड्राइवर", "ड्रायव्हर");
  const chip = (text, bg, fg) => <span className="text-[10px] font-extrabold rounded-full px-2 py-0.5" style={{ background: bg, color: fg }}>{text}</span>;
  return (
    <div data-admin-fare-info className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]" style={{ color: C.inkSoft }}>
      {b.fareReference ? <span>{T("Typical", "आम तौर पर", "साधारण")} {fmt(b.fareReference)} ({b.fareReferenceCount}) · </span> : null}
      <span>{b.fareAgreedAt ? <b style={{ color: C.ink }}>{T("Agreed", "तय", "ठरले")} {fmt(b.fare)} ({by})</b> : T("fare not agreed yet", "किराया अभी तय नहीं", "भाडे अजून ठरले नाही")}</span>
      {b.fareFlag === "high" && chip(T("fare far ABOVE typical", "किराया आम से बहुत ज़्यादा", "भाडे साधारणपेक्षा खूप जास्त"), "#FDECEA", C.safety)}
      {b.fareFlag === "low" && chip(T("fare far BELOW typical", "किराया आम से बहुत कम", "भाडे साधारणपेक्षा खूप कमी"), "#FFF4D6", "#8A6100")}
    </div>
  );
}

// The Admin switch for the whole mode (settings/main.agreedFareMode). OFF = everything works as before; ON = new customer bookings hide the fare and the customer / driver agree it on a call.
function AdminAgreedFareSwitch({ on, setOn, lang }) {
  const T = (en, hi, mr) => (lang === "en" ? en : lang === "mr" ? mr : hi);
  const [confirming, setConfirming] = useState(false);
  return (
    <div data-admin-agreed-fare-switch className="rounded-xl p-3 mb-3" style={{ background: C.paper, border: `1.5px solid ${on ? C.success : C.line}` }}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-extrabold" style={{ color: C.ink }}>{T("Agreed fare mode", "तय किराया मोड", "ठरलेले भाडे मोड")}</div>
          <div className="text-[11px]" style={{ color: C.inkSoft }}>{on ? T("ON: customers and drivers do not see fares; they agree it on a call and enter it.", "चालू: ग्राहक और ड्राइवर को किराया नहीं दिखता; फ़ोन पर तय करके डालते हैं।", "चालू: ग्राहक आणि ड्रायव्हरला भाडे दिसत नाही; फोनवर ठरवून टाकतात.") : T("OFF: fares are shown as before.", "बंद: किराया पहले की तरह दिखता है।", "बंद: भाडे पूर्वीप्रमाणे दिसते.")}</div>
        </div>
        <button type="button" data-agreed-fare-toggle onClick={() => (on ? setOn(false) : setConfirming(true))} className="shrink-0 rounded-full px-4 py-2 text-xs font-extrabold" style={{ background: on ? C.success : "#E5EAF2", color: on ? "#fff" : C.ink }}>{on ? T("ON", "चालू", "चालू") : T("OFF", "बंद", "बंद")}</button>
      </div>
      {confirming && (
        <div className="mt-2 rounded-lg p-2.5" style={{ background: "#FFF4D6" }}>
          <div className="text-[11px] font-semibold" style={{ color: C.ink }}>{T("Turn it ON? New customer bookings will hide the fare. Trips already running keep working as before.", "चालू करें? नई ग्राहक बुकिंग में किराया छिपा रहेगा। चल रही ट्रिप पहले जैसी चलेंगी।", "चालू करायचे? नवीन ग्राहक बुकिंगमध्ये भाडे लपवले जाईल. चालू ट्रिप पूर्वीप्रमाणे चालतील.")}</div>
          <div className="flex gap-2 mt-2">
            <button type="button" data-agreed-fare-yes onClick={() => { setConfirming(false); setOn(true); }} className="flex-1 rounded-lg py-2 text-xs font-extrabold text-white" style={{ background: C.navy }}>{T("Yes, turn on", "हाँ, चालू करें", "हो, चालू करा")}</button>
            <button type="button" onClick={() => setConfirming(false)} className="flex-1 rounded-lg py-2 text-xs font-bold" style={{ border: `1.5px solid ${C.line}`, color: C.inkSoft, background: C.paper }}>{T("No", "नहीं", "नाही")}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminRatesDiesel({ fareRoutes, routeAverages, agreedFareMode = false, setAgreedFareMode, routeFares, adminRouteFares, adminRouteFaresError, fareTiers, drivers, returnPct, setReturnPct, marketAdjustPct = 0, setMarketAdjustPct, lang, dieselPricePerLitre, setDieselPricePerLitre }) {
  // Global fuel-price control -- two separate effects, both from the same
  // Save tap, since there are two separate kinds of fare that need it:
  // 1. Live quotes (calculateFare in App.jsx, used by every route with no
  //    saved Admin override): now READS dieselPricePerLitre directly
  //    (settings/main, synced here via the dieselPricePerLitre/
  //    setDieselPricePerLitre props from the root App component -- same
  //    pattern returnPct already uses) -- owner request, 2026-10-23:
  //    diesel must move every quote, not just previously-saved ones.
  // 2. Already-saved Admin rates (adminRouteFares) -- since 2026-11-02 they
  //    follow the live price on their own (applyDieselToSavedRates, App.jsx):
  //    each saved rate carries the diesel it was saved at (dieselAtSave) and
  //    the root adds km x (live - that) / mileage. No bulk rewrite any more.
  //
  // Per-tier, not a flat ₹/km for everyone -- a heavier vehicle burns more
  // diesel per km, so the same price-per-litre move should shift its rate
  // more than a tempo's. DIESEL_MILEAGE_BY_TIER_MAX_KG (km/litre, admin-
  // reviewed reference figures, shared with calculateFare's own live
  // adjustment -- see App.jsx) converts a ₹/litre change into each tier's
  // own ₹/km delta: perKmDelta = priceDelta / mileage. These are fuel-cost
  // mileage figures only, not the tier's actual perKmRate (DEFAULT_FARE_TIERS)
  // -- that already bakes in driver earnings + margin on top of fuel, so
  // this formula only sizes the ADJUSTMENT, it never replaces the rate.
  //
  // (Historical note: the bulk nudge this describes is gone -- see applyDieselToSavedRates. The reasoning below on why the move is a
  // flat km-based delta, not a per-km rate rebuild, is what that function still follows.)
  // The bulk nudge below is still a flat totalFare += perKmDelta*estimatedKm
  // rather than nudging a displayed per-km rate and rebuilding Total from
  // it, which was tried first: that approach amplifies any per-km change by
  // dividing it by 0.75 (the first 5km is a fixed 25% SLICE of the total,
  // not a flat rupee amount) -- a real bug: "+₹1/km" on a 201km entry
  // landed as +₹271, not +₹201. Entries with no usable distance are left
  // untouched -- there's no per-km rate to move. Entries missing/with an
  // unrecognized tierMaxKg fall back to the heaviest tier's mileage -- the
  // smallest, most conservative per-km move.
  //
  // Tapping +/- only ever changes dieselStagedPrice (in-memory, no network)
  // so repeated taps are instant -- nothing actually writes to Firestore
  // until "Save Diesel Rate" commits the accumulated change in a single
  // pass, using chunked bulk writes (chunked Firestore batches) rather than one
  // write per document, since a several-hundred-doc bulk operation from a
  // mobile browser is exactly the kind of long-running write that kept
  // failing halfway during the Maharashtra import.
  const [dieselStagedPrice, setDieselStagedPrice] = useState(null);
  const dieselDisplayPrice = dieselStagedPrice ?? dieselPricePerLitre;
  const dieselPending = dieselStagedPrice != null ? dieselStagedPrice - dieselPricePerLitre : 0;
  const [dieselAdjusting, setDieselAdjusting] = useState(false);
  const [dieselFlash, setDieselFlash] = useState("");
  const [dieselError, setDieselError] = useState("");
  const saveDiesel = async () => {
    if (dieselAdjusting || dieselPending === 0) return;
    const oldPrice = dieselPricePerLitre;
    const newPrice = dieselStagedPrice;
    setDieselAdjusting(true);
    setDieselFlash("");
    setDieselError("");
    try {
      // No bulk rewrite any more (owner 2026-11-02): saved rates follow the live price on their own (applyDieselToSavedRates).
      const count = (adminRouteFares || []).filter((r) => r.estimatedKm > 0).length;
      setDieselPricePerLitre(newPrice);
      setDieselStagedPrice(null);
      setDieselFlash(lang === "en" ? `Diesel ₹${oldPrice} → ₹${newPrice}/L saved. ${count} saved rates now follow it automatically.` : lang === "mr" ? `डिझेल ₹${oldPrice} → ₹${newPrice}/L सेव्ह. ${count} सेव्ह दर आपोआप बदलतील.` : `डीज़ल ₹${oldPrice} → ₹${newPrice}/L सेव हुआ। ${count} सेव दर अपने आप बदल जाएंगे।`);
    } catch (e) {
      console.error(e);
      setDieselError(lang === "en" ? "Couldn't adjust rates -- try again." : lang === "mr" ? "दर बदलता आले नाहीत — पुन्हा प्रयत्न करा." : "दर बदले नहीं जा सके — फिर कोशिश करें।");
    }
    setDieselAdjusting(false);
  };

  return (
    <div>
      {setAgreedFareMode && <AdminAgreedFareSwitch on={agreedFareMode} setOn={setAgreedFareMode} lang={lang} />}
      {/* Owner 2026-12-13: the Diesel control, the Rate Calculator and the OLD Saved Routes are in the BACKGROUND (src/rateTools.js) -- not shown, and the fare engine ignores what they saved. */}
      {RATE_TOOLS_ACTIVE && (<>
      <div className="grid grid-cols-3 gap-2 mb-2">
        <button onClick={() => setDieselStagedPrice((p) => (p ?? dieselPricePerLitre) - 1)} disabled={dieselAdjusting} className="h-11 rounded-lg font-black text-lg flex items-center justify-center" style={{ background: C.paper, color: C.safety, border: `1px solid ${C.line}`, opacity: dieselAdjusting ? 0.5 : 1 }}>−</button>
        <div className="h-11 rounded-lg flex items-center justify-center text-sm font-bold" style={{ background: C.bg, border: `1px solid ${C.line}`, color: C.ink }}>
          {lang === "en" ? "Diesel" : lang === "mr" ? "डिझेल" : "डीज़ल"} ₹{dieselDisplayPrice}/L
        </div>
        <button onClick={() => setDieselStagedPrice((p) => (p ?? dieselPricePerLitre) + 1)} disabled={dieselAdjusting} className="h-11 rounded-lg font-black text-lg flex items-center justify-center" style={{ background: C.paper, color: C.success, border: `1px solid ${C.line}`, opacity: dieselAdjusting ? 0.5 : 1 }}>+</button>
      </div>
      {dieselPending !== 0 && (
        <button onClick={saveDiesel} disabled={dieselAdjusting} className="w-full rounded-lg py-2.5 mb-2 text-sm font-bold" style={{ background: dieselAdjusting ? "#E5EAF2" : C.navy, color: dieselAdjusting ? "#9AA3B0" : "#fff" }}>
          {dieselAdjusting
            ? "…"
            : (lang === "en" ? `Save Diesel Rate (₹${dieselPricePerLitre} → ₹${dieselDisplayPrice}/L)` : lang === "mr" ? `डिझेल दर सेव्ह करा (₹${dieselPricePerLitre} → ₹${dieselDisplayPrice}/L)` : `डीज़ल दर सेव करें (₹${dieselPricePerLitre} → ₹${dieselDisplayPrice}/L)`)}
        </button>
      )}
      {(dieselFlash || dieselError) && (
        <div className="rounded-lg p-2 mb-3 text-xs font-bold text-center" style={{ background: dieselError ? C.safety : C.success, color: "#fff" }}>
          {dieselError || dieselFlash}
        </div>
      )}
      <AdminRouteFares routeFares={routeFares} adminRouteFares={adminRouteFares} adminRouteFaresError={adminRouteFaresError} fareTiers={fareTiers} drivers={drivers} returnPct={returnPct} setReturnPct={setReturnPct} marketAdjustPct={marketAdjustPct} setMarketAdjustPct={setMarketAdjustPct} lang={lang} dieselPricePerLitre={dieselPricePerLitre} />
      </>)}
      <AdminFareRoutes fareRoutes={fareRoutes} lang={lang} />
      <AdminRouteAverages routeAverages={routeAverages} fareTiers={fareTiers} lang={lang} />
    </div>
  );
}

// The guide's own home screen (section 1): two buttons, Admin Rate
// Calculator and Saved Routes (with a live count) -- opens one or the
// other as its own full-screen sheet, same as before.
function AdminRouteFares({ routeFares, adminRouteFares, adminRouteFaresError, fareTiers, drivers, returnPct, setReturnPct, marketAdjustPct = 0, setMarketAdjustPct, lang, dieselPricePerLitre = null }) {
  const [rateCalcOpen, setRateCalcOpen] = useState(false);
  // Entry to pre-load the calculator with -- set when Saved Routes' own
  // edit action reopens this instead of editing inline.
  const [calcPrefill, setCalcPrefill] = useState(null);
  const [savedRoutesOpen, setSavedRoutesOpen] = useState(false);

  const openCalculator = (prefillEntry) => {
    setCalcPrefill(prefillEntry || null);
    setSavedRoutesOpen(false);
    setRateCalcOpen(true);
  };

  return (
    <div>
      <div className="flex items-stretch gap-2 mb-3">
        <button onClick={() => openCalculator(null)} className="flex-1 flex items-center justify-center gap-1.5 text-xs font-bold px-3 py-3 rounded-lg" style={{ background: C.navy, color: "#fff" }}>
          <Calculator size={14} /> {lang === "en" ? "Admin Rate Calculator" : lang === "mr" ? "अ‍ॅडमिन दर कॅल्क्युलेटर" : "एडमिन रेट कैलकुलेटर"}
        </button>
        <button onClick={() => setSavedRoutesOpen(true)} className="flex-1 flex items-center justify-center gap-1.5 text-xs font-bold px-3 py-3 rounded-lg" style={{ background: C.marigold, color: "#1a1200" }}>
          <ClipboardList size={14} /> {lang === "en" ? "Saved Routes" : lang === "mr" ? "सेव्ह केलेले रूट्स" : "सेव किए गए रूट्स"} ({(adminRouteFares || []).length})
        </button>
      </div>
      {adminRouteFaresError && (
        <div className="rounded-lg p-3 mb-3 text-xs font-bold" style={{ background: C.safety, color: "#fff" }}>
          {lang === "en"
            ? `Couldn't load saved rates (${adminRouteFaresError}). Whatever's in Firestore may be fine — this is a read failure on this device, not proof the data is missing.`
            : lang === "mr"
            ? `सेव्ह केलेले दर लोड होऊ शकले नाहीत (${adminRouteFaresError}). Firestore मध्ये डेटा असू शकतो — हे या डिव्हाइसवरील रीड फेल्युअर आहे, डेटा गहाळ असल्याचा पुरावा नाही.`
            : `सेव किए गए दर लोड नहीं हो सके (${adminRouteFaresError})। Firestore में डेटा ठीक हो सकता है — यह इस डिवाइस पर रीड फेल्योर है, डेटा गायब होने का सबूत नहीं।`}
        </div>
      )}
      {rateCalcOpen && (
        <AdminRateCalculator adminRouteFares={adminRouteFares} adminRouteFaresError={adminRouteFaresError} fareTiers={fareTiers} routeFares={routeFares} drivers={drivers} returnPct={returnPct} setReturnPct={setReturnPct} marketAdjustPct={marketAdjustPct} setMarketAdjustPct={setMarketAdjustPct} lang={lang} dieselPricePerLitre={dieselPricePerLitre}
          prefill={calcPrefill} onClose={() => setRateCalcOpen(false)} />
      )}
      {savedRoutesOpen && (
        <AdminSavedRoutes adminRouteFares={adminRouteFares} adminRouteFaresError={adminRouteFaresError} fareTiers={fareTiers} lang={lang}
          onEditAdminRate={openCalculator} onClose={() => setSavedRoutesOpen(false)} />
      )}
    </div>
  );
}

// Every rate Admin has hand-set via AdminRateCalculator -- one card per
// route+tier+zone+return-state (see the guide's own route identity,
// section 6/8). Tapping a card reopens the calculator pre-filled
// ("रूट अपडेट करें" there); that's still the only place a save happens.
// A saved rate's vehicle, named as the CATEGORY it prices (owner 2026-11-10: one category system everywhere) instead of the free-text tier label stored at save time:
// the category whose top tier is this rate's tier, else the first category that holds that tier (rates saved on a tier that is no longer a category top, e.g. 5000 / 12000 / 16000 kg).
function savedRateCategoryText(r, fareTiers, lang) {
  const t = Number(r && r.tierMaxKg); if (!(t > 0)) return r && r.veh ? r.veh : "";
  const cats = customerCategoriesForTier(t, fareTiers);
  const i = cats.find((c) => categoryTopTier(c, fareTiers).maxKg === t);
  // A rate saved on a tier that is no category's top any more (5000 / 12000 / 16000 kg ...) is NOT named after a category (owner 2026-11-10: the 4000 kg category must not show a 5000 kg vehicle): it is shown by its weight and marked unused.
  return i == null ? `${formatKgLabel(t, lang)} \u00b7 ${lang === "en" ? "old rate, no category uses it" : lang === "mr" ? "जुना दर, कोणतीही श्रेणी वापरत नाही" : "पुराना रेट, किसी श्रेणी में उपयोग नहीं"}` : `${customerListCategoryName(i, lang)} \u00b7 ${customerListCategoryLabel(i, lang)}`;
}
function AdminSavedRoutes({ adminRouteFares, adminRouteFaresError, fareTiers, lang, onEditAdminRate, onClose }) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const deleteRate = (id) => { removeDoc("adminRouteFares", id).catch((e) => console.error(e)); setConfirmDeleteId(null); };
  const sorted = [...(adminRouteFares || [])].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ background: "rgba(15,27,45,0.55)" }} onClick={onClose}>
      <div className="w-full max-w-sm rounded-t-2xl overflow-hidden max-h-[85vh] flex flex-col" style={{ background: C.paper }} onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 flex items-center justify-between shrink-0" style={{ background: C.navy }}>
          <h3 className="text-sm font-bold" style={{ color: "#fff" }}>{lang === "en" ? "Saved Routes" : lang === "mr" ? "सेव्ह केलेले रूट्स" : "सेव किए गए रूट्स"}</h3>
          <button onClick={onClose} className="text-base font-bold" style={{ color: "#fff" }}>✕</button>
        </div>
        <div className="p-4 overflow-y-auto space-y-1.5">
          {adminRouteFaresError && (
            <div className="rounded-lg p-2.5 mb-2 text-[11px] font-bold" style={{ background: C.safety, color: "#fff" }}>
              {lang === "en"
                ? `Can't load saved rates right now (${adminRouteFaresError}) — this list may be showing nothing even though entries exist.`
                : lang === "mr"
                ? `सेव्ह केलेले दर आत्ता लोड होऊ शकत नाहीत (${adminRouteFaresError}) — एंट्री असूनही ही यादी काहीही दाखवत नसेल.`
                : `सेव किए गए दर अभी लोड नहीं हो सकते (${adminRouteFaresError}) — एंट्री होने के बावजूद यह लिस्ट कुछ नहीं दिखा सकती।`}
            </div>
          )}
          {sorted.length === 0 ? (
            <p className="text-xs text-center py-10" style={{ color: C.inkSoft }}>{lang === "en" ? "No route saved yet." : lang === "mr" ? "अजून कोणताही रूट सेव्ह नाही." : "अभी तक कोई रूट सेव नहीं है।"}</p>
          ) : (
            <SearchableList items={sorted} lang={lang}
              placeholder={lang === "en" ? "Search by pickup or drop..." : lang === "mr" ? "पिकअप किंवा ड्रॉपने शोधा..." : "पिकअप या ड्रॉप से खोजें..."}
              textOf={(r) => [r.pickupName, r.dropName, r.driverEntry && r.driverEntry.mobile].filter(Boolean).join(" ")}
              renderItem={(r) => (
              <div key={r.id} className="rounded-lg p-2.5" style={{ background: C.bg, border: `1px solid ${C.line}` }}>
                <button onClick={() => onEditAdminRate(r)} className="w-full text-left">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {r.auto ? (
                      <span data-saved-route-auto className="text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0" style={{ background: C.success, color: "#fff" }}>
                        {lang === "en" ? `AUTO · AVERAGE OF ${r.autoCount || 5} AGREED FARES` : lang === "mr" ? `ऑटो · ${r.autoCount || 5} ठरलेल्या भाड्यांची सरासरी` : `ऑटो · ${r.autoCount || 5} तय किरायों का औसत`}
                      </span>
                    ) : (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0" style={{ background: C.navy, color: "#fff" }}>
                        {lang === "en" ? "ADMIN SET" : lang === "mr" ? "अ‍ॅडमिन-सेट" : "एडमिन-सेट"}
                      </span>
                    )}
                    <span className="text-[9px] font-bold" style={{ color: C.inkSoft }}>
                      {(r.zone || "in") === "out" ? (lang === "en" ? "Outside city" : lang === "mr" ? "शहराबाहेर" : "शहर के बाहर") : (lang === "en" ? "Inside city" : lang === "mr" ? "शहरात" : "शहर के अंदर")}
                    </span>
                  </div>
                  <div className="text-xs font-bold break-words mt-1 min-w-0" style={{ color: C.ink }}>{r.pickupName}</div>
                  <div className="text-xs font-bold break-words min-w-0" style={{ color: C.ink }}>→ {r.dropName}</div>
                  <div className="text-[11px] mt-0.5" style={{ color: C.inkSoft }}>
                    {savedRateCategoryText(r, fareTiers, lang) ? `${savedRateCategoryText(r, fareTiers, lang)} · ` : ""}{r.estimatedKm != null ? `${formatTripKm(r.estimatedKm, lang)} · ` : ""}<b style={{ color: C.ink }}>{fmt(r.totalFare)}</b>
                    {r.rateBasis === "ton" && r.tons && r.perTon ? ` · ${r.tons} ${lang === "en" ? "t" : "टन"} × ${fmt(r.perTon)}/${lang === "en" ? "t" : "टन"}` : ""}
                    {r.isReturn ? ` · ${lang === "en" ? "Return" : lang === "mr" ? "रिटर्न" : "रिटर्न"} −${r.returnPct || 15}%` : ""}
                    {r.manual ? ` · ${lang === "en" ? "Manual" : lang === "mr" ? "मॅन्युअल" : "मैनुअल"}` : ""}
                  </div>
                  {r.driverEntry && (
                    <div className="text-[10px] mt-0.5" style={{ color: C.marigoldDeep }}>
                      {lang === "en" ? `Driver ${r.driverEntry.mobile} quoted ${fmt(r.driverEntry.quote)}` : lang === "mr" ? `ड्रायव्हर ${r.driverEntry.mobile} ने ${fmt(r.driverEntry.quote)} भरले होते` : `ड्राइवर ${r.driverEntry.mobile} ने ${fmt(r.driverEntry.quote)} भरा था`}
                    </div>
                  )}
                </button>
                <div className="flex items-center justify-end gap-4 mt-2">
                  {confirmDeleteId === r.id ? (
                    <>
                      <button onClick={() => deleteRate(r.id)} className="text-xs font-bold px-3 py-2 rounded-lg" style={{ color: "#fff", background: C.safety }}>
                        {lang === "en" ? "Delete" : lang === "mr" ? "काढा" : "हटाएं"}
                      </button>
                      <button onClick={() => setConfirmDeleteId(null)} className="text-xs font-bold px-3 py-2 rounded-lg" style={{ color: C.inkSoft, background: C.paper, border: `1px solid ${C.line}` }}>
                        {lang === "en" ? "Cancel" : lang === "mr" ? "रद्द करा" : "रद्द करें"}
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="text-[11px] font-bold" style={{ color: C.navy }}>{lang === "en" ? "✎ Tap to edit" : lang === "mr" ? "✎ बदलण्यासाठी दाबा" : "✎ दबाकर बदलें"}</span>
                      <button onClick={() => setConfirmDeleteId(r.id)} className="text-[11px] font-bold px-3 py-2 rounded-lg" style={{ color: C.safety, background: C.paper, border: `1px solid ${C.safety}` }}>
                        {lang === "en" ? "Remove" : lang === "mr" ? "काढा" : "हटाएं"}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )} />
          )}
        </div>
      </div>
    </div>
  );
}

// Admin's own rate calculator -- full port of
// admin-rate-calculator-developer-guide.md's "सारथी — एडमिन रेट
// कैलकुलेटर" (section 2's exact top-to-bottom order: return-load switch,
// inside/outside-city zone, pickup, drop, distance|vehicle, fix|per|total,
// driver-entry comparison bar, Save, Driver Entries list). A specific
// vehicle is SELECTED (full-screen picker, section 3), not typed as a
// loose weight number -- unlike CustomerBooking's customer-facing weight
// field, Admin is pricing one exact tier at a time.
// "per km" / "per ton" fare basis (owner 2026-11-05) + the 1-3 km fixed rate: suggestPerTonRate / tonRouteTotal / clampTonsToCapacity / routeFixedRate live in App.jsx and are shared
// with the driver's Set Fare (owner 2026-11-07) so both screens always agree.
function AdminRateCalculator({ adminRouteFares, adminRouteFaresError, fareTiers, routeFares, drivers, returnPct, setReturnPct, marketAdjustPct = 0, setMarketAdjustPct, lang, prefill, onClose, dieselPricePerLitre = null }) {
  // isReturn now means "the ⇅ swap button has flipped pickup/drop" -- the
  // form is calculating the RETURN-direction fare for this same pair of
  // places, not a manually-toggled discount switch (guide section 6A).
  const [isReturn, setIsReturn] = useState(false);
  // returnPct/setReturnPct come from settings/main (Firestore, see App.jsx)
  // now, not local browser storage -- every driver/customer session needs
  // to read the SAME admin-set percentage, not just this one admin device
  // (see the guide's own section 7a note that the demo's browser-storage
  // version isn't what the real app should do). pctDraft/pctEditing back
  // the inline "✎ बदलें" -> pick % -> लागू करें/रद्द करें confirm/cancel flow;
  // the app-wide returnPct itself only ever changes on an explicit "apply".
  const [pctDraft, setPctDraft] = useState(returnPct);
  const [pctEditing, setPctEditing] = useState(false);
  // Market rate change (owner 2026-11-05): draft -/+ in 5 % steps, applied only by the Apply button (it moves every customer's system fare).
  const [marketDraft, setMarketDraft] = useState(marketAdjustPct);
  const [pickup, setPickup] = useState("");
  const [drop, setDrop] = useState("");
  const [pickupCoords, setPickupCoords] = useState(null);
  const [dropCoords, setDropCoords] = useState(null);
  const [distance, setDistance] = useState(null);
  const [selectedMaxKg, setSelectedMaxKg] = useState(null);
  const [kgPickerOpen, setKgPickerOpen] = useState(false);
  const [fix, setFix] = useState("");
  const [fixTouched, setFixTouched] = useState(false);
  const [per, setPer] = useState("");
  const [perTouched, setPerTouched] = useState(false);
  const [totalFare, setTotalFare] = useState("");
  const [manual, setManual] = useState(false);
  // Fare basis (owner 2026-11-05): "km" (the existing fixed + per-km rate) or "ton" (rate per ton x tons of load).
  const [rateBasis, setRateBasis] = useState("km");
  const [tons, setTons] = useState("");
  const [tonsTouched, setTonsTouched] = useState(false);
  const [perTon, setPerTon] = useState("");
  const [perTonTouched, setPerTonTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [editingId, setEditingId] = useState(null);
  // The driver-submitted routeFares entry currently open in this form (see
  // openDriverEntry below), if any -- drives the comparison bar and gets
  // removed from Driver Entries (promoted into a real Admin rate) on save.
  const [comparingEntry, setComparingEntry] = useState(null);
  const [driverConfirmDeleteId, setDriverConfirmDeleteId] = useState(null);
  const { isLoaded: mapsLoaded, hasKey: mapsHasKey } = useGoogleMaps();
  const mapsReady = mapsHasKey && mapsLoaded;

  useEffect(() => {
    if (!mapsReady || pickupCoords || !pickup.trim()) return;
    const t = setTimeout(() => { geocodeAddress(pickup).then((loc) => { if (loc) setPickupCoords(loc); }); }, 900);
    return () => clearTimeout(t);
  }, [pickup, pickupCoords, mapsReady]);
  useEffect(() => {
    if (!mapsReady || dropCoords || !drop.trim()) return;
    const t = setTimeout(() => { geocodeAddress(drop).then((loc) => { if (loc) setDropCoords(loc); }); }, 900);
    return () => clearTimeout(t);
  }, [drop, dropCoords, mapsReady]);
  const distanceRequestRef = useRef(0);
  useEffect(() => {
    syncRouteDistance(pickupCoords, dropCoords, mapsReady, setDistance, distanceRequestRef, "admin rate calc distance");
  }, [pickupCoords, dropCoords, mapsReady]);

  const tier = selectedMaxKg != null ? fareTiers.find((t) => t.maxKg === selectedMaxKg) : null;
  // (hoisted 2026-11-10) the category rows + the picked row: the picked row's LIMIT is the load the By-ton boxes work with.
  const categoryRows = Array.from({ length: customerListCategoryCount() }, (_, i) => ({ i, top: categoryTopTier(i, fareTiers) }));
  const selectedCategoryRow = selectedMaxKg == null ? null : (categoryRows.find((r) => r.top.maxKg === selectedMaxKg) || categoryRows.find((r) => customerCategoriesForTier(selectedMaxKg, fareTiers).includes(r.i)) || null);
  // Zone is fully auto-detected now (guide section 5A's zoneFor, the same
  // city-list logic a real booking resolves with) -- no more manual
  // inside/outside toggle for Admin to get wrong or forget to flip.
  const zone = zoneFor(pickupCoords?.lat, pickupCoords?.lng, dropCoords?.lat, dropCoords?.lng, distance);

  // A fresh route/tier/zone context lets new suggestions apply again --
  // same intent as the guide's own matchOff/manual resets on every pickup/
  // drop/zone keystroke, simplified into per-field "touched" flags.
  useEffect(() => {
    setFixTouched(false); setPerTouched(false); setManual(false); setTonsTouched(false); setPerTonTouched(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMaxKg, zone, pickup, drop, isReturn]);

  // (क) an exact Admin rate already saved for this tier+route+zone+return →
  // (ख) the averaged scale ratio from Admin rates on OTHER tiers of this
  // same route → (ग) the tier's own master-formula default. Same 3-layer
  // order resolveFareForCapacity uses for real bookings (see App.jsx) --
  // this calculator's "suggestion" should never silently disagree with
  // what a customer is actually being quoted right now.
  const exactMatch = tier && pickup.trim() && drop.trim()
    ? findExactAdminRoute(pickup, drop, tier.maxKg, zone, isReturn, adminRouteFares, pickupCoords?.lat, pickupCoords?.lng, dropCoords?.lat, dropCoords?.lng)
    : null;
  const scaleRatio = tier && pickup.trim() && drop.trim() && !exactMatch
    ? getRouteScaleRatio(pickup, drop, zone, isReturn, adminRouteFares, fareTiers, pickupCoords?.lat, pickupCoords?.lng, dropCoords?.lat, dropCoords?.lng, dieselPricePerLitre)
    : null;
  const suggestionSource = exactMatch ? "admin" : scaleRatio != null ? "scaled" : "formula";

  const basePer = tier ? (zone === "out" ? tier.outerPer : tier.innerPer) : null;
  // Market rate change: the SYSTEM rate (formula, and the scaled layer whose ratio divides by the market-adjusted formula) moves with the factor; an exact saved Admin rate does not.
  const mkt = exactMatch ? 1 : marketAdjustFactor(); // a saved Admin rate (and its toll / floor) is never scaled
  const suggestedFix = routeFixedRate(tier, zone, exactMatch, scaleRatio);
  const suggestedPer = exactMatch ? exactMatch.per
    : (scaleRatio != null && basePer != null ? Math.round(basePer * mkt * scaleRatio * 2) / 2 : basePer != null ? Math.round(basePer * mkt * 2) / 2 : basePer);
  useEffect(() => {
    if (!fixTouched) setFix(suggestedFix != null ? String(suggestedFix) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggestedFix, fixTouched]);
  useEffect(() => {
    if (!perTouched) setPer(suggestedPer != null ? String(suggestedPer) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggestedPer, perTouched]);

  const km = distance || 0;
  const fixNum = Number(fix) || 0, perNum = Number(per) || 0;
  // Same uniform formula as calculateFare (App.jsx) now -- every vehicle,
  // light or heavy, uses fix/min + per km, with the 30km floor guard and
  // toll surcharge applied outside city. The guard and toll stay tied to
  // the tier's own defaults (never Admin-overridable here), exactly like
  // calculateFare; only fix/per themselves can be overridden per route.
  const c30Guard = tier ? (tier.innerFix + 27 * tier.innerPer) * mkt : 0;
  const computedTotal = tier && km > 0
    ? (zone === "out" ? Math.max(km * perNum, fixNum, c30Guard) + km * tier.tollPerKm * mkt : fixNum + Math.max(0, km - 3) * perNum)
    : null;
  // isReturn means the ⇅ swap has flipped this into the return direction --
  // the return-load discount only ever applies on that side, never the
  // regular-direction fare (guide section 6A/7).
  // Live diesel (owner 2026-11-02: "fare is not grasping the change in diesel"): the customer's formula/scaled quote adds
  // km x (live price - 98) / tier mileage (calculateFare), so the calculator's suggestion must too. NOT for an exact saved rate:
  // that one is Admin's saved rate, already moved to the live diesel by applyDieselToSavedRates.
  const exactUsesSaved = !!exactMatch && km > 0 && exactMatch.estimatedKm != null && Math.abs(km - exactMatch.estimatedKm) < 0.5;
  const dieselAdj = tier && km > 0 && !exactUsesSaved && dieselPricePerLitre != null
    ? km * ((dieselPricePerLitre - DIESEL_BASELINE_PRICE_PER_LITRE) / (DIESEL_MILEAGE_BY_TIER_MAX_KG[tier.maxKg] ?? DIESEL_MILEAGE_BY_TIER_MAX_KG[FARE_TIER_MAX_KG_UNCAPPED])) * (!exactMatch && scaleRatio != null ? scaleRatio : 1)
    : 0;
  // The hand-made rate: only when Admin has typed their own fixed / per-km figure for this route.
  const formulaTotal = computedTotal != null
    ? Math.round(isReturn && returnPct > 0 ? (computedTotal + dieselAdj) * (1 - returnPct / 100) : computedTotal + dieselAdj)
    : null;
  // ONE FARE EVERYWHERE (owner 2026-11-05: "NO 2-3 different prices for Admin, Driver and Customer"). The suggested route rate is NOT calculated here any more:
  // it is read from the very same fare table the customer's vehicle list is built from (buildRouteFareTable in App.jsx: Admin's saved rate -> scaled by the
  // other vehicles -> the master formula with the live diesel + market-rate change, then the same safety passes over ALL vehicles). The old calculator
  // formula here (fix + per km / max(...) + toll) was a second, different formula: it disagreed with what customers were quoted on EVERY route without a
  // saved rate (checked: 120 of 120 vehicle x distance cases, by up to Rs 1,500). Admin's own fix / per figures still work: type one and the route rate
  // follows YOUR numbers (orange "manual").
  const placeArgs = { pickup, drop, distance: km, pickupLat: pickupCoords?.lat, pickupLng: pickupCoords?.lng, dropLat: dropCoords?.lat, dropLng: dropCoords?.lng, adminRouteFares, dieselPricePerLitre };
  const fareTable = tier && km > 0 ? buildRouteFareTable({ tiers: fareTiers, ...placeArgs }) : null;
  // The return direction (the swap): the customer pays Admin's saved RETURN rate for this swapped route, otherwise the one-way fare of the ORIGINAL direction
  // (this form's pickup / drop swapped back) less Admin's returnPct -- exactly what the customer's Round trip list does.
  const goingTable = tier && km > 0 && isReturn
    ? buildRouteFareTable({ tiers: fareTiers, ...placeArgs, pickup: drop, drop: pickup, pickupLat: dropCoords?.lat, pickupLng: dropCoords?.lng, dropLat: pickupCoords?.lat, dropLng: pickupCoords?.lng })
    : null;
  const goingFare = goingTable && tier ? goingTable[tier.maxKg] : computedTotal;
  const systemTotal = !tier || !fareTable ? null
    : !isReturn ? fareTable[tier.maxKg]
    : (() => {
      const saved = getAdminRouteOverride(pickup, drop, tier.maxKg, adminRouteFares, pickupCoords?.lat, pickupCoords?.lng, dropCoords?.lat, dropCoords?.lng, fareTiers, km, null, true);
      return saved != null ? Math.round(saved) : Math.round(goingTable[tier.maxKg] * (1 - (Number(returnPct) || 0) / 100));
    })();
  const suggestedTotal = fixTouched || perTouched ? formulaTotal : systemTotal;
  // What a customer sees on the vehicle list for this vehicle right now (its category's fare) -- shown under the rate so Admin can see the two agree.
  const customerSees = tier && fareTable && !isReturn
    ? customerCategoriesForTier(tier.maxKg, fareTiers).map((i) => ({ name: customerListCategoryName(i, lang), fare: categoryRouteFare(i, fareTiers, fareTable).fare }))
    : [];
  // Per ton (owner 2026-11-05): tons default to the vehicle's full capacity, the per-ton rate to the system suggestion; the route rate is then per ton x tons.
  const loadKg = tier ? categoryLoadCapacityKg(selectedCategoryRow ? selectedCategoryRow.i : -1, tier) : 0;
  const capacityTons = loadKg / 1000;
  const tonsValue = rateBasis === "ton" ? (tonsTouched ? tons : (capacityTons > 0 && capacityTons < 1000 ? String(capacityTons) : "")) : "";
  const perTonSuggested = tier ? suggestPerTonRate(suggestedTotal, loadKg) : null;
  const perTonValue = rateBasis === "ton" ? (perTonTouched ? perTon : (perTonSuggested != null ? String(perTonSuggested) : "")) : "";
  const tonTotal = rateBasis === "ton" ? tonRouteTotal(perTonValue, tonsValue) : null;
  const effectiveTotal = rateBasis === "ton" ? tonTotal : suggestedTotal;
  useEffect(() => {
    if (!manual) setTotalFare(effectiveTotal != null ? String(effectiveTotal) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveTotal, manual]);

  // ROUND TRIP column (owner 2026-11-03, handwritten note): the same number a customer pays when "Round trip" is ticked
  // (rule F6): one-way + return, where return = Admin's saved return rate for the swapped route, otherwise one-way less
  // Admin's returnPct. Read-only; it never changes what is saved. Hidden while the form is already the swapped (return) side.
  const returnMatchForRound = tier && !isReturn && pickup.trim() && drop.trim()
    ? findExactAdminRoute(drop, pickup, tier.maxKg, zone, true, adminRouteFares, dropCoords?.lat, dropCoords?.lng, pickupCoords?.lat, pickupCoords?.lng)
    : null;
  const oneWayForRound = Number(totalFare) || 0;
  const returnFareForRound = oneWayForRound > 0
    ? (returnMatchForRound && Number(returnMatchForRound.totalFare) > 0
      ? Math.round(Number(returnMatchForRound.totalFare))
      : Math.round(oneWayForRound * (1 - (Number(returnPct) || 0) / 100)))
    : null;
  const roundTripTotal = returnFareForRound != null ? oneWayForRound + returnFareForRound : null;

  const resetForm = () => {
    setPickup(""); setDrop(""); setPickupCoords(null); setDropCoords(null); setDistance(null);
    setSelectedMaxKg(null); setIsReturn(false); setPctEditing(false);
    setFix(""); setFixTouched(false); setPer(""); setPerTouched(false);
    setTotalFare(""); setManual(false);
    setRateBasis("km"); setTons(""); setTonsTouched(false); setPerTon(""); setPerTonTouched(false);
    setEditingId(null); setComparingEntry(null); setSaveError("");
  };
  const editEntry = (r) => {
    setSaveError(""); setPctEditing(false);
    setPickup(r.pickupName || ""); setDrop(r.dropName || "");
    setPickupCoords(r.pickupLat != null ? { lat: r.pickupLat, lng: r.pickupLng } : null);
    setDropCoords(r.dropLat != null ? { lat: r.dropLat, lng: r.dropLng } : null);
    setDistance(r.estimatedKm ?? null);
    setSelectedMaxKg(r.tierMaxKg ?? null);
    setIsReturn(!!r.isReturn);
    if (r.returnPct) setReturnPct(r.returnPct);
    setFix(r.fix != null ? String(r.fix) : ""); setFixTouched(true);
    setPer(r.per != null ? String(r.per) : ""); setPerTouched(true);
    setTotalFare(r.totalFare != null ? String(r.totalFare) : ""); setManual(true);
    setRateBasis(r.rateBasis === "ton" ? "ton" : "km");
    if (r.rateBasis === "ton") { setTons(r.tons != null ? String(r.tons) : ""); setTonsTouched(true); setPerTon(r.perTon != null ? String(r.perTon) : ""); setPerTonTouched(true); }
    setEditingId(r.id);
    setComparingEntry(null);
    setSavedFlash(false);
  };
  useEffect(() => {
    if (prefill) editEntry(prefill);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Driver-submitted "Set Fare" entries (see SetFareForm) not yet promoted
  // into a real Admin rate -- reference data Admin reviews against the
  // system's own resolved rate for that same route+tier (judgeRate below).
  const driverEntries = [...(routeFares || [])].sort((a, b) => (b.updatedAt || a.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  const stdRateFor = (entry) => {
    const capacityKg = entry.capacityKg ?? (drivers || []).find((d) => d.mobile === entry.driverMobile)?.vehicleSpec?.capacityKg ?? null;
    if (capacityKg == null) return null;
    const entryTier = findFareTier(capacityKg, fareTiers);
    // routeFares entries carry no zone of their own -- resolve it the same
    // way a live customer booking would (zoneFor, App.jsx).
    const entryZone = zoneFor(entry.pickupLat, entry.pickupLng, entry.dropLat, entry.dropLng, entry.estimatedKm);
    const exact = findExactAdminRoute(entry.pickupName, entry.dropName, entryTier.maxKg, entryZone, false, adminRouteFares, entry.pickupLat, entry.pickupLng, entry.dropLat, entry.dropLng);
    if (exact) return Number(exact.totalFare) || null;
    const ratio = getRouteScaleRatio(entry.pickupName, entry.dropName, entryZone, false, adminRouteFares, fareTiers, entry.pickupLat, entry.pickupLng, entry.dropLat, entry.dropLng, dieselPricePerLitre);
    const formulaFare = calculateFare(entryTier.maxKg, entry.estimatedKm, fareTiers, entryZone, 0, dieselPricePerLitre);
    return ratio != null ? Math.round(formulaFare * ratio) : formulaFare;
  };
  const openDriverEntry = (r) => {
    setSaveError(""); setEditingId(null);
    setComparingEntry(r);
    const capacityKg = r.capacityKg ?? (drivers || []).find((d) => d.mobile === r.driverMobile)?.vehicleSpec?.capacityKg ?? null;
    const entryTier = capacityKg != null ? findFareTier(capacityKg, fareTiers) : null;
    setSelectedMaxKg(entryTier ? entryTier.maxKg : null);
    setIsReturn(false); setPctEditing(false);
    setPickup(r.pickupName || ""); setDrop(r.dropName || "");
    setPickupCoords(r.pickupLat != null ? { lat: r.pickupLat, lng: r.pickupLng } : null);
    setDropCoords(r.dropLat != null ? { lat: r.dropLat, lng: r.dropLng } : null);
    setDistance(r.estimatedKm ?? null);
    setSavedFlash(false);
  };
  const deleteDriverEntry = (id) => { removeDoc("routeFares", id).catch((e) => console.error(e)); setDriverConfirmDeleteId(null); };

  const locationResolved = !mapsReady || (pickupCoords != null && dropCoords != null);
  const canSave = pickup.trim() && drop.trim() && tier && totalFare !== "" && !saving && locationResolved;
  const save = async () => {
    if (!canSave) return;
    setSaving(true); setSaveError("");
    const docId = `${sanitizeForDocId(pickup)}__${sanitizeForDocId(drop)}__${tier.maxKg}__${zone}${isReturn ? "__ret" : ""}`;
    try {
      await createDoc("adminRouteFares", docId, {
        pickupName: pickup.trim(), dropName: drop.trim(),
        pickupKey: normalizeRouteText(pickup), dropKey: normalizeRouteText(drop),
        pickupLat: pickupCoords?.lat ?? null, pickupLng: pickupCoords?.lng ?? null,
        dropLat: dropCoords?.lat ?? null, dropLng: dropCoords?.lng ?? null,
        estimatedKm: distance,
        tierMaxKg: tier.maxKg,
        veh: tier.label,
        zone,
        fix: fix !== "" ? Number(fix) || 0 : 0,
        per: Number(per) || 0,
        totalFare: Number(totalFare) || 0,
        manual,
        // Fare basis (owner 2026-11-05): for a per-ton route the load (tons) and the rate per ton are kept so the form can reopen as "per ton". The customer / driver apps only read totalFare.
        rateBasis,
        tons: rateBasis === "ton" ? Number(tonsValue) || null : null,
        perTon: rateBasis === "ton" ? Number(perTonValue) || null : null,
        isReturn,
        returnPct: isReturn ? returnPct : null,
        driverEntry: comparingEntry ? { mobile: comparingEntry.driverMobile, quote: comparingEntry.totalFare } : null,
        dieselAtSave: dieselPricePerLitre ?? null,
        marketAtSave: marketAdjustPct ?? 0,
        updatedAt: Date.now(),
      });
      // docId is derived fresh from the CURRENT route/tier/zone/return --
      // if Admin edited an existing entry's route text, tier, zone, or
      // return state enough to shift which doc this is, the old doc no
      // longer matches and would otherwise be left behind as an orphan.
      if (editingId && editingId !== docId) {
        await removeDoc("adminRouteFares", editingId).catch((e) => console.error("[stale admin rate cleanup]", e));
      }
      if (comparingEntry) {
        await removeDoc("routeFares", comparingEntry.id).catch((e) => console.error("[promote driver entry cleanup]", e));
      }
      resetForm();
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 2000);
    } catch (e) {
      console.error(e);
      setSaveError(describeAdminRateSaveError(e, lang));
    }
    setSaving(false);
  };

  const comparingJudge = comparingEntry && totalFare !== "" ? judgeRate(Number(comparingEntry.totalFare) || 0, Number(totalFare) || 0) : null;

  // ⇅ -- flips pickup and drop (and their resolved coords) in place and
  // toggles isReturn, so the form now computes/saves the RETURN-direction
  // fare for this same pair of places (guide section 6A). Distance and
  // zone are symmetric either way, so nothing else needs to change.
  const swapRoute = () => {
    setPickup(drop); setDrop(pickup);
    setPickupCoords(dropCoords); setDropCoords(pickupCoords);
    setIsReturn((v) => !v); setPctEditing(false);
    setSavedFlash(false); setSaveError("");
  };

  // Light/medium group stays in ascending-maxKg order (natural small-to-
  // large reading order); the heavy group is re-sorted by its own base
  // rate, ascending -- the guide's own display rule (section 4): a
  // vehicle with less actual payload but a bigger box (e.g. the 32ft SXL
  // container) costs more than some heavier-payload options, so showing
  // it by weight alone would look out of order next to its own price.
  // The vehicle picker lists the CUSTOMER LIST'S weight categories, exactly (owner 2026-11-05: "match these vehicle weight categories with the customer vehicle weight
  // categories"): one row per category (limit + name), light -> heavy. A row stands for the category's TOP vehicle tier -- the tier whose fare the customer is quoted --
  // so what Admin sets here is what the customer sees. (A rate saved earlier on a lower tier still opens on that tier, labelled with its category.)
  const lightTiers = categoryRows.filter((r) => !r.top.heavy);
  const heavyTiers = categoryRows.filter((r) => r.top.heavy);
  const categoryRowTitle = (r) => `${customerListCategoryLabel(r.i, lang)} \u00b7 ${customerListCategoryName(r.i, lang)}`;

  const RETURN_PCTS = [5, 10, 15, 20, 25, 30, 35];
  const inputCls = "w-full rounded-lg p-2.5 text-sm font-bold outline-none";
  const inputStyle = { background: C.bg, border: `1px solid ${C.line}`, color: C.ink };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ background: "rgba(15,27,45,0.55)" }} onClick={onClose}>
      <div className="w-full max-w-sm rounded-t-2xl overflow-hidden max-h-[85vh] flex flex-col relative" style={{ background: C.paper }} onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 flex items-center justify-between shrink-0" style={{ background: C.navy }}>
          <h3 className="text-sm font-bold" style={{ color: "#fff" }}>{lang === "en" ? "Admin Rate Calculator" : lang === "mr" ? "अ‍ॅडमिन दर कॅल्क्युलेटर" : "एडमिन रेट कैलकुलेटर"}</h3>
          <button onClick={onClose} className="text-base font-bold" style={{ color: "#fff" }}>✕</button>
        </div>
        <div className="p-4 space-y-3 overflow-y-auto">
          {editingId && (
            <div className="rounded-lg p-2.5 flex items-center justify-between gap-2 text-xs font-bold" style={{ background: C.marigoldSoft || "#FFEADB", border: `1.5px solid ${C.marigoldDeep}`, color: C.marigoldDeep }}>
              <span>✎ {lang === "en" ? "Editing a saved route" : lang === "mr" ? "सेव्ह रूट बदलत आहात" : "सेव रूट बदल रहे हैं"}</span>
              <button onClick={resetForm} className="rounded-full px-3 py-1" style={{ border: `1.5px solid ${C.marigoldDeep}`, background: C.paper }}>{lang === "en" ? "Cancel" : lang === "mr" ? "रद्द करा" : "रद्द करें"}</button>
            </div>
          )}

          {/* Pickup/drop + ⇅ swap -- section 6A. Swapping flips both fields
              in place and marks the form as computing the RETURN-direction
              fare for this same pair of places; saving while swapped tags
              a distinct "Return Load" route (save()'s __ret doc id) that
              never touches the regular-direction rate. */}
          <div className="flex items-stretch gap-2">
            <div className="flex-1 grid gap-2">
              <LocationField lang={lang} value={pickup}
                onChange={(e) => { setPickup(e.target.value); setPickupCoords(null); setSavedFlash(false); setSaveError(""); }}
                onPlaceSelected={(p) => { setPickup(p.name); setPickupCoords({ lat: p.lat, lng: p.lng }); setSavedFlash(false); setSaveError(""); }}
                mapsReady={mapsReady}
                placeholder={lang === "en" ? "Pickup" : lang === "mr" ? "पिकअप" : "पिकअप"} />
              <LocationField lang={lang} value={drop}
                onChange={(e) => { setDrop(e.target.value); setDropCoords(null); setSavedFlash(false); setSaveError(""); }}
                onPlaceSelected={(p) => { setDrop(p.name); setDropCoords({ lat: p.lat, lng: p.lng }); setSavedFlash(false); setSaveError(""); }}
                mapsReady={mapsReady}
                placeholder={lang === "en" ? "Drop" : lang === "mr" ? "ड्रॉप" : "ड्रॉप"} />
            </div>
            <button type="button" onClick={swapRoute} title={lang === "en" ? "Swap for return load" : lang === "mr" ? "रिटर्न लोडसाठी स्वॅप करा" : "रिटर्न लोड के लिए स्वैप करें"}
              className="shrink-0 w-11 rounded-xl flex items-center justify-center text-lg font-black"
              style={{ background: isReturn ? C.success : C.navy, color: "#fff" }}>⇅</button>
          </div>

          {/* Zone is fully auto-detected (zoneFor, same as a real booking)
              -- no manual inside/outside toggle for Admin to forget. */}
          <div className="rounded-xl px-3.5 py-2.5 flex items-center justify-between" style={{ border: `1.5px solid ${C.line}`, background: C.bg }}>
            <span className="text-xs font-bold" style={{ color: C.inkSoft }}>{lang === "en" ? "Zone (auto)" : lang === "mr" ? "झोन (ऑटो)" : "ज़ोन (ऑटो)"}</span>
            <span className="text-xs font-black px-2.5 py-1 rounded-full" style={{ color: "#fff", background: zone === "out" ? C.marigoldDeep : C.navy }}>
              {zone === "out" ? (lang === "en" ? "Outside City" : lang === "mr" ? "शहराबाहेर" : "शहर के बाहर") : (lang === "en" ? "Inside City" : lang === "mr" ? "शहरात" : "शहर के अंदर")}
            </span>
          </div>

          {/* Return-load fare panel -- only shown once ⇅ has flipped this
              into the return direction. "✎ बदलें" opens the % picker inline;
              returnPct (app-wide, Firestore-backed) only changes on the
              explicit "लागू करें", never just by picking a pill (section 7b). */}
          {isReturn && (
            <div className="rounded-2xl overflow-hidden" style={{ border: `1.5px solid ${C.success}` }}>
              <div className="px-3.5 py-2.5" style={{ background: "rgba(0,168,84,0.1)" }}>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold" style={{ color: C.success }}>
                    {lang === "en" ? `Return fare (${returnPct}% less)` : lang === "mr" ? `रिटर्न भाडे (${returnPct}% कमी)` : `रिटर्न भाड़ा (${returnPct}% कम)`}
                  </div>
                  <button type="button" onClick={() => { setPctDraft(returnPct); setPctEditing((v) => !v); }} className="text-xs font-bold shrink-0" style={{ color: C.navy }}>
                    ✎ {lang === "en" ? "Change" : lang === "mr" ? "बदला" : "बदलें"}
                  </button>
                </div>
                {pctEditing && (
                  <div className="grid gap-2 mt-2 pt-2" style={{ borderTop: `1.5px dashed ${C.success}` }}>
                    <div className="grid grid-cols-4 gap-1.5">
                      {RETURN_PCTS.map((v) => (
                        <button key={v} type="button" onClick={() => setPctDraft(v)} className="rounded-lg py-1.5 text-xs font-black"
                          style={{ border: `1.5px solid ${C.line}`, background: pctDraft === v ? C.success : C.paper, color: pctDraft === v ? "#fff" : C.ink }}>
                          {v}%
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => setPctEditing(false)} className="rounded-lg py-1.5 text-xs font-bold" style={{ border: `1.5px solid ${C.line}`, color: C.inkSoft, background: C.paper }}>
                        {lang === "en" ? "Cancel" : lang === "mr" ? "रद्द करा" : "रद्द करें"}
                      </button>
                      <button type="button" onClick={() => { setReturnPct(pctDraft); setPctEditing(false); }} className="rounded-lg py-1.5 text-xs font-bold" style={{ background: C.success, color: "#fff" }}>
                        {lang === "en" ? "Apply" : lang === "mr" ? "लागू करा" : "लागू करें"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
              {goingFare != null && suggestedTotal != null && (
                <div className="px-3.5 py-2 flex items-center justify-between gap-1.5 text-[11px] font-bold" style={{ color: C.ink, background: C.paper, fontFamily: monoFont }}>
                  <span>{lang === "en" ? "Going" : lang === "mr" ? "जाणे" : "जाना"} {fmt(goingFare)}</span>
                  <span style={{ color: C.success }}>{lang === "en" ? "Return" : lang === "mr" ? "रिटर्न" : "रिटर्न"} {fmt(suggestedTotal)}</span>
                  <span style={{ color: C.inkSoft }}>{lang === "en" ? "Diff" : lang === "mr" ? "फरक" : "फ़र्क़"} −{fmt(goingFare - suggestedTotal)}</span>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] font-bold mb-1" style={{ color: C.inkSoft }}>{lang === "en" ? "Estimated distance" : lang === "mr" ? "अंदाजे अंतर" : "अनुमानित दूरी"}</div>
              <div className="rounded-lg p-2.5 text-sm font-black" style={{ background: C.bg, border: `1px solid ${C.line}`, color: C.ink, fontFamily: monoFont }}>
                {!pickup.trim() || !drop.trim() ? "—" : distance !== null ? formatTripKm(distance, lang) : (lang === "en" ? "Calculating..." : lang === "mr" ? "गणना होत आहे..." : "गणना हो रही है...")}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold mb-1" style={{ color: C.inkSoft }}>{lang === "en" ? "Weight / Vehicle" : lang === "mr" ? "वजन / गाडी" : "वजन / गाड़ी चुनें"}</div>
              <button type="button" onClick={() => setKgPickerOpen(true)}
                className={`${inputCls} flex items-center justify-between gap-2 text-left ${!tier ? "animate-pulse" : ""}`}
                style={{ ...inputStyle, borderColor: tier ? C.navy : C.marigoldDeep, background: tier ? C.bg : "rgba(239,108,26,0.08)" }}>
                {tier ? (
                  <span className="min-w-0">
                    <span className="block font-black break-words min-w-0">{selectedCategoryRow ? categoryRowTitle(selectedCategoryRow) : formatKgLabel(tier.maxKg, lang)}</span>
                    {selectedCategoryRow && selectedCategoryRow.top.maxKg !== tier.maxKg && <span className="block text-[11px] font-semibold break-words min-w-0" style={{ color: C.inkSoft }}>{lang === "en" ? "saved on the" : lang === "mr" ? "यावर सेव्ह:" : "इस पर सेव:"} {formatKgLabel(tier.maxKg, lang)}</span>}
                  </span>
                ) : (
                  <span style={{ color: C.marigoldDeep }}>{lang === "en" ? "Choose vehicle" : lang === "mr" ? "गाडी निवडा" : "गाड़ी चुनें"}</span>
                )}
                <span style={{ color: C.inkSoft }}>▾</span>
              </button>
            </div>
          </div>

          {/* Market rate change (owner 2026-11-05, from the demo): one % that moves the SYSTEM rate of EVERY vehicle (fixed + per km) together. Draft -/+ in 5 % steps,
              nothing changes until Apply (it re-prices every customer's formula quote); saved Admin route rates are not touched. */}
          <div data-market-rate className="rounded-xl px-3 py-2.5" style={{ border: `1.5px solid ${C.line}`, background: C.paper }}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-extrabold" style={{ color: C.ink }}>{lang === "en" ? "Market rate change" : lang === "mr" ? "बाजार दर बदल" : "बाज़ार रेट बदलाव"}</div>
                <div className="text-[11px]" style={{ color: C.inkSoft }}>{lang === "en" ? "On the system rate and saved rates of all vehicles" : lang === "mr" ? "सर्व गाड्यांच्या सिस्टम व सेव्ह केलेल्या दरांवर" : "सभी गाड़ियों के सिस्टम और सेव किए रेट पर"}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" data-market-minus aria-label="-5%" disabled={marketDraft <= MARKET_ADJUST_MIN_PCT} onClick={() => setMarketDraft((v) => clampMarketAdjustPct(v - MARKET_ADJUST_STEP_PCT))}
                  className="w-9 h-9 rounded-lg text-lg font-black" style={{ border: `1.5px solid ${C.line}`, background: C.bg, color: C.ink, opacity: marketDraft <= MARKET_ADJUST_MIN_PCT ? 0.4 : 1 }}>−</button>
                <div data-market-value className="min-w-[3.5rem] text-center text-base font-black" style={{ color: marketDraft > 0 ? C.safety : marketDraft < 0 ? C.success : C.ink, fontFamily: monoFont }}>{marketDraft > 0 ? "+" : ""}{marketDraft}%</div>
                <button type="button" data-market-plus aria-label="+5%" disabled={marketDraft >= MARKET_ADJUST_MAX_PCT} onClick={() => setMarketDraft((v) => clampMarketAdjustPct(v + MARKET_ADJUST_STEP_PCT))}
                  className="w-9 h-9 rounded-lg text-lg font-black" style={{ border: `1.5px solid ${C.line}`, background: C.bg, color: C.ink, opacity: marketDraft >= MARKET_ADJUST_MAX_PCT ? 0.4 : 1 }}>+</button>
              </div>
            </div>
            {marketDraft !== marketAdjustPct && (
              <div data-market-confirm className="grid gap-2 mt-2 pt-2" style={{ borderTop: `1.5px dashed ${C.line}` }}>
                <div className="text-[11px] font-semibold" style={{ color: C.inkSoft }}>
                  {lang === "en" ? `Now ${marketAdjustPct > 0 ? "+" : ""}${marketAdjustPct}% → ${marketDraft > 0 ? "+" : ""}${marketDraft}%. This changes the fare every customer is quoted, saved rates included.` : lang === "mr" ? `आता ${marketAdjustPct > 0 ? "+" : ""}${marketAdjustPct}% → ${marketDraft > 0 ? "+" : ""}${marketDraft}%. यामुळे प्रत्येक ग्राहकाला दाखवले जाणारे भाडे (सेव्ह केलेले दर धरून) बदलते.` : `अभी ${marketAdjustPct > 0 ? "+" : ""}${marketAdjustPct}% → ${marketDraft > 0 ? "+" : ""}${marketDraft}%. इससे हर ग्राहक को दिखने वाला भाड़ा (सेव किए रेट समेत) बदलेगा।`}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" data-market-cancel onClick={() => setMarketDraft(marketAdjustPct)} className="rounded-lg py-1.5 text-xs font-bold" style={{ border: `1.5px solid ${C.line}`, color: C.inkSoft, background: C.paper }}>
                    {lang === "en" ? "Cancel" : lang === "mr" ? "रद्द करा" : "रद्द करें"}
                  </button>
                  <button type="button" data-market-apply onClick={() => { setMarketAdjustPct?.(marketDraft); }} className="rounded-lg py-1.5 text-xs font-bold" style={{ background: C.navy, color: "#fff" }}>
                    {lang === "en" ? "Apply" : lang === "mr" ? "लागू करा" : "लागू करें"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Fare basis (owner 2026-11-05, from the demo screenshots): "per km" / "per ton". Per ton opens two numbers -- the load in tons (never above the
              vehicle's capacity) and the rate per ton (system suggestion pre-filled); the route rate below becomes rate per ton x tons. */}
          <div data-rate-basis className="rounded-xl p-1 grid grid-cols-2 gap-1" style={{ border: `1.5px solid ${C.line}`, background: C.bg }}>
            {[["km", lang === "en" ? "By km" : lang === "mr" ? "किमीनुसार" : "किमी के हिसाब से"], ["ton", lang === "en" ? "By ton" : lang === "mr" ? "टनानुसार" : "टन के हिसाब से"]].map(([key, label]) => (
              <button key={key} type="button" data-rate-basis-btn={key} aria-pressed={rateBasis === key} onClick={() => { setRateBasis(key); setManual(false); setSavedFlash(false); setSaveError(""); }}
                className="rounded-lg py-2.5 text-xs font-extrabold"
                style={{ background: rateBasis === key ? C.navy : "transparent", color: rateBasis === key ? "#FFFFFF" : C.inkSoft }}>
                {label}
              </button>
            ))}
          </div>
          {rateBasis === "ton" && (
            <div data-rate-ton-fields className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-[11px] font-bold mb-1" style={{ color: C.inkSoft }}>{lang === "en" ? "Load weight (tons)" : lang === "mr" ? "मालाचे वजन (टन)" : "माल का वजन (टन)"}</div>
                <input type="number" inputMode="decimal" step="0.01" min="0" value={tonsValue} disabled={!tier}
                  onChange={(e) => { setTons(clampTonsToCapacity(e.target.value, loadKg)); setTonsTouched(true); setManual(false); setSavedFlash(false); setSaveError(""); }}
                  className={inputCls} style={inputStyle} placeholder={lang === "en" ? "e.g. 0.75" : "उदा. 0.75"} />
                {tier && <div className="text-[10px] mt-1" style={{ color: C.inkSoft }}>{lang === "en" ? `Not above the vehicle's ${capacityTons} t` : lang === "mr" ? `गाडीच्या ${capacityTons} टनांपेक्षा जास्त नाही` : `गाड़ी की ${capacityTons} टन कैपेसिटी से ज़्यादा नहीं`}</div>}
              </div>
              <div>
                <div className="text-[11px] font-bold mb-1" style={{ color: C.inkSoft }}>{lang === "en" ? "Rate per ton (₹)" : lang === "mr" ? "प्रति टन दर (₹)" : "प्रति टन दर (₹)"}</div>
                <input type="number" inputMode="numeric" min="0" value={perTonValue} disabled={!tier}
                  onChange={(e) => { setPerTon(e.target.value); setPerTonTouched(true); setManual(false); setSavedFlash(false); setSaveError(""); }}
                  className={inputCls} style={{ ...inputStyle, borderColor: perTonTouched ? C.marigoldDeep : C.line, color: perTonTouched ? C.marigoldDeep : C.ink }} placeholder={lang === "en" ? "Rate" : "दर"} />
                {tier && perTonSuggested != null && <div className="text-[10px] mt-1" style={{ color: C.inkSoft }}>{lang === "en" ? `System suggestion ₹${perTonSuggested}/t` : lang === "mr" ? `सिस्टम सुचवलेले ₹${perTonSuggested}/टन` : `सिस्टम सुझाव ₹${perTonSuggested}/टन`}</div>}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 items-end">
            <div>
              <div className="text-[11px] font-bold mb-1 min-h-[28px] flex items-end" style={{ color: C.inkSoft }}>
                {zone === "out" ? (lang === "en" ? "Minimum charge" : lang === "mr" ? "मिनिमम चार्ज" : "मिनिमम चार्ज") : (lang === "en" ? "1–3 km Fixed Rate" : lang === "mr" ? "1–3 किमी फिक्स्ड दर" : "1–3 किमी फिक्स्ड दर")}
              </div>
              <input type="number" inputMode="numeric" value={fix}
                onChange={(e) => { setFix(e.target.value); setFixTouched(true); setManual(false); setSavedFlash(false); setSaveError(""); }}
                className={inputCls} style={{ ...inputStyle, fontWeight: 700 }} placeholder={lang === "en" ? "e.g. 250" : "उदा. 250"} />
            </div>
            <div>
              <div className="text-[11px] font-bold mb-1 min-h-[28px] flex items-end" style={{ color: C.inkSoft }}>{lang === "en" ? "Extra Rate/km" : lang === "mr" ? "जास्त दर/किमी" : "एक्स्ट्रा दर/किमी"}</div>
              <input type="number" inputMode="numeric" value={per}
                onChange={(e) => { setPer(e.target.value); setPerTouched(true); setManual(false); setSavedFlash(false); setSaveError(""); }}
                className={inputCls} style={inputStyle} placeholder={lang === "en" ? "e.g. 25" : "उदा. 25"} />
            </div>
            <div>
              <div className="text-[11px] font-bold mb-1 min-h-[28px] flex items-end" style={{ color: C.inkSoft }}>{lang === "en" ? "Rate for this route" : lang === "mr" ? "या रूटसाठी दर" : "इस रूट के लिए दर"}</div>
              <input type="number" inputMode="numeric" value={totalFare}
                onChange={(e) => { setTotalFare(e.target.value); setManual(true); setSavedFlash(false); setSaveError(""); }}
                className={inputCls} style={{ ...inputStyle, borderColor: manual ? C.marigoldDeep : C.navy, background: manual ? "rgba(239,108,26,0.08)" : "rgba(0,82,204,0.08)", color: manual ? C.marigoldDeep : C.navy, fontWeight: 800 }}
                placeholder={lang === "en" ? "Rate" : lang === "mr" ? "दर" : "दर"} />
            </div>
          </div>
          {!isReturn && (
            <div data-round-trip-col className="rounded-xl px-3 py-2 flex items-center justify-between gap-2" style={{ border: `1.5px solid ${C.line}`, background: C.bg }}>
              <div className="min-w-0">
                <div className="text-[11px] font-bold" style={{ color: C.inkSoft }}>{lang === "en" ? "Round trip rate" : lang === "mr" ? "राउंड ट्रिप दर" : "राउंड ट्रिप दर"}</div>
                <div className="text-[10px]" style={{ color: C.inkSoft }}>
                  {roundTripTotal != null
                    ? `${fmt(oneWayForRound)} + ${lang === "en" ? "return" : "रिटर्न"} ${fmt(returnFareForRound)}${returnMatchForRound ? "" : ` (−${returnPct}%)`}`
                    : (lang === "en" ? "Choose route and vehicle" : lang === "mr" ? "रूट व गाडी निवडा" : "रूट और गाड़ी चुनें")}
                </div>
              </div>
              <div className="text-sm font-black shrink-0" style={{ color: C.navy, fontFamily: monoFont }}>{roundTripTotal != null ? fmt(roundTripTotal) : "—"}</div>
            </div>
          )}
          <div className="flex items-center justify-between text-[11px]" style={{ color: C.inkSoft }}>
            {manual ? (
              <>
                <span>{lang === "en" ? "Manual rate" : lang === "mr" ? "मॅन्युअल दर" : "मैनुअल दर"}</span>
                <button onClick={() => setManual(false)} style={{ color: C.navy, fontWeight: 700 }}>↺ {lang === "en" ? "Use auto rate" : lang === "mr" ? "ऑटो दर वापरा" : "अपने आप वाली दर"}</button>
              </>
            ) : suggestionSource === "admin" ? (
              <span style={{ color: C.safety }}>⚠ {lang === "en" ? "Already live as an Admin rate — saving now just re-confirms it" : lang === "mr" ? "आधीच अ‍ॅडमिन दर म्हणून लाइव्ह आहे — सेव्ह केल्यास तेच पुन्हा कन्फर्म होईल" : "पहले से एडमिन दर के रूप में लाइव है — अभी सेव करने से यह वही दोबारा कन्फर्म होगा"}</span>
            ) : suggestionSource === "scaled" ? (
              <span style={{ color: C.marigoldDeep }}>{lang === "en" ? "Scaled from Admin rates on other vehicles of this route" : lang === "mr" ? "या रूटवरील इतर गाड्यांच्या अ‍ॅडमिन दरावरून काढलेला दर" : "इस रूट की दूसरी गाड़ियों के एडमिन दर से निकाला गया दर"}</span>
            ) : (
              <span style={{ color: C.inkSoft }}>{lang === "en" ? "System formula — no Admin rate set for this route yet" : lang === "mr" ? "सिस्टम फॉर्म्युला — या रूटसाठी अजून अ‍ॅडमिन दर नाही" : "सिस्टम फॉर्मूला — इस रूट के लिए अभी तक एडमिन दर नहीं है"}</span>
            )}
          </div>

          {/* Same price for everyone (owner 2026-11-05): what the customer's vehicle list shows for this vehicle's category on this route, from the same fare table. */}
          {customerSees.length > 0 && (
            <div data-customer-sees className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold" style={{ background: C.bg, border: `1px solid ${C.line}`, color: C.inkSoft }}>
              {customerSees.map((c, i) => (
                <div key={i} className="flex items-center justify-between gap-2">
                  <span>{lang === "en" ? "Customer & driver see" : lang === "mr" ? "ग्राहक आणि ड्रायव्हर पाहतात" : "ग्राहक और ड्राइवर को दिखता है"}: {c.name}</span>
                  <span style={{ fontFamily: monoFont, color: Number(totalFare) === c.fare ? C.success : C.marigoldDeep }}>{fmt(c.fare)}{Number(totalFare) > 0 && Number(totalFare) !== c.fare ? " ≠" : " ✓"}</span>
                </div>
              ))}
            </div>
          )}

          {/* Toll surcharge (guide section 5C) -- fixed per vehicle class,
              outside city only, never Admin-editable here, always added on
              top of fix/min+per. Shown so the total's composition is clear. */}
          {zone === "out" && tier && tier.tollPerKm > 0 && km > 0 && (
            <div className="flex items-center justify-between text-[11px] font-bold rounded-lg px-2.5 py-1.5" style={{ color: C.inkSoft, background: C.bg, border: `1px solid ${C.line}` }}>
              <span>{lang === "en" ? `Toll included (₹${tier.tollPerKm}/km)` : lang === "mr" ? `टोल समाविष्ट (₹${tier.tollPerKm}/किमी)` : `टोल शामिल (₹${tier.tollPerKm}/किमी)`}</span>
              <span style={{ fontFamily: monoFont }}>+{fmt(Math.round(km * tier.tollPerKm))}</span>
            </div>
          )}

          {comparingEntry && comparingJudge && (
            <div className="rounded-xl px-3 py-2.5 flex items-center gap-2.5" style={{ background: `${JUDGE_COLOR[comparingJudge.cls]}1A`, border: `1.5px solid ${JUDGE_COLOR[comparingJudge.cls]}` }}>
              <span className="text-base font-black shrink-0" style={{ color: JUDGE_COLOR[comparingJudge.cls] }}>{comparingJudge.diff >= 0 ? "+" : "−"}{comparingJudge.a.toFixed(0)}%</span>
              <span className="text-xs font-semibold flex-1 min-w-0 break-words" style={{ color: C.ink }}>
                {comparingJudge.cls === "ok" ? (lang === "en" ? "Fair rate" : lang === "mr" ? "योग्य दर" : "सही भाड़ा") : comparingJudge.cls === "warn" ? (lang === "en" ? "A bit off" : lang === "mr" ? "थोडा फरक" : "थोड़ा फ़र्क़") : (lang === "en" ? "Way off" : lang === "mr" ? "खूप फरक" : "बहुत फ़र्क़")}
                {" · "}{lang === "en" ? "Driver" : lang === "mr" ? "ड्रायव्हर" : "ड्राइवर"} <b>{fmt(comparingEntry.totalFare)}</b> · {lang === "en" ? "Route" : lang === "mr" ? "रूट" : "रूट"} <b>{fmt(Number(totalFare) || 0)}</b>
              </span>
              <button onClick={() => setComparingEntry(null)} style={{ color: C.inkSoft }}>✕</button>
            </div>
          )}

          {adminRouteFaresError && (
            <div className="rounded-lg p-2.5 text-[11px] font-bold" style={{ background: C.safety, color: "#fff" }}>
              {lang === "en"
                ? `Can't load saved rates right now (${adminRouteFaresError}) — the suggestion above may be wrong.`
                : lang === "mr"
                ? `सेव्ह केलेले दर आत्ता लोड होऊ शकत नाहीत (${adminRouteFaresError}) — वरचे सुचवलेले दर चुकीचे असू शकते.`
                : `सेव किए गए दर अभी लोड नहीं हो सकते (${adminRouteFaresError}) — ऊपर सुझाई गई दर गलत हो सकती है।`}
            </div>
          )}

          <div className="flex items-center justify-between border-t pt-3" style={{ borderColor: C.line }}>
            <div className="text-sm font-bold" style={{ color: C.ink }}>{lang === "en" ? "Driver Entries" : lang === "mr" ? "ड्रायव्हर एंट्री" : "ड्राइवर एंट्री"}</div>
            <div className="text-sm font-black" style={{ color: C.marigoldDeep }}>{driverEntries.length}</div>
          </div>
          <div className="text-[11px]" style={{ color: C.inkSoft, marginTop: -8 }}>
            {lang === "en" ? "Tap an entry — it fills the form above and shows how close it is to the resolved rate." : lang === "mr" ? "एंट्री दाबा — वरील फॉर्ममध्ये भरेल आणि दर किती जुळतो ते दाखवेल." : "एंट्री दबाएँ — ऊपर इसी फॉर्म में भर जाएगी और दिखेगा कि दर कितना मिलता है।"}
          </div>
          {driverEntries.length === 0 ? (
            <div className="text-xs text-center rounded-xl py-6" style={{ color: C.inkSoft, border: `1.5px dashed ${C.line}` }}>
              {lang === "en" ? "All driver entries checked ✓ — they're now in Saved Routes." : lang === "mr" ? "सर्व ड्रायव्हर एंट्री चेक झाल्या ✓ — त्या आता Saved Routes मध्ये आहेत." : "सभी ड्राइवर एंट्री चेक हो गईं ✓ — ये अब Saved Routes में हैं।"}
            </div>
          ) : (
            <div className="space-y-2">
              {driverEntries.map((r) => {
                const std = stdRateFor(r);
                const j = std ? judgeRate(Number(r.totalFare) || 0, std) : null;
                const isActive = comparingEntry?.id === r.id;
                return (
                  <div key={r.id} className="rounded-xl p-2.5" style={{ background: C.bg, border: `${isActive ? 2 : 1}px solid ${isActive ? C.navy : C.line}` }}>
                    <button onClick={() => openDriverEntry(r)} className="w-full text-left flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold break-words min-w-0" style={{ color: C.ink }}>{r.pickupName} → {r.dropName}</div>
                        <div className="text-[10px] break-words min-w-0" style={{ color: C.inkSoft, fontFamily: monoFont }}>
                          {r.driverMobile} · {r.estimatedKm != null ? formatTripKm(r.estimatedKm, lang) : "—"}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-black" style={{ color: C.ink }}>{fmt(r.totalFare)}</div>
                        {j && <div className="text-[10px] font-bold" style={{ color: JUDGE_COLOR[j.cls] }}>{j.diff >= 0 ? "+" : ""}{j.diff.toFixed(0)}%</div>}
                      </div>
                    </button>
                    <div className="flex items-center justify-end gap-3 mt-1.5">
                      {driverConfirmDeleteId === r.id ? (
                        <>
                          <button onClick={() => deleteDriverEntry(r.id)} className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg" style={{ color: "#fff", background: C.safety }}>{lang === "en" ? "Delete" : lang === "mr" ? "काढा" : "हटाएं"}</button>
                          <button onClick={() => setDriverConfirmDeleteId(null)} className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg" style={{ color: C.inkSoft, background: C.paper, border: `1px solid ${C.line}` }}>{lang === "en" ? "Cancel" : lang === "mr" ? "रद्द करा" : "रद्द करें"}</button>
                        </>
                      ) : (
                        <button onClick={() => setDriverConfirmDeleteId(r.id)} className="text-[11px] font-bold" style={{ color: C.safety }}>{lang === "en" ? "Remove" : lang === "mr" ? "काढा" : "हटाएं"}</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="px-4 pt-3 shrink-0" style={{ borderTop: `1px solid ${C.line}`, background: C.paper, paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)" }}>
          {!locationResolved && pickup.trim() && drop.trim() && (
            <div className="text-[11px] font-semibold text-center mb-1.5" style={{ color: C.marigoldDeep }}>
              {lang === "en" ? "Resolving exact location — wait a moment before saving" : lang === "mr" ? "नेमके ठिकाण शोधले जात आहे — सेव्ह करण्यापूर्वी थोडे थांबा" : "सटीक स्थान खोजा जा रहा है — सेव करने से पहले थोड़ा रुकें"}
            </div>
          )}
          <button onClick={save} disabled={!canSave} className="w-full rounded-lg py-3 font-bold text-sm"
            style={{ background: canSave ? C.success : "#E5EAF2", color: canSave ? "#fff" : "#9AA3B0" }}>
            {saving ? "…" : editingId ? (lang === "en" ? "Update Route" : lang === "mr" ? "रूट अपडेट करा" : "रूट अपडेट करें") : (lang === "en" ? "Save Rate" : lang === "mr" ? "दर सेव्ह करा" : "दर सेव करें")}
          </button>
          {savedFlash && (
            <div className="rounded-lg p-2 mt-2 text-xs font-bold text-center" style={{ background: C.success, color: "#fff" }}>
              {lang === "en" ? "Saved." : lang === "mr" ? "सेव्ह झाले." : "सेव हो गया।"}
            </div>
          )}
          {saveError && (
            <div className="rounded-lg p-2 mt-2 text-xs font-bold text-center" style={{ background: C.safety, color: "#fff" }}>
              {saveError}
            </div>
          )}
        </div>

        {/* Full-screen vehicle picker (section 3) -- deliberately NOT a
            native <select>, which shows an empty-circle placeholder the
            guide explicitly calls out to avoid. Covers this whole sheet,
            not just its own body, same as the guide's own kgpage. */}
        {kgPickerOpen && (
          <div className="absolute inset-0 z-10 flex flex-col" style={{ background: C.paper }}>
            <div className="px-5 py-4 flex items-center justify-between shrink-0" style={{ background: C.navy }}>
              <h3 className="text-sm font-bold" style={{ color: "#fff" }}>{lang === "en" ? "Weight / Vehicle" : lang === "mr" ? "वजन / गाडी निवडा" : "वजन / गाड़ी चुनें"}</h3>
              <button onClick={() => setKgPickerOpen(false)} className="text-base font-bold" style={{ color: "#fff" }}>✕</button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 space-y-1.5">
              <div className="rounded-lg px-3 py-2 text-xs font-black" style={{ background: C.navySoft || "rgba(0,82,204,0.1)", color: C.navy, border: `1.5px solid ${C.navy}` }}>
                {lang === "en" ? "Light/Medium: Fixed (1-3km) + per km" : lang === "mr" ? "लोकल/मीडियम: बेस (1-3 km) + किमी" : "लोकल/मीडियम: बेस (1–3 km) + किमी"}
              </div>
              {lightTiers.map((r) => (
                <button key={r.i} data-category-pick={r.i} onClick={() => { setSelectedMaxKg(r.top.maxKg); setKgPickerOpen(false); }}
                  className="w-full text-left rounded-lg p-2.5 grid gap-0.5" style={{ border: `${selectedCategoryRow?.i === r.i ? 2 : 1.5}px solid ${selectedCategoryRow?.i === r.i ? C.navy : C.line}`, background: selectedCategoryRow?.i === r.i ? "rgba(0,82,204,0.08)" : C.bg }}>
                  <span className="text-sm font-black" style={{ color: C.ink, fontFamily: monoFont }}>{categoryRowTitle(r)}</span>
                </button>
              ))}
              <div className="rounded-lg px-3 py-2 text-xs font-black mt-2" style={{ background: "rgba(239,108,26,0.1)", color: C.marigoldDeep, border: `1.5px solid ${C.marigoldDeep}` }}>
                {lang === "en" ? "Heavy/Outstation: same formula, bigger rates + toll" : lang === "mr" ? "हेवी/आउटस्टेशन: तोच फॉर्म्युला, मोठे दर + टोल" : "हेवी/आउटस्टेशन: वही फॉर्मूला, बड़े दर + टोल"}
              </div>
              {heavyTiers.map((r) => (
                <button key={r.i} data-category-pick={r.i} onClick={() => { setSelectedMaxKg(r.top.maxKg); setKgPickerOpen(false); }}
                  className="w-full text-left rounded-lg p-2.5 grid gap-0.5" style={{ border: `${selectedCategoryRow?.i === r.i ? 2 : 1.5}px solid ${selectedCategoryRow?.i === r.i ? C.navy : C.line}`, background: selectedCategoryRow?.i === r.i ? "rgba(0,82,204,0.08)" : C.bg }}>
                  <span className="text-sm font-black" style={{ color: C.ink, fontFamily: monoFont }}>{categoryRowTitle(r)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// WITHDRAWAL + RECHARGE APPROVALS (owner 2026-11-25: the Alerts section was removed from the Notify tab; these two lists were inside it and are the ONLY place a driver's withdrawal /
// recharge request is approved, so they moved to the top of the Finance tab).
// WALLET RECHARGE REQUESTS DROPDOWN (owner 2026-11-25: "In Finance section of Admin, Wallet Recharge request dropdown where all the requests are shown here and every entry has accept or
// reject button. Note: this wallet recharge request is temporary as we will soon have a payment gateway"): ALWAYS shown, closed by default; opens to EVERY request (pending first, then
// newest first, any status), each pending one with Accept (credits the driver's wallet, once) and Reject (credits nothing), both behind a second confirm tap. Withdrawals still show only while pending.
function AdminMoneyRequests({ withdrawals, approveWithdrawal, rechargeRequests, approveRecharge, rejectRecharge, lang }) {
  const L = (en, mr, hi) => (lang === "en" ? en : lang === "mr" ? mr : hi);
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [confirmAct, setConfirmAct] = useState(null); // { id, kind: "accept" | "reject" }
  const pendingWithdrawals = (withdrawals || []).filter((w) => w.status === "Pending");
  const allRecharges = [...(rechargeRequests || [])];
  const ms = (r) => (r.createdAt?.toMillis ? r.createdAt.toMillis() : 0);
  allRecharges.sort((a, b) => (Number(b.status === "Pending") - Number(a.status === "Pending")) || (ms(b) - ms(a)));
  const pendingCount = allRecharges.filter((r) => r.status === "Pending").length;
  // Docs only ever get a createdAt (server timestamp) -- there's no separate "time" field.
  const formatTime = (createdAt) => (createdAt?.toDate ? createdAt.toDate().toLocaleString(lang === "en" ? "en-IN" : lang === "mr" ? "mr-IN" : "hi-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const statusMeta = (st) => st === "Approved" ? { label: L("Accepted", "स्वीकारले", "स्वीकार"), bg: C.success } : st === "Rejected" ? { label: L("Rejected", "नाकारले", "अस्वीकार"), bg: C.safety } : { label: L("Pending", "प्रलंबित", "लंबित"), bg: C.marigoldDeep };
  const renderRecharge = (r) => {
    const m = statusMeta(r.status);
    const confirming = confirmAct && confirmAct.id === r.id ? confirmAct.kind : null;
    return (
      <div key={r.id} data-recharge-row data-recharge-status={r.status} className="rounded-lg p-3" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold break-words" style={{ color: C.ink }}>{r.driverName || r.driverMobile}</div>
            {r.driverMobile && <div className="text-[11px] font-semibold" style={{ color: C.inkSoft, fontFamily: monoFont }}>{r.driverMobile}</div>}
            <div className="text-[10px]" style={{ color: C.inkSoft }}>{formatTime(r.createdAt)}</div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-sm font-bold" style={{ color: C.marigoldDeep, fontFamily: monoFont }}>{fmt(r.amount)}</div>
            <span className="inline-block mt-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: m.bg }}>{m.label}</span>
          </div>
        </div>
        {r.status === "Pending" && (confirming ? (
          <div data-recharge-confirm className="mt-2 rounded-lg p-2" style={{ background: "#FFF6DB", border: `1px solid ${C.marigoldDeep}` }}>
            <p className="text-[11px] font-bold mb-2" style={{ color: C.ink }}>
              {confirming === "accept"
                ? L(`Add ${fmt(r.amount)} to ${r.driverName || r.driverMobile}'s wallet?`, `${r.driverName || r.driverMobile} च्या वॉलेटमध्ये ${fmt(r.amount)} जमा करायचे?`, `${r.driverName || r.driverMobile} के वॉलेट में ${fmt(r.amount)} जोड़ें?`)
                : L(`Reject this ${fmt(r.amount)} request? Nothing is added to the wallet.`, `ही ${fmt(r.amount)} ची रिक्वेस्ट नाकारायची? वॉलेटमध्ये काहीही जमा होणार नाही.`, `यह ${fmt(r.amount)} की रिक्वेस्ट रिजेक्ट करें? वॉलेट में कुछ नहीं जुड़ेगा।`)}
            </p>
            <div className="flex gap-2">
              <button data-recharge-confirm-yes onClick={() => { (confirming === "accept" ? approveRecharge : rejectRecharge)(r.id); setConfirmAct(null); }} className="flex-1 rounded-lg py-2.5 text-sm font-bold text-white" style={{ background: confirming === "accept" ? C.metallicGreen : C.safety }}>{confirming === "accept" ? L("Yes, accept", "होय, स्वीकारा", "हाँ, स्वीकार करें") : L("Yes, reject", "होय, नाकारा", "हाँ, रिजेक्ट करें")}</button>
              <button onClick={() => setConfirmAct(null)} className="flex-1 rounded-lg py-2.5 text-sm font-bold" style={{ background: C.paper, color: C.inkSoft, border: `1px solid ${C.line}` }}>{L("Cancel", "रद्द करा", "रद्द")}</button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2 mt-2">
            <button data-recharge-reject onClick={() => setConfirmAct({ id: r.id, kind: "reject" })} className="flex-1 rounded-lg py-2.5 text-sm font-bold" style={{ background: C.paper, color: C.safety, border: `1.5px solid ${C.safety}` }}>{L("Reject", "नाकारा", "रिजेक्ट")}</button>
            <button data-recharge-accept onClick={() => setConfirmAct({ id: r.id, kind: "accept" })} className="flex-1 rounded-lg py-2.5 text-sm font-bold text-white" style={{ background: C.metallicGreen }}>{L("Accept", "स्वीकारा", "स्वीकार करें")}</button>
          </div>
        ))}
      </div>
    );
  };
  return (
    <div data-money-requests className="space-y-4 mb-4">
      <div data-recharge-dropdown data-open={rechargeOpen ? "true" : "false"} className="rounded-xl shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
        <button data-recharge-head type="button" onClick={() => setRechargeOpen((o) => !o)} className="w-full flex items-center justify-between gap-2 p-4 text-left">
          <span className="text-sm font-bold flex items-center gap-1.5 min-w-0" style={{ color: C.ink }}><Wallet size={16} color={C.marigoldDeep} /> {L("Wallet Recharge Requests", "वॉलेट रिचार्ज रिक्वेस्ट", "वॉलेट रीचार्ज रिक्वेस्ट")} <span className="font-semibold" style={{ color: C.inkSoft }}>({allRecharges.length})</span></span>
          <span className="flex items-center gap-2 shrink-0">
            {pendingCount > 0 && <span data-recharge-pending-count className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: C.safety }}>{pendingCount} {L("pending", "प्रलंबित", "लंबित")}</span>}
            <ChevronDown size={18} color={C.ink} style={{ transform: rechargeOpen ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
          </span>
        </button>
        {rechargeOpen && (
          <div className="px-4 pb-4">
            {allRecharges.length === 0
              ? <p className="text-xs text-center py-4" style={{ color: C.inkSoft }}>{L("No recharge requests yet.", "अजून कोणतीही रिचार्ज रिक्वेस्ट नाही.", "अभी तक कोई रीचार्ज रिक्वेस्ट नहीं।")}</p>
              : <SearchableList items={allRecharges} renderItem={renderRecharge} lang={lang} textOf={(r) => `${r.driverName || ""} ${r.driverMobile || ""} ${r.amount || ""} ${r.status || ""}`} placeholder={L("Search by name, mobile or amount...", "नाव, मोबाइल किंवा रकमेने शोधा...", "नाम, मोबाइल या रकम से खोजें...")} />}
          </div>
        )}
      </div>
      {pendingWithdrawals.length > 0 && (
        <div className="rounded-xl p-4 shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
          <div className="text-sm font-bold mb-3 flex items-center gap-1.5" style={{ color: C.ink }}><Wallet size={16} color={C.success} /> {lang === "en" ? "Withdrawal Requests" : lang === "mr" ? "विड्रॉल रिक्वेस्ट" : "विड्रॉल रिक्वेस्ट"}</div>
          <div className="space-y-2">
            {pendingWithdrawals.map((w) => (
              <div key={w.id} className="rounded-lg p-3 flex items-center justify-between" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
                <div>
                  <div className="text-xs font-bold" style={{ color: C.ink }}>{w.driverName || w.customerName} <span className="font-normal" style={{ color: C.inkSoft }}>· {w.role === "customer" ? (lang === "en" ? "Referral" : lang === "mr" ? "रेफरल" : "रेफरल") : (lang === "en" ? "Driver bonus" : lang === "mr" ? "ड्रायव्हर बोनस" : "ड्राइवर बोनस")}</span></div>
                  <div className="text-[10px]" style={{ color: C.inkSoft }}>{formatTime(w.createdAt)}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold" style={{ color: C.success, fontFamily: monoFont }}>{fmt(w.amount)}</span>
                  <button onClick={() => approveWithdrawal(w.id)} className="text-base font-semibold px-4 py-2.5 rounded-lg text-white shadow-lg" style={{ background: C.metallicGreen }}>{lang === "en" ? "Approve" : lang === "mr" ? "अप्रूव्ह करा" : "अप्रूव करें"}</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Single home for everything about a driver -- used to be split across
// this list (GPS/online/wallet, blacklist/delete, KYC shown read-only)
// and a separate AdminKyc screen (Approve/Reject/Edit, WhatsApp nudges)
// only reachable via the Live Dashboard's "New Registrations" tile.
// Merged so every action for a given driver lives on that driver's own
// row here, instead of admin having to jump between two different
// screens to finish reviewing one signup.
function AdminDriverList({ drivers, toggleBlacklist, deleteDriver, updateDriverVehicleSpec, updateDriverKyc, vehicleTypes, addVehicleType, minWallet, lang, topExtra = null }) {
  const [q, setQ] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  // Editing a submitted driver's vehicle KYC fields (see AdminKyc's old
  // Edit -- lets admin fix a typo'd vehicle number or wrong capacity
  // before approving, instead of only being able to Block-or-accept-as-is).
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [editError, setEditError] = useState("");
  const [confirmRejectId, setConfirmRejectId] = useState(null); // two-tap Reject on a driver waiting for approval
  const [kycNote, setKycNote] = useState(""); // what just happened to a driver after an Admin edit (it leaves the Incomplete list)
  const startEdit = (d) => {
    setEditingId(d.id);
    setEditDraft({
      ...adminVehicleDraft(d, vehicleTypes),
      vehicleNumber: d.vehicleSpec?.vehicleNumber || "",
    });
    setEditError("");
  };
  const cancelEdit = () => { setEditingId(null); setEditDraft(null); setEditError(""); };
  const saveEdit = async (d) => {
    const vehiclePatch = adminVehiclePatch(editDraft, vehicleTypes, addVehicleType);
    if (!editDraft.vehicleNumber.trim() || !vehiclePatch) {
      setEditError(lang === "en" ? "Vehicle number and the vehicle (company + model, or weight category) are required." : lang === "mr" ? "गाडी नंबर आणि योग्य क्षमता आवश्यक आहे." : "गाड़ी नंबर और सही क्षमता आवश्यक है।");
      return;
    }
    // RE-APPROVAL (owner 2026-11-25: "if edited by Admin from the Incomplete list it must ask for approval again to Admin"): an Admin edit of a driver whose KYC is Incomplete never finishes it
    // by itself -- the driver goes to "Pending approval" and stays there until Admin approves (Approve below, or in New Registrations).
    const reapprove = driverKycBucket(d) === "incomplete" && d.kyc !== "Pending" && d.kyc !== "Rejected";
    const wasIncomplete = driverKycBucket(d) === "incomplete";
    await updateDriverVehicleSpec(d.id, {
      ...(vehiclePatch.keep ? {} : vehiclePatch),
      vehicleNumber: editDraft.vehicleNumber.trim().toUpperCase(),
    });
    if (reapprove) await updateDriverKyc?.(d.id, "Pending");
    // a driver who still lacks a PHOTO / LICENCE cannot be approved from here (only the driver uploads those): say so instead of promising an approval
    const docsMissing = !(d.docs?.photo || d.photo) || !d.docs?.dl;
    if (wasIncomplete) setKycNote(docsMissing
      ? (lang === "en" ? `Saved. ${d.name || d.mobile} still has a document missing (photo / licence) -- the driver must upload it; after that it waits in Pending approval.` : lang === "mr" ? `सेव्ह झाले. ${d.name || d.mobile} चे फोटो / लायसन्स बाकी आहे -- ड्रायव्हरने अपलोड केल्यावर ते प्रलंबित मंजुरीत येईल.` : `सेव हो गया। ${d.name || d.mobile} का फोटो / लाइसेंस बाकी है -- ड्राइवर के अपलोड करने के बाद यह मंज़ूरी बाकी में आएगा।`)
      : (lang === "en" ? `Saved. ${d.name || d.mobile} now waits for your approval -- open KYC -> Pending approval and tap Approve.` : lang === "mr" ? `सेव्ह झाले. ${d.name || d.mobile} आता तुमच्या मंजुरीची वाट पाहत आहे -- KYC -> प्रलंबित मंजुरी उघडून अप्रूव्ह दाबा.` : `सेव हो गया। ${d.name || d.mobile} अब आपकी मंज़ूरी का इंतज़ार कर रहा है -- KYC -> मंज़ूरी बाकी खोलकर अप्रूव दबाएँ।`));
    cancelEdit();
  };
  // "Total Drivers" and every tab/count below it all report the SAME
  // installed-drivers population (see installedDrivers) -- how many
  // actually still have the app on their phone, not how many driver docs
  // have ever been created. Deliberately the single shared base for
  // every number on this screen so none of them can read differently
  // from each other again.
  const totalInstalled = installedDrivers(drivers);
  // Four segregated sections instead of one list gated behind tabs -- GPS
  // ON/OFF and Incomplete/Complete are independent dimensions, so a driver
  // belongs to exactly one of each pair and shows up in both of its
  // sections (once under whichever GPS section, once under whichever KYC
  // section) rather than being hidden by whichever single tab was picked.
  // (They used to be collapsible accordions; now they are the four boxes below.)
  // Owner 2026-10-31: the 7 accordions became FOUR BOXES (GPS, KYC, Status, Low Wallet). Tapping a box OPENS A NEW SCREEN with its
  // toggle at the top (GPS On/Off, KYC Complete/Incomplete, Status On Duty/Off Duty) and the list of the selected side below it.
  // Same lists as before (gpsOn/gpsOff, complete/incomplete, online/offDuty, lowWallet).
  const [boxPick, setBoxPick] = useState({ gps: "on", kyc: "incomplete", status: "on" });
  const [openBox, setOpenBox] = useState(null); // null = the boxes screen | gps | kyc | status | wallet | all
  useBackHandler(!!openBox, () => setOpenBox(null), 10);
  // "Called this round" tracking for every driver card's Call button (see
  // renderRow) -- same round-robin pattern as detailPages.uninstalled in
  // AdminFleet (owner request, 2026-10-25): tapping Call disables that
  // driver's Call button and sinks them to the bottom of whichever
  // section(s) they're in, ahead of actionRank, until every other driver
  // across the WHOLE Drivers tab (totalInstalled -- shared by every
  // section and the search-results list, since a driver can appear in more
  // than one section at once) has also been called; the round then resets
  // and everyone becomes callable again. Double-tapping a disabled Call
  // control re-enables just that one driver immediately (unmarkDriverCalled),
  // without waiting for the rest of the round.
  const [driverCalledMap, setDriverCalledMap] = usePersistedState("sarthi_driverCalled", {});
  const driverCallableMobiles = totalInstalled.map((d) => d.mobile).filter(Boolean);
  const markDriverCalled = (mobile) => setDriverCalledMap((prev) => {
    const next = { ...prev, [mobile]: true };
    const roundComplete = driverCallableMobiles.length > 0 && driverCallableMobiles.every((m) => next[m]);
    return roundComplete ? {} : next;
  });
  const unmarkDriverCalled = (mobile) => setDriverCalledMap((prev) => {
    const next = { ...prev };
    delete next[mobile];
    return next;
  });
  const calledDriverToday = (mobile) => !!driverCalledMap[mobile];
  const actionRank = (d) => (d.vehicleSpec && d.kyc === "Pending" ? 0 : !d.vehicleSpec ? 1 : 2);
  // Owner 2026-12-17: "arrange the vehicles according to the weight they have entered" -- inside every list a just-called driver still sinks to the bottom, then the lightest vehicle (the weight
  // the driver entered) comes first, a driver with no weight last, then the old action order (KYC pending first) breaks ties.
  const entryKg = (d) => { const kg = Number(d.vehicleSpec?.capacityKg); return kg > 0 ? kg : Infinity; };
  const bySection = (arr) => [...arr].sort((a, b) => {
    const calledDiff = Number(calledDriverToday(a.mobile)) - Number(calledDriverToday(b.mobile));
    if (calledDiff !== 0) return calledDiff;
    const ka = entryKg(a), kb = entryKg(b);
    if (ka !== kb) return ka < kb ? -1 : 1;
    return actionRank(a) - actionRank(b);
  });
  // GPS ON vs GPS OFF, computed live from the same gpsStatus diagnostic as
  // each driver's own "GPS {label}" badge below (!stale == reported a
  // location within the last 2 minutes) -- replaces the old Free Trial/
  // Main Routine split.
  const gpsOnSection = bySection(totalInstalled.filter((d) => !gpsStatus(d, lang).stale));
  const gpsOffSectionAll = totalInstalled.filter((d) => gpsStatus(d, lang).stale);
  const gpsOffSection = bySection(gpsOffSectionAll);
  // Incomplete vs Complete, independent of the GPS split above -- a driver
  // shows up in one of these AND one of the GPS sections. Same
  // definitions AdminKyc used before it got folded in here: Incomplete =
  // still needs admin's attention (never submitted, or submitted and
  // sitting in Pending review); Complete = resolved either way (Approved
  // or Rejected/Blocked).
  // (2026-11-25, owner: "drivers with proper documentation are in the Incomplete KYC list") THREE lists now, from the one shared rule driverKycBucket (App.jsx): Incomplete = a mandatory item is
  // really missing; Pending approval = everything is there and Admin has not approved yet; Complete = Approved or Rejected. "Pending" used to be counted as Incomplete.
  const incompleteSection = bySection(totalInstalled.filter((d) => driverKycBucket(d) === "incomplete"));
  const pendingSection = bySection(totalInstalled.filter((d) => driverKycBucket(d) === "pending"));
  const completeSection = bySection(totalInstalled.filter((d) => driverKycBucket(d) === "complete"));
  // Low Wallet / Online / Off Duty -- same filters the Live Dashboard's own
  // tiles used before those tiles were removed from there; surfaced here
  // instead as 3 more accordion sections over the same totalInstalled
  // population, rather than dropped.
  const lowWalletSection = bySection(totalInstalled.filter((d) => d.online && d.wallet < minWallet));
  // Status = the duty switch for EVERY installed driver (driverDutyBucket): the two lists always add up to the whole list (the old "Approved only" filter left Pending / Rejected / never-submitted drivers in neither)
  // No push token (owner 2026-12-18, "implement 1 and 6"): Approved, not-blocked drivers whose profile has NO fcmToken. The ring cannot push them; since 2026-12-18 it rings them through the
  // app's own live watch instead (functions/index.js), which only works while they are logged in -- so this list is the phone-call list to get them to open the app / allow notifications.
  const noTokenSection = bySection(totalInstalled.filter((d) => d.kyc === "Approved" && !d.blacklisted && !d.fcmToken));
  const onlineSection = bySection(totalInstalled.filter((d) => driverDutyBucket(d) === "on"));
  const offDutySection = bySection(totalInstalled.filter((d) => driverDutyBucket(d) === "off"));
  // Scoped to totalInstalled, same as the 4 sections above -- only active,
  // installed drivers are ever listed here, full stop. A blacklisted or
  // likely-uninstalled driver isn't findable from this screen at all
  // anymore (search included); the Live Dashboard's "Uninstall" bar and
  // "Blocked" tile are their only remaining homes (Unblock lives on the
  // Blocked page).
  // A search collapses the 4 sections into one flat result list (see the
  // render below); with an empty query there's nothing to search and the
  // sections render instead.
  const searchResults = q.trim()
    ? bySection(totalInstalled.filter((d) => d.name.includes(q) || (d.vehicleSpec?.vehicleNumber || "").toLowerCase().includes(q.toLowerCase()) || (d.mobile || "").includes(q)))
    : [];
  const kycMeta = lang === "en"
    ? { Approved: { label: "Verified", color: "#FFFFFF", bg: C.success }, Pending: { label: "Pending", color: "#FFFFFF", bg: C.marigoldDeep }, Rejected: { label: "Blocked", color: "#FFFFFF", bg: C.safety }, none: { label: "KYC not submitted", color: C.inkSoft, bg: "#E2E8F0" } }
    : lang === "mr"
    ? { Approved: { label: "सत्यापित", color: "#FFFFFF", bg: C.success }, Pending: { label: "प्रलंबित", color: "#FFFFFF", bg: C.marigoldDeep }, Rejected: { label: "ब्लॉक्ड", color: "#FFFFFF", bg: C.safety }, none: { label: "KYC सबमिट झाले नाही", color: C.inkSoft, bg: "#E2E8F0" } }
    : { Approved: { label: "सत्यापित", color: "#FFFFFF", bg: C.success }, Pending: { label: "लंबित", color: "#FFFFFF", bg: C.marigoldDeep }, Rejected: { label: "ब्लॉक्ड", color: "#FFFFFF", bg: C.safety }, none: { label: "KYC सबमिट नहीं हुआ", color: C.inkSoft, bg: "#E2E8F0" } };
  const docLabels = lang === "en"
    ? { photo: "Driver Photo", dl: "Driving License" }
    : lang === "mr"
    ? { photo: "ड्रायव्हर फोटो", dl: "ड्रायव्हिंग लायसन्स" }
    : { photo: "ड्राइवर फोटो", dl: "ड्राइविंग लाइसेंस" };

  // One driver's full card -- shared by every section below and by the
  // flat search-results list, instead of five copies of the same ~170
  // lines of JSX.
  // Index comes straight from Array.prototype.map's own (item, index)
  // signature at every call site below (searchResults.map(renderRow) and
  // each section's list.map(renderRow)) -- since calledDriverToday already
  // sinks a just-called driver to the bottom of whichever list(s) it's in
  // (see bySection), the number shown here (position + 1) automatically
  // re-numbers itself on every call with zero extra bookkeeping: the called
  // row becomes the list's last number, and whoever was next in line moves
  // up to take the vacated numbers, with #1 always the new top entry.
  const renderRow = (d, i) => {
    const km = kycMeta[d.kyc] || kycMeta.none;
    const expanded = expandedId === d.id;
    const editing = editingId === d.id;
    const gps = gpsStatus(d, lang);
    const called = calledDriverToday(d.mobile);
    return (
      <div key={d.id} className="rounded-lg p-3" data-admin-list-row style={{ border: `2px solid ${d.blacklisted ? C.safety : C.line}`, background: C.paper, opacity: called ? 0.6 : 1 }}>
        <div className="flex items-center gap-2.5">
          <span className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold" style={{ background: C.bg, color: C.inkSoft }}>{i + 1}</span>
          <SafeImage src={d.photo?.url || d.docs?.photo?.url} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" fallback={<div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: C.marigoldDeep }}><UserCircle2 size={20} color="#FFFFFF" /></div>} />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold break-words min-w-0" style={{ color: C.ink }}>{d.name || "—"}</div>
            <div className="text-[10px] font-bold flex items-center gap-1.5" style={{ color: C.ink, fontFamily: monoFont }}>{d.mobile}</div>
            <CallChip role="driver" mobile={d.mobile} name={d.name} lang={lang} />
          </div>
          {called ? (
            <div onDoubleClick={() => unmarkDriverCalled(d.mobile)} className="shrink-0 p-2.5 rounded-lg flex items-center justify-center" style={{ background: "#9AA3B0" }}>
              <Phone size={16} color="#FFFFFF" />
            </div>
          ) : (
            <a href={`tel:+91${d.mobile}`} onClick={() => { markDriverCalled(d.mobile); logAdminCall("driver", d.mobile, d.name); }} className="shrink-0 p-2.5 rounded-lg flex items-center justify-center" style={{ background: C.success }}>
              <Phone size={16} color="#FFFFFF" />
            </a>
          )}
          <button onClick={() => { if (expanded) { setExpandedId(null); if (editing) cancelEdit(); } else { if (editingId) cancelEdit(); setExpandedId(d.id); } }} aria-label={expanded ? (lang === "en" ? "Hide details" : lang === "mr" ? "तपशील लपवा" : "विवरण छुपाएं") : (lang === "en" ? "View details" : lang === "mr" ? "तपशील पहा" : "विवरण देखें")}
            className="shrink-0 p-2.5 rounded-lg flex items-center justify-center" style={{ background: C.marigoldDeep }}>
            <ChevronDown size={16} color="#FFFFFF" style={{ transform: expanded ? "rotate(180deg)" : "none", transition: "transform 0.15s" }} />
          </button>
        </div>
        {expanded && (
          <div data-driver-details className="mt-3 pt-3" style={{ borderTop: `1px solid ${C.line}` }}>
            <div className="flex flex-wrap items-center gap-1.5 mb-3">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5 text-white" style={{ background: gps.stale ? C.safety : C.success }}><MapPin size={9} /> GPS · {gps.label}</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: d.kyc === "Approved" ? C.success : C.safety }}>KYC · {km.label}</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: d.online ? C.success : C.inkSoft }}>{d.online ? (lang === "en" ? "On Duty" : lang === "mr" ? "ऑन ड्युटी" : "ऑन ड्यूटी") : (lang === "en" ? "Off Duty" : lang === "mr" ? "ऑफ ड्युटी" : "ऑफ ड्यूटी")}</span>
              {d.fleetOwner && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: C.navy }}>{driverPlateText(d, lang)}</span>}
              {d.blacklisted && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: C.safety }}>⛔ {lang === "en" ? "Blocked" : lang === "mr" ? "ब्लॉक्ड" : "ब्लॉक्ड"}</span>}
            </div>
            <div className="mb-3" data-switch-role-slot="driver"><AdminSwitchRole mobile={d.mobile} name={d.name} role="driver" lang={lang} /></div>
            <div className="text-[11px] mb-1" style={{ color: C.ink }}>
              <b>{lang === "en" ? "Contact number" : lang === "mr" ? "संपर्क नंबर" : "संपर्क नंबर"}:</b> <span style={{ fontFamily: monoFont }}>{d.mobile}</span>
            </div>
        {editing ? (
          <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${C.line}` }}>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <div className="col-span-2" data-admin-vehicle-picker><AdminVehiclePick draft={editDraft} setDraft={setEditDraft} lang={lang} /></div>
              <label className="text-[11px]">
                <span className="block mb-1 font-semibold" style={{ color: C.inkSoft }}>{lang === "en" ? "Vehicle number" : lang === "mr" ? "गाडी नंबर" : "गाड़ी नंबर"}</span>
                <input value={editDraft.vehicleNumber} onChange={(e) => setEditDraft((p) => ({ ...p, vehicleNumber: e.target.value }))}
                  className="w-full rounded-lg px-2.5 py-2 text-sm outline-none" style={{ background: C.paper, border: `1px solid ${C.line}`, color: C.ink }} />
              </label>
              
            </div>
            {editError && <p className="text-[11px] mb-2" style={{ color: C.safety }}>{editError}</p>}
            <div className="flex justify-end">
              <button onClick={() => saveEdit(d)} className="rounded-lg px-5 py-2.5 text-sm font-bold text-white" style={{ background: C.metallicGreen }}>
                {lang === "en" ? "Save changes" : lang === "mr" ? "बदल सेव्ह करा" : "बदलाव सेव करें"}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${C.line}` }}>
            <div className="text-[11px] font-semibold mb-1.5" style={{ color: C.inkSoft }}>{lang === "en" ? "Submitted documents:" : lang === "mr" ? "जमा केलेली कागदपत्रे:" : "जमा किए गए दस्तावेज़:"}</div>
            <div className="grid grid-cols-2 gap-2 mb-2">
              {Object.entries(docLabels).map(([key, label]) => {
                const doc = d.docs?.[key];
                return <KycDocThumb key={key} url={doc?.url} label={label} lang={lang} fileName={`${d.name}-${key}.jpg`} />;
              })}
            </div>
            {d.vehicleSpec?.photo && (
              <>
                <div className="text-[11px] font-semibold mb-1.5" style={{ color: C.inkSoft }}>{lang === "en" ? "Vehicle photos:" : lang === "mr" ? "गाडीचा फोटो:" : "गाड़ी की फोटो:"}</div>
                <div className="grid grid-cols-2 gap-2 mb-2">
                  {d.vehicleSpec?.photo && <KycDocThumb url={d.vehicleSpec.photo.url} label={lang === "en" ? "Vehicle - Front" : lang === "mr" ? "गाडी - पुढे" : "गाड़ी - आगे"} lang={lang} fileName={`${d.name}-vehicle-front.jpg`} />}
                </div>
              </>
            )}
            {d.vehicleSpec && (
              <div className="text-[11px] mb-2" style={{ color: C.ink }}>
                <b>{lang === "en" ? "Vehicle number" : lang === "mr" ? "गाडी नंबर" : "गाड़ी नंबर"}:</b> <span style={{ fontFamily: monoFont }}>{d.vehicleSpec.vehicleNumber || "—"}</span><br />
                <b>{lang === "en" ? "Capacity" : lang === "mr" ? "क्षमता" : "क्षमता"}:</b> {d.vehicleSpec.capacityKg ? vehicleCategoryText(d.vehicleSpec.capacityKg, lang) : "—"}
              </div>
            )}
            {!d.vehicleSpec && !d.docs && <p className="text-[11px]" style={{ color: C.inkSoft }}>{lang === "en" ? "No extra data available for this driver (demo driver)." : lang === "mr" ? "या ड्रायव्हरचा कोणताही अतिरिक्त डेटा उपलब्ध नाही (डेमो ड्रायव्हर)." : "इस ड्राइवर का कोई अतिरिक्त डेटा उपलब्ध नहीं है (डेमो ड्राइवर)।"}</p>}
          </div>
        )}

          {(driverKycBucket(d) === "pending" || (d.kyc === "Rejected" && isDriverKycComplete(d))) && updateDriverKyc && (
            <div data-driver-kyc-decision className="mt-3 pt-3" style={{ borderTop: `1px solid ${C.line}` }}>
              <p className="text-[11px] font-bold mb-2" style={{ color: C.marigoldDeep }}>{d.kyc === "Rejected" ? (lang === "en" ? "Rejected earlier. Every document is in -- you can reverse it." : lang === "mr" ? "आधी नाकारले. सर्व कागदपत्रे आली आहेत -- तुम्ही उलट करू शकता." : "पहले रिजेक्ट हुआ। सारे दस्तावेज़ हैं -- आप इसे पलट सकते हैं।") : lang === "en" ? "All documents are in -- waiting for your approval." : lang === "mr" ? "सर्व कागदपत्रे आली आहेत -- तुमच्या मंजुरीची वाट पाहत आहे." : "सारे दस्तावेज़ आ गए हैं -- आपकी मंज़ूरी का इंतज़ार है।"}</p>
              {d.kyc === "Rejected" ? (
                <button data-driver-approve onClick={() => { updateDriverKyc(d.id, "Approved"); setKycNote(""); }} className="w-full rounded-lg py-2.5 text-sm font-bold text-white" style={{ background: C.metallicGreen }}>{lang === "en" ? "Rejected earlier -- approve now" : lang === "mr" ? "आधी नाकारले -- आता अप्रूव्ह करा" : "पहले रिजेक्ट हुआ -- अब अप्रूव करें"}</button>
              ) : confirmRejectId === d.id ? (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] flex-1" style={{ color: C.safety }}>{lang === "en" ? "Reject this KYC?" : lang === "mr" ? "हे KYC नाकारायचे?" : "यह KYC रिजेक्ट करें?"}</span>
                  <button onClick={() => { updateDriverKyc(d.id, "Rejected"); setConfirmRejectId(null); }} className="rounded-lg px-3 py-2 text-xs font-bold text-white" style={{ background: C.safety }}>{lang === "en" ? "Yes, reject" : lang === "mr" ? "हो, नाकारा" : "हाँ, रिजेक्ट करें"}</button>
                  <button onClick={() => setConfirmRejectId(null)} className="rounded-lg px-3 py-2 text-xs font-bold" style={{ color: C.inkSoft, background: C.bg, border: `1px solid ${C.line}` }}>{lang === "en" ? "Cancel" : "रद्द"}</button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button data-driver-reject onClick={() => setConfirmRejectId(d.id)} className="flex-1 rounded-lg py-2.5 text-sm font-bold" style={{ background: C.paper, color: C.safety, border: `1.5px solid ${C.safety}` }}>{lang === "en" ? "Reject" : lang === "mr" ? "नाकारा" : "रिजेक्ट करें"}</button>
                  <button data-driver-approve onClick={() => { updateDriverKyc(d.id, "Approved"); setKycNote(""); }} className="flex-1 rounded-lg py-2.5 text-sm font-bold text-white" style={{ background: C.metallicGreen }}>{lang === "en" ? "Approve" : lang === "mr" ? "अप्रूव्ह करा" : "अप्रूव करें"}</button>
                </div>
              )}
            </div>
          )}
          {d.vehicleSpec && (
            <div className="flex gap-2 mt-2 justify-end">
              <button onClick={() => (editing ? cancelEdit() : startEdit(d))} className="text-xs font-semibold px-3 py-1.5 rounded-lg" style={{ background: editing ? C.inkSoft : C.navy, color: "#FFFFFF" }}>
                {editing ? (lang === "en" ? "Cancel" : lang === "mr" ? "रद्द करा" : "रद्द करें") : (lang === "en" ? "Edit" : lang === "mr" ? "एडिट" : "एडिट")}
              </button>
            </div>
          )}
        <div className="flex items-center justify-between mt-3 pt-3" style={{ borderTop: `1px solid ${C.line}` }}>
          {d.blacklisted ? <span className="text-[11px] font-bold" style={{ color: C.safety }}>⛔ {lang === "en" ? "Blocked — won't get bookings" : lang === "mr" ? "ब्लॉक्ड — बुकिंग मिळणार नाही" : "ब्लॉक्ड — बुकिंग नहीं मिलेगी"}</span> : <span />}
          <div className="flex items-center gap-2">
            {confirmDeleteId === d.id ? (
              <>
                <span className="text-[11px]" style={{ color: C.inkSoft }}>{lang === "en" ? "Delete permanently?" : lang === "mr" ? "कायमचे काढून टाकायचे?" : "हमेशा के लिए हटाएं?"}</span>
                <button onClick={() => { deleteDriver(d.mobile || d.id); setConfirmDeleteId(null); }} className="text-sm font-bold px-3.5 py-2 rounded-lg" style={{ color: "#fff", background: C.safety }}>
                  {lang === "en" ? "Yes, delete" : lang === "mr" ? "हो, काढा" : "हां, हटाएं"}
                </button>
                <button onClick={() => setConfirmDeleteId(null)} className="text-sm font-bold px-3.5 py-2 rounded-lg" style={{ color: C.inkSoft, background: C.bg }}>
                  {lang === "en" ? "Cancel" : lang === "mr" ? "रद्द करा" : "रद्द करें"}
                </button>
              </>
            ) : (
              <>
                <button onClick={() => toggleBlacklist(d.mobile || d.id)} className="text-sm font-bold px-3.5 py-2 rounded-lg" style={{ color: "#FFFFFF", background: d.blacklisted ? C.success : C.safety }}>
                  {d.blacklisted ? (lang === "en" ? "Unblock" : lang === "mr" ? "अनब्लॉक करा" : "अनब्लॉक करें") : (lang === "en" ? "Block" : lang === "mr" ? "ब्लॉक करा" : "ब्लॉक करें")}
                </button>
                <button onClick={() => setConfirmDeleteId(d.id)} className="text-sm font-bold px-3.5 py-2 rounded-lg" style={{ color: C.inkSoft, background: C.bg, border: `1px solid ${C.line}` }}>
                  {lang === "en" ? "Delete" : lang === "mr" ? "काढा" : "हटाएं"}
                </button>
              </>
            )}
          </div>
        </div>
          </div>
        )}
      </div>
    );
  };
  // Box metadata -- a driver naturally belongs to exactly one GPS list and one KYC
  // list, so it can appear in up to 2 of the first 4 lists at once (see the big
  // comment above). Low Wallet / Online / Off Duty are 3 more
  // independent dimensions layered on top -- same filters the Live
  // Dashboard's own tiles used before those tiles were removed from there.
  const L3 = (en, mr, hi) => (lang === "en" ? en : lang === "mr" ? mr : hi);
  const driverBoxes = [
    { key: "gps", title: "GPS", opts: [
      { v: "on", label: L3("On", "ऑन", "ऑन"), list: gpsOnSection, color: C.success },
      { v: "off", label: L3("Off", "ऑफ", "ऑफ"), list: gpsOffSection, color: C.safety }] },
    { key: "kyc", title: "KYC", opts: [
      { v: "complete", label: L3("Complete", "पूर्ण", "पूरी"), list: completeSection, color: C.success },
      { v: "pending", label: L3("Pending approval", "प्रलंबित मंजुरी", "मंज़ूरी बाकी"), list: pendingSection, color: C.marigoldDeep },
      { v: "incomplete", label: L3("Incomplete", "अपूर्ण", "अधूरी"), list: incompleteSection, color: C.safety }] },
    { key: "status", title: L3("Status", "स्टेटस", "स्टेटस"), opts: [
      { v: "on", label: L3("On Duty", "ऑन ड्युटी", "ऑन ड्यूटी"), list: onlineSection, color: C.success },
      { v: "off", label: L3("Off Duty", "ऑफ ड्युटी", "ऑफ ड्यूटी"), list: offDutySection, color: C.inkSoft }] },
    { key: "wallet", title: L3("Low wallet", "कमी वॉलेट", "कम वॉलेट"), list: lowWalletSection },
    { key: "notoken", title: L3("No push token", "पुश टोकन नाही", "पुश टोकन नहीं"), list: noTokenSection, sub: L3("Approved, can't be pushed", "मंजूर, पुश जात नाही", "मंज़ूर, पुश नहीं जाता"), note: L3("These drivers have no notification token, so the ring cannot push them. Call them: ask them to open the app, log in and allow notifications.", "यांच्याकडे नोटिफिकेशन टोकन नाही, म्हणून रिंग पुश करू शकत नाही. त्यांना फोन करा: अ‍ॅप उघडून लॉगिन करायला आणि नोटिफिकेशन परवानगी द्यायला सांगा.", "इन ड्राइवरों के पास नोटिफिकेशन टोकन नहीं है, इसलिए रिंग पुश नहीं भेज सकती। इन्हें फोन करें: ऐप खोलकर लॉगिन करने और नोटिफिकेशन की अनुमति देने को कहें.") },
  ];
  const openDef = driverBoxes.find((b) => b.key === openBox);
  const openOpt = openDef?.opts?.find((o) => o.v === boxPick[openBox]);
  const shownList = openBox === "all" ? bySection(totalInstalled) : openDef ? (openOpt ? openOpt.list : openDef.list) : [];
  const shownTitle = openBox === "all" ? L3("All Drivers", "सर्व ड्रायव्हर", "सभी ड्राइवर") : openDef?.title;

  if (openBox) {
    return (
      <div data-driver-screen={openBox}>
        <button onClick={() => setOpenBox(null)} aria-label={L3("Back", "मागे", "वापस")} className="flex items-center gap-1 mb-3 p-3 rounded-full shadow-sm" style={{ background: C.marigold, color: "#000000", border: `1.5px solid ${C.marigoldDeep}` }}>
          <ChevronLeft size={18} strokeWidth={3} />
        </button>
        <h2 className="text-lg font-extrabold mb-3" style={{ color: C.ink }}>{shownTitle}</h2>
        {openDef?.note && <div data-driver-notoken-note className="rounded-lg p-2.5 mb-3 text-[11px] font-bold" style={{ background: "#FFF6DB", border: `1px solid ${C.marigoldDeep}`, color: C.ink }}>{openDef.note}</div>}
        {kycNote && <div data-driver-kyc-note className="rounded-lg p-2.5 mb-3 text-[11px] font-bold" style={{ background: "#FFF6DB", border: `1px solid ${C.marigoldDeep}`, color: C.ink }}>{kycNote}</div>}
        {openDef?.opts && (
          <div data-driver-kyc-toggle className={`grid ${openDef.opts.length === 3 ? "grid-cols-3" : "grid-cols-2"} gap-1 rounded-xl p-1 mb-3`} style={{ background: C.bg, border: `1px solid ${C.line}` }}>
            {openDef.opts.map((o) => {
              const on = boxPick[openBox] === o.v;
              return (
                <button key={o.v} type="button" aria-pressed={on} onClick={() => setBoxPick((prev) => ({ ...prev, [openBox]: o.v }))}
                  className={`rounded-lg py-2.5 px-1 ${openDef.opts.length === 3 ? "text-xs" : "text-sm"} font-extrabold leading-tight break-words`} style={{ background: on ? o.color : "transparent", color: on ? "#fff" : C.inkSoft }}>
                  {o.label} ({o.list.length})
                </button>
              );
            })}
          </div>
        )}
        <div className="space-y-2">
          {shownList.length === 0
            ? <p className="text-xs text-center py-10" style={{ color: C.inkSoft }}>{L3("No driver here.", "इथे कोणताही ड्रायव्हर नाही.", "यहां कोई ड्राइवर नहीं है।")}</p>
            : <SearchableList items={shownList} renderItem={renderRow} textOf={personSearchText} lang={lang} className="space-y-2" />}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl p-4 shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
      <div className="flex items-center gap-2 flex-wrap mb-3">
        {/* One single, complete button (not a plain label plus a separate
            reset button) -- with sections replacing tabs below, its job is
            now to open or close every section at once, in place of the old
            "reset both tabs to all" action. */}
        <button onClick={() => setOpenBox("all")}
          className="text-sm font-bold px-4 py-2.5 rounded-lg flex items-center gap-1.5" style={{ background: C.bg, color: C.ink, border: `1px solid ${C.line}` }}>
          <Users size={16} /> {lang === "en" ? "All Drivers" : lang === "mr" ? "सर्व ड्रायव्हर" : "सभी ड्राइवर"} ({totalInstalled.length})
        </button>
        {topExtra}
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={lang === "en" ? "Search by name, vehicle number or mobile..." : lang === "mr" ? "नाव, गाडी नंबर किंवा मोबाइलने शोधा..." : "नाम, गाड़ी नंबर या मोबाइल से खोजें..."} className="w-full rounded-lg px-3 py-2 text-xs outline-none mb-3" style={{ border: `1px solid ${C.line}`, background: C.paper, color: C.ink }} />
      {q.trim() ? (
        <div className="space-y-2">
          {searchResults.length === 0 && <p className="text-xs" style={{ color: C.inkSoft }}>{lang === "en" ? "No driver found." : lang === "mr" ? "कोणताही ड्रायव्हर सापडला नाही." : "कोई ड्राइवर नहीं मिला।"}</p>}
          {searchResults.map(renderRow)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2" data-driver-boxes>
          {driverBoxes.map((box) => (
            <button key={box.key} type="button" onClick={() => setOpenBox(box.key)} aria-label={box.title}
              className="rounded-xl p-3 text-left shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-extrabold uppercase tracking-wide" style={{ color: C.inkSoft }}>{box.title}</span>
                <ChevronRight size={16} color={C.inkSoft} />
              </div>
              {box.opts ? (
                <div className={box.opts.length === 3 ? "flex flex-col gap-1" : "flex items-baseline gap-3"}>
                  {box.opts.map((o) => (
                    <div key={o.v} className={box.opts.length === 3 ? "min-w-0 flex items-baseline gap-2" : "min-w-0"}>
                      <div className="text-xl font-extrabold leading-none" style={{ color: o.color }}>{o.list.length}</div>
                      <div className={`text-[11px] font-bold break-words min-w-0 ${box.opts.length === 3 ? "" : "mt-1"}`} style={{ color: C.inkSoft }}>{o.label}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div>
                  <div className="text-xl font-extrabold leading-none" style={{ color: C.safety }}>{box.list.length}</div>
                  <div className="text-[11px] font-bold mt-1 break-words" style={{ color: C.inkSoft }}>{box.sub || `${L3("Below", "यापेक्षा कमी", "से कम")} ₹${minWallet}`}</div>
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Read-only oversight of customer registrations — name, address, KYC info.
// Customers are never gated by admin approval (only drivers are), so this
// is visibility only, not a verification queue.
function AdminCustomers({ customers, bookings, lang, deleteCustomer, toggleCustomerBlock }) {
  const [q, setQ] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [statusExpandedId, setStatusExpandedId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  // "Called this round" tracking for this list's Call icon -- same
  // round-robin pattern as AdminFleet's Uninstalled/Blocked and the
  // Drivers tab (owner request, 2026-10-25): tapping Call disables that
  // customer's Call button and sinks them to the bottom of the list (ahead
  // of the recency sort below) until every other customer has also been
  // called, then the whole round resets. The visible row numbers re-shuffle
  // on every call with no extra bookkeeping: the called row becomes the
  // last number, and whoever was next moves up to take #1. Double-tapping
  // a disabled Call control re-enables just that one customer immediately
  // (unmarkCustomerCalled), without waiting for the rest of the round.
  const [customerCalledMap, setCustomerCalledMap] = usePersistedState("sarthi_customerCalled", {});
  const customerCallableMobiles = (customers || []).map((c) => c.mobile).filter(Boolean);
  const markCustomerCalled = (mobile) => setCustomerCalledMap((prev) => {
    const next = { ...prev, [mobile]: true };
    const roundComplete = customerCallableMobiles.length > 0 && customerCallableMobiles.every((m) => next[m]);
    return roundComplete ? {} : next;
  });
  const unmarkCustomerCalled = (mobile) => setCustomerCalledMap((prev) => {
    const next = { ...prev };
    delete next[mobile];
    return next;
  });
  const calledCustomerToday = (mobile) => !!customerCalledMap[mobile];
  // Owner request: whoever has the most recent ride activity (any status --
  // Searching/Ongoing/Completed/Cancelled) should float to the top of the
  // list, instead of whatever order the customers collection happens to
  // come back in. One pass over bookings finds each customer's single most
  // recent booking; customers with no bookings at all sink to the bottom
  // (their "latest activity" timestamp is 0).
  const latestRideByMobile = {};
  for (const b of bookings || []) {
    if (!b.customerMobile) continue;
    const t = b.createdAt?.toMillis?.() || 0;
    const cur = latestRideByMobile[b.customerMobile];
    if (!cur || t > (cur.createdAt?.toMillis?.() || 0)) latestRideByMobile[b.customerMobile] = b;
  }
  const filtered = (customers || [])
    .filter((c) => (c.name || "").toLowerCase().includes(q.toLowerCase()) || (c.mobile || "").includes(q))
    .sort((a, b) => {
      const calledDiff = Number(calledCustomerToday(a.mobile)) - Number(calledCustomerToday(b.mobile));
      if (calledDiff !== 0) return calledDiff;
      return (latestRideByMobile[b.mobile]?.createdAt?.toMillis?.() || 0) - (latestRideByMobile[a.mobile]?.createdAt?.toMillis?.() || 0);
    });
  const statusMeta = lang === "en"
    ? { Bidding: { label: "Searching", color: "#FFFFFF", bg: C.marigoldDeep }, Ongoing: { label: "Ongoing", color: "#FFFFFF", bg: C.marigoldDeep }, Completed: { label: "Completed", color: "#FFFFFF", bg: C.success }, Cancelled: { label: "Cancelled", color: "#FFFFFF", bg: C.safety } }
    : lang === "mr"
    ? { Bidding: { label: "शोधत आहे", color: "#FFFFFF", bg: C.marigoldDeep }, Ongoing: { label: "चालू", color: "#FFFFFF", bg: C.marigoldDeep }, Completed: { label: "पूर्ण", color: "#FFFFFF", bg: C.success }, Cancelled: { label: "रद्द", color: "#FFFFFF", bg: C.safety } }
    : { Bidding: { label: "खोज रहे हैं", color: "#FFFFFF", bg: C.marigoldDeep }, Ongoing: { label: "चालू", color: "#FFFFFF", bg: C.marigoldDeep }, Completed: { label: "पूर्ण", color: "#FFFFFF", bg: C.success }, Cancelled: { label: "रद्द", color: "#FFFFFF", bg: C.safety } };
  const noActivityMeta = { label: lang === "en" ? "No activity" : lang === "mr" ? "कोणतीही अ‍ॅक्टिव्हिटी नाही" : "कोई एक्टिविटी नहीं", color: C.inkSoft, bg: "#E2E8F0" };
  const bookingDate = (b) => (b.createdAt?.toDate ? b.createdAt.toDate().toLocaleDateString(lang === "en" ? "en-IN" : lang === "mr" ? "mr-IN" : "hi-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");

  return (
    <div className="rounded-xl p-4 shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
      <div className="flex items-center justify-between mb-3">
        <div className="text-sm font-bold flex items-center gap-1.5" style={{ color: C.ink }}>
          <Users size={16} /> {lang === "en" ? "All Customers" : lang === "mr" ? "सर्व कस्टमर" : "सभी कस्टमर"}
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ color: "#FFFFFF", background: C.navy }}>{(customers || []).length}</span>
        </div>
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={lang === "en" ? "Search by name or mobile..." : lang === "mr" ? "नाव किंवा मोबाइलने शोधा..." : "नाम या मोबाइल से खोजें..."} className="w-full rounded-lg px-3 py-2 text-xs outline-none mb-3" style={{ border: `1px solid ${C.line}`, background: C.paper, color: C.ink }} />
      <div className="space-y-2">
        {filtered.length === 0 && <p className="text-xs" style={{ color: C.inkSoft }}>{lang === "en" ? "No customer found." : lang === "mr" ? "कोणताही कस्टमर सापडला नाही." : "कोई कस्टमर नहीं मिला।"}</p>}
        {filtered.map((c, i) => {
          const expanded = expandedId === c.mobile;
          const statusExpanded = statusExpandedId === c.mobile;
          const rides = (bookings || []).filter((b) => b.customerMobile === c.mobile);
          const latestRide = latestRideByMobile[c.mobile] || null;
          const currentStatusMeta = latestRide ? (statusMeta[latestRide.status] || statusMeta.Cancelled) : noActivityMeta;
          const called = calledCustomerToday(c.mobile);
          return (
            <div key={c.mobile} data-admin-list-row className="rounded-lg p-3" style={{ border: `2px solid ${c.blacklisted ? C.safety : C.line}`, opacity: called ? 0.6 : 1 }}>
              <div className="flex items-center gap-2.5">
                <span className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold" style={{ background: C.bg, color: C.inkSoft }}>{i + 1}</span>
                <SafeImage src={c.photo?.url} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" fallback={<div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: C.marigoldDeep }}><UserCircle2 size={20} color="#FFFFFF" /></div>} />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold break-words min-w-0" style={{ color: C.ink }}>{c.name || "—"}</div>
                  <div className="text-[10px] font-bold" style={{ color: C.ink, fontFamily: monoFont }}>{c.mobile}</div>
                  <CallChip role="customer" mobile={c.mobile} name={c.name} lang={lang} />
                </div>
                {called ? (
                  <div onDoubleClick={() => unmarkCustomerCalled(c.mobile)} className="shrink-0 p-2.5 rounded-lg flex items-center justify-center" style={{ background: "#9AA3B0" }}>
                    <Phone size={16} color="#FFFFFF" />
                  </div>
                ) : (
                  <a href={`tel:${c.mobile}`} onClick={() => { markCustomerCalled(c.mobile); logAdminCall("customer", c.mobile, c.name); }} className="shrink-0 p-2.5 rounded-lg flex items-center justify-center" style={{ background: C.success }}>
                    <Phone size={16} color="#FFFFFF" />
                  </a>
                )}
                <button onClick={() => setExpandedId(expanded ? null : c.mobile)} aria-label={expanded ? (lang === "en" ? "Hide details" : lang === "mr" ? "तपशील लपवा" : "विवरण छुपाएं") : (lang === "en" ? "View details" : lang === "mr" ? "तपशील पहा" : "विवरण देखें")}
                  className="shrink-0 p-2.5 rounded-lg flex items-center justify-center" style={{ background: C.marigoldDeep }}>
                  <ChevronDown size={16} color="#FFFFFF" style={{ transform: expanded ? "rotate(180deg)" : "none", transition: "transform 0.15s" }} />
                </button>
              </div>

              <div className="mt-2">
                <button onClick={() => setStatusExpandedId(statusExpanded ? null : c.mobile)} className="text-[10px] font-bold px-2.5 py-1 rounded-full" style={{ color: currentStatusMeta.color, background: currentStatusMeta.bg }}>
                  {currentStatusMeta.label}
                </button>
                {statusExpanded && (
                  <div className="mt-2 rounded-lg p-2" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
                    {!latestRide ? (
                      <p className="text-[11px]" style={{ color: C.inkSoft }}>{lang === "en" ? "No activity yet." : lang === "mr" ? "अजून कोणतीही अ‍ॅक्टिव्हिटी नाही." : "अभी तक कोई एक्टिविटी नहीं।"}</p>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold break-words min-w-0" style={{ color: C.ink }}>{latestRide.pickup} → {latestRide.drop}</span>
                        </div>
                        <div className="text-[10px] mt-0.5" style={{ color: C.inkSoft }}>
                          {[bookingCategoryText(latestRide, lang), latestRide.distance != null ? (formatTripKm(latestRide.distance, lang) || "").replace(/ /g, "\u00a0") : null].filter(Boolean).join(" · ")}
                        </div>
                        <div className="text-[10px] flex items-center justify-between mt-1">
                          <span style={{ color: C.inkSoft }}>{latestRide.driverName ? `${lang === "en" ? "Driver" : lang === "mr" ? "ड्रायव्हर" : "ड्राइवर"}: ${latestRide.driverName}${fleetTag(latestRide)}` : (lang === "en" ? "No driver assigned" : lang === "mr" ? "ड्रायव्हर निश्चित नाही" : "ड्राइवर तय नहीं")} · {bookingDate(latestRide)}</span>
                          {latestRide.fare != null && <span className="font-bold" style={{ color: C.marigoldDeep, fontFamily: monoFont }}>{fmt(latestRide.fare)}</span>}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {expanded && (
                <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${C.line}` }}>
                  <div className="mb-3" data-switch-role-slot="customer"><AdminSwitchRole mobile={c.mobile} name={c.name} role="customer" lang={lang} /></div>
                  <div className="text-[11px] mb-3" style={{ color: C.ink }}>
                    <b>{lang === "en" ? "Contact number" : lang === "mr" ? "संपर्क नंबर" : "संपर्क नंबर"}:</b> <span style={{ fontFamily: monoFont }}>{c.mobile}</span>
                  </div>
                  <div className="text-[11px] font-semibold mb-1.5" style={{ color: C.inkSoft }}>
                    {lang === "en" ? `Ride history (${rides.length})` : lang === "mr" ? `राइड हिस्टरी (${rides.length})` : `राइड हिस्ट्री (${rides.length})`}
                  </div>
                  {rides.length === 0 ? (
                    <p className="text-[11px]" style={{ color: C.inkSoft }}>{lang === "en" ? "No bookings yet." : lang === "mr" ? "अजून कोणतीही बुकिंग नाही." : "अभी तक कोई बुकिंग नहीं।"}</p>
                  ) : (
                    <div className="space-y-1.5 max-h-64 overflow-y-auto">
                      {rides.map((b) => {
                        const sm = statusMeta[b.status] || statusMeta.Cancelled;
                        return (
                          <div key={b.id} className="rounded-lg p-2" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold break-words min-w-0" style={{ color: C.ink }}>{b.pickup} → {b.drop}</span>
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0" style={{ color: sm.color, background: sm.bg }}>{sm.label}</span>
                            </div>
                            <div className="text-[10px] mt-0.5" style={{ color: C.inkSoft }}>
                              {[bookingCategoryText(b, lang), b.distance != null ? (formatTripKm(b.distance, lang) || "").replace(/ /g, "\u00a0") : null].filter(Boolean).join(" · ")}
                            </div>
                            <div className="text-[10px] flex items-center justify-between mt-1">
                              <span style={{ color: C.inkSoft }}>{b.driverName ? `${lang === "en" ? "Driver" : lang === "mr" ? "ड्रायव्हर" : "ड्राइवर"}: ${b.driverName}${fleetTag(b)}` : (lang === "en" ? "No driver assigned" : lang === "mr" ? "ड्रायव्हर निश्चित नाही" : "ड्राइवर तय नहीं")} · {bookingDate(b)}</span>
                              {b.fare != null && <span className="font-bold" style={{ color: C.marigoldDeep, fontFamily: monoFont }}>{fmt(b.fare)}</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 mt-3 pt-3" style={{ borderTop: `1px solid ${C.line}` }}>
                    {c.blacklisted ? <span data-customer-blocked-note className="text-[11px] font-bold" style={{ color: C.safety }}>⛔ {lang === "en" ? "Blocked — cannot book" : lang === "mr" ? "ब्लॉक्ड — बुकिंग करता येणार नाही" : "ब्लॉक्ड — बुकिंग नहीं कर सकते"}</span> : <span />}
                    <div className="flex items-center justify-end gap-2 flex-wrap">
                    {confirmDeleteId === c.mobile ? (
                      <>
                        <span className="text-[11px]" style={{ color: C.inkSoft }}>{lang === "en" ? "Delete permanently?" : lang === "mr" ? "कायमचे काढून टाकायचे?" : "हमेशा के लिए हटाएं?"}</span>
                        <button onClick={() => { deleteCustomer(c.mobile); setConfirmDeleteId(null); }} className="text-sm font-bold px-3.5 py-2 rounded-lg" style={{ color: "#fff", background: C.safety }}>
                          {lang === "en" ? "Yes, delete" : lang === "mr" ? "हो, काढा" : "हां, हटाएं"}
                        </button>
                        <button onClick={() => setConfirmDeleteId(null)} className="text-sm font-bold px-3.5 py-2 rounded-lg" style={{ color: C.inkSoft, background: C.bg }}>
                          {lang === "en" ? "Cancel" : lang === "mr" ? "रद्द करा" : "रद्द करें"}
                        </button>
                      </>
                    ) : (
                      <>
                        {/* Owner request (2026-10-24): calling down this list turned up a lot of people who are really Drivers, just signed up as a Customer by mistake.
                            A plain wa.me deep link: opens WhatsApp with the message pre-filled, admin just taps Send. The link carries ?open=driver, which the app's own
                            root component already reads to jump straight to the Driver app, skipping the role-selection screen entirely. */}
                        <a
                          href={`https://wa.me/91${c.mobile}?text=${encodeURIComponent(
                            lang === "en"
                              ? "Hi! It looks like you're a truck driver. If so, please use our Driver app instead to register and start getting loads: https://sarthi-transport-74865.web.app/?open=driver"
                              : "नमस्ते! लगता है आप ट्रक ड्राइवर हैं। अगर हां, तो कृपया ड्राइवर के रूप में रजिस्टर करने और लोड पाने के लिए हमारा ड्राइवर ऐप इस्तेमाल करें: https://sarthi-transport-74865.web.app/?open=driver"
                          )}`}
                          target="_blank" rel="noopener noreferrer"
                          className="text-sm font-bold px-3.5 py-2 rounded-lg flex items-center gap-1.5 text-white" style={{ background: C.success }}>
                          <MessageCircle size={14} /> {lang === "en" ? "Redirect to Driver App" : lang === "mr" ? "ड्रायव्हर अ‍ॅपकडे पाठवा" : "ड्राइवर ऐप पर भेजें"}
                        </a>
                        <button data-customer-block-btn={c.blacklisted ? "unblock" : "block"} onClick={() => toggleCustomerBlock(c.mobile)} className="text-sm font-bold px-3.5 py-2 rounded-lg" style={{ color: "#FFFFFF", background: c.blacklisted ? C.success : C.safety }}>
                          {c.blacklisted ? (lang === "en" ? "Unblock" : lang === "mr" ? "अनब्लॉक करा" : "अनब्लॉक करें") : (lang === "en" ? "Block" : lang === "mr" ? "ब्लॉक करा" : "ब्लॉक करें")}
                        </button>
                        <button onClick={() => setConfirmDeleteId(c.mobile)} className="text-sm font-bold px-3.5 py-2 rounded-lg" style={{ color: C.inkSoft, background: C.bg, border: `1px solid ${C.line}` }}>
                          {lang === "en" ? "Delete" : lang === "mr" ? "काढा" : "हटाएं"}
                        </button>
                      </>
                    )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AdminNotify({ drivers, customers, adminNotifications, deleteAdminNotification, lang }) {
  const [audience, setAudience] = useState("driver"); // 'driver' | 'customer'
  const [target, setTarget] = useState("all");
  const [message, setMessage] = useState("");
  // Owner request (2026-10-25): an opt-in per message, not every admin
  // notification -- most are routine and belong quietly in-app only; this
  // is for the rare one worth reading aloud. Synthesizes a real MP3
  // server-side (see sendAdminNotification/synthesizeBroadcastAudio,
  // functions/index.js) rather than relying on each device's own
  // text-to-speech engine -- real-device testing found at least one phone
  // had no Web Speech API support in its WebView at all, which isn't
  // fixable in JS and isn't something every driver/customer can be asked
  // to fix themselves. useAnnouncementAlerts (App.jsx) plays the generated
  // audio the moment it arrives, but only for a recipient who already has
  // the app open right now -- does NOT reach a closed/backgrounded app
  // (that would need a native build the owner isn't ready to ship yet).
  const [speak, setSpeak] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [search, setSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const audiencePeople = audience === "driver" ? (drivers || []) : (customers || []);
  const searchedPeople = search.trim()
    ? audiencePeople.filter((p) => (p.name || "").toLowerCase().includes(search.trim().toLowerCase()))
    : audiencePeople;
  // Each audience gets its own section of the sent-notifications list below
  // (older ones have no toRole at all -- those only ever went to drivers,
  // back before the customer audience existed, so they fall under "driver").
  const audienceNotifications = (adminNotifications || []).filter((n) => (n.toRole || "driver") === audience);
  const allLabel = lang === "en"
    ? (audience === "driver" ? "All Drivers" : "All Customers")
    : lang === "mr"
    ? (audience === "driver" ? "सर्व ड्रायव्हर" : "सर्व कस्टमर")
    : (audience === "driver" ? "सभी ड्राइवर" : "सभी कस्टमर");
  const formatTime = (createdAt) => (createdAt?.toDate ? createdAt.toDate().toLocaleString(lang === "en" ? "en-IN" : lang === "mr" ? "mr-IN" : "hi-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const send = async () => {
    if (!message.trim() || sending) return;
    setSending(true);
    setError("");
    const result = await sendAdminNotification(target, message.trim(), audience, speak);
    setSending(false);
    if (result.ok) { setMessage(""); setSpeak(false); }
    else setError(lang === "en" ? "Couldn't send — try again." : lang === "mr" ? "पाठवू शकलो नाही — पुन्हा प्रयत्न करा." : "भेज नहीं सका — फिर कोशिश करें।");
  };
  const notifLabel = (n) => {
    const label = n.toRole === "customer"
      ? (lang === "en" ? "All Customers" : lang === "mr" ? "सर्व कस्टमर" : "सभी कस्टमर")
      : (lang === "en" ? "All Drivers" : lang === "mr" ? "सर्व ड्रायव्हर" : "सभी ड्राइवर");
    if (n.target === "all") return label;
    if (Array.isArray(n.target)) return n.targetName || (lang === "en" ? `${n.target.length} drivers` : lang === "mr" ? `${n.target.length} ड्रायव्हर` : `${n.target.length} ड्राइवर`);
    return n.targetName || n.target;
  };
  return (
    <div className="rounded-xl p-4 shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
      <div className="flex gap-2 mb-3">
        {["driver", "customer"].map((a) => (
          <button key={a} onClick={() => { setAudience(a); setTarget("all"); setSearch(""); setPickerOpen(false); }} className="flex-1 rounded-lg py-3 text-base font-bold"
            style={{ background: audience === a ? C.navy : C.paper, color: audience === a ? "#fff" : C.inkSoft, border: `1.5px solid ${audience === a ? C.navy : C.line}` }}>
            {a === "driver" ? (lang === "en" ? "Drivers" : lang === "mr" ? "ड्रायव्हर" : "ड्राइवर") : (lang === "en" ? "Customers" : lang === "mr" ? "कस्टमर" : "कस्टमर")}
          </button>
        ))}
      </div>
      <label className="text-[11px] font-semibold mb-1 block" style={{ color: C.inkSoft }}>{lang === "en" ? "Send to" : lang === "mr" ? "कोणाला पाठवायचे" : "किसे भेजें"}</label>
      <div className="relative mb-2">
        <input type="text" value={search}
          onFocus={() => setPickerOpen(true)}
          onBlur={() => setPickerOpen(false)}
          onChange={(e) => { setSearch(e.target.value); setPickerOpen(true); }}
          placeholder={allLabel}
          className="w-full rounded-lg px-3 py-2 text-xs outline-none" style={{ border: `1px solid ${C.line}`, color: C.ink }} />
        {pickerOpen && (
          <div className="absolute left-0 right-0 mt-1 rounded-lg shadow-lg overflow-y-auto z-10" style={{ background: C.paper, border: `1px solid ${C.line}`, maxHeight: 200 }}>
            <div onMouseDown={() => { setTarget("all"); setSearch(""); setPickerOpen(false); }}
              className="px-3 py-2 text-xs font-bold cursor-pointer" style={{ color: C.navy, borderBottom: `1px solid ${C.line}` }}>
              {allLabel}
            </div>
            {searchedPeople.length === 0 ? (
              <div className="px-3 py-2 text-xs" style={{ color: C.inkSoft }}>{lang === "en" ? "No matches" : lang === "mr" ? "जुळणारे काही नाही" : "कोई मैच नहीं"}</div>
            ) : (
              searchedPeople.map((p) => (
                <div key={p.mobile} onMouseDown={() => { setTarget(p.mobile); setSearch(p.name); setPickerOpen(false); }}
                  className="px-3 py-2 text-xs cursor-pointer" style={{ color: C.ink }}>
                  {p.name}
                </div>
              ))
            )}
          </div>
        )}
      </div>
      <textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder={lang === "en" ? "Write a message..." : lang === "mr" ? "संदेश लिहा..." : "संदेश लिखें..."} className="w-full rounded-lg px-3 py-2 text-xs outline-none mb-2" rows={3} style={{ border: `1px solid ${C.line}`, color: C.ink }} />
      <label className="flex items-center gap-2 mb-2 text-xs font-semibold cursor-pointer" style={{ color: C.ink }}>
        <input type="checkbox" checked={speak} onChange={(e) => setSpeak(e.target.checked)} className="w-4 h-4" />
        🔊 {lang === "en" ? "Also read this aloud (only if their app is already open)" : lang === "mr" ? "हे मोठ्याने वाचूनही सांगा (फक्त त्यांचे अ‍ॅप आधीच उघडे असेल तर)" : "इसे बोलकर भी सुनाएं (सिर्फ अगर उनका ऐप पहले से खुला है)"}
      </label>
      {error && <div className="text-[11px] font-bold mb-2" style={{ color: C.safety }}>{error}</div>}
      <button onClick={send} disabled={!message.trim() || sending} className="w-full rounded-lg py-3.5 font-bold text-base mb-4" style={{ background: message.trim() && !sending ? C.marigold : "#E5EAF2", color: message.trim() && !sending ? "#000000" : "#9AA3B0" }}>
        {sending ? (lang === "en" ? "Sending..." : lang === "mr" ? "पाठवले जात आहे..." : "भेजा जा रहा है...") : (lang === "en" ? "Send" : lang === "mr" ? "पाठवा" : "भेजें")}
      </button>
      <div className="text-[11px] font-semibold mb-2" style={{ color: C.inkSoft }}>
        {audience === "driver"
          ? (lang === "en" ? "Sent Notifications — Drivers" : lang === "mr" ? "पाठवलेल्या सूचना — ड्रायव्हर" : "भेजी गई सूचनाएं — ड्राइवर")
          : (lang === "en" ? "Sent Notifications — Customers" : lang === "mr" ? "पाठवलेल्या सूचना — कस्टमर" : "भेजी गई सूचनाएं — कस्टमर")}
      </div>
      <div className="space-y-2">
        {audienceNotifications.length === 0 && <p className="text-xs" style={{ color: C.inkSoft }}>{lang === "en" ? "No notifications sent yet." : lang === "mr" ? "अजून कोणतीही सूचना पाठवली गेली नाही." : "अभी कोई सूचना नहीं भेजी गई।"}</p>}
        {audienceNotifications.map((n) => (
          <div key={n.id} className="rounded-lg p-2.5" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold" style={{ color: C.ink }}>
                <span className="px-1.5 py-0.5 rounded mr-1" style={{ background: n.toRole === "customer" ? C.success : C.navy, color: "#fff", fontSize: 9 }}>
                  {n.toRole === "customer" ? (lang === "en" ? "Customer" : lang === "mr" ? "कस्टमर" : "कस्टमर") : (lang === "en" ? "Driver" : lang === "mr" ? "ड्रायव्हर" : "ड्राइवर")}
                </span>
                {notifLabel(n)}
              </span>
              <span className="text-[10px] shrink-0" style={{ color: C.inkSoft }}>{formatTime(n.createdAt)}</span>
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: C.inkSoft }}>{n.message}</div>
            <div className="flex items-center justify-between gap-2 mt-0.5">
              <div className="text-[10px]" style={{ color: n.recipientCount > 0 ? C.success : C.safety }}>
                {n.recipientCount > 0
                  ? (lang === "en" ? `Delivered to ${n.recipientCount} device${n.recipientCount > 1 ? "s" : ""}` : lang === "mr" ? `${n.recipientCount} डिव्हाइसवर पोहोचली` : `${n.recipientCount} डिवाइस पर पहुंची`)
                  : (lang === "en" ? "No device had notifications enabled" : lang === "mr" ? "कोणत्याही डिव्हाइसवर नोटिफिकेशन चालू नव्हते" : "किसी डिवाइस पर नोटिफिकेशन चालू नहीं था")}
              </div>
              {confirmDeleteId === n.id ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px]" style={{ color: C.inkSoft }}>{lang === "en" ? "Delete?" : lang === "mr" ? "काढायचे?" : "हटाएं?"}</span>
                  <button onClick={() => { deleteAdminNotification?.(n.id); setConfirmDeleteId(null); }} className="text-[10px] font-bold px-2 py-1 rounded-md" style={{ color: "#fff", background: C.safety }}>
                    {lang === "en" ? "Yes" : lang === "mr" ? "हो" : "हां"}
                  </button>
                  <button onClick={() => setConfirmDeleteId(null)} className="text-[10px] font-bold px-2 py-1 rounded-md" style={{ color: C.inkSoft, background: C.bg }}>
                    {lang === "en" ? "Cancel" : lang === "mr" ? "रद्द करा" : "रद्द करें"}
                  </button>
                </div>
              ) : (
                <button onClick={() => setConfirmDeleteId(n.id)} className="text-[10px] font-bold px-2 py-1 rounded-md shrink-0" style={{ color: C.safety, background: C.paper, border: `1px solid ${C.safety}` }}>
                  {lang === "en" ? "Delete" : lang === "mr" ? "काढा" : "हटाएं"}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Mobile numbers of everyone who already has the app (drivers + customers),
// in the format Meta's "Customer list" audience upload wants: one `phone`
// column, digits only with the country code (919812345678). Used to EXCLUDE
// existing users from install ads (owner request 2026-10-27) -- Meta can't
// tell who already has the app without its SDK. Everyone is included
// (blocked and inactive too); a person who is both a driver and a customer
// appears once. Anything that isn't a valid Indian mobile is skipped, not
// guessed at.
const toMetaPhone = (v) => {
  const digits = String(v ?? "").replace(/\D/g, "");
  const ten = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits.length === 11 && digits.startsWith("0") ? digits.slice(1) : digits;
  return /^[6-9]\d{9}$/.test(ten) ? "91" + ten : null;
};
function buildMetaUsersCsv(drivers, customers) {
  const uniq = (list) => new Set((list || []).map((x) => toMetaPhone(x?.mobile || x?.id)).filter(Boolean));
  const d = uniq(drivers), c = uniq(customers);
  const all = [...new Set([...d, ...c])].sort();
  const skipped = (drivers || []).length + (customers || []).length - (drivers || []).filter((x) => toMetaPhone(x?.mobile || x?.id)).length - (customers || []).filter((x) => toMetaPhone(x?.mobile || x?.id)).length;
  return { csv: "phone\n" + all.join("\n") + (all.length ? "\n" : ""), driverCount: d.size, customerCount: c.size, total: all.length, skipped };
}
// END Meta users export helpers

function AdminSettings({ drivers, customers, bookings = [], latestVersionCode, setLatestVersionCode, updateUrl, setUpdateUrl, lang }) {
  // Force-update version codes are edited as a draft and only written to
  // Firestore on Save, instead of firing a write on every keystroke. Stays
  // in sync with the live values as long as there's no unsaved edit.
  // (Commission/Bonus/Min-wallet used to be part of this same draft object
  // -- they moved to AdminFinance's own "System Settings" section with
  // their own independent draft/save, since that's where Finance now lives.)
  const [draft, setDraft] = useState({ latestVersionCode: latestVersionCode || "", updateUrl: updateUrl || "" });
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  // FORCE-UPDATE SAFETY (owner 2026-11-24: users saw "Update required" while the Play Store had no update -- "Required versionCode" had been set above the
  // build that was live): RAISING the required version needs an explicit "it is live on Google Play" confirmation first. Lowering / clearing saves at once (that unblocks people).
  const [versionConfirm, setVersionConfirm] = useState(false);
  useEffect(() => {
    if (!dirty) setDraft({ latestVersionCode: latestVersionCode || "", updateUrl: updateUrl || "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestVersionCode, updateUrl, dirty]);
  const updateDraft = (patch) => { setDraft((d) => ({ ...d, ...patch })); setDirty(true); setSaved(false); };
  const metaExport = buildMetaUsersCsv(drivers, customers);
  // EXPORT USER LIST (owner 2026-12-08): every customer / driver / transporter with their status, as ONE CSV (src/contactsExport.js, the app's real KYC / install rules).
  const contactRows = buildContactRows({ drivers, customers, bookings }, { driverKycBucket, getDriverKycMissing, isLikelyUninstalled });
  const [contactsPreparing, setContactsPreparing] = useState(false);
  const downloadContacts = async () => {
    if (contactsPreparing || !contactRows.length) return;
    const csv = contactsToCsv(contactRows); const fileName = `apna-transport-users-${localDateKey()}.csv`;
    setContactsPreparing(true);
    const res = await createCsvDownloadLink(csv, fileName);
    setContactsPreparing(false);
    if (res?.ok && res.url) { const opened = window.open(res.url, "_blank"); if (opened) return; }
    try { const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); const a = document.createElement("a"); a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); }
    catch (e) { console.error("[contacts csv download]", e); }
  };
  // The Android app's WebView can't save a blob <a download> (owner 2026-10-29:
  // "not downloading"), so the file is built into a short-lived https link by
  // the server (createCsvDownloadLink) that the phone's browser downloads. If
  // that isn't available, fall back to a plain blob download, and the numbers
  // can always be copied/pasted into Meta's "Customer list -> copy and paste".
  const [metaCopied, setMetaCopied] = useState(false);
  const [metaShowText, setMetaShowText] = useState(false);
  const [metaPreparing, setMetaPreparing] = useState(false);
  const metaNumbersText = metaExport.csv.replace(/^phone\n/, "").trim();
  const downloadMetaUsers = async () => {
    if (metaPreparing) return;
    const fileName = `app-users-meta-${localDateKey()}.csv`;
    setMetaPreparing(true);
    const res = await createCsvDownloadLink(metaExport.csv, fileName);
    setMetaPreparing(false);
    // A blocked pop-up used to fall back to window.location.href = res.url, which REPLACES the whole Admin app with the raw download link (nothing to tap back to); now it falls through to the in-page download + copy box below.
    if (res?.ok && res.url) { const opened = window.open(res.url, "_blank"); if (opened) return; }
    try {
      const blob = new Blob([metaExport.csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = fileName;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e) { console.error("[meta csv download]", e); }
    setMetaShowText(true);
  };
  const copyMetaNumbers = async () => {
    setMetaShowText(true);
    try { await navigator.clipboard.writeText(metaNumbersText); setMetaCopied(true); setTimeout(() => setMetaCopied(false), 3000); }
    catch { /* clipboard blocked -- the visible box below lets them select and copy by hand */ }
  };
  const raisingRequiredVersion = draft.latestVersionCode !== "" && Number(draft.latestVersionCode) > Number(latestVersionCode || 0);
  // ONE Save for the whole Settings screen (owner 2026-11-25: "8 needs to save changes for the whole changes that we did in the system settings. No multiple buttons to save changes"):
  // the Force Update fields (still behind the "is it live on Google Play?" confirmation when RAISING the required version) AND the SMS settings (their dropdowns have no Save of their own;
  // they hand over through smsRef). Nothing is written until this button is pressed, and a failed SMS save is shown here, never swallowed.
  const smsRef = useRef(null);
  const savedTimerRef = useRef(null);
  const [smsDirty, setSmsDirty] = useState(false);
  const waRef = useRef(null); // WhatsApp (AiSensy) settings, owner 2026-12-03: same hand-over as the SMS dropdowns -- no Save button of their own
  const [waDirty, setWaDirty] = useState(false);
  const [openRow, setOpenRow] = useState(""); // which dropdown of the "More settings" box is open (one at a time)
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const anyDirty = dirty || smsDirty || waDirty;
  const saveSettings = async () => {
    if (saving) return;
    if (raisingRequiredVersion && !versionConfirm) { setVersionConfirm(true); return; }
    setVersionConfirm(false); setSaving(true); setSaveError("");
    if (dirty) {
      setLatestVersionCode(draft.latestVersionCode === "" ? null : Number(draft.latestVersionCode));
      setUpdateUrl(draft.updateUrl.trim());
      setDirty(false);
    }
    let smsFailed = "";
    if (smsDirty && smsRef.current) { const r = await smsRef.current.save(); if (!r.ok) smsFailed = r.message || "error"; }
    if (waDirty && waRef.current) { const r = await waRef.current.save(); if (!r.ok) smsFailed = smsFailed || r.message || "error"; }
    setSaving(false);
    if (smsFailed) { setSaveError(smsFailed); return; }
    setSaved(true);
    clearTimeout(savedTimerRef.current);
    savedTimerRef.current = setTimeout(() => setSaved(false), 3000); // a newer save restarts the 3 s, an older timer can never hide it early
  };
  return (
    <div>
    <div className="rounded-xl p-4 shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
      <div className="rounded-lg p-3 mt-2 mb-4" style={{ background: C.bg, border: `1px solid ${C.line}` }}>
        <div className="text-xs font-bold mb-1" style={{ color: C.ink }}>{lang === "en" ? "Force Update (Play Store)" : lang === "mr" ? "फोर्स अपडेट (Play Store)" : "फोर्स अपडेट (Play Store)"}</div>
        <div className="text-[11px] font-bold mb-3" style={{ color: C.inkSoft }}>{lang === "en" ? "Set this to the versionCode of whatever you just published to the Production track — anyone on an older install gets blocked until they update. Leave blank to turn this off." : lang === "mr" ? "तुम्ही नुकतीच Production track वर पब्लिश केलेल्या versionCode इथे टाका — जुन्या व्हर्जनवरील सर्वांना अपडेट होईपर्यंत ब्लॉक केले जाईल. बंद करण्यासाठी रिकामे ठेवा." : "आपने अभी-अभी Production track पर publish किया हुआ versionCode यहां डालें — पुराने वर्शन वाले सभी को अपडेट होने तक ब्लॉक कर दिया जाएगा। बंद करने के लिए खाली छोड़ें।"}</div>
        <div className="flex items-center justify-between mb-3">
          <div className="text-xs font-bold" style={{ color: C.ink }}>{lang === "en" ? "Required versionCode" : lang === "mr" ? "आवश्यक versionCode" : "आवश्यक versionCode"}</div>
          <input type="number" placeholder={lang === "en" ? "Off" : lang === "mr" ? "बंद" : "बंद"} value={draft.latestVersionCode} onChange={(e) => updateDraft({ latestVersionCode: e.target.value })}
            className="w-24 rounded-lg px-3 py-2 text-lg font-bold text-right" style={{ fontFamily: monoFont, border: `1.5px solid ${C.line}`, color: C.ink }} />
        </div>
        <div className="text-xs font-bold mb-1" style={{ color: C.ink }}>{lang === "en" ? "Play Store link (optional)" : lang === "mr" ? "Play Store लिंक (ऐच्छिक)" : "Play Store लिंक (वैकल्पिक)"}</div>
        <input type="text" placeholder={PLAY_STORE_URL} value={draft.updateUrl} onChange={(e) => updateDraft({ updateUrl: e.target.value })}
          className="w-full rounded-lg px-3 py-2 text-sm font-semibold" style={{ border: `1.5px solid ${C.line}`, color: C.ink }} />
      </div>

      {/* THE COMMON "MORE SETTINGS" BOX (owner 2026-11-25): a separate dropdown for each SMS part, then the Helper questions and the Meta export under them. One row open at a time. */}
      <div data-more-settings className="rounded-lg p-3 mt-2 mb-4" style={{ background: C.bg, border: `1px solid ${C.line}` }}>
        <div className="text-xs font-bold mb-2" style={{ color: C.ink }}>{lang === "en" ? "More settings" : lang === "mr" ? "अधिक सेटिंग्स" : "और सेटिंग्स"}</div>
        <AdminSmsSettings ref={smsRef} lang={lang} openRow={openRow} setOpenRow={setOpenRow} onDirtyChange={setSmsDirty} />
        <AdminAiSensySettings ref={waRef} lang={lang} openRow={openRow} setOpenRow={setOpenRow} onDirtyChange={setWaDirty} />
        <SettingsDropdown id="helper" title={lang === "en" ? "Helper questions (AI helper)" : lang === "mr" ? "हेल्परचे प्रश्न (AI)" : "हेल्पर के सवाल (AI)"} open={openRow === "helper"} onToggle={() => setOpenRow(openRow === "helper" ? "" : "helper")}>
          {openRow === "helper" && <AdminHelperLog lang={lang} embedded />}
        </SettingsDropdown>
        <SettingsDropdown id="contacts" title={lang === "en" ? "Export user list (all details)" : lang === "mr" ? "वापरकर्त्यांची यादी एक्सपोर्ट करा (सर्व तपशील)" : "यूज़र्स की लिस्ट एक्सपोर्ट करें (सारी डिटेल)"} open={openRow === "contacts"} onToggle={() => setOpenRow(openRow === "contacts" ? "" : "contacts")}>
          <div>
            <div className="text-[11px] font-bold mb-2" style={{ color: C.inkSoft }}>
              {lang === "en" ? "One file, one row per phone number: name, number, role, language, dates, install status, driver KYC status and what is missing, duty, vehicle weight, customer trip counts. No photos, documents, money or locations." : lang === "mr" ? "एक फाइल, प्रत्येक फोन नंबरची एक ओळ: नाव, नंबर, भूमिका, भाषा, तारखा, इन्स्टॉल स्थिती, ड्रायव्हर KYC स्थिती व काय बाकी आहे, ड्युटी, गाडीचे वजन, ग्राहकाच्या ट्रिप. फोटो, कागदपत्रे, पैसे किंवा लोकेशन नाही." : "एक फाइल, हर फोन नंबर की एक लाइन: नाम, नंबर, रोल, भाषा, तारीखें, इंस्टॉल स्टेटस, ड्राइवर KYC स्टेटस और क्या बाकी है, ड्यूटी, गाड़ी का वज़न, कस्टमर की ट्रिप गिनती। फोटो, डॉक्यूमेंट, पैसे या लोकेशन नहीं।"}
            </div>
            <div className="text-[11px] font-bold mb-2" style={{ color: C.ink, fontFamily: monoFont }}>{contactRows.length} {lang === "en" ? "people" : lang === "mr" ? "व्यक्ती" : "लोग"}</div>
            <button onClick={downloadContacts} disabled={!contactRows.length || contactsPreparing} data-contacts-export className="w-full flex items-center justify-center gap-1.5 rounded-lg py-3 font-bold text-sm"
              style={{ background: contactRows.length ? C.marigold : "#E5EAF2", color: contactRows.length ? "#000000" : "#9AA3B0" }}>
              <Download size={15} /> {contactsPreparing ? (lang === "en" ? "Preparing file..." : lang === "mr" ? "फाइल तयार होत आहे..." : "फाइल तैयार हो रही है...") : lang === "en" ? "Download user list (CSV)" : lang === "mr" ? "यादी डाउनलोड करा (CSV)" : "लिस्ट डाउनलोड करें (CSV)"}
            </button>
            <div className="text-[10px] mt-2" style={{ color: C.safety }}>{lang === "en" ? "Personal data: use it only for AiSensy, do not share, delete your copy afterwards." : lang === "mr" ? "वैयक्तिक माहिती: फक्त AiSensy साठी वापरा, शेअर करू नका, नंतर तुमची प्रत हटवा." : "निजी जानकारी: सिर्फ AiSensy के लिए इस्तेमाल करें, शेयर न करें, बाद में अपनी कॉपी डिलीट करें."}</div>
          </div>
        </SettingsDropdown>
        <SettingsDropdown id="meta" title={lang === "en" ? "Export app users for ads (Meta)" : lang === "mr" ? "जाहिरातींसाठी अ‍ॅप वापरकर्ते एक्सपोर्ट करा (Meta)" : "विज्ञापनों के लिए ऐप यूज़र्स एक्सपोर्ट करें (Meta)"} open={openRow === "meta"} onToggle={() => setOpenRow(openRow === "meta" ? "" : "meta")}>
          <div>
        <div className="text-[11px] font-bold mb-3" style={{ color: C.inkSoft }}>
          {lang === "en" ? "Downloads the mobile numbers of every driver and customer (blocked and inactive too) as a CSV in Meta's format. In Meta: Audiences → Create audience → Custom audience → Customer list → upload it, then EXCLUDE that audience in your ad set so existing users never see your install ads." : lang === "mr" ? "प्रत्येक ड्रायव्हर आणि कस्टमरचे (ब्लॉक्ड व निष्क्रिय सुद्धा) मोबाइल नंबर Meta च्या फॉरमॅटमध्ये CSV म्हणून डाउनलोड करते. Meta मध्ये: Audiences → Create audience → Custom audience → Customer list → अपलोड करा, मग जाहिरातीच्या ad set मध्ये ती ऑडियन्स EXCLUDE करा, म्हणजे विद्यमान वापरकर्त्यांना इन्स्टॉल जाहिराती दिसणार नाहीत." : "हर ड्राइवर और कस्टमर (ब्लॉक्ड और निष्क्रिय भी) के मोबाइल नंबर Meta के फॉर्मेट में CSV के रूप में डाउनलोड करता है। Meta में: Audiences → Create audience → Custom audience → Customer list → इसे अपलोड करें, फिर अपने ad set में उस ऑडियंस को EXCLUDE करें ताकि मौजूदा यूज़र को इंस्टॉल विज्ञापन कभी न दिखें।"}
        </div>
        <div className="text-[11px] font-bold mb-2" style={{ color: C.ink, fontFamily: monoFont }}>
          {metaExport.driverCount} {lang === "en" ? "drivers" : lang === "mr" ? "ड्रायव्हर" : "ड्राइवर"} + {metaExport.customerCount} {lang === "en" ? "customers" : lang === "mr" ? "कस्टमर" : "कस्टमर"} = {metaExport.total} {lang === "en" ? "unique numbers" : lang === "mr" ? "युनिक नंबर" : "यूनिक नंबर"}
          {metaExport.skipped > 0 && <span style={{ color: C.safety }}> · {metaExport.skipped} {lang === "en" ? "skipped (not a valid mobile)" : lang === "mr" ? "वगळले (वैध मोबाइल नाही)" : "छोड़े गए (वैध मोबाइल नहीं)"}</span>}
        </div>
        <button onClick={downloadMetaUsers} disabled={metaExport.total === 0 || metaPreparing} className="w-full flex items-center justify-center gap-1.5 rounded-lg py-3 font-bold text-sm"
          style={{ background: metaExport.total ? C.marigold : "#E5EAF2", color: metaExport.total ? "#000000" : "#9AA3B0" }}>
          <Download size={15} /> {metaPreparing ? (lang === "en" ? "Preparing file..." : lang === "mr" ? "फाइल तयार होत आहे..." : "फाइल तैयार हो रही है...") : lang === "en" ? "Download CSV for Meta" : lang === "mr" ? "Meta साठी CSV डाउनलोड करा" : "Meta के लिए CSV डाउनलोड करें"}
        </button>
        <button onClick={copyMetaNumbers} disabled={metaExport.total === 0} className="w-full flex items-center justify-center gap-1.5 rounded-lg py-3 font-bold text-sm mt-2"
          style={{ background: "#FFFFFF", color: metaExport.total ? C.ink : "#9AA3B0", border: `1.5px solid ${C.line}` }}>
          {metaCopied
            ? (lang === "en" ? "Copied ✓ — paste it in Meta" : lang === "mr" ? "कॉपी झाले ✓ — Meta मध्ये पेस्ट करा" : "कॉपी हो गया ✓ — Meta में पेस्ट करें")
            : (lang === "en" ? "Copy numbers (if the download doesn't start)" : lang === "mr" ? "नंबर कॉपी करा (डाउनलोड सुरू न झाल्यास)" : "नंबर कॉपी करें (डाउनलोड शुरू न हो तो)")}
        </button>
        {metaShowText && metaExport.total > 0 && (
          <div className="mt-2">
            <div className="text-[11px] font-bold mb-1" style={{ color: C.inkSoft }}>
              {lang === "en" ? "In Meta choose Customer list → \"Copy and paste your customer list\", then paste these numbers (long-press → Select all → Copy if the button above didn't copy):" : lang === "mr" ? "Meta मध्ये Customer list → \"Copy and paste your customer list\" निवडा आणि हे नंबर पेस्ट करा (वरचे बटण कॉपी न करल्यास: दाबून धरा → Select all → Copy):" : "Meta में Customer list → \"Copy and paste your customer list\" चुनें और ये नंबर पेस्ट करें (ऊपर का बटन कॉपी न करे तो: दबाकर रखें → Select all → Copy):"}
            </div>
            <textarea readOnly value={metaNumbersText} onFocus={(e) => e.target.select()} rows={6} className="w-full rounded-lg p-2 text-xs" style={{ border: `1.5px solid ${C.line}`, color: C.ink, fontFamily: monoFont }} />
          </div>
        )}
          </div>
        </SettingsDropdown>
      </div>

      {saveError && <div data-settings-save-error className="mb-2 text-[11px] font-bold break-words" style={{ color: C.safety }}>{lang === "en" ? "The other changes were saved, but the SMS settings could not be saved: " : lang === "mr" ? "इतर बदल सेव्ह झाले, पण SMS सेटिंग्ज सेव्ह झाल्या नाहीत: " : "बाकी बदलाव सेव हुए, पर SMS सेटिंग्स सेव नहीं हुईं: "}{saveError}</div>}
      {saved && <div className="flex items-center gap-1.5 mb-2 text-[11px] font-bold" style={{ color: C.success }}><CheckCircle2 size={13} /> {lang === "en" ? "Settings saved" : lang === "mr" ? "सेटिंग्स सेव्ह झाल्या" : "सेटिंग्स सेव हो गईं"}</div>}
      {versionConfirm && raisingRequiredVersion && (
        <div className="rounded-lg p-3 mb-3" style={{ background: "#FFF1F1", border: `2px solid ${C.danger || "#FF2A2A"}` }} data-version-confirm>
          <div className="text-sm font-extrabold mb-1" style={{ color: C.ink }}>
            {lang === "en" ? `Block everyone below version ${draft.latestVersionCode}?` : lang === "mr" ? `आवृत्ती ${draft.latestVersionCode} पेक्षा जुन्या सर्वांना थांबवायचे?` : `वर्शन ${draft.latestVersionCode} से पुराने सभी लोगों को रोकना है?`}
          </div>
          <div className="text-[12px] font-semibold mb-3" style={{ color: C.inkSoft }}>
            {lang === "en" ? `Every phone on an older build is locked on an "Update required" screen at once, and a push goes out. Save only if version ${draft.latestVersionCode} is already LIVE on Google Play and a phone with the old build shows an "Update" button there. If it is still in review or rolling out, tap Cancel.`
              : lang === "mr" ? `जुन्या आवृत्तीवरील प्रत्येक फोन लगेच "अपडेट आवश्यक" स्क्रीनवर अडकतो आणि पुश जातो. आवृत्ती ${draft.latestVersionCode} Google Play वर आधीच LIVE असेल आणि जुन्या फोनवर तिथे "Update" बटण दिसत असेल तरच सेव्ह करा. रिव्ह्यूमध्ये असेल तर Cancel दाबा.`
              : `पुराने वर्शन वाला हर फोन तुरंत "अपडेट आवश्यक है" स्क्रीन पर अटक जाता है और पुश जाता है। तभी सेव करें जब वर्शन ${draft.latestVersionCode} Google Play पर LIVE हो चुका हो और पुराने फोन में वहाँ "Update" बटन दिखता हो। अगर अभी रिव्यू में है या रोलआउट हो रहा है तो Cancel दबाएँ।`}
          </div>
          <div className="flex gap-2">
            <button onClick={saveSettings} className="flex-1 rounded-lg py-2.5 text-sm font-bold text-white" style={{ background: C.danger || "#FF2A2A" }}>
              {lang === "en" ? "Yes, it is live - block old builds" : lang === "mr" ? "हो, LIVE आहे - जुन्या बिल्ड थांबवा" : "हाँ, LIVE है - पुराने बिल्ड रोकें"}
            </button>
            <button onClick={() => setVersionConfirm(false)} className="flex-1 rounded-lg py-2.5 text-sm font-bold" style={{ background: C.paper, border: `1.5px solid ${C.line}`, color: C.ink }}>
              {lang === "en" ? "Cancel" : "रद्द करें"}
            </button>
          </div>
        </div>
      )}
      <button data-settings-save onClick={saveSettings} disabled={!anyDirty || saving || (versionConfirm && raisingRequiredVersion)} className="w-full rounded-lg py-3.5 font-bold text-base"
        style={{ background: anyDirty ? "#0052CC" : "#E5EAF2", color: anyDirty ? "#fff" : "#9AA3B0" }}>
        {saving ? (lang === "en" ? "Saving..." : lang === "mr" ? "सेव्ह होत आहे..." : "सेव हो रहा है...") : (lang === "en" ? "Save Changes" : lang === "mr" ? "बदल सेव्ह करा" : "बदलाव सेव करें")}
      </button>
    </div>
    </div>
  );
}

function AdminFinance({ commissionPct, setCommissionPct, bonusPct, setBonusPct, minWallet, setMinWallet, tripLog, bookings, deleteAllRideHistory, deleteEveryRide, deleteSelectedRides, expenses, expenseCategories, addExpense, addExpenseCategory, lang }) {
  // Commission/Bonus/Min-wallet System Settings form -- moved here from
  // AdminSettings (see that component's own comment) with its own
  // independent draft/dirty/Save, same fields/validation/setters as
  // before, just no longer bundled with the Force-Update draft.
  const [settingsDraft, setSettingsDraft] = useState({ commissionPct, bonusPct, minWallet });
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  useEffect(() => {
    if (!settingsDirty) setSettingsDraft({ commissionPct, bonusPct, minWallet });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commissionPct, bonusPct, minWallet, settingsDirty]);
  const updateSettingsDraft = (patch) => { setSettingsDraft((d) => ({ ...d, ...patch })); setSettingsDirty(true); setSettingsSaved(false); };
  const saveSystemSettings = () => {
    setCommissionPct(settingsDraft.commissionPct);
    setBonusPct(settingsDraft.bonusPct);
    setMinWallet(settingsDraft.minWallet);
    setSettingsDirty(false);
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 3000);
  };
  // Commission is deliberately held at 0 here too (see driverRespondBooking)
  // — fare is a real, fixed, calculated number again, but this report
  // shouldn't show non-zero "would-be" commission while actual wallet
  // deductions are still intentionally off; would be misleading otherwise.
  const activeCommissionPct = 0;
  const totalCommission = tripLog.filter((t) => t.status !== "Cancelled").reduce((s, t) => s + t.fare * (activeCommissionPct / 100), 0);
  const downloadReport = () => {
    const header = "Driver,Route,Fare,Commission,Status\n";
    const rows = tripLog.map((t) => `${t.driverName},"${t.pickup} to ${t.drop}",${t.fare},${t.status === "Cancelled" ? 0 : Math.round(t.fare * (activeCommissionPct / 100))},${t.status}`).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "commission-report.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  // Permanently deletes every finished (Completed/Cancelled) booking from
  // Firestore -- explicit admin request to reclaim storage. Typed
  // confirmation ("DELETE", not just a tap) since this is irreversible and
  // affects far more than this screen -- see deleteAllRideHistory's own
  // comment in App.jsx: every customer's and driver's own Ride History tab
  // reads this same collection, so this clears those too, not just here.
  const CONFIRM_WORD = "DELETE";
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [justDeleted, setJustDeleted] = useState(0);
  const deletableCount = (bookings || []).filter((b) => b.status === "Completed" || b.status === "Cancelled").length;
  // OPTION 3 (owner 2026-11-25): EVERY ride of every status, including open requests and trips running right now. Its own typed words, so Option 2's DELETE can never trigger it.
  const EVERY_WORD = "DELETE EVERYTHING";
  const [everyOpen, setEveryOpen] = useState(false);
  const [everyText, setEveryText] = useState("");
  const [everyBusy, setEveryBusy] = useState(false);
  const [everyError, setEveryError] = useState("");
  const [everyDone, setEveryDone] = useState(0);
  const everyTotal = (bookings || []).length;
  const everyRunning = (bookings || []).filter((b) => b.status === "Ongoing").length;
  const everyOpenReq = (bookings || []).filter((b) => b.status === "AwaitingDriver").length;
  const runDeleteEvery = async () => {
    setEveryBusy(true); setEveryError("");
    try { await deleteEveryRide(); setEveryDone(everyTotal); setEveryOpen(false); setEveryText(""); }
    catch (e) { console.error("[deleteEveryRide]", e); setEveryError((lang === "en" ? "Couldn't delete everything — please try again." : lang === "mr" ? "सर्व डिलीट होऊ शकले नाही — पुन्हा प्रयत्न करा." : "सब डिलीट नहीं हो सका — फिर कोशिश करें.") + " " + String((e && e.message) || "").slice(0, 160)); }
    finally { setEveryBusy(false); }
  };
  const runDelete = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteAllRideHistory();
      setJustDeleted(deletableCount);
      setConfirmingDelete(false);
      setConfirmText("");
    } catch (e) {
      console.error("[deleteAllRideHistory]", e);
      setDeleteError((lang === "en" ? "Couldn't delete — please try again." : lang === "mr" ? "डिलीट होऊ शकले नाही — पुन्हा प्रयत्न करा." : "डिलीट नहीं हो सका — दोबारा कोशिश करें।") + " " + String((e && e.message) || "").slice(0, 160));
    } finally {
      setDeleting(false);
    }
  };

  // OPTION 1 of the Danger Zone (owner 2026-11-11: "two options: 1st select what you want to erase or delete, 2nd delete the whole ride history"):
  // pick finished rides one by one (or everything the Status / date filters show) and delete only those. Same blast radius as "delete all" for the rides picked
  // (they vanish from every customer's and driver's Ride History too), so it needs the same typed DELETE. Only Completed / Cancelled rides are ever listed.
  const [pickMode, setPickMode] = useState(false);
  const [pickStatus, setPickStatus] = useState("all");
  const [pickFrom, setPickFrom] = useState("");
  const [pickTo, setPickTo] = useState("");
  const [pickQuery, setPickQuery] = useState(""); // search bar (owner 2026-11-23): only when there are more than 20 finished rides; part of the filters, so only rides that match AND are ticked are deleted
  const [picked, setPicked] = useState({});
  const [pickConfirmText, setPickConfirmText] = useState("");
  const [pickDeleting, setPickDeleting] = useState(false);
  const [pickError, setPickError] = useState("");
  const [pickJustDeleted, setPickJustDeleted] = useState(0);
  const rideMs = (b) => { const c = b && b.createdAt; if (c && c.toMillis) return c.toMillis(); if (c && c.seconds) return c.seconds * 1000; return Number(c) || 0; };
  const finishedRides = (bookings || []).filter((b) => b.status === "Completed" || b.status === "Cancelled").slice().sort((a, b) => rideMs(b) - rideMs(a));
  const pickBar = needsListSearch(finishedRides.length);
  const shownRides = finishedRides.filter((b) => (!pickBar || matchesQuery(pickQuery, bookingSearchText(b))) && (pickStatus === "all" || b.status === pickStatus) && (!pickFrom || (rideMs(b) && localDateKey(new Date(rideMs(b))) >= pickFrom)) && (!pickTo || (rideMs(b) && localDateKey(new Date(rideMs(b))) <= pickTo)));
  const pickedIds = shownRides.filter((b) => picked[b.id]).map((b) => b.id);
  const closePick = () => { setPickMode(false); setPicked({}); setPickConfirmText(""); setPickError(""); setPickStatus("all"); setPickFrom(""); setPickTo(""); setPickQuery(""); };
  const runPickDelete = async () => {
    if (pickedIds.length === 0) return;
    setPickDeleting(true);
    setPickError("");
    try {
      await deleteSelectedRides(pickedIds);
      setPickJustDeleted(pickedIds.length);
      closePick();
    } catch (e) {
      console.error("[deleteSelectedRides]", e);
      setPickError(lang === "en" ? "Couldn't delete — please try again." : lang === "mr" ? "डिलीट होऊ शकले नाही — पुन्हा प्रयत्न करा." : "डिलीट नहीं हो सका — दोबारा कोशिश करें।");
    } finally {
      setPickDeleting(false);
    }
  };

  return (
    <div className="space-y-3">
    <div className="rounded-xl p-4 shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
      <div className="text-sm font-bold mb-3 flex items-center gap-1.5" style={{ color: C.ink }}><Settings2 size={16} /> {lang === "en" ? "System Settings" : lang === "mr" ? "सिस्टम सेटिंग्स" : "सिस्टम सेटिंग्स"}</div>

      <div className="rounded-lg p-3 mb-4" style={{ background: C.success }}>
        <div className="text-xs font-bold" style={{ color: "#FFFFFF" }}>{lang === "en" ? "For new drivers, the 30-day trial period begins after they complete their 1st trip." : lang === "mr" ? "नवीन ड्रायव्हरसाठी, पहिली ट्रिप पूर्ण केल्यानंतर 30 दिवसांचा ट्रायल कालावधी सुरू होईल." : "नए ड्राइवर के लिए, पहली ट्रिप पूरी करने के बाद 30 दिन का ट्रायल पीरियड शुरू होगा।"}</div>
        <div className="text-[11px] font-bold mt-1" style={{ color: "#FFFFFF" }}>{lang === "en" ? "No commission or minimum balance applies during that driver's own trial. The rates below apply automatically once it ends." : lang === "mr" ? "त्या ड्रायव्हरच्या ट्रायल दरम्यान कोणतेही कमिशन किंवा किमान बॅलन्स लागू होत नाही. ट्रायल संपल्यावर खाली दिलेले दर आपोआप लागू होतील." : "उस ड्राइवर के ट्रायल के दौरान कोई कमीशन या न्यूनतम बैलेंस लागू नहीं होता। ट्रायल खत्म होने पर नीचे दी गई दरें अपने आप लागू हो जाएंगी।"}</div>
      </div>

      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="text-xs font-bold" style={{ color: C.ink }}>{lang === "en" ? "Commission Percentage" : lang === "mr" ? "कमिशन टक्केवारी" : "कमीशन प्रतिशत"}</div>
          <div className="text-[11px] font-bold" style={{ color: C.inkSoft }}>{lang === "en" ? "This % is cut from the driver's wallet the moment a bid is accepted, once their trial has ended" : lang === "mr" ? "ट्रायल संपल्यानंतर, बिड अ‍ॅक्सेप्ट होताच हे % ड्रायव्हरच्या वॉलेटमधून कापले जाईल" : "ट्रायल खत्म होने के बाद, बिड एक्सेप्ट होते ही यह % ड्राइवर के वॉलेट से कटेगा"}</div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <input type="number" value={settingsDraft.commissionPct} onChange={(e) => updateSettingsDraft({ commissionPct: Math.max(0, Number(e.target.value) || 0) })}
            className="w-24 rounded-lg px-3 py-2 text-lg font-bold text-right" style={{ fontFamily: monoFont, border: `1.5px solid ${C.line}`, color: C.ink }} />
          <span className="text-base font-bold" style={{ color: C.ink }}>%</span>
        </div>
      </div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="text-xs font-bold" style={{ color: C.ink }}>{lang === "en" ? "Driver Bonus Percentage" : lang === "mr" ? "ड्रायव्हर बोनस टक्केवारी" : "ड्राइवर बोनस प्रतिशत"}</div>
          <div className="text-[11px] font-bold" style={{ color: C.inkSoft }}>{lang === "en" ? "This % out of the commission goes back to the driver's bonus account" : lang === "mr" ? "कमिशनमधून हे % ड्रायव्हरच्या बोनस खात्यात परत जाईल" : "कमीशन में से यह % ड्राइवर के बोनस अकाउंट में वापस जाएगा"}</div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <input type="number" value={settingsDraft.bonusPct} onChange={(e) => updateSettingsDraft({ bonusPct: Math.max(0, Number(e.target.value) || 0) })}
            className="w-24 rounded-lg px-3 py-2 text-lg font-bold text-right" style={{ fontFamily: monoFont, border: `1.5px solid ${C.line}`, color: C.ink }} />
          <span className="text-base font-bold" style={{ color: C.ink }}>%</span>
        </div>
      </div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="text-xs font-bold" style={{ color: C.ink }}>{lang === "en" ? "Minimum Wallet Balance" : lang === "mr" ? "किमान वॉलेट बॅलन्स" : "न्यूनतम वॉलेट बैलेंस"}</div>
          <div className="text-[11px] font-bold" style={{ color: C.inkSoft }}>{lang === "en" ? "Driver must maintain this balance to keep the app active" : lang === "mr" ? "अ‍ॅप अ‍ॅक्टिव्ह ठेवण्यासाठी ड्रायव्हरला हे बॅलन्स ठेवावे लागेल" : "ऐप एक्टिव रखने के लिए ड्राइवर को यह बैलेंस रखना होगा"}</div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-base font-bold" style={{ color: C.ink }}>₹</span>
          <input type="number" value={settingsDraft.minWallet} onChange={(e) => updateSettingsDraft({ minWallet: Math.max(0, Number(e.target.value) || 0) })}
            className="w-24 rounded-lg px-3 py-2 text-lg font-bold text-right" style={{ fontFamily: monoFont, border: `1.5px solid ${C.line}`, color: C.ink }} />
        </div>
      </div>

      {settingsSaved && <div className="flex items-center gap-1.5 mb-2 text-[11px] font-bold" style={{ color: C.success }}><CheckCircle2 size={13} /> {lang === "en" ? "Settings saved" : lang === "mr" ? "सेटिंग्स सेव्ह झाल्या" : "सेटिंग्स सेव हो गईं"}</div>}
      <button onClick={saveSystemSettings} disabled={!settingsDirty} className="w-full rounded-lg py-3.5 font-bold text-base"
        style={{ background: settingsDirty ? "#0052CC" : "#E5EAF2", color: settingsDirty ? "#fff" : "#9AA3B0" }}>
        {lang === "en" ? "Save Changes" : lang === "mr" ? "बदल सेव्ह करा" : "बदलाव सेव करें"}
      </button>
    </div>

    <div className="rounded-xl p-4 shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
      <div className="flex items-center justify-between mb-3">
        <div className="text-sm font-bold flex items-center gap-1.5" style={{ color: C.ink }}><BarChart3 size={16} /> {lang === "en" ? "Earnings" : lang === "mr" ? "कमाई" : "कमाई"}</div>
        <button onClick={downloadReport} disabled={tripLog.length === 0} className="text-sm font-semibold flex items-center gap-1 px-3.5 py-2.5 rounded-lg"
          style={{ color: tripLog.length ? "#FFFFFF" : C.inkSoft, background: tripLog.length ? C.marigoldDeep : "#E2E8F0" }}>
          <Download size={12} /> {lang === "en" ? "Download CSV" : lang === "mr" ? "एक्सेल डाउनलोड करा" : "एक्सेल डाउनलोड करें"}
        </button>
      </div>
      <div className="rounded-lg p-3 mb-3" style={{ background: C.success }}>
        <div className="text-[11px]" style={{ color: "#FFFFFF" }}>{lang === "en" ? `Total commission so far (${activeCommissionPct}%)` : lang === "mr" ? `आजपर्यंतचे एकूण कमिशन (${activeCommissionPct}%)` : `आज का कुल कमीशन (${activeCommissionPct}%)`}</div>
        <div className="text-xl font-bold" style={{ color: "#FFFFFF", fontFamily: monoFont }}>{fmt(totalCommission)}</div>
      </div>
      {tripLog.length === 0 ? <p className="text-xs" style={{ color: C.inkSoft }}>{lang === "en" ? "No bid has been accepted yet." : lang === "mr" ? "आज अजून कोणतीही बिड अ‍ॅक्सेप्ट झाली नाही." : "आज अभी तक कोई बिड एक्सेप्ट नहीं हुई।"}</p> : (
        <table className="w-full text-xs">
          <thead><tr style={{ color: C.inkSoft }}>
            <th className="text-left font-semibold pb-1">{lang === "en" ? "Driver" : lang === "mr" ? "ड्रायव्हर" : "ड्राइवर"}</th>
            <th className="text-left font-semibold pb-1">{lang === "en" ? "Route" : lang === "mr" ? "रूट" : "रूट"}</th>
            <th className="text-right font-semibold pb-1">{lang === "en" ? "Fare" : lang === "mr" ? "भाडे" : "भाड़ा"}</th>
            <th className="text-right font-semibold pb-1">{lang === "en" ? "Commission" : lang === "mr" ? "कमिशन" : "कमीशन"}</th>
          </tr></thead>
          <tbody>
            {tripLog.map((t) => (
              <tr key={t.id} style={{ borderTop: `1px solid ${C.line}` }}>
                <td className="py-1.5" style={{ color: C.ink }}>{t.driverName}{fleetTag(t)}</td>
                <td className="py-1.5" style={{ color: C.inkSoft }}>{t.pickup} → {t.drop}</td>
                <td className="py-1.5 text-right" style={{ fontFamily: monoFont, color: C.ink }}>{fmt(t.fare)}</td>
                <td className="py-1.5 text-right" style={{ fontFamily: monoFont, color: t.status === "Cancelled" ? C.safety : C.success }}>
                  {t.status === "Cancelled" ? (lang === "en" ? "Cancelled (refunded)" : lang === "mr" ? "रद्द (परत)" : "रद्द (वापस)") : fmt(t.fare * (activeCommissionPct / 100))}
                </td>
              </tr>
            ))}

          </tbody>
        </table>
      )}
    </div>

    <AdminExpenses expenses={expenses} expenseCategories={expenseCategories} addExpense={addExpense} addExpenseCategory={addExpenseCategory} lang={lang} />

    {/* Separate card, deliberately set apart from the report above --
        this is the one irreversible action on this whole screen. Typed
        confirmation (CONFIRM_WORD) rather than a tap-to-confirm, since
        the blast radius here is bigger than a single record: it also
        clears Ride History for every customer and driver, not just this
        table. */}
    <div className="rounded-xl p-4 shadow-sm" style={{ background: C.paper, border: `1.5px solid ${C.safety}` }}>
      <div className="text-sm font-bold mb-1 flex items-center gap-1.5" style={{ color: C.safety }}>
        <AlertTriangle size={16} /> {lang === "en" ? "Danger Zone" : lang === "mr" ? "धोकादायक विभाग" : "खतरनाक क्षेत्र"}
      </div>
      <p className="text-[11px] font-semibold mb-3" style={{ color: C.inkSoft }}>
        {lang === "en"
          ? "Permanently deletes every finished (Completed/Cancelled) ride from the database, to free up storage. This also clears Ride History in every customer's and driver's own app — not just this report. Active/ongoing rides are never touched. This cannot be undone."
          : lang === "mr"
          ? "स्टोरेज मोकळी करण्यासाठी प्रत्येक पूर्ण झालेली (Completed/Cancelled) राइड डेटाबेसमधून कायमची डिलीट करते. यामुळे प्रत्येक कस्टमर आणि ड्रायव्हरच्या स्वतःच्या अ‍ॅपमधील Ride History देखील मिटेल — फक्त हा रिपोर्ट नाही. सुरू असलेल्या राइड्सना कधीही धक्का लागणार नाही. हे पूर्ववत करता येणार नाही."
          : "स्टोरेज खाली करने के लिए हर पूरी हो चुकी (Completed/Cancelled) राइड को डेटाबेस से स्थायी रूप से डिलीट करता है। इससे हर कस्टमर और ड्राइवर के अपने ऐप में Ride History भी मिट जाएगी — सिर्फ यह रिपोर्ट नहीं। चल रही राइड्स को कभी नहीं छुआ जाएगा। इसे वापस नहीं किया जा सकता।"}
      </p>
      {justDeleted > 0 && (
        <p className="text-xs font-bold mb-2" style={{ color: C.success }}>
          {lang === "en" ? `Deleted ${justDeleted} ride record(s).` : lang === "mr" ? `${justDeleted} राइड रेकॉर्ड डिलीट केले.` : `${justDeleted} राइड रिकॉर्ड डिलीट किए गए।`}
        </p>
      )}
      {pickJustDeleted > 0 && (
        <p data-pick-deleted className="text-xs font-bold mb-2" style={{ color: C.success }}>
          {lang === "en" ? `Deleted ${pickJustDeleted} selected ride record(s).` : lang === "mr" ? `निवडलेले ${pickJustDeleted} राइड रेकॉर्ड डिलीट केले.` : `चुने हुए ${pickJustDeleted} राइड रिकॉर्ड डिलीट किए गए।`}
        </p>
      )}
      {!confirmingDelete && !pickMode && (
        <button data-danger-option-select onClick={() => { setPickMode(true); setPickJustDeleted(0); setJustDeleted(0); }} disabled={deletableCount === 0}
          className="w-full rounded-lg py-3 text-sm font-bold mb-2" style={{ background: C.paper, border: `1.5px solid ${deletableCount ? C.safety : C.line}`, color: deletableCount ? C.safety : C.inkSoft }}>
          {lang === "en" ? "Option 1 · Select what to delete" : lang === "mr" ? "पर्याय 1 · काय डिलीट करायचे ते निवडा" : "विकल्प 1 · चुनें क्या डिलीट करना है"}
        </button>
      )}
      {pickMode && (
        <div data-danger-select-panel className="space-y-2 mb-2">
          <div className="text-xs font-bold" style={{ color: C.safety }}>
            {lang === "en" ? "Tick the rides to delete. Only finished (Completed / Cancelled) rides are listed." : lang === "mr" ? "डिलीट करायच्या राइड्सवर टिक करा. फक्त पूर्ण झालेल्या (Completed / Cancelled) राइड्स दिसतात." : "जिन राइड्स को डिलीट करना है उन पर टिक करें। सिर्फ़ पूरी हो चुकी (Completed / Cancelled) राइड्स दिखती हैं।"}
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {[["all", lang === "en" ? "All" : lang === "mr" ? "सर्व" : "सभी"], ["Completed", lang === "en" ? "Completed" : lang === "mr" ? "पूर्ण" : "पूरी हुई"], ["Cancelled", lang === "en" ? "Cancelled" : lang === "mr" ? "रद्द" : "रद्द"]].map(([k, label]) => (
              <button key={k} type="button" data-pick-status={k} onClick={() => setPickStatus(k)} className="rounded-full px-3 py-1 text-[11px] font-bold"
                style={{ background: pickStatus === k ? C.navy : C.bg, color: pickStatus === k ? "#FFFFFF" : C.inkSoft, border: `1px solid ${pickStatus === k ? C.navy : C.line}` }}>{label}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10px] font-bold" style={{ color: C.inkSoft }}>{lang === "en" ? "From date" : lang === "mr" ? "या तारखेपासून" : "इस तारीख से"}
              <input type="date" data-pick-from value={pickFrom} max={pickTo || undefined} onChange={(e) => setPickFrom(e.target.value)} className="w-full rounded-lg px-2 py-1.5 text-xs font-semibold" style={{ border: `1.5px solid ${C.line}`, color: C.ink }} /></label>
            <label className="text-[10px] font-bold" style={{ color: C.inkSoft }}>{lang === "en" ? "To date" : lang === "mr" ? "या तारखेपर्यंत" : "इस तारीख तक"}
              <input type="date" data-pick-to value={pickTo} min={pickFrom || undefined} onChange={(e) => setPickTo(e.target.value)} className="w-full rounded-lg px-2 py-1.5 text-xs font-semibold" style={{ border: `1.5px solid ${C.line}`, color: C.ink }} /></label>
          </div>
          {pickBar && <ListSearchBox value={pickQuery} onChange={setPickQuery} lang={lang} shown={shownRides.length} total={finishedRides.length}
            placeholder={lang === "en" ? "Search by customer, driver, pickup or drop..." : lang === "mr" ? "ग्राहक, ड्रायव्हर, पिकअप किंवा ड्रॉपने शोधा..." : "ग्राहक, ड्राइवर, पिकअप या ड्रॉप से खोजें..."} />}
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-bold" style={{ color: C.ink }}>{lang === "en" ? `${pickedIds.length} of ${shownRides.length} selected` : lang === "mr" ? `${shownRides.length} पैकी ${pickedIds.length} निवडले` : `${shownRides.length} में से ${pickedIds.length} चुने`}</div>
            <div className="flex gap-1.5">
              <button type="button" data-pick-all onClick={() => setPicked((p) => { const n = { ...p }; shownRides.forEach((b) => { n[b.id] = true; }); return n; })} className="rounded-lg px-2.5 py-1 text-[11px] font-bold" style={{ background: C.bg, color: C.ink, border: `1px solid ${C.line}` }}>{lang === "en" ? "Select all shown" : lang === "mr" ? "दिसणारे सर्व निवडा" : "दिख रहे सभी चुनें"}</button>
              <button type="button" data-pick-none onClick={() => setPicked({})} className="rounded-lg px-2.5 py-1 text-[11px] font-bold" style={{ background: C.bg, color: C.inkSoft, border: `1px solid ${C.line}` }}>{lang === "en" ? "Clear" : lang === "mr" ? "काढा" : "हटाएँ"}</button>
            </div>
          </div>
          <div className="rounded-lg overflow-y-auto" style={{ maxHeight: 288, border: `1px solid ${C.line}` }}>
            {shownRides.length === 0 && <div className="p-3 text-xs font-semibold" style={{ color: C.inkSoft }}>{lang === "en" ? "No finished rides match these filters." : lang === "mr" ? "या फिल्टरशी जुळणारी कोणतीही पूर्ण राइड नाही." : "इन फ़िल्टर से कोई पूरी हुई राइड नहीं मिली।"}</div>}
            {shownRides.map((b) => (
              <label key={b.id} data-pick-row className="flex items-start gap-2 px-3 py-2 cursor-pointer" style={{ borderBottom: `1px solid ${C.line}`, background: picked[b.id] ? "#FEF2F2" : C.paper }}>
                <input type="checkbox" data-pick-box checked={!!picked[b.id]} onChange={(e) => setPicked((p) => ({ ...p, [b.id]: e.target.checked }))} className="mt-0.5 shrink-0" style={{ width: 18, height: 18, accentColor: C.safety }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold break-words min-w-0" style={{ color: C.ink }}>{b.pickup} → {b.drop}</span>
                  <span className="block text-[11px] font-semibold" style={{ color: C.inkSoft }}>{rideMs(b) ? localDateKey(new Date(rideMs(b))) : "—"} · {b.status === "Cancelled" ? (lang === "en" ? "Cancelled" : lang === "mr" ? "रद्द" : "रद्द") : (lang === "en" ? "Completed" : lang === "mr" ? "पूर्ण" : "पूरी हुई")}{b.customerName ? ` · ${b.customerName}` : ""}{b.driverName ? ` · ${b.driverName}` : ""}</span>
                </span>
                <span className="text-xs font-bold shrink-0" style={{ fontFamily: monoFont, color: C.ink }}>{b.fare != null ? fmt(b.fare) : ""}</span>
              </label>
            ))}
          </div>
          {pickedIds.length > 0 && (
            <>
              <p className="text-xs font-bold" style={{ color: C.safety }}>
                {lang === "en" ? `This will permanently delete ${pickedIds.length} selected ride record(s). Type DELETE below to confirm.` : lang === "mr" ? `यामुळे निवडलेले ${pickedIds.length} राइड रेकॉर्ड कायमचे डिलीट होतील. पुष्टीसाठी खाली DELETE टाका.` : `इससे चुने हुए ${pickedIds.length} राइड रिकॉर्ड स्थायी रूप से डिलीट हो जाएंगे। पुष्टि के लिए नीचे DELETE टाइप करें।`}
              </p>
              <input data-pick-confirm value={pickConfirmText} onChange={(e) => setPickConfirmText(e.target.value)} placeholder={CONFIRM_WORD}
                className="w-full rounded-lg px-3 py-2.5 text-sm font-bold outline-none" style={{ border: `1.5px solid ${C.safety}`, color: C.ink }} />
            </>
          )}
          {pickError && <p className="text-xs font-bold" style={{ color: C.safety }}>{pickError}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={closePick} disabled={pickDeleting} className="flex-1 rounded-lg py-2.5 text-sm font-bold" style={{ background: C.bg, color: C.inkSoft, border: `1px solid ${C.line}` }}>
              {lang === "en" ? "Cancel" : lang === "mr" ? "रद्द करा" : "रद्द करें"}
            </button>
            <button type="button" data-pick-delete onClick={runPickDelete} disabled={pickedIds.length === 0 || pickConfirmText !== CONFIRM_WORD || pickDeleting}
              className="flex-1 rounded-lg py-2.5 text-sm font-bold" style={{ background: pickedIds.length > 0 && pickConfirmText === CONFIRM_WORD ? C.safety : "#E2E8F0", color: pickedIds.length > 0 && pickConfirmText === CONFIRM_WORD ? "#FFFFFF" : C.inkSoft }}>
              {pickDeleting ? (lang === "en" ? "Deleting…" : lang === "mr" ? "डिलीट होत आहे…" : "डिलीट हो रहा है…") : (lang === "en" ? `Delete selected (${pickedIds.length})` : lang === "mr" ? `निवडलेले डिलीट करा (${pickedIds.length})` : `चुने हुए डिलीट करें (${pickedIds.length})`)}
            </button>
          </div>
        </div>
      )}
      {!confirmingDelete && !pickMode ? (
        <button data-danger-option-all onClick={() => { setConfirmingDelete(true); setJustDeleted(0); setPickJustDeleted(0); }} disabled={deletableCount === 0}
          className="w-full rounded-lg py-3 text-sm font-bold" style={{ background: deletableCount ? C.safety : "#E2E8F0", color: deletableCount ? "#FFFFFF" : C.inkSoft }}>
          {lang === "en" ? `Option 2 · Delete whole ride history (${deletableCount})` : lang === "mr" ? `पर्याय 2 · संपूर्ण राइड हिस्टरी डिलीट करा (${deletableCount})` : `विकल्प 2 · पूरी राइड हिस्ट्री डिलीट करें (${deletableCount})`}
        </button>
      ) : pickMode ? null : (
        <div className="space-y-2">
          <p className="text-xs font-bold" style={{ color: C.safety }}>
            {lang === "en"
              ? `This will permanently delete ${deletableCount} ride record(s) right now. Type DELETE below to confirm.`
              : lang === "mr"
              ? `यामुळे आत्ताच ${deletableCount} राइड रेकॉर्ड कायमचे डिलीट होतील. पुष्टीसाठी खाली DELETE टाका.`
              : `इससे अभी ${deletableCount} राइड रिकॉर्ड स्थायी रूप से डिलीट हो जाएंगे। पुष्टि के लिए नीचे DELETE टाइप करें।`}
          </p>
          <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder={CONFIRM_WORD}
            className="w-full rounded-lg px-3 py-2.5 text-sm font-bold outline-none" style={{ border: `1.5px solid ${C.safety}`, color: C.ink }} />
          {deleteError && <p className="text-xs font-bold" style={{ color: C.safety }}>{deleteError}</p>}
          <div className="flex gap-2">
            <button onClick={() => { setConfirmingDelete(false); setConfirmText(""); setDeleteError(""); }} disabled={deleting}
              className="flex-1 rounded-lg py-2.5 text-sm font-bold" style={{ background: C.bg, color: C.inkSoft, border: `1px solid ${C.line}` }}>
              {lang === "en" ? "Cancel" : lang === "mr" ? "रद्द करा" : "रद्द करें"}
            </button>
            <button onClick={runDelete} disabled={confirmText !== CONFIRM_WORD || deleting}
              className="flex-1 rounded-lg py-2.5 text-sm font-bold" style={{ background: confirmText === CONFIRM_WORD ? C.safety : "#E2E8F0", color: confirmText === CONFIRM_WORD ? "#FFFFFF" : C.inkSoft }}>
              {deleting ? (lang === "en" ? "Deleting…" : lang === "mr" ? "डिलीट होत आहे…" : "डिलीट हो रहा है…") : (lang === "en" ? "Permanently Delete" : lang === "mr" ? "कायमचे डिलीट करा" : "स्थायी रूप से डिलीट करें")}
            </button>
          </div>
        </div>
      )}
      {/* OPTION 3 -- every ride, every status (owner 2026-11-25) */}
      <div data-danger-option-every className="mt-3 rounded-lg p-3" style={{ border: `2px solid ${C.safety}`, background: "#FFF1F1" }}>
        {everyDone > 0 && (
          <p className="text-xs font-bold mb-2" style={{ color: C.success }}>
            {lang === "en" ? `Deleted ${everyDone} ride record(s), every status.` : lang === "mr" ? `${everyDone} राइड रेकॉर्ड डिलीट केले, सर्व स्थिती.` : `${everyDone} राइड रिकॉर्ड डिलीट किए, हर स्थिति के।`}
          </p>
        )}
        {!everyOpen ? (
          <button data-danger-every-start onClick={() => { setEveryOpen(true); setEveryDone(0); setEveryError(""); }} disabled={everyTotal === 0}
            className="w-full rounded-lg py-3 text-sm font-bold" style={{ background: everyTotal ? C.safety : "#E2E8F0", color: everyTotal ? "#FFFFFF" : C.inkSoft }}>
            {lang === "en" ? `Option 3 · Delete EVERY ride, all statuses (${everyTotal})` : lang === "mr" ? `पर्याय 3 · प्रत्येक राइड डिलीट करा, सर्व स्थिती (${everyTotal})` : `विकल्प 3 · हर राइड डिलीट करें, सभी स्थिति (${everyTotal})`}
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-xs font-extrabold" style={{ color: C.safety }}>
              {lang === "en"
                ? `This permanently deletes ALL ${everyTotal} ride record(s): ${everyRunning} trip(s) running RIGHT NOW (customer and driver lose them mid-journey), ${everyOpenReq} open request(s), and every Completed / Cancelled ride. Trip history, invoices, earnings and commission numbers all go to zero. Wallet balances stay. It cannot be undone.`
                : lang === "mr"
                ? `यामुळे सर्व ${everyTotal} राइड रेकॉर्ड कायमचे डिलीट होतात: आत्ता चालू असलेल्या ${everyRunning} ट्रिप (ग्राहक आणि ड्रायव्हर प्रवासातच गमावतात), ${everyOpenReq} खुल्या रिक्वेस्ट आणि प्रत्येक Completed / Cancelled राइड. ट्रिप हिस्टरी, इन्व्हॉइस, कमाई आणि कमिशन शून्य होते. वॉलेट शिल्लक तशीच राहते. हे परत येत नाही.`
                : `इससे सभी ${everyTotal} राइड रिकॉर्ड स्थायी रूप से डिलीट हो जाते हैं: अभी चल रही ${everyRunning} ट्रिप (ग्राहक और ड्राइवर रास्ते में ही खो देते हैं), ${everyOpenReq} खुली रिक्वेस्ट और हर Completed / Cancelled राइड। ट्रिप हिस्ट्री, इनवॉइस, कमाई और कमीशन के आँकड़े शून्य हो जाते हैं। वॉलेट बैलेंस वैसा ही रहता है। इसे वापस नहीं लाया जा सकता।`}
            </p>
            <p className="text-xs font-bold" style={{ color: C.ink }}>
              {lang === "en" ? `Type ${EVERY_WORD} below to confirm.` : lang === "mr" ? `पुष्टीसाठी खाली ${EVERY_WORD} टाका.` : `पुष्टि के लिए नीचे ${EVERY_WORD} लिखें।`}
            </p>
            <input data-danger-every-input value={everyText} onChange={(e) => setEveryText(e.target.value)} placeholder={EVERY_WORD}
              className="w-full rounded-lg px-3 py-2.5 text-sm font-bold outline-none" style={{ border: `1.5px solid ${C.safety}`, color: C.ink }} />
            {everyError && <p className="text-xs font-bold" style={{ color: C.safety }}>{everyError}</p>}
            <div className="flex gap-2">
              <button onClick={() => { setEveryOpen(false); setEveryText(""); setEveryError(""); }} disabled={everyBusy}
                className="flex-1 rounded-lg py-2.5 text-sm font-bold" style={{ background: C.bg, color: C.inkSoft, border: `1px solid ${C.line}` }}>
                {lang === "en" ? "Cancel" : lang === "mr" ? "रद्द करा" : "रद्द करें"}
              </button>
              <button data-danger-every-run onClick={runDeleteEvery} disabled={everyText !== EVERY_WORD || everyBusy}
                className="flex-1 rounded-lg py-2.5 text-sm font-bold" style={{ background: everyText === EVERY_WORD ? C.safety : "#E2E8F0", color: everyText === EVERY_WORD ? "#FFFFFF" : C.inkSoft }}>
                {everyBusy ? (lang === "en" ? "Deleting…" : lang === "mr" ? "डिलीट होत आहे…" : "डिलीट हो रहा है…") : (lang === "en" ? "Delete everything" : lang === "mr" ? "सर्व डिलीट करा" : "सब डिलीट करें")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
    </div>
  );
}

// Admin's private expense tracker — for keeping receipts/bills organized
// so they can be handed to a CA at tax time (server bills, ads, fuel,
// office costs, etc.). Entirely separate from driver commission/earnings,
// which already live under the Reports tab.
const EXPENSE_LIST_SHOWN = 5; // Expense History lists only the newest 5; everything else is in the downloaded report
function AdminExpenses({ expenses, expenseCategories, addExpense, addExpenseCategory, lang }) {
  const categories = [...DEFAULT_EXPENSE_CATEGORIES, ...Object.values(expenseCategories || {}).filter((c) => !DEFAULT_EXPENSE_CATEGORIES.some((d) => d.hi === c.hi))];
  const todayISO = () => localDateKey();
  const blankForm = { date: todayISO(), category: categories[0]?.hi || "", amount: "", note: "", photo: null };
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const now = new Date();
  const totalAllTime = expenses.reduce((s, e) => s + (e.amount || 0), 0);
  const totalThisMonth = expenses.filter((e) => {
    const d = e.date ? new Date(e.date) : null;
    return d && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }).reduce((s, e) => s + (e.amount || 0), 0);
  const receiptsCount = expenses.filter((e) => e.photoUrl).length;

  const resetForm = () => { setForm({ ...blankForm, category: categories[0]?.hi || "" }); setAddingCategory(false); setNewCategoryName(""); setSaveError(""); };
  const openAdd = (prefill = {}) => { resetForm(); setForm((f) => ({ ...f, ...prefill })); setShowAdd(true); };

  const submit = async () => {
    if (!form.amount || Number(form.amount) <= 0) return;
    setSaving(true);
    setSaveError("");
    try {
      const id = genId("EXP");
      let photoUrl = null;
      if (form.photo) {
        const uploaded = await uploadPhoto(form.photo, `expenses/${id}.jpg`);
        photoUrl = uploaded.url;
      }
      await addExpense({ id, date: form.date, category: form.category, amount: Number(form.amount), note: form.note.trim(), photoUrl });
      setShowAdd(false);
      resetForm();
    } catch (e) {
      console.error(e);
      setSaveError(lang === "en" ? "Couldn't save — please try again." : lang === "mr" ? "सेव्ह होऊ शकले नाही — पुन्हा प्रयत्न करा." : "सेव नहीं हो सका — दोबारा कोशिश करें।");
    } finally {
      setSaving(false);
    }
  };

  // WHOLE REPORT (owner 2026-11-25: "expense history is too big, show only the last 5 and only ask for the Download whole report option"): the list below shows only the newest
  // EXPENSE_LIST_SHOWN, the report holds EVERY expense, oldest first. The Android app's WebView cannot save a blob download, so -- like the Meta export -- the file is turned into a
  // short-lived https link by the server (createCsvDownloadLink) that the phone's browser downloads; if that is not available it falls back to a plain download.
  const [reportBusy, setReportBusy] = useState(false);
  const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const downloadReport = async () => {
    if (reportBusy || expenses.length === 0) return;
    const header = "Date,Category,Amount,Description,Photo Attached\n";
    const rows = [...expenses].sort((a, b) => (a.date < b.date ? -1 : 1))
      .map((e) => `${csvCell(e.date)},${csvCell(e.category)},${Number(e.amount) || 0},${csvCell(e.note)},${e.photoUrl ? "Yes" : "No"}`).join("\n");
    const csv = "\uFEFF" + header + rows; // the BOM makes Excel read the Hindi / Marathi category names correctly
    const fileName = `expense-report-${localDateKey()}.csv`;
    setReportBusy(true);
    const res = await createCsvDownloadLink(csv, fileName);
    setReportBusy(false);
    if (res?.ok && res.url) { const opened = window.open(res.url, "_blank"); if (opened) return; }
    try {
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e) { console.error("[expense report download]", e); }
  };

  const recentAll = [...expenses].sort((a, b) => (a.date < b.date ? 1 : -1));
  const recent = recentAll.slice(0, EXPENSE_LIST_SHOWN);
  // Expense History below shows every month ever recorded, but the total
  // tile above only counts the current month — without some marker, the two
  // numbers look inconsistent even though each is correct for what it says.
  // A month divider (recent is already sorted newest-first, so same-month
  // entries are always consecutive) makes the boundary visible instead.
  const currentMonthKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
  const monthLabel = (key) => {
    const [y, m] = key.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(lang === "en" ? "en-IN" : lang === "mr" ? "mr-IN" : "hi-IN", { month: "long", year: "numeric" });
  };

  return (
    <div>
      <div className="text-xs font-bold mb-2" style={{ color: C.inkSoft }}>{lang === "en" ? "Expense Tools:" : lang === "mr" ? "खर्चाचे टूल:" : "खर्चे के टूल:"}</div>
      <div className="grid grid-cols-2 gap-2 mb-4">
        <button onClick={() => openAdd()} className="rounded-xl py-5 flex flex-col items-center gap-1.5" style={{ background: C.marigold }}>
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#FFFFFF" }}><Plus size={18} color={C.navy} /></div>
          <span className="text-[11px] font-bold" style={{ color: "#000000" }}>{lang === "en" ? "New Expense" : lang === "mr" ? "नवीन खर्च" : "नया खर्च"}</span>
        </button>
        <PhotoPicker label={lang === "en" ? "Attach a bill photo" : lang === "mr" ? "बिलाचा फोटो जोडा" : "बिल की फोटो जोड़ें"} lang={lang} onSelect={(file) => openAdd({ photo: file })}>
          <div className="rounded-xl py-4 flex flex-col items-center gap-1.5 cursor-pointer" style={{ background: C.safety }}>
            <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: "#FFFFFF" }}><Camera size={40} color={C.safety} /></div>
            <span className="text-[11px] font-bold text-center" style={{ color: "#FFFFFF" }}>{lang === "en" ? "Camera / Bill" : lang === "mr" ? "कॅमेरा / बिल" : "कैमरा / बिल"}</span>
          </div>
        </PhotoPicker>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-4">
        <StatTile label={lang === "en" ? "Total expense (all time)" : lang === "mr" ? "एकूण खर्च (सर्व वेळ)" : "कुल खर्च (सभी समय)"} value={fmt(totalAllTime)} color={C.ink} />
        <StatTile label={lang === "en" ? "Monthly expense" : lang === "mr" ? "मासिक खर्च" : "मासिक खर्च"} value={fmt(totalThisMonth)} color={C.marigoldDeep} />
        <div className="col-span-2">
          <StatTile label={lang === "en" ? "Bills" : lang === "mr" ? "बिले" : "बिल"} value={`${receiptsCount} ${lang === "en" ? "bills" : lang === "mr" ? "बिल" : "बिल"}`} color={C.success} />
        </div>
      </div>

      <div className="rounded-xl p-4 shadow-sm" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
        <div className="text-sm font-bold mb-2 flex items-center gap-1.5" style={{ color: C.ink }}><ClipboardList size={16} /> {lang === "en" ? "Expense History" : lang === "mr" ? "खर्चांचा इतिहास" : "खर्चों का इतिहास"}</div>
        {recent.length === 0 ? (
          <p className="text-xs" style={{ color: C.inkSoft }}>{lang === "en" ? "No expenses recorded yet." : lang === "mr" ? "अजून कोणताही खर्च नोंदवला गेला नाही." : "अभी तक कोई खर्च दर्ज नहीं हुआ।"}</p>
        ) : (
          <div className="space-y-2">
            {(() => {
              let lastMonthKey = null;
              return recent.map((e) => {
                const monthKey = (e.date || "").slice(0, 7);
                const showDivider = monthKey !== lastMonthKey;
                lastMonthKey = monthKey;
                const isCurrentMonth = monthKey === currentMonthKey;
                const cat = categories.find((c) => c.hi === e.category || c.en === e.category);
                return (
                  <React.Fragment key={e.id}>
                    {showDivider && (
                      <div className="text-[11px] font-bold pt-1.5 pb-0.5" style={{ color: isCurrentMonth ? C.marigoldDeep : C.inkSoft }}>
                        {monthLabel(monthKey)}
                        {isCurrentMonth ? (lang === "en" ? " — counted in the total above" : lang === "mr" ? " — वरील एकूणमध्ये समाविष्ट" : " — ऊपर के कुल में शामिल") : ""}
                      </div>
                    )}
                    <div className="rounded-lg p-2.5" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold break-words min-w-0" style={{ color: C.ink }}>{e.note || (cat ? (lang === "en" ? cat.en : lang === "mr" ? (cat.mr || cat.hi) : cat.hi) : e.category)}</div>
                          <div className="text-[10px]" style={{ color: C.inkSoft }}>{e.date} · {cat ? `${cat.icon} ${lang === "en" ? cat.en : lang === "mr" ? (cat.mr || cat.hi) : cat.hi}` : e.category}</div>
                        </div>
                        <div className="text-sm font-bold shrink-0" style={{ color: C.ink, fontFamily: monoFont }}>{fmt(e.amount)}</div>
                      </div>
                      {e.photoUrl && (
                        <a href={e.photoUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] font-semibold mt-1.5 inline-flex items-center gap-1" style={{ color: C.success }}>
                          <CheckCircle2 size={11} /> {lang === "en" ? "Photo secured" : lang === "mr" ? "फोटो सुरक्षित" : "फोटो सुरक्षित"}
                        </a>
                      )}
                    </div>
                  </React.Fragment>
                );
              });
            })()}
          </div>
        )}
        {recentAll.length > 0 && (
          <div className="mt-3">
            {recentAll.length > EXPENSE_LIST_SHOWN && (
              <div data-expense-list-note className="text-[11px] font-bold mb-2 text-center" style={{ color: C.inkSoft }}>
                {lang === "en" ? `Showing the latest ${EXPENSE_LIST_SHOWN} of ${recentAll.length} expenses.` : lang === "mr" ? `एकूण ${recentAll.length} पैकी नवीनतम ${EXPENSE_LIST_SHOWN} खर्च दाखवले आहेत.` : `कुल ${recentAll.length} में से नए ${EXPENSE_LIST_SHOWN} खर्चे दिखाए गए हैं।`}
              </div>
            )}
            <button data-expense-download onClick={downloadReport} disabled={reportBusy} className="w-full flex items-center justify-center gap-2 rounded-xl py-4 font-extrabold text-base text-white" style={{ background: C.success, opacity: reportBusy ? 0.7 : 1 }}>
              <Download size={18} /> {reportBusy ? (lang === "en" ? "Preparing file..." : lang === "mr" ? "फाइल तयार होत आहे..." : "फाइल तैयार हो रही है...") : (lang === "en" ? `Download whole report (${recentAll.length})` : lang === "mr" ? `संपूर्ण रिपोर्ट डाउनलोड करा (${recentAll.length})` : `पूरी रिपोर्ट डाउनलोड करें (${recentAll.length})`)}
            </button>
          </div>
        )}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ background: "rgba(15,27,45,0.55)" }} onClick={() => setShowAdd(false)}>
          <div className="w-full max-w-sm rounded-t-2xl max-h-[85vh] overflow-y-auto" style={{ background: C.paper }} onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 flex items-center justify-between" style={{ background: C.navy }}>
              <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: "#fff" }}><ClipboardList size={15} /> {lang === "en" ? "Add New Expense" : lang === "mr" ? "नवीन खर्च नोंदवा" : "नया खर्च दर्ज करें"}</h3>
              <button onClick={() => setShowAdd(false)} className="text-base font-bold" style={{ color: "#fff" }}>✕</button>
            </div>
            <div className="p-5 space-y-3">
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full rounded-lg px-3 py-2.5 text-sm outline-none" style={{ border: `1px solid ${C.line}`, color: C.ink }} />

              <div className="text-xs font-bold" style={{ color: C.ink }}>{lang === "en" ? "Choose expense category:" : lang === "mr" ? "खर्चाची कॅटेगरी निवडा:" : "खर्च की कैटेगरी चुनें:"}</div>
              <div className="space-y-1.5">
                {categories.map((c) => {
                  const active = form.category === c.hi;
                  return (
                    <button key={c.key} type="button" onClick={() => setForm({ ...form, category: c.hi })}
                      className="w-full rounded-lg px-4 py-3.5 flex items-center justify-between"
                      style={{ background: active ? C.marigoldDeep : C.bg, border: `1.5px solid ${active ? C.marigoldDeep : C.line}` }}>
                      <span className="text-xs font-bold flex items-center gap-2" style={{ color: active ? "#FFFFFF" : C.ink }}>
                        <span>{c.icon}</span> {lang === "en" ? c.en : lang === "mr" ? (c.mr || c.hi) : c.hi}
                      </span>
                      <span className="w-4 h-4 rounded-full shrink-0" style={{ border: `2px solid ${active ? C.marigoldDeep : C.line}`, background: active ? C.marigoldDeep : "transparent" }} />
                    </button>
                  );
                })}
              </div>

              {addingCategory ? (
                <div className="flex gap-2">
                  <input value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} placeholder={lang === "en" ? "New category name" : lang === "mr" ? "नवीन कॅटेगरीचे नाव" : "नई कैटेगरी का नाम"}
                    className="flex-1 min-w-0 rounded-lg px-3 py-2 text-xs outline-none" style={{ border: `1px solid ${C.line}`, color: C.ink }} />
                  <button type="button" onClick={() => {
                    const name = newCategoryName.trim();
                    if (!name) return;
                    addExpenseCategory(name);
                    setForm((f) => ({ ...f, category: name }));
                    setNewCategoryName(""); setAddingCategory(false);
                  }} className="px-4 rounded-lg text-base font-bold text-white shadow-lg" style={{ background: C.metallicGreen }}>{lang === "en" ? "Add" : lang === "mr" ? "जोडा" : "जोड़ें"}</button>
                </div>
              ) : (
                <button type="button" onClick={() => setAddingCategory(true)} className="w-full rounded-lg py-3.5 text-base font-bold" style={{ border: `2px dashed ${C.marigold}`, color: C.marigoldDeep }}>
                  + {lang === "en" ? "Add Category" : lang === "mr" ? "नवीन कॅटेगरी जोडा (Add Category)" : "नयी कैटेगरी जोड़ें (Add Category)"}
                </button>
              )}

              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: C.inkSoft }}>💰 {lang === "en" ? "Amount (₹)" : lang === "mr" ? "रक्कम (₹)" : "रकम (₹)"}</label>
                <input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder={lang === "en" ? "e.g. 2500" : lang === "mr" ? "उदा: 2500" : "उदा: 2500"}
                  className="w-full rounded-lg px-3 py-2.5 text-sm outline-none" style={{ border: `1px solid ${C.line}`, color: C.ink, fontFamily: monoFont }} />
              </div>
              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: C.inkSoft }}>📝 {lang === "en" ? "Description (note)" : lang === "mr" ? "तपशील (नोंद लिहा)" : "विवरण (नोट लिखें)"}</label>
                <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={lang === "en" ? "e.g. Firebase domain & server charge" : lang === "mr" ? "उदा: फायरबेस डोमेन आणि सर्व्हर चार्ज" : "उदा: फायरबेस डोमेन और सर्वर चार्ज"}
                  className="w-full rounded-lg px-3 py-2.5 text-sm outline-none" style={{ border: `1px solid ${C.line}`, color: C.ink }} />
              </div>

              <PhotoPicker label={lang === "en" ? "Attach a bill photo" : lang === "mr" ? "बिलाचा फोटो जोडा" : "बिल की फोटो जोड़ें"} lang={lang} onSelect={(file) => setForm((f) => ({ ...f, photo: file }))}>
                <div className="w-full rounded-lg py-2.5 text-xs font-bold text-center cursor-pointer" style={{ background: form.photo ? C.success : C.bg, color: form.photo ? "#FFFFFF" : C.inkSoft, border: `1.5px dashed ${form.photo ? C.success : C.line}` }}>
                  {form.photo ? `✓ ${lang === "en" ? "Photo attached" : lang === "mr" ? "फोटो जोडला गेला" : "फोटो जोड़ी गई"}` : `📷 ${lang === "en" ? "Camera Photo / Choose Gallery" : lang === "mr" ? "कॅमेरा फोटो / गॅलरी निवडा" : "कैमरा फोटो / गैलरी चुनिए"}`}
                </div>
              </PhotoPicker>

              {saveError && <div className="text-[11px] font-semibold" style={{ color: C.safety }}>{saveError}</div>}

              <div className="flex gap-2 pt-1">
                <button onClick={() => setShowAdd(false)} className="flex-1 rounded-lg py-4 text-base font-bold" style={{ background: C.paper, border: `1.5px solid ${C.line}`, color: C.inkSoft }}>{lang === "en" ? "Cancel" : lang === "mr" ? "रद्द" : "रद्द"}</button>
                <button onClick={submit} disabled={!form.amount || Number(form.amount) <= 0 || saving} className="flex-1 rounded-lg py-4 text-base font-bold text-white flex items-center justify-center gap-1.5"
                  style={{ background: (!form.amount || Number(form.amount) <= 0 || saving) ? C.line : C.success }}>
                  <CheckCircle2 size={15} /> {saving ? (lang === "en" ? "Saving..." : lang === "mr" ? "सेव्ह होत आहे..." : "सेव हो रहा है...") : (lang === "en" ? "Save Securely" : lang === "mr" ? "सुरक्षित सेव्ह करा" : "सुरक्षित सेव करें")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminPanel({ fareRoutes, routeAverages, deleteEveryRide, deleteRideIds, toggleCustomerBlock, flowSessions, deleteCustomerFlowSessions, drivers, customers, updateDriverKyc, updateDriverVehicleSpec, bookings, tripLog, deleteAllRideHistory, deleteSelectedRides, toggleBlacklist, deleteDriver, deleteCustomer, commissionPct, setCommissionPct, minWallet, setMinWallet, returnPct, setReturnPct, marketAdjustPct, setMarketAdjustPct, agreedFareMode, setAgreedFareMode, bonusPct, setBonusPct, latestVersionCode, setLatestVersionCode, updateUrl, setUpdateUrl, fareTiers, lang, onLogout, withdrawals, approveWithdrawal, rechargeRequests, approveRecharge, rejectRecharge, vehicleTypes, addVehicleType, expenses, expenseCategories, addExpense, addExpenseCategory, adminNotifications, deleteAdminNotification, bugs, setBugStatus, addBug, routeFares, adminRouteFares, adminRouteFaresError, systemHealth, dieselPricePerLitre, setDieselPricePerLitre, fleetVehicles, fleetPrivate, setFleetKyc }) {
  const [tab, setTab] = useState("fleet");
  useBackHandler(tab !== "fleet", () => setTab("fleet"), 0); // Android Back from any Admin tab = the Live Dashboard
  // Launcher-icon number (owner 2026-11-25): pending withdrawal / recharge requests + drivers waiting for KYC approval + live bookings. Needs the native badge plugin.
  // (2026-11-25, owner: the Alerts section was removed, so unanswered alerts are no longer counted; the money requests now live in Finance, so their number sits on the Finance tab.)
  // The same three numbers are shown on the tabs themselves (owner 2026-11-25: "number needs to be inside the app too"): Finance, Drivers and Bookings.
  const badgeMoney = (withdrawals || []).filter((w) => w.status === "Pending").length + (rechargeRequests || []).filter((r) => r.status === "Pending").length;
  // Drivers waiting for Admin's approval = exactly the "Pending approval" list of the KYC box (owner 2026-12-02: the tab showed 1 but nothing was inside): a driver whose kyc field says Pending but who
  // still lacks a document is listed under INCOMPLETE (driverKycBucket), where Admin cannot approve him, so he is not counted here.
  const badgeKyc = installedDrivers(drivers || []).filter((d) => driverKycBucket(d) === "pending").length;
  const badgeBookings = (bookings || []).filter((b) => b.status && b.status !== "Completed" && b.status !== "Cancelled").length;
  const tabCounts = { finance: badgeMoney, drivers: badgeKyc, bookings: badgeBookings };
  useAppBadge(badgeTotal({ money: badgeMoney, kycIncomplete: badgeKyc, bookings: badgeBookings }));
  const [showTransporters, setShowTransporters] = useState(false); // the "All Transporters" screen beside "All Drivers" (owner 2026-11-11)
  useBackHandler(showTransporters, () => setShowTransporters(false), 10);
  // "kyc" is deliberately not in this list -- KYC review lives inside the
  // "drivers" tab now (see AdminDriverList), not its own top-level tab or
  // a separate "Pending KYC approvals" tile.
  const tabs = [["fleet", "लाइव डैशबोर्ड", MapPinned], ["bookings", "बुकिंग्स", CalendarCheck], ["drivers", "ड्राइवर", ClipboardList], ["customers", "कस्टमर", UserCircle2], ["finance", "फायनान्स", BarChart3], ["rates", RATE_TOOLS_ACTIVE ? "रेट्स व डीज़ल" : "सेव किए रूट्स", RATE_TOOLS_ACTIVE ? Fuel : ClipboardList], ["changelog", "चेंज लॉग", History], ["notify", "सूचना भेजें", Bell], ["settings", "सिस्टम सेटिंग्स", Settings2]];
  return (
    <div className="p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <LayoutDashboard size={18} color={C.marigoldDeep} />
          <h2 className="text-base font-bold" style={{ color: C.ink }}>{lang === "en" ? "Admin Control Panel" : lang === "mr" ? "अ‍ॅडमिन कंट्रोल पॅनल" : "एडमिन कंट्रोल पैनल"}</h2>
        </div>
      </div>
      {tab === "fleet" && <div className="text-base font-extrabold mb-4" style={{ color: C.ink }}>{greetingWord(lang)}, {lang === "en" ? "Admin" : lang === "mr" ? "अ‍ॅडमिन" : "एडमिन"} 👋</div>}
      <div className="flex gap-2 mb-5 overflow-x-auto no-scrollbar -mx-5 px-5 pb-1">
        {tabs.map(([k, label, Icon]) => (
          <button key={k} onClick={() => setTab(k)} className="flex items-center gap-1.5 px-4 py-3 rounded-full text-base font-black whitespace-nowrap shadow-sm"
            style={{ background: (tab === k) ? C.navy : C.marigold, color: (tab === k) ? "#fff" : "#000000", border: `1.5px solid ${(tab === k) ? C.navy : C.marigoldDeep}` }}>
            <Icon size={16} /> {lang === "en" ? (EN_LABELS[k] || label) : lang === "mr" ? (MR_LABELS[k] || label) : label}
            <CountPill n={tabCounts[k]} />
          </button>
        ))}
      </div>
      {tab === "fleet" && <AdminFleet drivers={drivers} customers={customers} bookings={bookings} tripLog={tripLog} expenses={expenses} minWallet={minWallet} lang={lang} onNavigate={setTab} onLogout={onLogout} toggleBlacklist={toggleBlacklist} updateDriverKyc={updateDriverKyc} updateDriverVehicleSpec={updateDriverVehicleSpec} vehicleTypes={vehicleTypes} addVehicleType={addVehicleType} bugs={bugs} systemHealth={systemHealth} />}
      {tab === "bookings" && <AdminBookings flowSessions={flowSessions} deleteCustomerFlowSessions={deleteCustomerFlowSessions} bookings={bookings} tripLog={tripLog} lang={lang} drivers={drivers} fleetVehicles={fleetVehicles} fleetPrivate={fleetPrivate} fareTiers={fareTiers} adminRouteFares={adminRouteFares} dieselPricePerLitre={dieselPricePerLitre} returnPct={returnPct} deleteRideIds={deleteRideIds} />}
      {tab === "drivers" && (showTransporters
        ? (<div data-transporters-screen className="p-4">
            <button onClick={() => setShowTransporters(false)} aria-label={lang === "en" ? "Back" : lang === "mr" ? "मागे" : "वापस"} className="flex items-center gap-1 mb-1 p-3 rounded-full shadow-sm" style={{ background: C.marigold, color: "#000000", border: `1.5px solid ${C.marigoldDeep}` }}>
              <ChevronLeft size={18} strokeWidth={3} />
            </button>
            <AdminFleetVehicles fleetVehicles={fleetVehicles} fleetPrivate={fleetPrivate} drivers={drivers} lang={lang} setKyc={setFleetKyc} />
          </div>)
        : <AdminDriverList drivers={drivers} toggleBlacklist={toggleBlacklist} deleteDriver={deleteDriver} updateDriverVehicleSpec={updateDriverVehicleSpec} updateDriverKyc={updateDriverKyc} lang={lang} vehicleTypes={vehicleTypes} addVehicleType={addVehicleType} minWallet={minWallet}
            topExtra={<button data-all-transporters-btn onClick={() => setShowTransporters(true)} className="text-sm font-bold px-4 py-2.5 rounded-lg flex items-center gap-1.5" style={{ background: C.bg, color: C.ink, border: `1px solid ${C.line}` }}>
              <Truck size={16} /> {lang === "en" ? "All Transporters" : lang === "mr" ? "सर्व ट्रान्सपोर्टर" : "सभी ट्रांसपोर्टर"} ({groupTransporters(fleetVehicles).length})
            </button>} />)}
      {tab === "customers" && <AdminCustomers customers={customers} bookings={bookings} lang={lang} deleteCustomer={deleteCustomer} toggleCustomerBlock={toggleCustomerBlock} />}
      {tab === "finance" && <><AdminMoneyRequests withdrawals={withdrawals} approveWithdrawal={approveWithdrawal} rechargeRequests={rechargeRequests} approveRecharge={approveRecharge} rejectRecharge={rejectRecharge} lang={lang} /><AdminFinance commissionPct={commissionPct} setCommissionPct={setCommissionPct} bonusPct={bonusPct} setBonusPct={setBonusPct} minWallet={minWallet} setMinWallet={setMinWallet} tripLog={tripLog} bookings={bookings} deleteAllRideHistory={deleteAllRideHistory} deleteSelectedRides={deleteSelectedRides} deleteEveryRide={deleteEveryRide} expenses={expenses} expenseCategories={expenseCategories} addExpense={addExpense} addExpenseCategory={addExpenseCategory} lang={lang} /></>}
      {tab === "rates" && <AdminRatesDiesel fareRoutes={fareRoutes} routeAverages={routeAverages} agreedFareMode={agreedFareMode} setAgreedFareMode={setAgreedFareMode} routeFares={routeFares} adminRouteFares={adminRouteFares} adminRouteFaresError={adminRouteFaresError} fareTiers={fareTiers} drivers={drivers} returnPct={returnPct} setReturnPct={setReturnPct} marketAdjustPct={marketAdjustPct} setMarketAdjustPct={setMarketAdjustPct} lang={lang} dieselPricePerLitre={dieselPricePerLitre} setDieselPricePerLitre={setDieselPricePerLitre} />}
      {tab === "changelog" && <AdminBugTracker bugs={bugs} setBugStatus={setBugStatus} addBug={addBug} lang={lang} />}
      {tab === "notify" && <AdminNotify drivers={drivers} customers={customers} adminNotifications={adminNotifications} deleteAdminNotification={deleteAdminNotification} lang={lang} />}
      {tab === "settings" && <AdminSettings drivers={drivers} customers={customers} bookings={bookings} latestVersionCode={latestVersionCode} setLatestVersionCode={setLatestVersionCode} updateUrl={updateUrl} setUpdateUrl={setUpdateUrl} lang={lang} />}
    </div>
  );
}
