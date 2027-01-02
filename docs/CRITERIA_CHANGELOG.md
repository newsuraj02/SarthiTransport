# Criteria change log

Every change to a rule, condition, function or config file the app depends on, newest last. Written by `npm run criteria:accept`.

## 2026-11-03 -- initial baseline: busy-driver fix, availability rules, fares, rules files, functions
- added: app:parseScheduledFor, app:minAdvanceNoticeHours, app:notificationLockHours, app:estimatedTripHours, app:isBookingRunning, app:getBookingWindow, app:driverIsOnTrip, app:findDriverLoadConflict, app:isDriverRecord, app:isDriverBroadcastEligible, app:nearbyOnlineDrivers, app:nearbyOfflineDrivers, app:padVehicleCategories, app:maxFleetVehicleCapacityKg, app:CURRENT_BID_RADIUS_KM, app:ADVANCE_BID_RADIUS_KM, app:VEHICLE_HEADROOM_KG, app:NEARBY_DRIVER_RADIUS_KM, app:NEARBY_DRIVER_STALE_MS, app:BROADCAST_LOCATION_STALE_MS, app:BROADCAST_WEIGHT_HEADROOM_KG, app:DIRECT_REQUEST_RADIUS_KM, app:DEFAULT_FARE_TIERS, app:DIESEL_BASELINE_PRICE_PER_LITRE, app:DIESEL_MILEAGE_BY_TIER_MAX_KG, app:calculateFare, app:priceOutstation, app:priceCorrectionFactor, app:findFareTier, app:vehicleForWeight, app:getAdminRouteOverride, app:findExactAdminRoute, app:getRouteScaleRatio, app:resolveFareForCapacity, app:resolveFareForTier, app:applyDieselToSavedRates, app:enforceMonotonicFares, app:findFareOutliers, app:interpolateOutlierFare, app:zoneFor, app:routeMatchRadiusKm, app:ROUTE_MATCH_RADIUS_KM, app:KM_PER_DAY, app:haltPerDayFor, app:includedDays, app:daysUsed, app:haltOf, app:buildBill, app:isReturnLoadFor, app:markReturnModePatch, app:RETURN_RULES, app:RETURN_HOURS, app:MAX_BOOKING_WEIGHT_KG, app:getWeightInputChange, app:isWeightValid, app:localDateKey, app:isFutureAdvance, app:isLikelyUninstalled, app:DRIVER_KYC_FIELDS, app:getKycMissingFromValues, app:getDriverKycMissing, app:isDriverKycComplete, app:settlePendingRingAction, fns:notificationLockHours, fns:getBookingWindow, fns:hasLoadConflict, fns:haversineKm, fns:pinAuthEmail, fns:BROADCAST_WEIGHT_HEADROOM_KG, fn:sendBulkDriverWhatsApp, fn:ringAck, fn:onDirectRequestBroadcast, fn:onBookingTaken, fn:escalateUnmatchedBookings, fn:onCustomerBookingUpdate, fn:sendAdminNotification, fn:expireOldAdminNotifications, fn:notifyForceUpdate, fn:expireOldBookingOtps, fn:verifyPickupOtp, fn:issuePickupOtp, fn:mintLocationServiceToken, fn:classifyKycPhoto, fn:sendTestRing, fn:creditDriverReferral, fn:resolveChangeLogEntry, fn:initiateMaskedCall, fn:resetPinAfterPhoneVerify, fn:checkMobileRegistered, fn:createCsvDownloadLink, fn:dailyHealthCheckMorning, fn:dailyHealthCheckNight, fn:runHealthCheckNow, fn:getAddress, fn:searchPlaces, fn:getPlace, file:firestore.rules, file:storage.rules, file:firebase.json, file:index.html, file:public/service-worker.js, file:functions/otp.js, file:functions/ringText.js, file:functions/addressLang.js, file:functions/healthAudit.js, file:functions/package.json, file:capacitor.config.ts, file:capacitor.admin.config.ts, file:android/app/src/main/AndroidManifest.xml, file:android-admin/app/src/main/AndroidManifest.xml, file:src/firebaseClient.js, file:src/firestoreStore.js

## 2026-11-03 -- ring: busy-driver rule fixed on the server (hours:0 bug) + ONE ACCEPT (no ring while the driver's app is open on Home; app heartbeat appForegroundAt)
- changed: fns:getBookingWindow, fns:hasLoadConflict, fn:onDirectRequestBroadcast

## 2026-11-03 -- criteria list widened: server ring helpers/constants (escalateOneBooking, isAppOpenNow, ring push senders, timings) and the app-open heartbeat interval are now fingerprinted
- added: app:APP_OPEN_BEAT_MS, fns:parseScheduledFor, fns:estimatedTripHours, fns:isBookingRunning, fns:BROADCAST_LOCATION_STALE_MS, fns:DIRECT_REQUEST_RADIUS_KM, fns:APP_OPEN_WINDOW_MS, fns:isAppOpenNow, fns:escalateOneBooking, fns:ESCALATION_RADII_KM, fns:ESCALATION_FIRST_NUDGE_SEC, fns:ESCALATION_LOCATION_STALE_MS, fns:WATCHER_BACKUP_DELAY_MS, fns:RING_RETRY_DELAYS_MS, fns:sendDirectRequestAlert, fns:sendDirectRequestRingAlert

## 2026-11-03 -- guard made unavoidable (pre-push hook, deploy-time verify, GitHub Actions) + FULL code inventory: every tracked file and every top-level declaration is now fingerprinted
- changed (2): file:firebase.json, file:functions/healthAudit.js
- added (905): code:.env.example, code:.firebaserc, code:.githooks/pre-push, code:.github/workflows/build-apna-native.yml, code:.github/workflows/build-capacitor-admin.yml, code:.github/workflows/build-capacitor.yml, code:.github/workflows/build-twa.yml, code:.github/workflows/verify.yml, code:.gitignore, code:CLAUDE.md, code:DEPLOYMENT.md, code:PLAY_STORE_LISTING.md, code:README.md, code:TESTING_GUIDE.md, code:android-admin/.gitignore, code:android-admin/app/.gitignore, code:android-admin/app/build.gradle, code:android-admin/app/capacitor.build.gradle, code:android-admin/app/proguard-rules.pro, code:android-admin/app/src/main/AndroidManifest.xml, code:android-admin/app/src/main/java/com/apnatransport/admin/AppUpdateBridgePlugin.java, code:android-admin/app/src/main/java/com/apnatransport/admin/FusedLocationBridgePlugin.java, code:android-admin/app/src/main/java/com/apnatransport/admin/LocationBridgePlugin.java, code:android-admin/app/src/main/java/com/apnatransport/admin/MainActivity.java, code:android-admin/app/src/main/java/com/apnatransport/admin/SettingsBridgeActivity.java, code:android-admin/app/src/main/java/com/apnatransport/admin/SettingsBridgePlugin.java, code:android-admin/app/src/main/res/drawable-land-hdpi/splash.png, code:android-admin/app/src/main/res/drawable-land-mdpi/splash.png, code:android-admin/app/src/main/res/drawable-land-xhdpi/splash.png, code:android-admin/app/src/main/res/drawable-land-xxhdpi/splash.png, code:android-admin/app/src/main/res/drawable-land-xxxhdpi/splash.png, code:android-admin/app/src/main/res/drawable-port-hdpi/splash.png, code:android-admin/app/src/main/res/drawable-port-mdpi/splash.png, code:android-admin/app/src/main/res/drawable-port-xhdpi/splash.png, code:android-admin/app/src/main/res/drawable-port-xxhdpi/splash.png, code:android-admin/app/src/main/res/drawable-port-xxxhdpi/splash.png, code:android-admin/app/src/main/res/drawable-v24/ic_launcher_foreground.xml, code:android-admin/app/src/main/res/drawable/ic_launcher_background.xml, code:android-admin/app/src/main/res/drawable/splash.png, code:android-admin/app/src/main/res/layout/activity_main.xml, ... +865 more (see git diff of scripts/criteria.lock.json)

## 2026-11-03 -- correctness checks: customer-list predicate refactor (isDriverListableForCustomer), fare engine golden grid + property tests, admin-rate/trip-money/broadcast behaviour tests, known-issues ledger carried in build.json, contracts-coverage check
- changed (9): file:functions/healthAudit.js, code:docs/SYSTEM_CONTRACTS.md, code:functions/healthAudit.js#exportsList, code:functions/index.js#other, code:functions/index.js#runDailyHealthCheck, code:scripts/verifyInvariants.mjs#imports, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking, code:vite.config.js
- added (6): code:scripts/fareEngine.mjs, code:scripts/golden/fares.json, code:scripts/knownIssues.json, code:scripts/updateGolden.mjs, code:functions/healthAudit.js#auditKnownIssues, code:src/App.jsx#isDriverListableForCustomer

## 2026-11-03 -- instant + hourly watch: auditTripAccepted trigger, hourlyHealthPulse, pushChangeFeed, Admin tile pulse/dead-man + older-build warning (__BUNDLE_COMMIT__), CLAUDE.md/contracts G4-G6
- changed (9): file:functions/healthAudit.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/healthAudit.js#exportsList, code:functions/index.js#other, code:functions/index.js#runDailyHealthCheck, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#ScanStatusTile, code:vite.config.js
- added (6): fn:auditTripAccepted, fn:hourlyHealthPulse, code:functions/healthAudit.js#otherRunningTripsOfDriver, code:functions/index.js#pushChangeFeed, code:functions/index.js#fn:auditTripAccepted, code:functions/index.js#fn:hourlyHealthPulse
## 2026-11-03 -- Handwritten note 2026-11-03: admin Round trip column, pickup/drop mic + same-city suggestions (addressLang.searchPlaces), road-distance tile, vehicle circle removed, bigger Round trip bar, admin bulk messages (KYC/off-duty/uninstalled), Change Log old entries tucked, Alerts inside Notify
- changed (15): file:functions/addressLang.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/addressLang.js#createAddressService, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminBugTracker, code:src/AdminPanel.jsx#AdminRateCalculator, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#NearbyDriverMarker, code:src/App.jsx#LocationField, code:src/App.jsx#CustomerBooking, code:src/App.jsx#BookedVehiclePanel

## 2026-11-03 -- Re-accept after merging remote: handwritten note 2026-11-03 changes (admin Round trip column, mic + same-city suggestions, road km, no vehicle circle, bigger Round trip bar, driver bulk messages, Change Log old entries, Alerts in Notify)
- changed (15): file:functions/addressLang.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/addressLang.js#createAddressService, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminBugTracker, code:src/AdminPanel.jsx#AdminRateCalculator, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#NearbyDriverMarker, code:src/App.jsx#LocationField, code:src/App.jsx#CustomerBooking, code:src/App.jsx#BookedVehiclePanel

## 2026-11-03 -- Windows deploy fix: stray root files (100m, firebase-debug.log, .firebase/) no longer enter the code inventory; firebase predeploy uses npm scripts (verify:quiet, stamp:functions); quiet verify mode
- changed (6): file:firebase.json, code:firebase.json, code:package.json, code:scripts/criteria.mjs#listFiles, code:scripts/verifyInvariants.mjs#checks, code:scripts/verifyInvariants.mjs#other

## 2026-11-03 -- Admin live map: no circle round vehicles, booked vehicle road line to pickup; Change Log entries for 3 Nov note
- changed (6): code:docs/SYSTEM_CONTRACTS.md, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#statusTruckIcon, code:src/AdminPanel.jsx#AdminLiveMap, code:src/App.jsx#BUG_TRACKER_SEED, code:src/App.jsx#useDrivingRoute
- added (1): code:src/AdminPanel.jsx#AdminTripRoad

## 2026-11-03 -- scan fix: otp-missing no longer fires for trips older than the 24 h OTP expiry (false alarm found in the Admin bug tracker); contracts G7
- changed (4): file:functions/healthAudit.js, code:docs/SYSTEM_CONTRACTS.md, code:functions/healthAudit.js#auditLiveData, code:scripts/verifyInvariants.mjs#checks

## 2026-11-03 -- 10-minute no-call timer on 'Not seeing the right vehicle?' (customer shows 'can't find a driver' unless Admin contacted them; Admin Call/Save fare stamp contactedAt; customer may read own unmatched request); contract B8
- changed (9): file:firestore.rules, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminAlerts, code:src/App.jsx#CustomerBooking, code:src/App.jsx#App
- added (2): code:src/App.jsx#UNMATCHED_NO_CALL_MS, code:src/App.jsx#unmatchedRequestStage

## 2026-11-03 -- Pickup/Drop mic always shown; visible keyboard-mic / retry hints instead of silent failure; B6 rewritten
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#LocationField
- added (1): code:src/App.jsx#speechRecognitionBroken

## 2026-11-04 -- Pickup/Drop suggestions nearest-first with km (origin + 5 areas + band ranking, replaces the <3 local rule); contract B5 rewritten
- changed (6): file:functions/addressLang.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/addressLang.js#createAddressService, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#LocationField
- added (2): code:src/App.jsx#sortPredictionsNearestFirst, code:src/App.jsx#formatSuggestionKm

## 2026-11-04 -- In-app Pickup/Drop mic: native speech plugin (@capacitor-community/speech-recognition) + src/speechInput.js engine chain + VoiceListeningSheet UI; cap sync gradle files; contract B6
- changed (9): code:CLAUDE.md, code:android/app/capacitor.build.gradle, code:android/capacitor.settings.gradle, code:docs/SYSTEM_CONTRACTS.md, code:package.json, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#LocationField, code:src/index.css
- added (2): code:src/App.jsx#VoiceListeningSheet, code:src/speechInput.js

## 2026-11-04 -- Admin Live Map: trip routes + ride detail card (additive; AdminLiveMap GPS code untouched); contract M1; held for owner go-ahead before push
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminLiveMap
- added (7): code:src/AdminPanel.jsx#TRIP_ROUTE_CACHE, code:src/AdminPanel.jsx#MAX_TRIP_ROUTES_ON_MAP, code:src/AdminPanel.jsx#tripsOnMap, code:src/AdminPanel.jsx#useTripRoute, code:src/AdminPanel.jsx#tripPhase, code:src/AdminPanel.jsx#AdminTripRouteLine, code:src/AdminPanel.jsx#AdminTripDetailCard

## 2026-11-04 -- Windows fix: the mic invariant loads src/speechInput.js through a file:// URL (a plain C:\ path breaks ESM import on Windows) and says 'run npm install' if the speech plugin is missing
- changed (2): code:scripts/verifyInvariants.mjs#imports, code:scripts/verifyInvariants.mjs#checks

## 2026-11-04 -- Microphone removed completely (button, sheet, speech engine, plugin, gradle); contract B6 now says NO microphone
- changed (9): code:CLAUDE.md, code:android/app/capacitor.build.gradle, code:android/capacitor.settings.gradle, code:docs/SYSTEM_CONTRACTS.md, code:package.json, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#LocationField, code:src/index.css
- removed (3): code:src/App.jsx#VoiceListeningSheet, code:src/App.jsx#speechRecognitionBroken, code:src/speechInput.js

## 2026-11-04 -- Customer booking: est. km + Enter Weight boxes removed; Pickup+Drop lead straight to the vehicle list (no capacity window); booking stores tapped vehicle capacity as weight + weightIsCapacity; Admin unmatched card copes with no weight; contracts A5/B1, CLAUDE.md
- changed (7): code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminAlerts, code:src/App.jsx#isDriverListableForCustomer, code:src/App.jsx#CustomerBooking, code:src/App.jsx#BookedVehiclePanel, code:src/App.jsx#App

## 2026-11-04 -- CLAUDE.md: restored the nearest-first suggestions paragraph (silently lost by my earlier mic-removal edit), added the no-weight-box paragraph, Live Map marked pushed
- changed (1): code:CLAUDE.md

## 2026-11-04 -- WHO GETS THE BELL: duty-on only (no GPS/radius/weight), picked category +2, one rule in functions/tripLock.js for both rings; customer list = duty on (km only when GPS on, else 'Location off'); padVehicleCategories + old radius constants removed; contracts A5/A6
- changed (16): app:isDriverBroadcastEligible, fns:escalateOneBooking, fn:onDirectRequestBroadcast, fn:escalateUnmatchedBookings, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:functions/index.js#fn:onDirectRequestBroadcast, code:functions/index.js#escalateOneBooking, code:functions/index.js#fn:escalateUnmatchedBookings, code:scripts/criteria.mjs#BLOCKS, code:scripts/criteria.mjs#FILES, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverListableForCustomer, code:src/App.jsx#isDriverBroadcastEligible, code:src/App.jsx#CustomerBooking
- added (12): app:ringCategoryIndexOfCapacity, app:ringCategoryIndexOfLoad, app:RING_CATEGORIES_ABOVE, app:hasFreshLocation, fns:ESCALATION_ROUNDS, file:functions/tripLock.js, code:functions/index.js#ESCALATION_ROUNDS, code:src/App.jsx#RING_CATEGORIES_ABOVE, code:src/App.jsx#ringCategoryIndexOfCapacity, code:src/App.jsx#ringCategoryIndexOfLoad, code:src/App.jsx#hasFreshLocation, code:functions/tripLock.js
- removed (18): app:padVehicleCategories, app:BROADCAST_LOCATION_STALE_MS, app:BROADCAST_WEIGHT_HEADROOM_KG, app:DIRECT_REQUEST_RADIUS_KM, fns:BROADCAST_WEIGHT_HEADROOM_KG, fns:BROADCAST_LOCATION_STALE_MS, fns:DIRECT_REQUEST_RADIUS_KM, fns:ESCALATION_RADII_KM, fns:ESCALATION_LOCATION_STALE_MS, code:functions/index.js#DIRECT_REQUEST_RADIUS_KM, code:functions/index.js#BROADCAST_WEIGHT_HEADROOM_KG, code:functions/index.js#BROADCAST_LOCATION_STALE_MS, code:functions/index.js#ESCALATION_RADII_KM, code:functions/index.js#ESCALATION_LOCATION_STALE_MS, code:src/App.jsx#DIRECT_REQUEST_RADIUS_KM, code:src/App.jsx#BROADCAST_LOCATION_STALE_MS, code:src/App.jsx#BROADCAST_WEIGHT_HEADROOM_KG, code:src/App.jsx#padVehicleCategories

## 2026-11-04 -- Customer vehicle list order: GPS-on vehicles first, then GPS-off; inside each group category then nearest (owner: online first then offline); invariant LIST ORDER
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-04 -- Customer vehicle list: must be within 30 km (Current) / 50 km (Advance) of the pickup by last known location (GPS off/stale still listed; never-located not listed); card shows last seen; GPS-on first order kept; contract A5
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverListableForCustomer, code:src/App.jsx#CustomerBooking

## 2026-11-04 -- Bell radius: the load bell now uses the same 30 km (Current) / 50 km (Advance) pickup radius as the customer vehicle list, by last known location; never-located drivers are not rung (owner 2026-11-04 'apply the same radius to the bell')
- changed (11): app:isDriverBroadcastEligible, fns:escalateOneBooking, fn:onDirectRequestBroadcast, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#fn:onDirectRequestBroadcast, code:functions/index.js#escalateOneBooking, code:functions/tripLock.js, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible

## 2026-11-04 -- Customer vehicle list shown in capacity categories 500..32000 kg (+Above 32000) with headings; display only (owner 2026-11-04)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/criteria.mjs#BLOCKS, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking
- added (8): app:CUSTOMER_LIST_CATEGORY_KG, app:customerListCategoryIndex, app:customerListCategoryLabel, app:groupByCustomerListCategory, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_KG, code:src/App.jsx#customerListCategoryIndex, code:src/App.jsx#customerListCategoryLabel, code:src/App.jsx#groupByCustomerListCategory

## 2026-11-04 -- Category booking: tap selects the whole category, rings category + 2 above using the list's 12 categories (listCategory), top fare, fastest accept wins note (owner 2026-11-04)
- changed (9): app:ringCategoryIndexOfCapacity, app:ringCategoryIndexOfLoad, file:functions/tripLock.js, code:functions/tripLock.js, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#ringCategoryIndexOfCapacity, code:src/App.jsx#ringCategoryIndexOfLoad, code:src/App.jsx#CustomerBooking, code:src/App.jsx#App

## 2026-11-04 -- Category booking docs (contracts A5/A6, CLAUDE.md): tap selects whole category; ring uses the list's 12 categories via listCategory (owner 2026-11-04)
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-11-04 -- One 'Book this category' button per category; vehicle rows info only; card selection / See all removed (owner 2026-11-04 'single button for each and every category')
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-04 -- CLAUDE.md pointer: card tap / Book this vehicle / See all vehicles replaced by the per-category button
- changed (1): code:CLAUDE.md

## 2026-11-04 -- Map N min pill restored on the nearest GPS-on listed vehicle (owner 2026-11-04)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-04 -- One fixed 'Book now' bar: select a category then press it; per-category buttons removed (owner 2026-11-04)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-04 -- Customer list = one row per category (icon, weight, vehicle name, top fare, N min); per-vehicle cards removed (owner 2026-11-04)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-04 -- Category names on the customer list rows: 3 wheeler, Tata Ace, Pickup, Pickup 8ft, Tata 407, 17ft Eicher, 20ft container, 6 wheeler, 22ft/24ft truck, 10 wheeler, 32ft container, 12/14/16 wheeler, 32t+ truck (owner 2026-11-04)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/criteria.mjs#BLOCKS, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking
- added (4): app:CUSTOMER_LIST_CATEGORY_NAMES, app:customerListCategoryName, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_NAMES, code:src/App.jsx#customerListCategoryName

## 2026-11-04 -- Vehicle illustrations (src/vehicleArt.jsx) on the category rows + large on the picked row; category names translated to hi / mr (owner 2026-11-04)
- changed (9): app:CUSTOMER_LIST_CATEGORY_NAMES, app:customerListCategoryName, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_NAMES, code:src/App.jsx#customerListCategoryName, code:src/App.jsx#CustomerBooking
- added (1): code:src/vehicleArt.jsx

## 2026-11-04 -- Mature vehicle art; body size beside the picked illustration (from VEHICLE_MODEL_SPECS); lookupVehicleModelSpec now picks the longest matching key (16 wheeler was matching 6 wheeler)
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/criteria.mjs#BLOCKS, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#lookupVehicleModelSpec, code:src/App.jsx#CustomerBooking
- added (24): app:CUSTOMER_LIST_CATEGORY_DIM_MODELS, app:CUSTOMER_LIST_3_WHEELER_DIMS, app:CUSTOMER_LIST_DIM_LABELS, app:formatDimFeet, app:customerListCategoryDims, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_DIM_MODELS, code:src/App.jsx#CUSTOMER_LIST_3_WHEELER_DIMS, code:src/App.jsx#CUSTOMER_LIST_DIM_LABELS, code:src/App.jsx#formatDimFeet, code:src/App.jsx#customerListCategoryDims, code:src/vehicleArt.jsx#imports, code:src/vehicleArt.jsx#VEHICLE_ART_SPECS, code:src/vehicleArt.jsx#INK, code:src/vehicleArt.jsx#GLASS_TOP, code:src/vehicleArt.jsx#GLASS_BOT, code:src/vehicleArt.jsx#OUTLINE, code:src/vehicleArt.jsx#GROUND, code:src/vehicleArt.jsx#WHEEL_R, code:src/vehicleArt.jsx#WHEEL_Y, code:src/vehicleArt.jsx#FLOOR, code:src/vehicleArt.jsx#CAB_BOTTOM, code:src/vehicleArt.jsx#DEPTH, code:src/vehicleArt.jsx#RISE, code:src/vehicleArt.jsx#CategoryVehicleArt
- removed (1): code:src/vehicleArt.jsx

## 2026-11-04 -- Bold row icons; 16-wheeler capacity repair callable + Admin Settings card + vehicleSpecRepair.js (owner 2026-11-04 'fix this too')
- changed (10): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:scripts/criteria.mjs#FILES, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminSettings, code:src/App.jsx#CustomerBooking, code:src/vehicleArt.jsx#CategoryVehicleArt
- added (5): fn:repairSixteenWheelerCapacity, file:functions/vehicleSpecRepair.js, code:functions/index.js#fn:repairSixteenWheelerCapacity, code:src/firebaseClient.js#repairSixteenWheelerCapacity, code:functions/vehicleSpecRepair.js

## 2026-11-04 -- Row vehicle icon thickness matched to the picked icon (strokes 1.7x, no extra tyre / chassis bulk) (owner 2026-11-04)
- changed (2): code:CLAUDE.md, code:src/vehicleArt.jsx#CategoryVehicleArt

## 2026-11-04 -- Picked row shows the vehicle once: small icon hidden while the big picture is shown (owner 2026-11-04)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-04 -- More realistic vehicle art: far-side tyres, twin rear tyres, tread, mudguard lip, mud flaps, fuel tank, reflective tape (owner 2026-11-04 'tyre seems odd, only 2 tyres')
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/vehicleArt.jsx#CategoryVehicleArt

## 2026-11-04 -- Realistic Indian 3 wheeler drawing (ThreeWheelerArt) in the same style as the rest of the set (owner 2026-11-04)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/vehicleArt.jsx#VEHICLE_ART_SPECS, code:src/vehicleArt.jsx#CategoryVehicleArt
- added (1): code:src/vehicleArt.jsx#ThreeWheelerArt

## 2026-11-04 -- 3 wheeler redrawn with real proportions and details: tall narrow cab, rounded nose + headlamp, mudguard, engine bay, exhaust, leaf spring, low cargo deck (owner 2026-11-04 'more realistic')
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:src/vehicleArt.jsx#ThreeWheelerArt

## 2026-11-04 -- Added the 3500 kg (14ft Eicher) and 25000 kg (12/14 wheeler) categories (16000 already existed): 14 limits + above, 15 names/drawings/size models, 32000 = 16 wheeler; ring table + app mirror; bookings store listCategoryKg and old-style listCategory indices are translated through the previous table (owner 2026-11-04)
- changed (16): app:ringCategoryIndexOfLoad, app:CUSTOMER_LIST_CATEGORY_KG, app:CUSTOMER_LIST_CATEGORY_NAMES, app:CUSTOMER_LIST_CATEGORY_DIM_MODELS, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#ringCategoryIndexOfLoad, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_KG, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_NAMES, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_DIM_MODELS, code:src/App.jsx#CustomerBooking, code:src/App.jsx#App, code:src/vehicleArt.jsx#VEHICLE_ART_SPECS
- added (2): code:src/App.jsx#LEGACY_CUSTOMER_LIST_CATEGORY_KG, code:src/App.jsx#customerListCategoryLimitKg

## 2026-11-04 -- Est. km at the left and Change pickup / drop at the right of one row above the list; blue note box removed (owner 2026-11-04)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-04 -- Owner 2026-11-04: bigger 'Distance: N km' label; REMOVED 'Not seeing the right vehicle? Click here' and everything tied to it (customer button + 10-min timer, unmatchedVehicleRequests rules/collection use, Admin dashboard box + Alerts Unmatched load cards, scan unmatched-waiting check, blink CSS)
- changed (16): file:firestore.rules, file:functions/healthAudit.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/healthAudit.js#auditLiveData, code:functions/index.js#loadLiveData, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminAlerts, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#CustomerBooking, code:src/App.jsx#CustomerApp, code:src/App.jsx#App, code:src/index.css
- removed (2): code:src/App.jsx#UNMATCHED_NO_CALL_MS, code:src/App.jsx#unmatchedRequestStage

## 2026-11-04 -- Owner 2026-11-04 (screenshot): customer category rows redesigned in two lines so the kg chip is never cut off (small icon + name + weight chip; N min away + bigger fare underneath)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-04 -- Owner 2026-11-04: bar renamed 'Book Round trip' and kept visible at all times (z-45, suggestion lists capped above it); MAJOR BUG fix: vehicle list / Drop box no longer appear while Pickup/Drop text is still being typed (typingField)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#LocationField, code:src/App.jsx#CustomerBooking

## 2026-11-04 -- Owner 2026-11-04: Book Round trip bar only on the main screen (gone once cursor is in Pickup, in Advance, once ticked); Book now bar only with the vehicle list and not while a box has the cursor
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-04 -- Owner 2026-11-04: Book Round trip bar also on the Advance Booking main screen (same rule as Current)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-05 -- Owner 2026-11-04: Advance Booking is date-only -- Kal / Parso / Day after Parso buttons (hi/mr) replace the date-and-time box; saved at fixed 08:00; availability window unchanged
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking
- added (3): code:src/App.jsx#ADVANCE_DAY_OFFSETS, code:src/App.jsx#ADVANCE_DEFAULT_TIME, code:src/App.jsx#advanceDayLabel

## 2026-11-05 -- Owner 2026-11-04: Advance day buttons use English equivalents (Tomorrow / Day after tomorrow / In 3 days) in English
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#advanceDayLabel

## 2026-11-05 -- Owner 2026-11-04: Pickup/Drop suggestions replicate Google Maps -- one soft-biased Autocomplete call, Google's own order, no hard boxes, no nearest-first re-sort
- changed (6): file:functions/addressLang.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/addressLang.js#createAddressService, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#LocationField
- removed (1): code:src/App.jsx#sortPredictionsNearestFirst

## 2026-11-05 -- Owner 2026-11-04: map pinned (sticky 30vh) once Pickup+Drop are chosen; Advance day buttons pinned under it so they stay visible over the vehicle list
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-05 -- Owner 2026-11-04 (correcting my misreading, which pinned the map): map HIDDEN over the vehicle list (Current) and date step + list (Advance); Advance day buttons disappear once picked, with a date summary + Change
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-05 -- Owner 2026-11-04: selected category moves to the top as a bigger Selected card; recent-trip + trip cards show Pickup/Drop partitioned with a route rail; larger gradient Book now bar
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerBooking

## 2026-11-05 -- Owner 2026-11-04: recent-trip cards show locations only (no Pickup/Drop words, no chevron, lighter font); no route card from the vehicle list onwards, only the small Change pickup / drop row
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerBooking

## 2026-11-05 -- Owner 2026-11-04: recent-trip cards show the FULL address (no line clamp) in a compact size so three fit in the frame
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-05 -- Owner 2026-11-04: booking-screen map frames a 500 m radius by default (was 1.5 km)
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#NEARBY_MAP_DEFAULT_RADIUS_KM

## 2026-11-05 -- Owner 2026-11-04: Book now is no longer a fixed bar -- it is an inline button directly below the selected category card, other categories follow
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-05 -- Owner 2026-11-04: customer booking UI/UX declared FROZEN (CLAUDE.md section + contracts note + invariant); no code change
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks

## 2026-11-05 -- Owner 2026-11-05: Admin Rate Calculator gets a By km / By ton toggle (tons + rate per ton, route rate = per ton x tons); saved as rateBasis/tons/perTon; customer/driver fares unchanged
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminSavedRoutes, code:src/AdminPanel.jsx#AdminRateCalculator
- added (3): code:src/AdminPanel.jsx#suggestPerTonRate, code:src/AdminPanel.jsx#tonRouteTotal, code:src/AdminPanel.jsx#clampTonsToCapacity

## 2026-11-05 -- Admin Rate Calculator: Market rate change (settings/main.marketAdjustPct) scales formula fares in calculateFare; calculator card + props; invariant + engine export
- changed (12): app:calculateFare, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/fareEngine.mjs, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminRatesDiesel, code:src/AdminPanel.jsx#AdminRouteFares, code:src/AdminPanel.jsx#AdminRateCalculator, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#calculateFare, code:src/App.jsx#App
- added (7): code:src/App.jsx#MARKET_ADJUST_MIN_PCT, code:src/App.jsx#MARKET_ADJUST_MAX_PCT, code:src/App.jsx#MARKET_ADJUST_STEP_PCT, code:src/App.jsx#clampMarketAdjustPct, code:src/App.jsx#currentMarketAdjustPct, code:src/App.jsx#applyMarketAdjustPct, code:src/App.jsx#marketAdjustFactor

## 2026-11-05 -- Market rate change: saved Admin route (and its toll/floor) never scaled in the calculator
- changed (2): code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminRateCalculator

## 2026-11-05 -- Scan alerts settle for real: close-stuck-trips remedy, Resolve re-runs the scan, auto-close, one change entry per day, docs-only drift note, source markers pinned
- changed (13): fn:resolveChangeLogEntry, file:functions/healthAudit.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/healthAudit.js#auditLiveData, code:functions/healthAudit.js#auditDeployment, code:functions/healthAudit.js#exportsList, code:functions/index.js#other, code:functions/index.js#RESOLVE_ACTIONS, code:functions/index.js#fn:resolveChangeLogEntry, code:functions/index.js#checkSourceMarkers, code:functions/index.js#runDailyHealthCheck, code:scripts/verifyInvariants.mjs#checks
- added (4): code:functions/healthAudit.js#findStuckTrips, code:functions/healthAudit.js#HOSTING_CRITERIA, code:functions/healthAudit.js#hostingCodeMatches, code:functions/index.js#closeStuckTrips

## 2026-11-05 -- ONE FARE EVERYWHERE: calculator + customer list + booking read buildRouteFareTable; category fare = top tier; calculator no longer has its own formula
- changed (9): app:customerListCategoryName, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/fareEngine.mjs, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminRateCalculator, code:src/App.jsx#customerListCategoryName, code:src/App.jsx#CustomerBooking
- added (4): code:src/App.jsx#buildRouteFareTable, code:src/App.jsx#categoryRouteFare, code:src/App.jsx#categoryTierBounds, code:src/App.jsx#customerCategoriesForTier

## 2026-11-05 -- ONE FARE + ONE DISTANCE everywhere: syncRouteDistance + formatTripKm used by customer/Admin/driver; Return Load no longer changes the fare
- changed (14): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminTripDetailCard, code:src/AdminPanel.jsx#AdminSavedRoutes, code:src/AdminPanel.jsx#AdminRateCalculator, code:src/App.jsx#CustomerBooking, code:src/App.jsx#BookedVehiclePanel, code:src/App.jsx#ActiveRide, code:src/App.jsx#CustomerHistory, code:src/App.jsx#DriverHome, code:src/App.jsx#SetFareForm, code:src/App.jsx#App
- added (3): code:src/App.jsx#syncRouteDistance, code:src/App.jsx#tripKmRounded, code:src/App.jsx#formatTripKm

## 2026-11-05 -- Fare + distance shown in every booking list row (Advance lists, Admin lists, history) via fareKmText
- changed (9): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminBookings, code:src/App.jsx#CustomerHistory, code:src/App.jsx#CustomerApp, code:src/App.jsx#DriverHistory, code:src/App.jsx#DriverApp
- added (1): code:src/App.jsx#fareKmText

## 2026-11-05 -- Ride History card: separator between fare and distance
- changed (2): code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerHistory

## 2026-11-05 -- ONE WEIGHT CATEGORY SYSTEM: category + kg labels everywhere (bookingCategoryText / vehicleCategoryText / formatKgLabel), booking weight = category limit
- changed (14): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminTripDetailCard, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminRateCalculator, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminCustomers, code:src/App.jsx#CustomerBooking, code:src/App.jsx#formatKgLabel, code:src/App.jsx#BookedVehiclePanel, code:src/App.jsx#ActiveRide, code:src/App.jsx#DriverHome
- added (3): code:src/App.jsx#vehicleCategoryText, code:src/App.jsx#bookingCategoryIndex, code:src/App.jsx#bookingCategoryText

## 2026-11-05 -- Admin calculator vehicle picker = the customer's 15 weight categories (categoryTopTier); category helpers exported
- changed (8): app:customerListCategoryLabel, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/fareEngine.mjs, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminRateCalculator, code:src/App.jsx#customerListCategoryLabel
- added (2): code:src/App.jsx#categoryTopTier, code:src/App.jsx#customerListCategoryCount

## 2026-11-05 -- Renamed customer vehicle category 32ft container -> 20 ton container (en; hi/mr: 20 टन कंटेनर); weight limit 20000 kg unchanged
- changed (8): app:CUSTOMER_LIST_CATEGORY_NAMES, app:CUSTOMER_LIST_CATEGORY_DIM_MODELS, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_NAMES, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_DIM_MODELS, code:src/vehicleArt.jsx#VEHICLE_ART_SPECS

## 2026-11-05 -- Froze fare, distance and vehicle categories (docs/guard only, no code change)
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks

## 2026-11-05 -- Owner 2026-11-05: removed the +2 vehicle-category rule from the ring/list eligibility; RING_CATEGORIES_ABOVE 2 -> 0 (functions/tripLock.js + src/App.jsx mirror): only the category the customer picked is rung
- changed (10): app:RING_CATEGORIES_ABOVE, fns:escalateOneBooking, fn:onDirectRequestBroadcast, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#RING_CATEGORIES_ABOVE, code:src/App.jsx#CustomerBooking

## 2026-11-05 -- Owner 2026-11-05: Meta (Facebook) SDK for app-install ads -- facebook-core dependency, com.facebook.sdk meta-data in the manifest, placeholder App ID / client token in strings.xml (no frozen GPS/ring code touched)
- changed (6): file:android/app/src/main/AndroidManifest.xml, code:CLAUDE.md, code:android/app/build.gradle, code:android/app/src/main/AndroidManifest.xml, code:android/app/src/main/res/values/strings.xml, code:docs/SYSTEM_CONTRACTS.md

## 2026-11-06 -- Owner 2026-11-05: Meta follow-ups -- privacy.html Meta SDK disclosure (EN+HI), terms.html + delete-data.html copied into public/, 1024 icon in meta-pages (static web files only)
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:public/privacy.html
- added (4): code:meta-pages/delete-data.html, code:meta-pages/terms.html, code:public/delete-data.html, code:public/terms.html

## 2026-11-06 -- Owner 2026-11-05 (notification range): first ring = picked category only; escalation rounds ring the picked category up to its limit + 5000 kg (RING_EXTRA_RANGE_KG replaces RING_CATEGORIES_ABOVE; tripLock.js + app mirror; escalateOneBooking passes extended)
- changed (8): app:isDriverBroadcastEligible, fns:escalateOneBooking, file:functions/tripLock.js, code:functions/index.js#escalateOneBooking, code:functions/tripLock.js, code:scripts/criteria.mjs#BLOCKS, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible
- added (7): app:RING_EXTRA_RANGE_KG, app:ringCategoryLimitKg, app:ringCategoryInRange, code:meta-pages/app-icon-1024.png, code:src/App.jsx#RING_EXTRA_RANGE_KG, code:src/App.jsx#ringCategoryLimitKg, code:src/App.jsx#ringCategoryInRange
- removed (2): app:RING_CATEGORIES_ABOVE, code:src/App.jsx#RING_CATEGORIES_ABOVE

## 2026-11-06 -- docs only: ring range wording
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-11-07 -- Owner 2026-11-07: ad-only landing pages public/customer.html + public/driver.html (noindex, unlinked, copied unchanged otherwise)
- added (2): code:public/customer.html, code:public/driver.html

## 2026-11-07 -- Owner 2026-11-07: removed the orange AREAS chips under Pickup/Drop (AREAS + suggestAreas deleted, no suggestions prop on the two LocationFields)
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking
- removed (2): code:src/App.jsx#AREAS, code:src/App.jsx#suggestAreas

## 2026-11-07 -- Owner 2026-11-07: Set Fare synced with the Admin Rate Calculator (shared By km/By ton + 1-3 km fixed rate helpers); deploy 'dirty' stamp counts only really-deployed files (scripts/dirtyState.mjs)
- changed (12): file:functions/healthAudit.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/healthAudit.js#auditDeployment, code:scripts/verifyInvariants.mjs#checks, code:scripts/writeFunctionsStamp.mjs, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminRateCalculator, code:src/App.jsx#SetFareForm, code:src/App.jsx#DriverApp, code:src/App.jsx#App, code:vite.config.js
- added (5): code:src/App.jsx#suggestPerTonRate, code:src/App.jsx#tonRouteTotal, code:src/App.jsx#clampTonsToCapacity, code:src/App.jsx#routeFixedRate, code:scripts/dirtyState.mjs
- removed (3): code:src/AdminPanel.jsx#suggestPerTonRate, code:src/AdminPanel.jsx#tonRouteTotal, code:src/AdminPanel.jsx#clampTonsToCapacity

## 2026-11-08 -- Owner 2026-11-08: fleet owners -- evaluateNewLoadDriver fleet branch, loadFleetContext in both rings, fleet-aware app mirrors (isDriverRecord, findBookingDriver, isDriverListableForCustomer, isDriverBroadcastEligible, getDriverKycMissing), dispatchFleetTrip + fleetTripAction, fleetVehicles rules, privacy/terms text
- changed (36): app:findDriverLoadConflict, app:isDriverRecord, app:isDriverBroadcastEligible, app:getDriverKycMissing, fns:escalateOneBooking, fn:onDirectRequestBroadcast, file:firestore.rules, file:functions/tripLock.js, file:src/firebaseClient.js, file:src/firestoreStore.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/index.js#other, code:functions/index.js#fn:onDirectRequestBroadcast, code:functions/index.js#escalateOneBooking, code:meta-pages/terms.html, code:public/privacy.html, code:public/terms.html, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#isDriverListableForCustomer, code:src/App.jsx#findDriverLoadConflict, code:src/App.jsx#isDriverBroadcastEligible, code:src/App.jsx#getDriverKycMissing, code:src/App.jsx#kycFieldLabel, code:src/App.jsx#DriverOnboarding, code:src/App.jsx#isDriverRecord, code:src/App.jsx#findBookingDriver, code:src/App.jsx#BookedVehiclePanel, code:src/App.jsx#DriverHome, code:src/App.jsx#DriverApp, code:src/App.jsx#App, code:src/firestoreStore.js#imports
- added (40): fn:dispatchFleetTrip, fn:fleetTripAction, code:functions/index.js#loadFleetContext, code:functions/index.js#FLEET_TRIP_PAGE, code:functions/index.js#fleetLinkFor, code:functions/index.js#fn:dispatchFleetTrip, code:functions/index.js#fn:fleetTripAction, code:functions/tripLock.js#RING_CATEGORY_MAX_KG, code:functions/tripLock.js#LEGACY_RING_CATEGORY_MAX_KG, code:functions/tripLock.js#RING_EXTRA_RANGE_KG, code:functions/tripLock.js#RING_RADIUS_KM, code:functions/tripLock.js#categoryIndexOfCapacity, code:functions/tripLock.js#loadCategoryIndex, code:functions/tripLock.js#categoryLimitKg, code:functions/tripLock.js#categoryInRingRange, code:functions/tripLock.js#evaluateFleetOwnerVehicles, code:functions/tripLock.js#evaluateNewLoadDriver, code:functions/tripLock.js#exportsList, code:src/App.jsx#FleetSetup, code:src/App.jsx#FleetAssignSheet, code:src/App.jsx#FleetDispatchSheet, code:src/App.jsx#fleetPseudoDrivers, code:src/App.jsx#allFleetPseudoDrivers, code:src/firebaseClient.js#dispatchFleetTrip, code:src/firestoreStore.js#subscribeWhere, code:functions/fleetDispatch.js, code:public/trip.html, code:src/FleetOwner.jsx#imports, code:src/FleetOwner.jsx#T, code:src/FleetOwner.jsx#digits, code:src/FleetOwner.jsx#newVehicleId, code:src/FleetOwner.jsx#PhotoPick, code:src/FleetOwner.jsx#field, code:src/FleetOwner.jsx#fieldStyle, code:src/FleetOwner.jsx#FleetVehicleForm, code:src/FleetOwner.jsx#FleetSetup, code:src/FleetOwner.jsx#FleetAssignSheet, code:src/FleetOwner.jsx#FleetDispatchSheet, code:src/FleetOwner.jsx#AdminFleetVehicles, code:src/fleetDispatch.js
- removed (1): code:functions/tripLock.js

## 2026-11-08 -- Owner 2026-11-08: sync fleet fields across Driver/Customer/Admin screens (admin trip card + driver lists, customer share text, fleet chip on ride banner)
- changed (5): code:src/AdminPanel.jsx#AdminTripDetailCard, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/App.jsx#RideTypeBanner, code:src/App.jsx#ActiveRide
- added (1): code:src/AdminPanel.jsx#driverPlateText

## 2026-11-08 -- Owner 2026-11-08: invariant pinning fleet fields in all three roles
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-08 -- Owner 2026-11-08: fleet bookings recognised by owner mobile in cancel/complete/referral (bookingIsMine); fleet vehicle shown in invoice, advance list and Admin lists
- changed (10): code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminCallLogs, code:src/AdminPanel.jsx#AdminCustomers, code:src/AdminPanel.jsx#AdminFinance, code:src/App.jsx#CustomerTripSummary, code:src/App.jsx#CustomerApp, code:src/App.jsx#DriverTripSummary, code:src/App.jsx#App
- added (1): code:src/AdminPanel.jsx#fleetTag

## 2026-11-08 -- Owner 2026-11-08: invariant text updated for fleetTag / fleet return-mode guard
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-08 -- Owner 2026-11-08: criteria inventory ignores stray *.log / .firebase files (functions/firebase-debug.log blocked a deploy)
- changed (3): code:.gitignore, code:scripts/criteria.mjs#listFiles, code:scripts/verifyInvariants.mjs#checks

## 2026-11-08 -- Owner 2026-11-08: removed a stray extra brace after the Admin Drivers tab line (printed a literal } and an esbuild error)
- changed (2): code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminPanel

## 2026-11-08 -- Owner 2026-11-08: one device per driver (activeSessionId claim + sign-out of the other device)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#DriverOnboarding, code:src/App.jsx#App
- added (2): code:src/App.jsx#shouldLogOutDriverSession, code:src/App.jsx#newDriverSessionId

## 2026-11-08 -- Owner 2026-11-08: removed the KYC Settings link from the driver home; WhatsApp Support stays centred at the bottom
- changed (4): code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#DriverHome, code:src/App.jsx#DriverApp

## 2026-11-08 -- CLAUDE.md note for the removed KYC Settings link
- changed (1): code:CLAUDE.md

## 2026-11-08 -- Owner 2026-11-08: removed the Admin Call Logs tab, screen and subscription
- changed (7): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#EN_LABELS, code:src/App.jsx#MR_LABELS, code:src/App.jsx#App
- removed (1): code:src/AdminPanel.jsx#AdminCallLogs

## 2026-11-08 -- Owner 2026-11-08: bulk WhatsApp reads MSG91's reply honestly and shows the real failure reason (judgeMsg91Response, reason/detail, UI line)
- changed (9): fn:sendBulkDriverWhatsApp, file:src/firebaseClient.js, code:CLAUDE.md, code:functions/index.js#other, code:functions/index.js#fn:sendBulkDriverWhatsApp, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/firebaseClient.js#sendBulkDriverWhatsApp
- added (2): code:src/AdminPanel.jsx#whatsappFailDetail, code:functions/bulkWhatsApp.js

## 2026-11-08 -- Owner 2026-11-08: Admin driver list rows now match the customer list rows (details, tags, edit, block, delete inside the arrow; one row open at a time)
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminDriverList

## 2026-11-08 -- Owner 2026-11-08: thicker (2px) border on every Admin customer and driver row
- changed (4): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminCustomers

## 2026-11-09 -- Owner 2026-11-09: Add new vehicle -> owner conversion (convertDriverToFleetOwner, profile button, openForm) + names letters-only / numbers digits-only (inputRules)
- changed (20): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#DriverOnboarding, code:src/App.jsx#DriverKycPortalNameEdit, code:src/App.jsx#CustomerProfileEdit, code:src/App.jsx#TripExtras, code:src/App.jsx#DriverOtpEntry, code:src/App.jsx#DriverKyc, code:src/App.jsx#DriverProfileEdit, code:src/App.jsx#DriverApp, code:src/App.jsx#App, code:src/FleetOwner.jsx#imports, code:src/FleetOwner.jsx#digits, code:src/FleetOwner.jsx#FleetVehicleForm, code:src/FleetOwner.jsx#FleetSetup
- added (5): fn:convertDriverToFleetOwner, code:functions/index.js#fn:convertDriverToFleetOwner, code:src/firebaseClient.js#convertToFleetOwner, code:functions/fleetConvert.js, code:src/inputRules.js

## 2026-11-09 -- Owner 2026-11-09: fleet add-vehicle form uses the 15-category dropdown (customerListCategoryOptions); fleet lists show category text
- changed (7): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/FleetOwner.jsx#imports, code:src/FleetOwner.jsx#FleetVehicleForm, code:src/FleetOwner.jsx#FleetSetup, code:src/FleetOwner.jsx#FleetAssignSheet, code:src/FleetOwner.jsx#AdminFleetVehicles
- added (1): code:src/App.jsx#customerListCategoryOptions

## 2026-11-09 -- Owner 2026-11-09: full-app dead-code audit -- removed unused components (TimeSlotModal, PickupPage, PickupPill, StepSummary, StepNextButton, RecentPlacesList, TripExtras, VehicleCategoryIcon), unused weight-input helpers and other unreferenced functions/constants from src/App.jsx; no behaviour changed
- changed (6): code:scripts/criteria.mjs#BLOCKS, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerBooking, code:src/App.jsx#ActiveRide, code:src/App.jsx#App
- removed (31): app:maxFleetVehicleCapacityKg, app:vehicleForWeight, app:getWeightInputChange, app:isWeightValid, code:scripts/verifyInvariants.mjs#loadWeightFns, code:scripts/verifyInvariants.mjs#typeInto, code:scripts/verifyInvariants.mjs#toKg, code:src/App.jsx#TIME_PERIODS, code:src/App.jsx#periodLabel, code:src/App.jsx#formatSlotShort, code:src/App.jsx#formatTimeSlot, code:src/App.jsx#TimeSlotModal, code:src/App.jsx#vehicleForWeight, code:src/App.jsx#addExtra, code:src/App.jsx#respondExtra, code:src/App.jsx#isLongHaulSmallLoad, code:src/App.jsx#trialDaysLeft, code:src/App.jsx#VehicleCategoryIcon, code:src/App.jsx#maxFleetVehicleCapacityKg, code:src/App.jsx#MAX_BOOKING_WEIGHT_TON, code:src/App.jsx#KG_WEIGHT_RE, code:src/App.jsx#TON_WEIGHT_RE, code:src/App.jsx#getWeightInputChange, code:src/App.jsx#isWeightValid, code:src/App.jsx#weightUnitLabel, code:src/App.jsx#StepSummary, code:src/App.jsx#StepNextButton, code:src/App.jsx#RecentPlacesList, code:src/App.jsx#PickupPill, code:src/App.jsx#PickupPage, code:src/App.jsx#TripExtras

## 2026-11-09 -- Owner 2026-11-09: dead-code audit follow-up -- SYSTEM_CONTRACTS B3 wording (TimeSlotModal deleted)
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-11-09 -- Owner bug report 2026-11-09: customer screen crash 'reading lat' -- CustomerBooking list km no longer reads a null lastKnownLocation (fleet vehicles have none)
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking
- added (1): code:src/App.jsx#NO_LOCATION_KM

## 2026-11-09 -- Owner 2026-11-09: dead-code audit part 2 -- removed unused materials rule from firestore.rules and the unused drivers prop of AdminAlerts
- changed (6): file:firestore.rules, code:CLAUDE.md, code:firestore.rules, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminAlerts, code:src/AdminPanel.jsx#AdminPanel

## 2026-11-10 -- Owner 2026-11-10: added read-only scripts/auditDriverCapacities.js (lists drivers whose entered capacity looks wrong); no app behaviour changed
- added (1): code:scripts/auditDriverCapacities.js

## 2026-11-10 -- Owner 2026-11-10: auditDriverCapacities.js gets an --all option (one line per driver with the weight entered); read-only script, no app behaviour changed
- changed (1): code:scripts/auditDriverCapacities.js

## 2026-11-10 -- Owner 2026-11-10: KYC vehicle model picker from Apna_Transport_Vehicle_Weights.xlsx (no weight box), 4 customer-list category names made generic (no company/model words), Admin weight-category dropdown, capacity fix/audit scripts
- changed (14): app:CUSTOMER_LIST_CATEGORY_NAMES, app:DRIVER_KYC_FIELDS, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/App.jsx#imports, code:src/App.jsx#DRIVER_KYC_FIELDS, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_NAMES, code:src/App.jsx#runDriverSignupFinalize, code:src/App.jsx#DriverOnboarding, code:src/App.jsx#DriverKyc
- added (3): code:scripts/fixDriverCapacities.js, code:src/VehicleModelPicker.jsx, code:src/vehicleModels.js

## 2026-11-10 -- Owner 2026-11-10: Admin dashboard Installs vs Uninstalls card replaced by the four-way installs + KYC split (partitionDriversByInstallAndKyc)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet
- added (4): code:src/App.jsx#SANE_CAPACITY_MIN_KG, code:src/App.jsx#driverKycDetailsProblem, code:src/App.jsx#kycProblemText, code:src/App.jsx#partitionDriversByInstallAndKyc

## 2026-11-10 -- Deploy guard ignores .txt / .csv output files in scripts/ (the capacity audit's drivers.txt blocked a deploy); gitignore scripts/*.txt and *.csv
- changed (2): code:.gitignore, code:scripts/criteria.mjs#listFiles

## 2026-11-10 -- Stray-file invariant covers .txt/.csv output (drivers.txt incident)
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-10 -- Owner 2026-11-10: Admin dashboard Customers tile (how many customers installed the app)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminFleet

## 2026-11-10 -- One vehicle picker everywhere: Admin driver edit forms + fleet add-vehicle form use VehicleModelPicker (owner 2026-11-10)
- changed (13): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#DriverKyc, code:src/FleetOwner.jsx#imports, code:src/FleetOwner.jsx#FleetVehicleForm, code:src/VehicleModelPicker.jsx, code:src/vehicleModels.js
- added (5): code:src/AdminPanel.jsx#adminVehicleDraft, code:src/AdminPanel.jsx#adminPickedVehicle, code:src/AdminPanel.jsx#adminVehiclePatch, code:src/AdminPanel.jsx#AdminVehiclePick, code:src/App.jsx#vehicleTypeKeyForName

## 2026-11-10 -- Vehicle picker: models listed under the company with weight chips instead of a second dropdown (owner 2026-11-10)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/VehicleModelPicker.jsx

## 2026-11-10 -- Vehicle picker: removed the 'My model is not listed' option (owner 2026-11-10)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/VehicleModelPicker.jsx

## 2026-11-10 -- Weight category limits from the registered-vehicle sheet: 750->700, 3500->4000, 9000->10000; 701-750 kg counts as 700; fares unchanged via CATEGORY_FARE_LIMIT_KG (owner 2026-11-10, explicit change to the frozen category table)
- changed (15): app:CUSTOMER_LIST_CATEGORY_KG, app:customerListCategoryIndex, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#RING_CATEGORY_MAX_KG, code:functions/tripLock.js#categoryIndexOfCapacity, code:scripts/auditDriverCapacities.js, code:scripts/criteria.mjs#BLOCKS, code:scripts/fareEngine.mjs, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#categoryTierBounds, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_KG, code:src/App.jsx#customerListCategoryIndex, code:src/vehicleModels.js
- added (2): app:CATEGORY_FARE_LIMIT_KG, code:src/App.jsx#CATEGORY_FARE_LIMIT_KG

## 2026-11-10 -- Weight categories round 2: add 1000 + 2000, merge 5000 into 4000 and 12000/16000 into 10000 (member-max table), fares of existing categories unchanged (owner 2026-11-10, explicit change to the frozen category table)
- changed (21): app:CUSTOMER_LIST_CATEGORY_KG, app:CATEGORY_FARE_LIMIT_KG, app:CUSTOMER_LIST_CATEGORY_NAMES, app:CUSTOMER_LIST_CATEGORY_DIM_MODELS, app:customerListCategoryIndex, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#RING_CATEGORY_MAX_KG, code:functions/tripLock.js#categoryIndexOfCapacity, code:functions/tripLock.js#exportsList, code:scripts/criteria.mjs#BLOCKS, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_KG, code:src/App.jsx#CATEGORY_FARE_LIMIT_KG, code:src/App.jsx#customerListCategoryIndex, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_NAMES, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_DIM_MODELS, code:src/App.jsx#customerListCategoryOptions, code:src/vehicleArt.jsx#VEHICLE_ART_SPECS, code:src/vehicleModels.js
- added (3): app:CATEGORY_MEMBER_MAX_KG, code:functions/tripLock.js#RING_CATEGORY_MEMBER_MAX_KG, code:src/App.jsx#CATEGORY_MEMBER_MAX_KG

## 2026-11-10 -- Vehicle picker: first dropdown placeholder reads 'Select vehicle' (owner 2026-11-10)
- changed (1): code:src/VehicleModelPicker.jsx

## 2026-11-10 -- Drivers' Set Fare + Return Load use the category tier; Saved Routes show the category (owner 2026-11-10)
- changed (7): app:markReturnModePatch, code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminRouteFares, code:src/AdminPanel.jsx#AdminSavedRoutes, code:src/App.jsx#markReturnModePatch, code:src/App.jsx#SetFareForm
- added (1): code:src/AdminPanel.jsx#savedRateCategoryText

## 2026-11-10 -- Fare synced to the new categories (priced at own limit, CATEGORY_FARE_LIMIT_KG removed); ring climbs one category per round, +2 at most (owner 2026-11-10, explicit change to frozen fare + ring)
- changed (20): app:isDriverBroadcastEligible, app:ringCategoryInRange, fns:escalateOneBooking, fns:ESCALATION_ROUNDS, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:functions/index.js#ESCALATION_ROUNDS, code:functions/index.js#escalateOneBooking, code:functions/tripLock.js#categoryInRingRange, code:functions/tripLock.js#evaluateFleetOwnerVehicles, code:functions/tripLock.js#evaluateNewLoadDriver, code:functions/tripLock.js#exportsList, code:scripts/criteria.mjs#BLOCKS, code:scripts/fareEngine.mjs, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#ringCategoryInRange, code:src/App.jsx#isDriverBroadcastEligible, code:src/App.jsx#categoryTierBounds
- added (3): app:RING_EXTRA_CATEGORIES, code:functions/tripLock.js#RING_EXTRA_CATEGORIES, code:src/App.jsx#RING_EXTRA_CATEGORIES
- removed (8): app:RING_EXTRA_RANGE_KG, app:ringCategoryLimitKg, app:CATEGORY_FARE_LIMIT_KG, code:functions/tripLock.js#RING_EXTRA_RANGE_KG, code:functions/tripLock.js#categoryLimitKg, code:src/App.jsx#RING_EXTRA_RANGE_KG, code:src/App.jsx#ringCategoryLimitKg, code:src/App.jsx#CATEGORY_FARE_LIMIT_KG

## 2026-11-10 -- By-ton capacity/clamp/per-ton suggestion use the category's limit (700 kg = 0.7 t) instead of the fare tier's weight (0.75 t) in the Admin calculator and driver Set Fare; owner asked to check 750 vs 700
- changed (4): code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminRateCalculator, code:src/App.jsx#SetFareForm
- added (1): code:src/App.jsx#categoryLoadCapacityKg

## 2026-11-10 -- CLAUDE.md: documented the By-ton load = category limit rule (docs only)
- changed (1): code:CLAUDE.md

## 2026-11-10 -- Added own fare tiers for 1700 kg (priced apart from 2000) and 4000 kg (category no longer priced at the 5000 kg tier); Saved Routes no longer names a retired-tier rate after a category; golden grid regenerated
- changed (9): app:DEFAULT_FARE_TIERS, app:DIESEL_MILEAGE_BY_TIER_MAX_KG, code:CLAUDE.md, code:scripts/golden/fares.json, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#savedRateCategoryText, code:src/App.jsx#DEFAULT_FARE_TIERS, code:src/App.jsx#DIESEL_MILEAGE_BY_TIER_MAX_KG, code:src/App.jsx#HALT_PER_DAY_BY_MAXKG

## 2026-11-10 -- 25000 kg fare tier separated from 21000 kg (innerFix 5200, innerPer 76, outerMin 7400, outerPer 60) so 20 ton container and 12/14 wheeler no longer quote the same fare; KNOWN_DIP for 25000 scaled; golden regenerated
- changed (5): app:DEFAULT_FARE_TIERS, code:CLAUDE.md, code:scripts/golden/fares.json, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#DEFAULT_FARE_TIERS

## 2026-11-10 -- Saved Admin rates now follow the Market rate change (marketAtSave stamp, applyMarketToSavedRates before the diesel term, ratesMarketBase for unstamped rates); card text updated; fare engine exposes the helper to tests
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/fareEngine.mjs, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminRateCalculator, code:src/App.jsx#App
- added (1): code:src/App.jsx#applyMarketToSavedRates

## 2026-11-11 -- Admin System Settings trial note reworded: the 30-day trial for new drivers begins after the 1st trip (text only; see the open question about the actual trial start)
- changed (1): code:src/AdminPanel.jsx#AdminFinance

## 2026-11-11 -- Admin Danger Zone: added 'select what to delete' option beside 'delete whole ride history'; deleteSelectedRides only deletes finished rides
- changed (5): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminFinance, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#App

## 2026-11-11 -- Admin fleet list heading renamed from 'Fleet vehicles' to 'Transporter' (text only)
- changed (1): code:src/FleetOwner.jsx#AdminFleetVehicles

## 2026-11-11 -- Admin Transporter list grouped by owner: owner cards with vehicle details and driver details (incl. driver phone) underneath
- changed (4): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/FleetOwner.jsx#imports, code:src/FleetOwner.jsx#AdminFleetVehicles

## 2026-11-11 -- Admin Drivers tab: 'All Transporters' button beside 'All Drivers' opens the owner-grouped transporter list on its own screen (no longer inline)
- changed (6): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminPanel, code:src/FleetOwner.jsx#AdminFleetVehicles

## 2026-11-11 -- New read-only admin script scripts/listCustomerBookingAttempts.js (lists customers who tried to book / booked / cancelled, with phone numbers); no app or rule change
- added (1): code:scripts/listCustomerBookingAttempts.js

## 2026-11-11 -- New read-only admin scripts whyNoDriver.js and driverSupplyReport.js (replay the ring rule against live drivers; supply funnel per hub); no app/rule change
- changed (1): code:CLAUDE.md
- added (2): code:scripts/driverSupplyReport.js, code:scripts/whyNoDriver.js
## 2026-11-10 -- Ring: never-located drivers are skipped by the first ring and rung from escalation round 1 (last resort); evaluateNewLoadDriver + isDriverBroadcastEligible mirror; new invariant
- changed (7): app:isDriverBroadcastEligible, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#evaluateNewLoadDriver, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible

## 2026-11-11 -- Rebase merge: re-fingerprint after combining the Danger Zone change with the never-located ring change
- changed (7): app:isDriverBroadcastEligible, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#evaluateNewLoadDriver, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible

## 2026-11-11 -- Rebase merge: re-fingerprint after combining the Transporter change with the never-located ring change
- changed (7): app:isDriverBroadcastEligible, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#evaluateNewLoadDriver, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible

## 2026-11-11 -- Rebase merge: re-fingerprint after combining the All Transporters button with the never-located ring change
- changed (7): app:isDriverBroadcastEligible, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#evaluateNewLoadDriver, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible

## 2026-11-11 -- Rebase merge: re-fingerprint after combining the supply scripts with the never-located ring change
- changed (7): app:isDriverBroadcastEligible, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#evaluateNewLoadDriver, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible

## 2026-11-12 -- One role per mobile number: roleLock.js, checkMobileRegistered/resetPinAfterPhoneVerify, sign-up/login/forgot-PIN messages (owner 2026-11-12)
- changed (10): fn:resetPinAfterPhoneVerify, fn:checkMobileRegistered, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:functions/index.js#fn:resetPinAfterPhoneVerify, code:functions/index.js#fn:checkMobileRegistered, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#DriverOnboarding
- added (4): code:functions/index.js#mobileHasRoleAccount, code:src/App.jsx#numberBelongsToOtherRole, code:src/App.jsx#numberOtherRoleMsg, code:functions/roleLock.js

## 2026-11-12 -- CLAUDE.md: point the 2026-10-28 sign-up line at the one-role-per-number rule
- changed (1): code:CLAUDE.md

## 2026-11-12 -- One role per mobile number (re-fingerprint on the pushed base)
- changed (10): fn:resetPinAfterPhoneVerify, fn:checkMobileRegistered, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:functions/index.js#fn:resetPinAfterPhoneVerify, code:functions/index.js#fn:checkMobileRegistered, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#DriverOnboarding
- added (4): code:functions/index.js#mobileHasRoleAccount, code:src/App.jsx#numberBelongsToOtherRole, code:src/App.jsx#numberOtherRoleMsg, code:functions/roleLock.js

## 2026-11-12 -- Rebase merge: re-fingerprint after combining the one-role change with the never-located ring change
- changed (7): app:isDriverBroadcastEligible, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#evaluateNewLoadDriver, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible

## 2026-11-12 -- One role per number also enforced by firestore.rules (create drivers/customers refused when the other profile exists), read-only dual-role script, rules emulator test (owner 2026-11-12)
- changed (5): file:firestore.rules, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:scripts/verifyInvariants.mjs#checks
- added (2): code:scripts/listDualRoleNumbers.js, code:scripts/rulesTest/roleLock.mjs

## 2026-11-12 -- One role per number also enforced by firestore.rules, read-only dual-role script, rules emulator test (re-fingerprint on the pushed base)
- changed (5): file:firestore.rules, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:scripts/verifyInvariants.mjs#checks
- added (2): code:scripts/listDualRoleNumbers.js, code:scripts/rulesTest/roleLock.mjs

## 2026-11-12 -- Rebase merge: re-fingerprint after combining the rules-level one-role change with the never-located ring change
- changed (7): app:isDriverBroadcastEligible, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#evaluateNewLoadDriver, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible

## 2026-11-12 -- Round trip box stays visible once ticked (returnBarPinned), can be unticked (owner 2026-11-12)
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- Round trip box stays visible once ticked (re-fingerprint on the pushed base)
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- Rebase merge: re-fingerprint after combining the Round trip box change with the never-located ring change
- changed (7): app:isDriverBroadcastEligible, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#evaluateNewLoadDriver, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible

## 2026-11-12 -- Admin Bookings four live groups + Admin books for a customer (adminBookForCustomer callable, AdminBookForCustomer screen, bookingGroups) (owner 2026-11-12)
- changed (9): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:scripts/verifyInvariants.mjs#imports, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminPanel
- added (13): fn:adminBookForCustomer, code:functions/index.js#fn:adminBookForCustomer, code:src/firebaseClient.js#adminBookForCustomer, code:functions/adminBooking.js, code:scripts/serverTests/adminBookForCustomer.cjs, code:src/AdminBookForCustomer.jsx#imports, code:src/AdminBookForCustomer.jsx#T, code:src/AdminBookForCustomer.jsx#inputCls, code:src/AdminBookForCustomer.jsx#inputStyle, code:src/AdminBookForCustomer.jsx#advanceDays, code:src/AdminBookForCustomer.jsx#failText, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/bookingGroups.js

## 2026-11-12 -- Admin Bookings four live groups + Admin books for a customer (re-fingerprint on the pushed base)
- changed (9): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:scripts/verifyInvariants.mjs#imports, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminPanel
- added (13): fn:adminBookForCustomer, code:functions/index.js#fn:adminBookForCustomer, code:src/firebaseClient.js#adminBookForCustomer, code:functions/adminBooking.js, code:scripts/serverTests/adminBookForCustomer.cjs, code:src/AdminBookForCustomer.jsx#imports, code:src/AdminBookForCustomer.jsx#T, code:src/AdminBookForCustomer.jsx#inputCls, code:src/AdminBookForCustomer.jsx#inputStyle, code:src/AdminBookForCustomer.jsx#advanceDays, code:src/AdminBookForCustomer.jsx#failText, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/bookingGroups.js

## 2026-11-12 -- Rebase merge: re-fingerprint after combining the Admin booking change with the never-located ring change
- changed (7): app:isDriverBroadcastEligible, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#evaluateNewLoadDriver, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible

## 2026-11-12 -- Admin booking: Round trip + transporter vehicles; sendFleetDispatch extracted from dispatchFleetTrip (owner 2026-11-12)
- changed (14): fn:dispatchFleetTrip, fn:adminBookForCustomer, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:functions/index.js#fn:dispatchFleetTrip, code:functions/index.js#fn:adminBookForCustomer, code:scripts/serverTests/adminBookForCustomer.cjs, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#imports, code:src/AdminBookForCustomer.jsx#failText, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminPanel
- added (11): code:functions/adminBooking.js#MAX_FARE, code:functions/adminBooking.js#isNum, code:functions/adminBooking.js#text, code:functions/adminBooking.js#cleanMobile, code:functions/adminBooking.js#validScheduledFor, code:functions/adminBooking.js#validateAdminBookingInput, code:functions/adminBooking.js#driverBlockReason, code:functions/adminBooking.js#fleetBlockReason, code:functions/adminBooking.js#buildAdminBookingDoc, code:functions/adminBooking.js#exportsList, code:functions/index.js#sendFleetDispatch
- removed (1): code:functions/adminBooking.js

## 2026-11-12 -- Admin booking: Round trip + transporter vehicles (re-fingerprint on the pushed base)
- changed (14): fn:dispatchFleetTrip, fn:adminBookForCustomer, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:functions/index.js#fn:dispatchFleetTrip, code:functions/index.js#fn:adminBookForCustomer, code:scripts/serverTests/adminBookForCustomer.cjs, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#imports, code:src/AdminBookForCustomer.jsx#failText, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminPanel
- added (11): code:functions/adminBooking.js#MAX_FARE, code:functions/adminBooking.js#isNum, code:functions/adminBooking.js#text, code:functions/adminBooking.js#cleanMobile, code:functions/adminBooking.js#validScheduledFor, code:functions/adminBooking.js#validateAdminBookingInput, code:functions/adminBooking.js#driverBlockReason, code:functions/adminBooking.js#fleetBlockReason, code:functions/adminBooking.js#buildAdminBookingDoc, code:functions/adminBooking.js#exportsList, code:functions/index.js#sendFleetDispatch
- removed (1): code:functions/adminBooking.js

## 2026-11-12 -- Rebase merge: re-fingerprint after combining the Admin Round trip / transporter change with the never-located ring change
- changed (7): app:isDriverBroadcastEligible, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#evaluateNewLoadDriver, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible

## 2026-11-12 -- Call Apna Transport to book vehicle button on the customer booking screen (owner 2026-11-12)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- Call Apna Transport button (re-fingerprint on the pushed base)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- Rebase merge: re-fingerprint after combining the Call Apna Transport button with the never-located ring change
- changed (7): app:isDriverBroadcastEligible, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#evaluateNewLoadDriver, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible

## 2026-11-12 -- Vehicle list hint line + Round trip booking panel on the customer booking screen (owner 2026-11-12, items 2-3)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- Vehicle list hint + Round trip booking panel (re-fingerprint on the pushed base)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- Customer booking screen: vehicle-first flow (list of categories first, then Pickup, Drop, Book) -- owner 2026-11-12
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- Customer booking screen: Round trip panel removed, only the Book Round trip box tick stays -- owner 2026-11-12
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- Customer flow tracking: every tap and step of the customer recorded per booking attempt in the four categories, Admin Customer activity screen, customerFlow rules -- owner 2026-11-12
- changed (15): file:firestore.rules, file:src/firestoreStore.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:public/privacy.html, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#CustomerBooking, code:src/App.jsx#CustomerApp, code:src/App.jsx#App, code:src/firestoreStore.js#imports
- added (14): code:scripts/rulesTest/customerFlow.mjs, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminCustomerFlow.jsx#T, code:src/AdminCustomerFlow.jsx#pad, code:src/AdminCustomerFlow.jsx#clock, code:src/AdminCustomerFlow.jsx#dayClock, code:src/AdminCustomerFlow.jsx#createdMs, code:src/AdminCustomerFlow.jsx#STAGE_TEXT, code:src/AdminCustomerFlow.jsx#EVENT_TEXT, code:src/AdminCustomerFlow.jsx#STATUS_META, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow, code:src/customerFlow.js, code:src/firestoreStore.js#subscribeRecent, code:src/firestoreStore.js#mergeDoc

## 2026-11-12 -- Customer booking screen: vehicle-first flow reverted; list + Book above Pickup/Drop and new call-button text -- owner 2026-11-12
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- Customer booking screen: two screens -- vehicle list with Book now, then Pickup and Drop with the call button; vehicle-first / list-above-boxes replaced -- owner 2026-11-12
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminCustomerFlow.jsx#EVENT_TEXT, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- Customer Pickup/Drop screen: call prompt shortened with a Call button, placed above the Pickup box -- owner 2026-11-12
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- LocationField: keyboard-aware suggestions (scroll box to top, cap list above the keyboard, tighter rows) -- owner 2026-11-12
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#LocationField
- added (1): code:src/App.jsx#other

## 2026-11-12 -- LocationField: keyboard-aware suggestions (scroll box to top, cap list above the keyboard, tighter rows) -- owner 2026-11-12 (check fixed)
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-12 -- Vehicle list button renamed Book now -> Select vehicle (hi/mr equivalents) -- owner 2026-11-12
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- Pickup/Drop screen: call row only until places entered; vehicle card shows the vehicle being booked -- owner 2026-11-12
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- Call row on the Pickup/Drop screen made small and single-line -- owner 2026-11-12
- changed (2): code:CLAUDE.md, code:src/App.jsx#CustomerBooking

## 2026-11-12 -- Customer activity: one entry per customer with all their tries inside -- owner 2026-11-12
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow
- added (14): code:src/customerFlow.js#imports, code:src/customerFlow.js#FLOW_GROUP_KEYS, code:src/customerFlow.js#FLOW_IDLE_MS, code:src/customerFlow.js#FLOW_MAX_EVENTS, code:src/customerFlow.js#FLOW_FLUSH_MS, code:src/customerFlow.js#flowGroupKey, code:src/customerFlow.js#FLOW_STAGES, code:src/customerFlow.js#stageRank, code:src/customerFlow.js#squash, code:src/customerFlow.js#tapLabel, code:src/customerFlow.js#flowStatus, code:src/customerFlow.js#groupFlowSessions, code:src/customerFlow.js#groupSessionsByCustomer, code:src/customerFlow.js#createFlowRecorder
- removed (1): code:src/customerFlow.js

## 2026-11-12 -- Book for this customer moves into Customer activity with prefill (owner 2026-11-12)
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow, code:src/AdminPanel.jsx#AdminBookings
- added (3): code:src/customerFlow.js#CALL_TAP_LABELS, code:src/customerFlow.js#calledAdmin, code:src/customerFlow.js#bookingPrefillFromTries

## 2026-11-12 -- Book for this customer: vehicle category always visible + shown by name in Customer activity
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow

## 2026-11-12 -- Book for this customer: 'Weight entered by the customer' box under mobile/name
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer

## 2026-11-12 -- Book for this customer: category list, Now/Advance toggle and Round trip box removed from the sheet; list only when the customer entered no category
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer

## 2026-11-12 -- No cut-off text: all truncate -> wrapping, customer activity row name on its own line, invoice table wraps (owner 2026-11-12)
- changed (23): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminSavedRoutes, code:src/AdminPanel.jsx#AdminRateCalculator, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminCustomers, code:src/AdminPanel.jsx#AdminFinance, code:src/AdminPanel.jsx#AdminExpenses, code:src/App.jsx#BillDocumentsModal, code:src/App.jsx#CustomerBooking, code:src/App.jsx#BookedVehiclePanel, code:src/App.jsx#CustomerApp, code:src/App.jsx#TripBreakdownTable, code:src/App.jsx#DriverHome, code:src/App.jsx#DriverWallet, code:src/App.jsx#DriverKyc, code:src/App.jsx#SetFareForm, code:src/FleetOwner.jsx#FleetSetup, code:src/FleetOwner.jsx#AdminFleetVehicles

## 2026-11-13 -- Deep links + lead source: /customer /driver role lock, Play Store redirect, waClick WhatsApp links, leadSource on accounts, Admin Leads (owner 2026-11-13)
- changed (14): file:firestore.rules, file:firebase.json, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firebase.json, code:firestore.rules, code:functions/index.js#other, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#App, code:src/main.jsx
- added (16): fn:waClick, code:functions/index.js#fn:waClick, code:functions/leadClick.js, code:scripts/rulesTest/leads.mjs, code:src/AdminLeads.jsx#imports, code:src/AdminLeads.jsx#T, code:src/AdminLeads.jsx#pad, code:src/AdminLeads.jsx#dateText, code:src/AdminLeads.jsx#timeText, code:src/AdminLeads.jsx#toMs, code:src/AdminLeads.jsx#SITE_BASE, code:src/AdminLeads.jsx#KIND_COLOR, code:src/AdminLeads.jsx#buildLeadRows, code:src/AdminLeads.jsx#clickCounts, code:src/AdminLeads.jsx#AdminLeads, code:src/entryLink.js

## 2026-11-13 -- Customer vehicle list offers every category when the phone has no usable location (Nasir Ahmed 500 kg bug, 2026-11-13)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerBooking
- added (1): code:src/categoryList.js

## 2026-11-13 -- Vehicle picker: one flat Company Model list, no company dropdown (owner 2026-11-13)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/VehicleModelPicker.jsx

## 2026-11-13 -- Junk vehicle names (owner 2026-11-13): looksLikeVehicleName guard in picker, KYC default, Admin forms; vehicleName wrong-details reason
- changed (13): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#adminVehicleDraft, code:src/AdminPanel.jsx#AdminFleet, code:src/App.jsx#imports, code:src/App.jsx#driverKycDetailsProblem, code:src/App.jsx#kycProblemText, code:src/App.jsx#partitionDriversByInstallAndKyc, code:src/App.jsx#DriverKyc, code:src/VehicleModelPicker.jsx, code:src/vehicleModels.js
- added (1): code:scripts/verifyInvariants.mjs#VM_ALL_LABELS

## 2026-11-13 -- Customer activity: per-customer Delete + blank Book for Customer (owner 2026-11-13)
- changed (9): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#App

## 2026-11-13 -- No duplicate menu shortcuts: removed View Current/Advance Booking from customer + driver menus (owner 2026-11-13)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerApp, code:src/App.jsx#DriverApp

## 2026-11-13 -- Admin Meta CSV button no longer navigates the app away when the pop-up is blocked (owner 2026-11-13 bug hunt)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminSettings

## 2026-11-13 -- Android Back button goes one step back (owner 2026-11-13, bug hunt follow-up)
- changed (22): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#imports, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow, code:src/AdminLeads.jsx#imports, code:src/AdminLeads.jsx#AdminLeads, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#DriverOnboarding, code:src/App.jsx#CustomerBooking, code:src/App.jsx#ActiveRide, code:src/App.jsx#CustomerHistory, code:src/App.jsx#CustomerApp, code:src/App.jsx#DriverApp, code:src/App.jsx#App
- added (1): code:src/backButton.js

## 2026-11-14 -- WhatsApp delivery ticks (owner 2026-11-14)
- changed (14): fn:sendBulkDriverWhatsApp, file:firestore.rules, file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/index.js#fn:sendBulkDriverWhatsApp, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminSettings, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#App
- added (23): fn:msg91WhatsAppStatus, fn:getWhatsAppWebhookInfo, code:functions/index.js#wa, code:functions/index.js#fn:msg91WhatsAppStatus, code:functions/index.js#fn:getWhatsAppWebhookInfo, code:functions/whatsappStatus.js, code:scripts/rulesTest/whatsappTicks.mjs, code:scripts/serverTests/whatsappTicks.cjs, code:src/firebaseClient.js#getWhatsAppWebhookInfo, code:src/waTicks.jsx#imports, code:src/waTicks.jsx#WaStatusContext, code:src/waTicks.jsx#useWaStatus, code:src/waTicks.jsx#KIND_TEXT, code:src/waTicks.jsx#STATUS_TEXT, code:src/waTicks.jsx#pickText, code:src/waTicks.jsx#rankOf, code:src/waTicks.jsx#latestWaState, code:src/waTicks.jsx#tickColor, code:src/waTicks.jsx#Check, code:src/waTicks.jsx#WaTicks, code:src/waTicks.jsx#waCounts, code:src/waTicks.jsx#WaSummary, code:src/waTicks.jsx#WaSetupCard

## 2026-11-14 -- re-apply ring commit after WhatsApp ticks
- changed (7): app:isDriverBroadcastEligible, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/tripLock.js#evaluateNewLoadDriver, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#isDriverBroadcastEligible

## 2026-11-15 -- Forgot PIN no longer creates a driver account (owner 2026-11-15)
- changed (6): fn:resetPinAfterPhoneVerify, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#fn:resetPinAfterPhoneVerify, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#DriverOnboarding
- added (1): code:scripts/serverTests/driverForgotPin.cjs

## 2026-11-15 -- Forgot PIN no longer creates a driver account (owner 2026-11-15); one-role pin window widened
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-15 -- Driver sign-up form rules (owner 2026-11-15): no Who-are-you question, vehicle number AB12AB1234, no search box, fleet vehicle photo mandatory
- changed (8): code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#DriverOnboarding, code:src/App.jsx#DriverKyc, code:src/FleetOwner.jsx#imports, code:src/FleetOwner.jsx#FleetVehicleForm, code:src/VehicleModelPicker.jsx, code:src/inputRules.js

## 2026-11-15 -- Driver sign-up form rules (owner 2026-11-15); invariant re-pointed
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-15 -- Driver sign-up form rules docs (owner 2026-11-15)
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-11-15 -- Bigger camera icon on every photo box (owner 2026-11-15)
- changed (9): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:src/AdminPanel.jsx#AdminExpenses, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#CustomerProfileEdit, code:src/App.jsx#DriverKyc, code:src/App.jsx#DriverProfileEdit, code:src/FleetOwner.jsx#imports, code:src/FleetOwner.jsx#PhotoPick

## 2026-11-15 -- Much bigger camera icon on every photo box (owner 2026-11-15)
- changed (8): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:src/AdminPanel.jsx#AdminExpenses, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#CustomerProfileEdit, code:src/App.jsx#DriverKyc, code:src/App.jsx#DriverProfileEdit, code:src/FleetOwner.jsx#PhotoPick

## 2026-11-15 -- Incomplete-KYC row under the hamburger row + no account before the form is complete (owner 2026-11-15)
- changed (4): code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#DriverOnboarding, code:src/App.jsx#DriverKyc, code:src/App.jsx#DriverApp
- added (2): code:src/App.jsx#driverSignupFormIncomplete, code:src/App.jsx#KycIncompleteBar
- removed (1): code:src/App.jsx#KycReminderBanner

## 2026-11-15 -- Incomplete-KYC row + no account before the form is complete: invariant window
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-15 -- Incomplete-KYC row + no-account guard docs (owner 2026-11-15)
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-11-15 -- Incomplete KYC cannot accept a load (owner 2026-11-15)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#App

## 2026-11-15 -- No driver without the form: server rules + Admin Documents missing / Approve disabled (owner 2026-11-15)
- changed (11): app:getDriverKycMissing, app:isDriverKycComplete, file:firestore.rules, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/App.jsx#getDriverKycMissing, code:src/App.jsx#isDriverKycComplete
- added (1): code:scripts/rulesTest/driverSignup.mjs

## 2026-11-15 -- re-point two older pins (driver create rule, driver-list KYC badge) for N34
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-15 -- Select vehicle dropdown in the one vehicle picker; driver-entered vehicle sizes removed from Admin forms and purged from stored records (owner 2026-11-15)
- changed (10): file:src/firestoreStore.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/App.jsx#imports, code:src/App.jsx#App, code:src/VehicleModelPicker.jsx, code:src/firestoreStore.js#imports
- added (1): code:src/firestoreStore.js#removeDocFields

## 2026-11-15 -- Fleet add-vehicle photo boxes use the PhotoPicker (Take Photo / Choose from Library) sheet (owner 2026-11-15)
- changed (3): code:scripts/verifyInvariants.mjs#checks, code:src/FleetOwner.jsx#imports, code:src/FleetOwner.jsx#PhotoPick

## 2026-11-15 -- docs for photo picker rule
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-11-15 -- CLAUDE.md: design refresh scope is Admin panel only; customer, driver and vehicle icons untouched (owner 2026-11-15)
- changed (1): code:CLAUDE.md

## 2026-11-15 -- CLAUDE.md: design refresh shelved, nothing built (owner 2026-11-15)
- changed (1): code:CLAUDE.md

## 2026-11-18 -- Customer booking map 25vh + list header; Admin Live Map framed once, view remembered, indicators above the map (owner 2026-11-18)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminLiveMap, code:src/App.jsx#CustomerBooking
- added (1): code:src/AdminPanel.jsx#adminLiveMapView

## 2026-11-18 -- Added manual CI workflow check-16kb.yml (debug apk, no versionCode) to find the non-16KB-aligned native dependency behind Google Play's '16 KB devices' warning; contract N38
- changed (1): code:docs/SYSTEM_CONTRACTS.md
- added (1): code:.github/workflows/check-16kb.yml

## 2026-11-19 -- Recorded the 16 KB audit result in contract N38 (current source compliant, no code change)
- changed (1): code:docs/SYSTEM_CONTRACTS.md

## 2026-11-19 -- Admin Switch Role (Driver <-> Customer): callable adminSwitchRole + functions/roleSwitch.js + AdminSwitchRole button in Customer rows, Driver rows, Customer activity and Leads; contract N39, CLAUDE.md paragraph
- changed (12): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:scripts/verifyInvariants.mjs#checks, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow, code:src/AdminLeads.jsx#imports, code:src/AdminLeads.jsx#AdminLeads, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminCustomers
- added (6): fn:adminSwitchRole, code:functions/index.js#fn:adminSwitchRole, code:src/firebaseClient.js#adminSwitchRole, code:functions/roleSwitch.js, code:scripts/serverTests/adminSwitchRole.cjs, code:src/AdminSwitchRole.jsx

## 2026-11-22 -- 15 km radius for Current bookings (Advance stays 50): tripLock RING_RADIUS_KM.current, App.jsx CURRENT_BID_RADIUS_KM, scan marker + self-test; contract N40, CLAUDE.md paragraph
- changed (12): app:CURRENT_BID_RADIUS_KM, fn:onDirectRequestBroadcast, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#HEALTH_CHECK_RADIUS_KM, code:functions/index.js#checkSourceMarkers, code:functions/tripLock.js#RING_RADIUS_KM, code:scripts/verifyInvariants.mjs#checks, code:scripts/whyNoDriver.js, code:src/App.jsx#CURRENT_BID_RADIUS_KM, code:src/App.jsx#CustomerBooking

## 2026-11-22 -- contract A6 wording: 15 km Current radius
- changed (1): code:docs/SYSTEM_CONTRACTS.md

## 2026-11-22 -- Pickup/Drop must be a specific place: placeSpecificity.js + addressLang.js (types filter) + customer typed-text check + recents filter; contract N41, CLAUDE.md paragraph
- changed (11): file:functions/addressLang.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/addressLang.js#createAddressService, code:functions/addressLang.js#exportsList, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#geocodeAddress, code:src/App.jsx#LocationField, code:src/App.jsx#CustomerBooking, code:src/App.jsx#CustomerApp
- added (4): code:functions/addressLang.js#GENERIC_PLACE_TYPES, code:functions/addressLang.js#SPECIFIC_PLACE_TYPES, code:functions/addressLang.js#isGenericPlaceTypes, code:src/placeSpecificity.js

## 2026-11-22 -- Block/Unblock for customers: customers.blacklisted, Admin button, requestByCategory refusal, firestore.rules (booking create, flag protection, delete); contract N42, CLAUDE.md paragraph, rules test customerBlock.mjs
- changed (9): file:firestore.rules, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminCustomers, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#CustomerApp, code:src/App.jsx#App
- added (1): code:scripts/rulesTest/customerBlock.mjs

## 2026-11-22 -- re-pointed two older checks (customer rules text, customer row border) to the blocked-customer wording
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-22 -- Admin Delete now removes the login + profile + activity for real (adminDeleteAccount), tombstone + notStaleSession rules; owner 2026-11-22
- changed (8): file:firestore.rules, file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#App
- added (5): fn:adminDeleteAccount, code:functions/index.js#fn:adminDeleteAccount, code:src/firebaseClient.js#adminDeleteAccount, code:scripts/rulesTest/deletedAccount.mjs, code:scripts/serverTests/adminDeleteAccount.cjs

## 2026-11-22 -- re-pointed role-lock invariant (verifyInvariants only)
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-22 -- Pickup only inside Pune (serviceArea.js, 40 km), Drop anywhere; vehicle-list header now 'Pickup'; owner 2026-11-22
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerBooking, code:src/App.jsx#CustomerApp, code:src/App.jsx#App
- added (1): code:src/serviceArea.js

## 2026-11-22 -- Current-location box under the Pickup header on the vehicle list; owner 2026-11-22
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-22 -- Customer flow: Pickup above the vehicle list, Drop on screen 2; header / current-location box removed; owner 2026-11-22
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-11-22 -- Customer flow: Pickup, Drop, then (frozen) vehicle list, then confirm screen; dropdown scroll room only as needed; owner 2026-11-22
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#LocationField, code:src/App.jsx#CustomerBooking

## 2026-11-23 -- OTP at sign-up and login: new callable createPinAccountAfterPhoneVerify, optional blocking function, otpAuth app, OTP stage in customer + driver onboarding (owner 2026-11-23, fraud bookings)
- changed (10): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#DriverOnboarding, code:src/firebaseClient.js#imports, code:src/firebaseClient.js#adminFirebaseAuth
- added (12): fn:createPinAccountAfterPhoneVerify, code:functions/index.js#fn:createPinAccountAfterPhoneVerify, code:src/App.jsx#useOtpFlow, code:src/App.jsx#OtpStep, code:src/App.jsx#numberNotRegisteredMsg, code:src/firebaseClient.js#otpApp, code:src/firebaseClient.js#otpFirebaseAuth, code:src/firebaseClient.js#other, code:src/firebaseClient.js#otpFunctions, code:functions/phoneSignup.js, code:scripts/serverTests/phoneSignup.cjs, code:src/phoneOtp.js

## 2026-11-23 -- Admin list search bars (>20 entries) + Leads (where they came from) removed: AdminLeads, leadSource stamp, leads/leadClicks rules + click log (owner 2026-11-23)
- changed (24): fn:waClick, file:firestore.rules, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/index.js#other, code:functions/index.js#fn:waClick, code:functions/leadClick.js, code:functions/roleSwitch.js, code:scripts/verifyInvariants.mjs#checks, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminSavedRoutes, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminFinance, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#App, code:src/FleetOwner.jsx#imports, code:src/FleetOwner.jsx#AdminFleetVehicles, code:src/entryLink.js
- added (2): code:src/AdminSearchableList.jsx, code:src/adminListSearch.js
- removed (12): code:scripts/rulesTest/leads.mjs, code:src/AdminLeads.jsx#imports, code:src/AdminLeads.jsx#T, code:src/AdminLeads.jsx#pad, code:src/AdminLeads.jsx#dateText, code:src/AdminLeads.jsx#timeText, code:src/AdminLeads.jsx#toMs, code:src/AdminLeads.jsx#SITE_BASE, code:src/AdminLeads.jsx#KIND_COLOR, code:src/AdminLeads.jsx#buildLeadRows, code:src/AdminLeads.jsx#clickCounts, code:src/AdminLeads.jsx#AdminLeads

## 2026-11-23 -- Admin Bookings: the four live groups are dropdowns, one open at a time (owner 2026-11-23)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminBookings

## 2026-11-24 -- Number + OTP login, no PIN: new otpSignIn callable (custom token), resetPinAfterPhoneVerify / createPinAccountAfterPhoneVerify removed, PIN screens + Set-PIN cards removed, durable session (owner 2026-11-24)
- changed (14): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:functions/phoneSignup.js, code:scripts/serverTests/phoneSignup.cjs, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#DriverOnboarding, code:src/App.jsx#CustomerProfileEdit, code:src/App.jsx#DriverProfileEdit, code:src/main.jsx, code:src/phoneOtp.js
- added (2): fn:otpSignIn, code:functions/index.js#fn:otpSignIn
- removed (9): fn:resetPinAfterPhoneVerify, fn:createPinAccountAfterPhoneVerify, code:functions/index.js#fn:resetPinAfterPhoneVerify, code:functions/index.js#fn:createPinAccountAfterPhoneVerify, code:scripts/serverTests/driverForgotPin.cjs, code:src/App.jsx#numberBelongsToOtherRole, code:src/firebaseClient.js#pinAuthEmail, code:src/firebaseClient.js#pinToPassword, code:src/firebaseClient.js#resetPinAfterPhoneVerify

## 2026-11-24 -- One-time forced re-login for every existing customer / driver (LOGIN_EPOCH in src/loginEpoch.js, run by main.jsx before the app draws) (owner 2026-11-24)
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#App, code:src/main.jsx
- added (1): code:src/loginEpoch.js

## 2026-11-24 -- Forced re-login: no explanation popup, existing users land directly on their role's Login screen (owner 2026-11-24)
- changed (8): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#DriverOnboarding, code:src/App.jsx#App, code:src/loginEpoch.js

## 2026-11-24 -- Role-selection card titles renamed: Driver App -> Partner (Driver and Owner), Customer App -> Customer / Grahak (owner 2026-11-24)
- changed (2): code:CLAUDE.md, code:src/App.jsx#RoleSelect

## 2026-11-24 -- Role-choice screen enlarged + Customer left / Partner right, coloured cards (owner 2026-11-24)
- changed (2): code:CLAUDE.md, code:src/App.jsx#RoleSelect

## 2026-11-24 -- Role-choice cards toned down (owner 2026-11-24: lower the exaggeration)
- changed (2): code:CLAUDE.md, code:src/App.jsx#RoleSelect

## 2026-11-24 -- Role-choice card border = icon blue (owner 2026-11-24)
- changed (2): code:CLAUDE.md, code:src/App.jsx#RoleSelect

## 2026-11-24 -- In-app helper: askHelper / rateHelperAnswer functions, helperLog rule, askHelperCall client, privacy disclosure (owner 2026-11-24)
- changed (10): file:firestore.rules, file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:public/privacy.html, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminSettings, code:src/App.jsx#App
- added (36): fn:askHelper, fn:rateHelperAnswer, code:functions/index.js#helpAgent, code:functions/index.js#fn:askHelper, code:functions/index.js#fn:rateHelperAnswer, code:src/App.jsx#HelperWidget, code:src/firebaseClient.js#askHelperCall, code:src/firebaseClient.js#rateHelperCall, code:functions/helpAgent.js, code:functions/helpKnowledge.js, code:scripts/serverTests/helper.cjs#Module, code:scripts/serverTests/helper.cjs#path, code:scripts/serverTests/helper.cjs#store, code:scripts/serverTests/helper.cjs#col, code:scripts/serverTests/helper.cjs#STAMP, code:scripts/serverTests/helper.cjs#autoId, code:scripts/serverTests/helper.cjs#HttpsError, code:scripts/serverTests/helper.cjs#makeQuery, code:scripts/serverTests/helper.cjs#fakeDb, code:scripts/serverTests/helper.cjs#users, code:scripts/serverTests/helper.cjs#real, code:scripts/serverTests/helper.cjs#other, code:scripts/serverTests/helper.cjs#fns, code:scripts/serverTests/helper.cjs#ask, code:scripts/serverTests/helper.cjs#user, code:scripts/serverTests/helper.cjs#sent, code:src/AdminHelperLog.jsx, code:src/HelperWidget.jsx#imports, code:src/HelperWidget.jsx#HELPER_NAME, code:src/HelperWidget.jsx#POS_KEY, code:src/HelperWidget.jsx#BLUE, code:src/HelperWidget.jsx#T, code:src/HelperWidget.jsx#QUICK, code:src/HelperWidget.jsx#tr, code:src/HelperWidget.jsx#readPos, code:src/HelperWidget.jsx#HelperWidget

## 2026-11-24 -- In-app helper: widened knowledge file, formal tone prompt, button fixed in place (owner 2026-11-24)
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/helpAgent.js, code:scripts/verifyInvariants.mjs#checks, code:src/HelperWidget.jsx#T, code:src/HelperWidget.jsx#HelperWidget
- added (7): code:functions/helpKnowledge.js#COMMON, code:functions/helpKnowledge.js#other, code:functions/helpKnowledge.js#CUSTOMER, code:functions/helpKnowledge.js#DRIVER, code:functions/helpKnowledge.js#KNOWLEDGE, code:functions/helpKnowledge.js#exportsList, code:src/HelperWidget.jsx#FAB_RIGHT
- removed (3): code:functions/helpKnowledge.js, code:src/HelperWidget.jsx#POS_KEY, code:src/HelperWidget.jsx#readPos

## 2026-11-24 -- In-app helper: role from login, confidentiality refusals, mic button input (owner 2026-11-24)
- changed (12): fn:askHelper, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#fn:askHelper, code:public/privacy.html, code:scripts/serverTests/helper.cjs#other, code:scripts/serverTests/helper.cjs#user, code:scripts/verifyInvariants.mjs#checks, code:src/AdminHelperLog.jsx, code:src/HelperWidget.jsx#imports, code:src/HelperWidget.jsx#T, code:src/HelperWidget.jsx#HelperWidget
- added (24): code:functions/helpAgent.js#other, code:functions/helpAgent.js#HELP_MODEL, code:functions/helpAgent.js#HELP_DAILY_LIMIT, code:functions/helpAgent.js#HELP_MAX_QUESTION_CHARS, code:functions/helpAgent.js#HELP_MAX_HISTORY, code:functions/helpAgent.js#HELP_MAX_HISTORY_CHARS, code:functions/helpAgent.js#HELP_MAX_TOKENS, code:functions/helpAgent.js#NO_ANSWER_MARKER, code:functions/helpAgent.js#HELP_LANGS, code:functions/helpAgent.js#HELP_ROLES, code:functions/helpAgent.js#scrubDigits, code:functions/helpAgent.js#cleanText, code:functions/helpAgent.js#cleanHelpInput, code:functions/helpAgent.js#roleFromEmail, code:functions/helpAgent.js#CONFIDENTIAL_PATTERNS, code:functions/helpAgent.js#CONFIDENTIAL_REPLY, code:functions/helpAgent.js#isConfidentialProbe, code:functions/helpAgent.js#buildSystemPrompt, code:functions/helpAgent.js#buildRequestBody, code:functions/helpAgent.js#parseHelperReply, code:functions/helpAgent.js#istDayKey, code:functions/helpAgent.js#withinDailyLimit, code:functions/helpAgent.js#exportsList, code:src/HelperWidget.jsx#LOCALE
- removed (1): code:functions/helpAgent.js

## 2026-11-24 -- In-app helper: every answer is spoken (speakHelperAnswer, Google TTS MP3, phone-voice fallback, mute + listen buttons) (owner 2026-11-24)
- changed (11): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/helpAgent.js#exportsList, code:public/privacy.html, code:scripts/serverTests/helper.cjs#other, code:scripts/serverTests/helper.cjs#ask, code:scripts/verifyInvariants.mjs#checks, code:src/HelperWidget.jsx#imports, code:src/HelperWidget.jsx#T, code:src/HelperWidget.jsx#HelperWidget
- added (10): fn:speakHelperAnswer, code:functions/helpAgent.js#HELP_SPEECH_RATE, code:functions/helpAgent.js#HELP_DAILY_AUDIO_LIMIT, code:functions/helpAgent.js#HELP_TTS_VOICE, code:functions/helpAgent.js#SPEECH_WORDS, code:functions/helpAgent.js#speechText, code:functions/index.js#fn:speakHelperAnswer, code:src/HelperWidget.jsx#SPEECH_RATE, code:src/HelperWidget.jsx#VOICE_KEY, code:src/firebaseClient.js#speakHelperCall

## 2026-11-24 -- In-app helper voice locked to Google Standard voices (owner 2026-11-24)
- changed (7): fn:speakHelperAnswer, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/helpAgent.js#HELP_TTS_VOICE, code:functions/index.js#fn:speakHelperAnswer, code:scripts/serverTests/helper.cjs#other, code:scripts/verifyInvariants.mjs#checks

## 2026-11-24 -- In-app helper limits: 50 questions + 50 spoken answers per user per day (owner 2026-11-24)
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/helpAgent.js#HELP_DAILY_LIMIT, code:functions/helpAgent.js#HELP_DAILY_AUDIO_LIMIT, code:scripts/serverTests/helper.cjs#other, code:scripts/verifyInvariants.mjs#checks

## 2026-11-24 -- Helper: mic-unavailable notes now point to the keyboard's own mic (no native build possible); any recognition error falls back to the typing box
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:src/HelperWidget.jsx#T, code:src/HelperWidget.jsx#HelperWidget

## 2026-11-24 -- Mic on Pickup/Drop + Helper through the native speech plugin (next native build); shared src/nativeSpeech.js; mic hidden until the plugin is installed; replaces the 2026-11-04 no-microphone rule at the owner's request
- changed (9): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:package.json, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#LocationField, code:src/HelperWidget.jsx#imports, code:src/HelperWidget.jsx#T, code:src/HelperWidget.jsx#HelperWidget
- added (2): code:src/App.jsx#LOC_MIC_TEXT, code:src/nativeSpeech.js

## 2026-11-24 -- GPS service crash guards (owner 2026-11-24, Play Console crash rate 13.57 % / ANR 1.01 %): startForeground wrapped, startTracking refuses without a location permission; nothing changes when location is allowed
- changed (4): code:CLAUDE.md, code:android/app/src/main/java/com/apnatransport/app/LocationTrackerPlugin.java, code:android/app/src/main/java/com/apnatransport/app/LocationTrackerService.java, code:scripts/verifyInvariants.mjs#checks

## 2026-11-24 -- Startup ANR fix (owner 2026-11-24): MainActivity creates its notification channel on a background thread instead of the main thread
- changed (3): code:CLAUDE.md, code:android/app/src/main/java/com/apnatransport/app/MainActivity.java, code:scripts/verifyInvariants.mjs#checks
## 2026-11-24 -- Force-update safety (owner 2026-11-24): Admin asks 'is it live on Google Play?' before raising the required versionCode; standing rule + contract N50
- changed (2): code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminSettings

## 2026-11-24 -- Force-update safety docs: standing rule + contract N50
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-11-25 -- Unmatched bookings expire after 1 hour (new scheduled deleteUnmatchedBookings + functions/unmatchedExpiry.js, owner 2026-11-25); fraud-account removal script; helper facts
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/helpKnowledge.js#other, code:functions/index.js#other, code:scripts/verifyInvariants.mjs#checks
- added (16): fn:deleteUnmatchedBookings, code:functions/index.js#fn:deleteUnmatchedBookings, code:functions/unmatchedExpiry.js, code:scripts/removeFraudUsers.js#path, code:scripts/removeFraudUsers.js#readline, code:scripts/removeFraudUsers.js#FRAUD_PATTERNS, code:scripts/removeFraudUsers.js#norm, code:scripts/removeFraudUsers.js#matchedPatterns, code:scripts/removeFraudUsers.js#pinAuthEmail, code:scripts/removeFraudUsers.js#tsMs, code:scripts/removeFraudUsers.js#when, code:scripts/removeFraudUsers.js#main, code:scripts/removeFraudUsers.js#exportsList, code:scripts/removeFraudUsers.js#other, code:scripts/serverTests/removeFraudUsers.cjs, code:scripts/serverTests/unmatchedExpiry.cjs

## 2026-11-25 -- Admin Danger Zone Option 3: delete EVERY ride, all statuses, typed DELETE EVERYTHING (owner 2026-11-25, option C, no service key)
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminFinance, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#App

## 2026-11-25 -- Admin Danger Zone Option 3: prop wiring order
- changed (3): code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#App

## 2026-11-25 -- Deleting a ride removes it everywhere: adminDeleteBookings cascade (OTP, extras, ring receipts, Storage bills, Booked activity) behind all three Danger Zone options (owner 2026-11-25)
- changed (8): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:scripts/removeFraudUsers.js#main, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#App
- added (5): fn:adminDeleteBookings, code:functions/index.js#fn:adminDeleteBookings, code:src/firebaseClient.js#adminDeleteBookings, code:functions/rideDelete.js, code:scripts/serverTests/rideDelete.cjs

## 2026-11-25 -- ride delete: fall back also when the functions client is not configured
- changed (2): code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#App

## 2026-11-25 -- Brutal ride deletion (owner 2026-11-25): per-ride and per-list Delete in Admin Bookings for ANY status, ids mode, forced account delete removes the person's rides, client fallback on any server failure, real error text
- changed (13): fn:adminDeleteAccount, fn:adminDeleteBookings, file:src/firebaseClient.js, code:functions/index.js#fn:adminDeleteAccount, code:functions/index.js#fn:adminDeleteBookings, code:functions/rideDelete.js, code:scripts/serverTests/rideDelete.cjs, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminFinance, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#App, code:src/firebaseClient.js#adminDeleteAccount
- added (1): code:src/AdminPanel.jsx#DeleteRideControls

## 2026-11-25 -- docs for the brutal ride deletion
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-11-25 -- Admin Bookings: added All rides (every status) list with per-ride Delete
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminBookings

## 2026-11-25 -- Launcher-icon badge (appBadge.js + useAppBadge in Driver/Customer/Admin apps)
- changed (9): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:package.json, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#CustomerApp, code:src/App.jsx#DriverApp
- added (1): code:src/appBadge.js

## 2026-11-25 -- In-app number pills (CountPill) matching the launcher badge
- changed (8): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#DriverHome, code:src/App.jsx#DriverApp
- added (1): code:src/CountPill.jsx

## 2026-11-25 -- Re-point badge invariant to badgeWallet const
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-25 -- Vehicle picker: no brand names, Other option last
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/VehicleModelPicker.jsx, code:src/vehicleModels.js

## 2026-11-25 -- WaTicks: red ! shows failure reason on hover / tap
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/waTicks.jsx#WaTicks
- added (2): code:src/waTicks.jsx#WHY_TEXT, code:src/waTicks.jsx#NO_REASON_TEXT

## 2026-11-25 -- DLT SMS (smsGateway/smsOtp/smsEvents/smsFunctions, Admin SMS card, OTP by SMS behind a switch); MSG91 removed (bulk WhatsApp, webhook, masked call, fleet WhatsApp)
- changed (18): fn:dispatchFleetTrip, fn:otpSignIn, fn:adminBookForCustomer, file:firestore.rules, file:src/firebaseClient.js, code:firestore.rules, code:functions/index.js#other, code:functions/index.js#sendFleetDispatch, code:functions/index.js#fn:dispatchFleetTrip, code:functions/index.js#fn:otpSignIn, code:functions/index.js#fn:adminBookForCustomer, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminSettings, code:src/App.jsx#useOtpFlow, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#DriverOnboarding, code:src/firebaseClient.js#sendBulkDriverWhatsApp
- added (51): code:functions/index.js#smsFns, code:functions/index.js#smsProofs, code:src/firebaseClient.js#sendTestSms, code:src/phoneOtp.js#imports, code:src/phoneOtp.js#OTP_RESEND_SECONDS, code:src/phoneOtp.js#otpReason, code:src/phoneOtp.js#otpMessage, code:src/phoneOtp.js#verifier, code:src/phoneOtp.js#dropVerifier, code:src/phoneOtp.js#smsProof, code:src/phoneOtp.js#SMS_FINAL_REASONS, code:src/phoneOtp.js#sendPhoneOtp, code:src/phoneOtp.js#confirmPhoneOtp, code:src/phoneOtp.js#signInAfterOtp, code:src/phoneOtp.js#endOtpSession, code:src/waTicks.jsx, code:functions/smsEvents.js, code:functions/smsFunctions.js#other, code:functions/smsFunctions.js#crypto, code:functions/smsFunctions.js#gw, code:functions/smsFunctions.js#otp, code:functions/smsFunctions.js#ev, code:functions/smsFunctions.js#wa, code:functions/smsFunctions.js#SMS_API_USER, code:functions/smsFunctions.js#SMS_API_PASSWORD, code:functions/smsFunctions.js#SECRETS, code:functions/smsFunctions.js#REGION, code:functions/smsFunctions.js#exportsList, code:functions/smsGateway.js, code:functions/smsOtp.js, code:scripts/serverTests/smsGateway.cjs, code:scripts/serverTests/smsOtp.cjs#Module, code:scripts/serverTests/smsOtp.cjs#path, code:scripts/serverTests/smsOtp.cjs#store, code:scripts/serverTests/smsOtp.cjs#col, code:scripts/serverTests/smsOtp.cjs#STAMP, code:scripts/serverTests/smsOtp.cjs#HttpsError, code:scripts/serverTests/smsOtp.cjs#applyPatch, code:scripts/serverTests/smsOtp.cjs#mkRef, code:scripts/serverTests/smsOtp.cjs#fakeDb, ... +11 more (see git diff of scripts/criteria.lock.json)
- removed (31): fn:sendBulkDriverWhatsApp, fn:msg91WhatsAppStatus, fn:getWhatsAppWebhookInfo, fn:initiateMaskedCall, code:functions/index.js#wa, code:functions/index.js#MSG91_BULK_TEMPLATES, code:functions/index.js#MSG91_BULK_CHUNK_SIZE, code:functions/index.js#fn:sendBulkDriverWhatsApp, code:functions/index.js#fn:msg91WhatsAppStatus, code:functions/index.js#fn:getWhatsAppWebhookInfo, code:functions/index.js#MSG91_VOICE_CALLER_ID, code:functions/index.js#fn:initiateMaskedCall, code:scripts/serverTests/whatsappTicks.cjs, code:src/firebaseClient.js#getWhatsAppWebhookInfo, code:src/phoneOtp.js, code:src/waTicks.jsx#imports, code:src/waTicks.jsx#WaStatusContext, code:src/waTicks.jsx#useWaStatus, code:src/waTicks.jsx#KIND_TEXT, code:src/waTicks.jsx#STATUS_TEXT, code:src/waTicks.jsx#pickText, code:src/waTicks.jsx#rankOf, code:src/waTicks.jsx#latestWaState, code:src/waTicks.jsx#tickColor, code:src/waTicks.jsx#Check, code:src/waTicks.jsx#WHY_TEXT, code:src/waTicks.jsx#NO_REASON_TEXT, code:src/waTicks.jsx#WaTicks, code:src/waTicks.jsx#waCounts, code:src/waTicks.jsx#WaSummary, code:src/waTicks.jsx#WaSetupCard

## 2026-11-25 -- docs: contract N57 DLT SMS
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-11-25 -- SMS code matched to the registered APTRNS templates (numeric / alphanumeric slots, 10-minute OTP, name / vehicle values)
- changed (8): code:functions/smsEvents.js, code:functions/smsFunctions.js#exportsList, code:functions/smsOtp.js, code:scripts/serverTests/smsGateway.cjs, code:scripts/serverTests/smsOtp.cjs#lastCode, code:scripts/serverTests/smsOtp.cjs#smsConfig, code:scripts/verifyInvariants.mjs#checks, code:src/AdminSmsSettings.jsx
- added (16): code:functions/smsGateway.js#KINDS, code:functions/smsGateway.js#DEFAULT_TEXT, code:functions/smsGateway.js#DEFAULT_TYPE, code:functions/smsGateway.js#DEFAULT_API_URL, code:functions/smsGateway.js#VAR_RE, code:functions/smsGateway.js#countVars, code:functions/smsGateway.js#cleanVar, code:functions/smsGateway.js#renderTemplate, code:functions/smsGateway.js#cleanMobile, code:functions/smsGateway.js#isIndianMobile, code:functions/smsGateway.js#normalizeConfig, code:functions/smsGateway.js#templateFor, code:functions/smsGateway.js#buildRequest, code:functions/smsGateway.js#judgeGatewayReply, code:functions/smsGateway.js#sendDltSms, code:functions/smsGateway.js#exportsList
- removed (1): code:functions/smsGateway.js

## 2026-11-25 -- docs: registered templates
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-11-25 -- CLAUDE.md: standing rule -- brutal honesty + full consequences before any plan
- changed (2): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks

## 2026-11-25 -- Merge: GPS service crash guards + startup ANR fix (native, owner said push 2026-11-25)
- changed (5): code:CLAUDE.md, code:android/app/src/main/java/com/apnatransport/app/LocationTrackerPlugin.java, code:android/app/src/main/java/com/apnatransport/app/LocationTrackerService.java, code:android/app/src/main/java/com/apnatransport/app/MainActivity.java, code:scripts/verifyInvariants.mjs#checks

## 2026-11-25 -- docs: SMS_ACTIVATION.md (parked SMS activation procedure) + CLAUDE.md pointer
- changed (2): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks
- added (1): code:docs/SMS_ACTIVATION.md

## 2026-11-25 -- re-point activation-file check
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-25 -- Clean-up after MSG91: plain tel: Call buttons, dead Admin message buttons removed, dead code deleted, memory paragraphs marked
- changed (16): file:firestore.rules, file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/whatsappStatus.js, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminCustomers, code:src/App.jsx#imports, code:src/App.jsx#ActiveRide, code:src/App.jsx#DriverHome, code:src/App.jsx#DriverApp, code:src/waTicks.jsx
- added (2): code:src/App.jsx#CallButton, code:src/firebaseClient.js#sendBulkDriverSms
- removed (4): code:functions/bulkWhatsApp.js, code:src/App.jsx#MaskedCallButton, code:src/firebaseClient.js#initiateMaskedCall, code:src/firebaseClient.js#sendBulkDriverWhatsApp

## 2026-11-25 -- Vehicle side photo removed everywhere (owner 2026-11-25): no KYC field / form tile / AI-check prompt / Admin thumbnail / fleet-form photo / fleet private field; new Admin-only removeVehicleSidePhotos (Check counts, Delete removes the stored fields and files); helper knowledge no longer asks for a vehicle photo
- changed (27): app:DRIVER_KYC_FIELDS, app:getKycMissingFromValues, app:getDriverKycMissing, fn:classifyKycPhoto, file:src/firebaseClient.js, code:functions/fleetConvert.js, code:functions/helpKnowledge.js#other, code:functions/index.js#other, code:functions/index.js#KYC_PHOTO_PROMPTS, code:functions/index.js#fn:classifyKycPhoto, code:scripts/verifyInvariants.mjs#fullDriver, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminSettings, code:src/App.jsx#fleetPseudoDrivers, code:src/App.jsx#DRIVER_KYC_FIELDS, code:src/App.jsx#getKycMissingFromValues, code:src/App.jsx#getDriverKycMissing, code:src/App.jsx#driverSignupFormIncomplete, code:src/App.jsx#runDriverSignupFinalize, code:src/App.jsx#uploadErrorInfo, code:src/App.jsx#DriverKyc, code:src/App.jsx#DriverProfileEdit, code:src/FleetOwner.jsx#FleetVehicleForm, code:src/FleetOwner.jsx#AdminFleetVehicles
- added (4): fn:removeVehicleSidePhotos, code:functions/index.js#fn:removeVehicleSidePhotos, code:src/firebaseClient.js#removeVehicleSidePhotos, code:functions/vehiclePhotoCleanup.js

## 2026-11-25 -- docs + invariant: vehicle side photo removal contract N59, real cleanup test wired in
- changed (2): code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks
- added (1): code:scripts/serverTests/removeVehicleSidePhotos.cjs

## 2026-11-25 -- CLAUDE.md: vehicle side photo removal paragraph + notes on the old KYC / sign-up paragraphs
- changed (1): code:CLAUDE.md

## 2026-11-25 -- Admin Settings: Admin-app force-update box, side-photo cleanup box and 16-wheeler repair box removed; SMS settings are one dropdown each inside a common More settings box with Helper questions and Meta export; ONE Save Changes for everything (contract N60)
- changed (9): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminHelperLog.jsx, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminSettings, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#App
- added (11): code:src/AdminSmsSettings.jsx#imports, code:src/AdminSmsSettings.jsx#KINDS, code:src/AdminSmsSettings.jsx#DEFAULT_TEXT, code:src/AdminSmsSettings.jsx#DEFAULT_ID, code:src/AdminSmsSettings.jsx#DEFAULT_TYPE, code:src/AdminSmsSettings.jsx#VAR_RE, code:src/AdminSmsSettings.jsx#blank, code:src/AdminSmsSettings.jsx#fromDoc, code:src/AdminSmsSettings.jsx#AdminSmsSettings, code:src/AdminSmsSettings.jsx#default, code:src/SettingsDropdown.jsx
- removed (3): code:src/AdminSmsSettings.jsx, code:src/firebaseClient.js#repairSixteenWheelerCapacity, code:src/firebaseClient.js#removeVehicleSidePhotos

## 2026-11-25 -- re-point the helper invariant: the Helper questions log is now an embedded dropdown row of the Settings More settings box
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-25 -- Admin expense history limited to latest 5 with one Download whole report button (N61); driver wallet split into separate big Wallet Balance and Recharge boxes (N62)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminExpenses, code:src/App.jsx#DriverWallet
- added (1): code:src/AdminPanel.jsx#EXPENSE_LIST_SHOWN

## 2026-11-25 -- re-scope the expense invariant slice
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-11-25 -- driver wallet balance hidden by default with an eye toggle (owner: like Upstox / Zerodha)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#DriverWallet

## 2026-11-25 -- Admin Notify: Alerts section, switch and header removed (starts with the Drivers/Customers toggle); recharge + withdrawal approvals moved to the top of Finance (AdminMoneyRequests); Helpline complaint box removed; alerts subscription removed (N63)
- changed (12): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminNotify, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#EN_LABELS, code:src/App.jsx#MR_LABELS, code:src/App.jsx#SosScreen, code:src/App.jsx#CustomerApp, code:src/App.jsx#DriverApp, code:src/App.jsx#App
- added (1): code:src/AdminPanel.jsx#AdminMoneyRequests
- removed (1): code:src/AdminPanel.jsx#AdminAlerts

## 2026-11-25 -- Admin Bookings: per-list Delete all removed, individual Delete this ride only (N64)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#DeleteRideControls, code:src/AdminPanel.jsx#AdminBookings

## 2026-11-25 -- Driver menu: My Fleet renamed My vehicles / मेरी गाड़ियाँ / माझ्या गाड्या, menu entry and screen heading (N65)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#DriverApp, code:src/FleetOwner.jsx#FleetSetup

## 2026-11-25 -- Admin KYC lists: one driverKycBucket rule (Incomplete / Pending approval / Complete), Admin edit of Incomplete driver sends it back to Pending, Approve/Reject in Pending rows (owner 2026-11-25)
- changed (8): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#loadKycFns, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminPanel
- added (1): code:src/App.jsx#driverKycBucket

## 2026-11-25 -- N66 citation fix
- changed (1): code:docs/SYSTEM_CONTRACTS.md

## 2026-11-25 -- KYC edit note: wording depends on whether a document is still missing
- changed (1): code:src/AdminPanel.jsx#AdminDriverList

## 2026-11-25 -- Admin lists: Rejected KYC is Incomplete, fleet owner judged by fleet setup, Status box = duty switch for every installed driver (owner 2026-11-25)
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#loadKycFns, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminDriverList, code:src/App.jsx#driverKycBucket
- added (1): code:src/App.jsx#driverDutyBucket

## 2026-11-25 -- KYC box tile: three counts stacked so labels are never cut mid-word
- changed (1): code:src/AdminPanel.jsx#AdminDriverList

## 2026-11-25 -- Finance: Wallet Recharge Requests dropdown with every request + Accept/Reject (owner 2026-11-25, temporary until payment gateway)
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminMoneyRequests, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#App

## 2026-11-25 -- Teach AI: Admin teaches the helper answers (helperTaught), askHelper gives them to the model per role (owner 2026-11-25)
- changed (12): fn:askHelper, file:firestore.rules, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/helpAgent.js#buildSystemPrompt, code:functions/helpAgent.js#buildRequestBody, code:functions/helpAgent.js#exportsList, code:functions/index.js#fn:askHelper, code:scripts/serverTests/helper.cjs#makeQuery, code:scripts/serverTests/helper.cjs#other, code:scripts/verifyInvariants.mjs#checks
- added (15): code:functions/helpAgent.js#TAUGHT_MAX_ENTRIES, code:functions/helpAgent.js#TAUGHT_MAX_Q_CHARS, code:functions/helpAgent.js#TAUGHT_MAX_A_CHARS, code:functions/helpAgent.js#pickTaught, code:functions/index.js#helperTaughtCache, code:functions/index.js#loadHelperTaught, code:src/AdminHelperLog.jsx#imports, code:src/AdminHelperLog.jsx#T, code:src/AdminHelperLog.jsx#pad, code:src/AdminHelperLog.jsx#atMs, code:src/AdminHelperLog.jsx#when, code:src/AdminHelperLog.jsx#TAUGHT_Q_MAX, code:src/AdminHelperLog.jsx#taughtMs, code:src/AdminHelperLog.jsx#AdminHelperLog, code:scripts/rulesTest/helperTaught.mjs
- removed (1): code:src/AdminHelperLog.jsx

## 2026-11-26 -- Transporter list: only owners with 2 or more vehicles, one shared rule for the button count and the list (owner 2026-11-26)
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminPanel, code:src/FleetOwner.jsx#imports, code:src/FleetOwner.jsx#AdminFleetVehicles
- added (1): code:src/transporters.js

## 2026-11-26 -- customer landing page /customer.html: says Pune (not 'across India') and tags the Play button utm_source=google (owner 2026-11-26, Google Ads search campaign)
- changed (1): code:public/customer.html

## 2026-11-26 -- pin the landing-page invariant + contract N70 (docs only, no rule changed)
- changed (2): code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks

## 2026-11-27 -- AndroidManifest: add AD_ID permission (Play Advertising ID declaration = Yes), contract N71 + invariant (owner 2026-11-27, build 45)
- changed (4): file:android/app/src/main/AndroidManifest.xml, code:android/app/src/main/AndroidManifest.xml, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks

## 2026-11-27 -- Admin Ring button: new callable adminRingDriver + one skip line (adminRing) in escalateUnmatchedBookings, contract N72 + invariant (owner 2026-11-27, explicit ring request)
- changed (10): fn:escalateUnmatchedBookings, file:src/firebaseClient.js, code:docs/SYSTEM_CONTRACTS.md, code:functions/adminBooking.js#exportsList, code:functions/index.js#other, code:functions/index.js#fn:escalateUnmatchedBookings, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#imports, code:src/AdminBookForCustomer.jsx#failText, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer
- added (6): fn:adminRingDriver, code:functions/adminBooking.js#ADMIN_RING_PLACEHOLDER, code:functions/adminBooking.js#buildAdminRingDoc, code:functions/index.js#fn:adminRingDriver, code:src/firebaseClient.js#adminRingDriver, code:scripts/serverTests/adminRingDriver.cjs

## 2026-11-27 -- CLAUDE.md paragraph for the Admin Ring button
- changed (1): code:CLAUDE.md

## 2026-11-27 -- record owner confirmation: Admin Ring button works (2026-11-27)
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-11-28 -- Admin Ring: sheet stays open after Ring (no result screen, outside tap no longer closes), live status strip per ringed driver (owner 2026-11-28)
- changed (2): code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminPanel.jsx#AdminBookings
- added (2): code:src/AdminBookForCustomer.jsx#ringStatusOf, code:src/AdminBookForCustomer.jsx#RING_TONES

## 2026-11-28 -- Admin Ring status invariant + docs (owner 2026-11-28)
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks

## 2026-11-28 -- Admin sees the pickup OTP of Admin-booked / rung trips (bug: customer without an app never got the OTP), contract N73 + invariant (owner 2026-11-28)
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#imports, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminBookings
- added (1): code:src/AdminPickupOtp.jsx

## 2026-11-28 -- OTP box lives in liveRow (keeps the list line unchanged)
- changed (2): code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminBookings

## 2026-12-02 -- Admin Drivers tab number counts only the Pending approval list (bug: tab showed 1, nothing inside), invariant + contract N54 note (owner 2026-12-02)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminPanel

## 2026-12-02 -- fix the Drivers-tab-number invariant sample data
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-02 -- Drivers-tab-number invariant matches the real line
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-02 -- Owner 2026-12-02: bigger mic in Pickup/Drop boxes (LocationField: mic button 44->58 px, icon 20->30 px, input padding follows). Explicit owner request; nothing else in the box changed.
- changed (3): code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#LocationField
- added (2): code:src/App.jsx#LOCATION_MIC_ICON, code:src/App.jsx#LOCATION_MIC_BOX

## 2026-12-03 -- Owner 2026-12-03: WhatsApp Support (Helpline, driver home, AI helper) and the /wa/* redirects now use the AiSensy Live Chat number 919185220988 with a ready-made text, via src/supportWhatsapp.js; voice-call number unchanged.
- changed (9): code:docs/SYSTEM_CONTRACTS.md, code:functions/leadClick.js, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#ADMIN_WHATSAPP, code:src/App.jsx#SosScreen, code:src/App.jsx#DriverHome, code:src/HelperWidget.jsx#imports, code:src/HelperWidget.jsx#HelperWidget
- added (1): code:src/supportWhatsapp.js

## 2026-12-03 -- Owner 2026-12-03: WhatsApp messages through AiSensy (OTP, booking confirmed, new load, KYC reminder): new functions/aisensy*.js + Admin settings card + WhatsApp opt-in box (sign-up + profiles) + firestore.rules aisensyConfig/waDaily + index.js wiring + phoneOtp WhatsApp-first path. All switches off by default; SMS, ring and GPS code unchanged. Branch claude/aisensy-whatsapp, not deployed.
- changed (18): file:firestore.rules, file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/index.js#other, code:public/privacy.html, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminSettings, code:src/App.jsx#imports, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#runDriverSignupFinalize, code:src/App.jsx#DriverOnboarding, code:src/App.jsx#CustomerProfileEdit, code:src/App.jsx#DriverProfileEdit, code:src/phoneOtp.js#sendPhoneOtp
- added (60): code:src/firebaseClient.js#sendTestWhatsapp, code:src/firebaseClient.js#sendBulkDriverWhatsapp, code:docs/WHATSAPP_ACTIVATION.md, code:functions/aisensy.js#KINDS, code:functions/aisensy.js#DEFAULT_CAMPAIGN, code:functions/aisensy.js#VAR_COUNT, code:functions/aisensy.js#CATEGORY, code:functions/aisensy.js#NEEDS_OPT_IN, code:functions/aisensy.js#DEFAULT_API_URL, code:functions/aisensy.js#DEFAULT_DAILY_LIMIT, code:functions/aisensy.js#DEFAULT_DAILY_OTP_LIMIT, code:functions/aisensy.js#SOURCE, code:functions/aisensy.js#cleanMobile, code:functions/aisensy.js#isIndianMobile, code:functions/aisensy.js#dayKey, code:functions/aisensy.js#cleanParam, code:functions/aisensy.js#normalizeConfig, code:functions/aisensy.js#otpActive, code:functions/aisensy.js#optInVerdict, code:functions/aisensy.js#buildRequest, code:functions/aisensy.js#redact, code:functions/aisensy.js#judgeReply, code:functions/aisensy.js#sendAiSensy, code:functions/aisensy.js#planDaily, code:functions/aisensy.js#exportsList, code:functions/aisensyEvents.js, code:functions/aisensyFunctions.js#other, code:functions/aisensyFunctions.js#crypto, code:functions/aisensyFunctions.js#wa, code:functions/aisensyFunctions.js#ev, code:functions/aisensyFunctions.js#otp, code:functions/aisensyFunctions.js#AISENSY_API_KEY, code:functions/aisensyFunctions.js#SECRETS, code:functions/aisensyFunctions.js#REGION, code:functions/aisensyFunctions.js#exportsList, code:scripts/serverTests/aisensy.cjs#Module, code:scripts/serverTests/aisensy.cjs#path, code:scripts/serverTests/aisensy.cjs#store, code:scripts/serverTests/aisensy.cjs#col, code:scripts/serverTests/aisensy.cjs#STAMP, ... +20 more (see git diff of scripts/criteria.lock.json)

## 2026-12-08 -- Owner 2026-12-08: AiSensy contact export script (read-only, run on the owner's PC) + docs + invariant; no app / server behaviour changed.
- changed (3): code:.gitignore, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks
- added (2): code:docs/AISENSY_CONTACT_EXPORT.md, code:scripts/exportContactsForAiSensy.js

## 2026-12-08 -- Owner 2026-12-08: AiSensy contact export invariant wording (no behaviour change).
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-08 -- Owner 2026-12-08: renamed the AiSensy column template to docs/aisensy-export-columns.csv (so the git-ignore of aisensy-contacts-*.csv cannot hide it). No behaviour change.
- added (1): code:docs/aisensy-export-columns.csv

## 2026-12-08 -- Owner 2026-12-08: Admin Settings gets an Export user list button (src/contactsExport.js, real KYC / install rules); the earlier CLI script + guide were removed. No rule or server change.
- changed (6): code:.gitignore, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminSettings, code:src/AdminPanel.jsx#AdminPanel
- added (1): code:src/contactsExport.js
- removed (3): code:docs/AISENSY_CONTACT_EXPORT.md, code:docs/aisensy-export-columns.csv, code:scripts/exportContactsForAiSensy.js

## 2026-12-08 -- Owner 2026-12-08: customer booking flow rearranged (Pickup, vehicle list, Drop, confirm), call row and Call button removed, fare-estimate note on the customer screens and at the top of the driver's incoming-load screen (src/fareNote.js), AI helper facts updated. No fare, ring, GPS or commission change.
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/helpKnowledge.js#other, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerBooking, code:src/App.jsx#DriverHome
- added (1): code:src/fareNote.js

## 2026-12-08 -- Owner 2026-12-08: AI Helper button paused (HELPER_WIDGET_ENABLED=false, nothing deleted); fare note Hindi/Marathi wording follows the owner's Hindi.
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#App, code:src/fareNote.js
- added (1): code:src/App.jsx#HELPER_WIDGET_ENABLED

## 2026-12-08 -- Booking flow follow-up: list shows/tappable for a hand-typed recognised Pickup, fare note pinned on customer + permanent on driver home
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking, code:src/App.jsx#DriverHome, code:src/App.jsx#DriverApp

## 2026-12-08 -- Fare note shown only until the Pickup is chosen; removed from the list, Drop step, confirm page and driver screens
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking, code:src/App.jsx#DriverApp

## 2026-12-08 -- Booking screens: no confirm page (Drop box first, Book now at the bottom disabled until filled), list note centred at top, Pickup/Drop placeholders
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-12-08 -- Booking: cursor goes into the Drop box after Select vehicle; (you can cancel) removed from the list note
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-12-08 -- Vehicle list: one uniform row per category with its body size, one tap leads to the Drop box, no big selected card / Select vehicle button / Change vehicle button
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-12-08 -- Vehicle list screen: short Pickup box removed (shown on the review screen only)
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-12-08 -- Vehicle list screen: short Pickup box removed (shown on the review screen only) - invariant fix
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-08 -- Review screen: Drop box shown when both places were already chosen; no auto cursor then
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-12-08 -- Vehicle list header: one-line heading, 'according to the requirement'; invariant string fixes
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-12-08 -- No Change buttons; chosen Drop shown as the same short box as Pickup; Back on the vehicle list re-opens the Pickup box
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-12-08 -- Map pin removed; Pickup/Drop box is a growing textarea so the whole address is visible
- changed (4): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#LocationField

## 2026-12-09 -- Keep my current vehicle row removed; saved vehicle pre-selected in the list; old non-list vehicle kept untouched
- changed (9): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#adminVehicleDraft, code:src/AdminPanel.jsx#adminPickedVehicle, code:src/AdminPanel.jsx#adminVehiclePatch, code:src/App.jsx#imports, code:src/App.jsx#DriverKyc, code:src/VehicleModelPicker.jsx
- added (15): code:src/vehicleModels.js#VEHICLE_MODEL_CATALOG, code:src/vehicleModels.js#MIN_SANE_CAPACITY_KG, code:src/vehicleModels.js#MAX_SANE_CAPACITY_KG, code:src/vehicleModels.js#isSaneCapacityKg, code:src/vehicleModels.js#categoryIndexForKg, code:src/vehicleModels.js#VEHICLE_NAME_JUNK_WORDS, code:src/vehicleModels.js#looksLikeVehicleName, code:src/vehicleModels.js#vehicleNameWithoutCompany, code:src/vehicleModels.js#VEHICLE_CHOICE_SAVED, code:src/vehicleModels.js#VEHICLE_CHOICE_OTHER, code:src/vehicleModels.js#vehicleModelChoice, code:src/vehicleModels.js#savedVehicleChoice, code:src/vehicleModels.js#keepSavedVehicle, code:src/vehicleModels.js#parseVehicleModelChoice, code:src/vehicleModels.js#resolveVehicleChoice
- removed (1): code:src/vehicleModels.js

## 2026-12-10 -- New read-only owner script scripts/matchAdLeadsToUsers.js (matches AiSensy ad leads to app users, writes only local CSVs); no app, rule, function or frozen file changed
- added (12): code:scripts/matchAdLeadsToUsers.js#fs, code:scripts/matchAdLeadsToUsers.js#path, code:scripts/matchAdLeadsToUsers.js#last10, code:scripts/matchAdLeadsToUsers.js#parseCsv, code:scripts/matchAdLeadsToUsers.js#pickColumn, code:scripts/matchAdLeadsToUsers.js#toMs, code:scripts/matchAdLeadsToUsers.js#csvCell, code:scripts/matchAdLeadsToUsers.js#writeCsv, code:scripts/matchAdLeadsToUsers.js#driverNeedsKyc, code:scripts/matchAdLeadsToUsers.js#matchLeads, code:scripts/matchAdLeadsToUsers.js#exportsList, code:scripts/matchAdLeadsToUsers.js#other

## 2026-12-11 -- Removed Admin's KYC bulk SMS + WhatsApp reminder buttons, delivery ticks, whatsappStatus rule, sendBulkDriverSms / sendBulkDriverWhatsapp functions and the KYC reminder message kind (owner 2026-12-11, contract N81); no frozen area touched
- changed (31): file:firestore.rules, file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SMS_ACTIVATION.md, code:docs/SYSTEM_CONTRACTS.md, code:docs/WHATSAPP_ACTIVATION.md, code:firestore.rules, code:functions/aisensy.js#KINDS, code:functions/aisensy.js#DEFAULT_CAMPAIGN, code:functions/aisensy.js#VAR_COUNT, code:functions/aisensy.js#CATEGORY, code:functions/aisensy.js#NEEDS_OPT_IN, code:functions/aisensy.js#DEFAULT_DAILY_LIMIT, code:functions/aisensyEvents.js, code:functions/aisensyFunctions.js#exportsList, code:functions/smsEvents.js, code:functions/smsFunctions.js#exportsList, code:functions/smsGateway.js#KINDS, code:functions/smsGateway.js#DEFAULT_TEXT, code:functions/smsGateway.js#DEFAULT_TYPE, code:scripts/serverTests/aisensy.cjs#cfg, code:scripts/serverTests/aisensy.cjs#DAY, code:scripts/serverTests/smsGateway.cjs, code:scripts/serverTests/smsOtp.cjs#smsConfig, code:scripts/verifyInvariants.mjs#checks, code:src/AdminAiSensySettings.jsx, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#App
- added (1): code:src/AdminSmsSettings.jsx
- removed (17): code:functions/smsFunctions.js#wa, code:functions/whatsappStatus.js, code:scripts/rulesTest/whatsappTicks.mjs, code:src/AdminPanel.jsx#whatsappFailDetail, code:src/AdminSmsSettings.jsx#imports, code:src/AdminSmsSettings.jsx#KINDS, code:src/AdminSmsSettings.jsx#DEFAULT_TEXT, code:src/AdminSmsSettings.jsx#DEFAULT_ID, code:src/AdminSmsSettings.jsx#DEFAULT_TYPE, code:src/AdminSmsSettings.jsx#VAR_RE, code:src/AdminSmsSettings.jsx#blank, code:src/AdminSmsSettings.jsx#fromDoc, code:src/AdminSmsSettings.jsx#AdminSmsSettings, code:src/AdminSmsSettings.jsx#default, code:src/firebaseClient.js#sendBulkDriverSms, code:src/firebaseClient.js#sendBulkDriverWhatsapp, code:src/waTicks.jsx

## 2026-12-11 -- Set Fare: Select vehicle dropdown for transporters only (owner 2026-12-11, contract N82); explicit change to the fare area, ordinary driver unchanged
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#SetFareForm, code:src/App.jsx#DriverApp

## 2026-12-11 -- Set Fare Pickup/Drop boxes use the customer's LocationField props, no citiesOnly (owner 2026-12-11, contract N82)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#SetFareForm

## 2026-12-11 -- Set Fare comment wording only (contract N82)
- changed (1): code:src/App.jsx#SetFareForm

## 2026-12-11 -- Set Fare: By ton boxes never locked, one-vehicle transporter auto-picked, Save hint (owner 2026-12-11 bug report, contract N82)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#SetFareForm

## 2026-12-11 -- Dead-code clean-up batch 1: unused imports / locals (alertTypeLabel + ALERT_TYPE_LABELS_EN, todayStrUninstalled, isSaneCapacityKg import, groupFlowSessions import, refusesSecondRole import, unused fleet-dispatch driverMobile + its Firestore read); invariant slice marker re-pointed
- changed (7): code:functions/index.js#other, code:functions/index.js#sendFleetDispatch, code:scripts/verifyInvariants.mjs#checks, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/App.jsx#imports
- removed (2): code:src/App.jsx#ALERT_TYPE_LABELS_EN, code:src/App.jsx#alertTypeLabel

## 2026-12-11 -- Dead-code clean-up batch 2: props / params nothing reads (AdminBookings customers, useAnnouncementAlerts lang, TermsModal commissionPct / bonusPct, ActiveRide customerMobile / bookingExtras, GuidedStep lang, CustomerApp routeFares / bookingExtras, DriverHome setDriver / bookingExtras, DriverApp bookingExtras) and CustomerApp's recentPickups / recentPlaces lists that CustomerBooking ignored
- changed (13): code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#useAnnouncementAlerts, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#DriverOnboarding, code:src/App.jsx#GuidedStep, code:src/App.jsx#ActiveRide, code:src/App.jsx#CustomerApp, code:src/App.jsx#DriverHome, code:src/App.jsx#DriverKyc, code:src/App.jsx#DriverApp, code:src/App.jsx#TermsModal, code:src/App.jsx#App

## 2026-12-11 -- Clean-up batch 2: invariant pins re-pointed to the removed props / lists (behaviour unchanged)
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-11 -- Clean-up batch 3: dead stubs / branches removed (NotificationBanner + 3 mounts of the two do-nothing banners, addManualDriver chain + getDocOnce, Logo showText branch, StatTile onClick branch, FleetSetup onClose button, FleetAssignSheet busy, LoadingTimer startReturnTrip, AdminSwitchRole compact, SafeImage style, unused sheet-up / step-enter CSS, phoneSignup OTP_MAX_AGE_SEC alias)
- changed (15): file:src/firestoreStore.js, code:functions/phoneSignup.js, code:src/AdminPanel.jsx#AdminPanel, code:src/AdminSwitchRole.jsx, code:src/App.jsx#imports, code:src/App.jsx#Logo, code:src/App.jsx#SafeImage, code:src/App.jsx#CustomerApp, code:src/App.jsx#LoadingTimer, code:src/App.jsx#DriverApp, code:src/App.jsx#StatTile, code:src/App.jsx#App, code:src/FleetOwner.jsx#FleetSetup, code:src/FleetOwner.jsx#FleetAssignSheet, code:src/index.css
- removed (2): code:src/App.jsx#NotificationBanner, code:src/firestoreStore.js#getDocOnce

## 2026-12-11 -- Clean-up batch 4: dead keys of EN_LABELS / MR_LABELS (book, rides, home, wallet, history, kyc, sos, expenses -- no Admin tab uses them)
- changed (2): code:src/App.jsx#EN_LABELS, code:src/App.jsx#MR_LABELS

## 2026-12-11 -- Clean-up: memory paragraph + contract N83 (docs only)
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-12-11 -- Customer activity timeline: concise display (conciseTimeline), raw log unchanged (owner 2026-12-11)
- changed (3): code:scripts/verifyInvariants.mjs#checks, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow
- added (4): code:src/customerFlow.js#CONCISE_KINDS, code:src/customerFlow.js#PLACE_KINDS, code:src/customerFlow.js#shortPlace, code:src/customerFlow.js#conciseTimeline

## 2026-12-11 -- Customer activity timeline concise, docs (contract N84)
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-12-11 -- Customer activity timeline shows Pickup / Drop addresses in FULL (owner 2026-12-11: keep the address full)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/customerFlow.js#shortPlace

## 2026-12-12 -- Take Photo camera fix: IMAGE_CAPTURE <queries> in both manifests; OTP speed: prepareOtp warm-up + skip proven-off channels + one-tap locks and spinners (owner 2026-12-12)
- changed (13): file:android/app/src/main/AndroidManifest.xml, file:android-admin/app/src/main/AndroidManifest.xml, code:CLAUDE.md, code:android-admin/app/src/main/AndroidManifest.xml, code:android/app/src/main/AndroidManifest.xml, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#useOtpFlow, code:src/App.jsx#OtpStep, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#DriverOnboarding, code:src/phoneOtp.js#sendPhoneOtp
- added (5): code:src/phoneOtp.js#WARM_TTL_MS, code:src/phoneOtp.js#warm, code:src/phoneOtp.js#channelKnownOff, code:src/phoneOtp.js#makeVerifier, code:src/phoneOtp.js#prepareOtp

## 2026-12-12 -- Agreed fare mode (owner 2026-12-12): hidden fares, setAgreedFare / reportWrongFare callables, OTP refused before the fare is agreed, AgreeFare screens, Admin switch + fare info
- changed (17): fn:verifyPickupOtp, fn:fleetTripAction, file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:functions/index.js#fn:verifyPickupOtp, code:functions/index.js#fn:fleetTripAction, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminRatesDiesel, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#CustomerBooking, code:src/App.jsx#ActiveRide, code:src/App.jsx#DriverHome, code:src/App.jsx#App
- added (20): code:src/AdminPanel.jsx#AdminFareInfo, code:src/AdminPanel.jsx#AdminAgreedFareSwitch, code:src/firebaseClient.js#setAgreedFareCall, code:src/firebaseClient.js#reportWrongFareCall, code:functions/agreedFare.js#MAX_FARE, code:functions/agreedFare.js#REF_MIN_TRIPS, code:functions/agreedFare.js#haversineKm, code:functions/agreedFare.js#parseFare, code:functions/agreedFare.js#isNum, code:functions/agreedFare.js#categoryOf, code:functions/agreedFare.js#referenceFare, code:functions/agreedFare.js#fareFlag, code:functions/agreedFare.js#sideOf, code:functions/agreedFare.js#planSetFare, code:functions/agreedFare.js#planReportWrongFare, code:functions/agreedFare.js#register, code:functions/agreedFare.js#exportsList, code:scripts/serverTests/agreedFare.cjs, code:src/AgreeFare.jsx, code:src/agreedFareRules.js

## 2026-12-12 -- Agreed fare mode is ON by default; Admin switch is only the emergency off (owner 2026-12-12)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#App

## 2026-12-12 -- Agreed fare mode ON by default (invariant text fix)
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-12 -- Agreed fares feed the Saved Routes: autoSaveAgreedRoute trigger, agreedFare stored at agreement, fareZone on agreed bookings, AUTO label (owner 2026-12-12)
- changed (11): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/agreedFare.js#referenceFare, code:functions/agreedFare.js#planSetFare, code:functions/agreedFare.js#register, code:functions/agreedFare.js#exportsList, code:functions/index.js#other, code:scripts/serverTests/agreedFare.cjs, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminSavedRoutes, code:src/App.jsx#App
- added (6): code:functions/agreedFare.js#agreedBase, code:functions/agreedFare.js#AUTO_MIN_TRIPS, code:functions/agreedFare.js#median, code:functions/agreedFare.js#matchRadiusKm, code:functions/agreedFare.js#rowNear, code:functions/agreedFare.js#planAutoRoute

## 2026-12-12 -- N88 contract wording
- changed (2): code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks

## 2026-12-12 -- Fleet flow: fewer taps -- auto-claim with one free vehicle, per-vehicle Accept on the load card, FleetDispatchSheet replaced by FleetSendBar on the fare / trip screens (N89)
- changed (10): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AgreeFare.jsx, code:src/App.jsx#imports, code:src/App.jsx#DriverHome, code:src/App.jsx#DriverApp, code:src/App.jsx#App, code:src/FleetOwner.jsx#imports
- added (5): code:src/App.jsx#FleetSendBar, code:src/App.jsx#freeFleetVehiclesFor, code:src/FleetOwner.jsx#FleetSendBar, code:src/firebaseClient.js#fleetLinkPromises, code:src/firebaseClient.js#prefetchFleetLink
- removed (2): code:src/App.jsx#FleetDispatchSheet, code:src/FleetOwner.jsx#FleetDispatchSheet

## 2026-12-12 -- Fleet flow follow-up: only best-fit vehicle ticked; decluttered public/trip.html (Hindi only, compact, fare-not-agreed message) (N89)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:public/trip.html, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#DriverHome

## 2026-12-12 -- Trip page: Call customer / Call owner are big solid full-width buttons (N89)
- changed (2): code:docs/SYSTEM_CONTRACTS.md, code:public/trip.html

## 2026-12-12 -- Trip page: route to the drop opens in Google Maps after the OTP + big route button (N89)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:public/trip.html, code:scripts/verifyInvariants.mjs#checks

## 2026-12-12 -- Trip page: big End-trip button, Call buttons pinned to the bottom (N89)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:public/trip.html, code:scripts/verifyInvariants.mjs#checks

## 2026-12-12 -- Trip page: drop-row route button removed (duplicate), End-trip label is just End Trip (N89)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:public/trip.html, code:scripts/verifyInvariants.mjs#checks

## 2026-12-12 -- Trip page: End Trip button has no emoji (N89)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:public/trip.html, code:scripts/verifyInvariants.mjs#checks

## 2026-12-12 -- Admin: removed the 'wrong fare reported' tag from booking rows, kept the System / Agreed comparison (N87)
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:src/AdminPanel.jsx#AdminFareInfo

## 2026-12-12 -- Fleet dispatch message: only pickup, drop and the trip link, no numbers (N89)
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/fleetDispatch.js, code:functions/index.js#sendFleetDispatch, code:scripts/verifyInvariants.mjs#checks, code:src/FleetOwner.jsx#FleetSendBar, code:src/fleetDispatch.js

## 2026-12-12 -- Rate tools in the background (RATE_TOOLS_ACTIVE=false): fares ignore saved rates / market % / diesel / Set Fare; new Saved Routes list (routeAverages) with the server-side average; rules for routeAverages (N90)
- changed (18): file:firestore.rules, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/agreedFare.js#AUTO_MIN_TRIPS, code:functions/agreedFare.js#register, code:functions/agreedFare.js#exportsList, code:scripts/serverTests/agreedFare.cjs, code:scripts/verifyInvariants.mjs#imports, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminRatesDiesel, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#EN_LABELS, code:src/App.jsx#MR_LABELS, code:src/App.jsx#DriverApp, code:src/App.jsx#App
- added (5): code:functions/agreedFare.js#planRouteAverage, code:src/AdminPanel.jsx#AdminRouteAverages, code:src/App.jsx#NO_SAVED_RATES, code:scripts/rulesTest/routeAverages.mjs, code:src/rateTools.js
- removed (3): code:functions/agreedFare.js#matchRadiusKm, code:functions/agreedFare.js#rowNear, code:functions/agreedFare.js#planAutoRoute

## 2026-12-12 -- N91: agreed-fare screen note + fare box locked until either side taps Call (markFareCall callable, fareCallAt/fareCallBy)
- changed (8): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/agreedFare.js#register, code:functions/agreedFare.js#exportsList, code:scripts/serverTests/agreedFare.cjs, code:scripts/verifyInvariants.mjs#checks, code:src/AgreeFare.jsx
- added (2): code:functions/agreedFare.js#planFareCall, code:src/firebaseClient.js#markFareCallCall

## 2026-12-12 -- N92: driver trip card name row gets full width (category + fare moved below)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#DriverHome

## 2026-12-12 -- N93: customer activity steps carry no system fare (recorder + timeline strip)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking, code:src/customerFlow.js#conciseTimeline
- added (1): code:src/customerFlow.js#FARE_TAIL

## 2026-12-12 -- N94: system fare in the background in Admin too; Admin-booked / rung trips start in the agreed-fare flow
- changed (16): fn:adminBookForCustomer, fn:adminRingDriver, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/adminBooking.js#buildAdminBookingDoc, code:functions/adminBooking.js#buildAdminRingDoc, code:functions/index.js#fn:adminBookForCustomer, code:functions/index.js#fn:adminRingDriver, code:scripts/serverTests/adminBookForCustomer.cjs, code:scripts/serverTests/adminRingDriver.cjs, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#imports, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminPanel.jsx#AdminFareInfo, code:src/AdminPanel.jsx#AdminFinance, code:src/App.jsx#DriverHistory
- added (2): code:functions/adminBooking.js#fareFields, code:functions/index.js#agreedFareModeOnServer

## 2026-12-12 -- N95: no fare tile / dash before the fare is agreed
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminFinance, code:src/App.jsx#BookedVehiclePanel, code:src/App.jsx#CustomerHistory, code:src/App.jsx#DriverHistory

## 2026-12-12 -- N96: fareRoutes -- every agreed fare filed under one row per similar route (recordAgreedFareRoute, rules, Admin list)
- changed (11): file:firestore.rules, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/agreedFare.js#register, code:functions/agreedFare.js#exportsList, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminRatesDiesel, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#App
- added (29): code:functions/agreedFare.js#planFareRouteEntry, code:scripts/serverTests/agreedFare.cjs#A, code:scripts/serverTests/agreedFare.cjs#bad, code:scripts/serverTests/agreedFare.cjs#ok, code:scripts/serverTests/agreedFare.cjs#other, code:scripts/serverTests/agreedFare.cjs#P, code:scripts/serverTests/agreedFare.cjs#hist, code:scripts/serverTests/agreedFare.cjs#cur, code:scripts/serverTests/agreedFare.cjs#five, code:scripts/serverTests/agreedFare.cjs#B, code:scripts/serverTests/agreedFare.cjs#plan, code:scripts/serverTests/agreedFare.cjs#done, code:scripts/serverTests/agreedFare.cjs#cur2, code:scripts/serverTests/agreedFare.cjs#hist5, code:scripts/serverTests/agreedFare.cjs#ap, code:scripts/serverTests/agreedFare.cjs#agreed, code:scripts/serverTests/agreedFare.cjs#f1, code:scripts/serverTests/agreedFare.cjs#row1, code:scripts/serverTests/agreedFare.cjs#f2, code:scripts/serverTests/agreedFare.cjs#fareRouteTests, code:scripts/serverTests/agreedFare.cjs#autoTests, code:scripts/serverTests/agreedFare.cjs#store, code:scripts/serverTests/agreedFare.cjs#mkDoc, code:scripts/serverTests/agreedFare.cjs#fakeDb, code:scripts/serverTests/agreedFare.cjs#fns, code:scripts/serverTests/agreedFare.cjs#call, code:src/AdminPanel.jsx#AdminFareRoutes, code:scripts/backfillFareRoutes.js, code:scripts/rulesTest/fareRoutes.mjs
- removed (1): code:scripts/serverTests/agreedFare.cjs

## 2026-12-12 -- N96: AdminPanel prop order (fareRoutes after deleteEveryRide)
- changed (2): code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#App

## 2026-12-12 -- N96: invariant wording only
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-12 -- Fare routes list sits inside one closed box (owner 2026-12-12)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminFareRoutes

## 2026-12-12 -- Fare routes box header renamed to Agreed fare (owner 2026-12-12)
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:src/AdminPanel.jsx#AdminFareRoutes

## 2026-12-12 -- Agreed fare screen shows trip km beside the category tag (owner 2026-12-12)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AgreeFare.jsx

## 2026-12-12 -- Trip km beside every booking category tag (owner 2026-12-12)
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminCustomers, code:src/App.jsx#BookedVehiclePanel, code:src/App.jsx#DriverHome

## 2026-12-12 -- Re-pointed the category tile marker for the km beside it (owner 2026-12-12)
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-12 -- Km beside category tag never splits across lines (owner 2026-12-12)
- changed (4): code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminCustomers, code:src/App.jsx#BookedVehiclePanel, code:src/App.jsx#DriverHome

## 2026-12-12 -- Km beside category tag never splits (re-run, owner 2026-12-12)
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-12 -- Re-pointed category tile marker (nbsp km)
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-13 -- WhatsApp audience export (read-only script + pure segment rules), owner 2026-12-13
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks
- added (3): code:functions/appAudience.js, code:scripts/exportAppUsersForAiSensy.js, code:scripts/serverTests/appAudience.cjs

## 2026-12-14 -- Public website www.apnatransport.com: static site in website/ + firebase.website.json (separate Firebase Hosting site), contract N100, invariant
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks

## 2026-12-14 -- Website files are now tracked by git: lock updated with website/ and firebase.website.json fingerprints
- added (27): code:firebase.website.json, code:website/assets/favicon.svg, code:website/assets/logo-192.png, code:website/assets/logo-512.png, code:website/assets/og.png, code:website/assets/site.css, code:website/build.mjs#imports, code:website/build.mjs#here, code:website/build.mjs#OUT, code:website/build.mjs#LASTMOD, code:website/build.mjs#esc, code:website/build.mjs#jsonLd, code:website/build.mjs#pages, code:website/build.mjs#P, code:website/build.mjs#stepList, code:website/build.mjs#cards, code:website/build.mjs#faqHtml, code:website/build.mjs#other, code:website/build.mjs#ctaBlock, code:website/build.mjs#NAV, code:website/build.mjs#urlFor, code:website/build.mjs#canon, code:website/build.mjs#fileFor, code:website/build.mjs#render, code:website/build.mjs#urls, code:website/build.mjs#sm, code:website/content.mjs

## 2026-12-14 -- Website second round: mediator / no-commission positioning, confidential internals removed, Play-store CTA system, invariant tightened
- changed (8): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:website/assets/site.css, code:website/build.mjs#other, code:website/build.mjs#ctaBlock, code:website/build.mjs#render, code:website/content.mjs
- added (3): code:website/build.mjs#PLAY_ICON, code:website/build.mjs#playBtn, code:website/build.mjs#waBtn

## 2026-12-14 -- Website design pass: new site.css + markup (icons, plates, steps, FAQ), fonts, skip link; no claims changed
- changed (5): code:CLAUDE.md, code:website/assets/site.css, code:website/build.mjs#cards, code:website/build.mjs#other, code:website/build.mjs#render
- added (2): code:website/build.mjs#svg, code:website/build.mjs#ICON

## 2026-12-14 -- Website round 3: concise copy, free for customers and drivers, original hero illustration
- changed (5): code:CLAUDE.md, code:website/assets/site.css, code:website/build.mjs#other, code:website/build.mjs#ctaBlock, code:website/content.mjs
- added (1): code:website/build.mjs#HERO_ART

## 2026-12-14 -- Website: removed the small line under the hero buttons
- changed (1): code:website/build.mjs#other

## 2026-12-14 -- Website: removed the How we work section from the home page
- changed (1): code:website/build.mjs#other

## 2026-12-14 -- Website: removed How we work section; hero picture redrawn as a realistic dusk truck scene
- changed (2): code:website/assets/site.css, code:website/build.mjs#HERO_ART

## 2026-12-14 -- Website: hero picture is the owner's supplied photo (hero-trucks.jpg)
- changed (4): code:CLAUDE.md, code:website/assets/site.css, code:website/build.mjs#HERO_ART, code:website/build.mjs#other

## 2026-12-14 -- Website: hero-trucks.jpg now tracked by git
- added (1): code:website/assets/hero-trucks.jpg

## 2026-12-14 -- website: hero photo feathered into the page background (CSS only)
- changed (1): code:website/assets/site.css

## 2026-12-14 -- website: domain switched to www.apnatransport.co.in (.com and .in taken)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:website/content.mjs

## 2026-12-14 -- website: domain switched to www.apnatransportapp.in (owner bought it at Hostinger)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:website/content.mjs

## 2026-12-14 -- website: home limited to 3 Play buttons; Our Website entry in customer + driver hamburger menus
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerApp, code:src/App.jsx#DriverApp, code:website/build.mjs#other
- added (1): code:src/App.jsx#WEBSITE_URL

## 2026-12-14 -- App.jsx: removed a duplicated routeAverages prop on the AdminPanel mount (same value, build warning)
- changed (2): code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#App

## 2026-12-14 -- firebase.website.json: site id is apnatransport-web (the site the owner created and connected to apnatransportapp.in)
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firebase.website.json

## 2026-12-14 -- website: YouTube + Instagram profile links in footer, contact page and JSON-LD
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:website/assets/site.css, code:website/build.mjs#other, code:website/build.mjs#render, code:website/content.mjs
- added (2): code:website/build.mjs#SOCIAL_ICON, code:website/build.mjs#socialLinks

## 2026-12-14 -- website: LinkedIn profile + WhatsApp button added to footer social row (N100)
- changed (8): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:website/build.mjs#SOCIAL_ICON, code:website/build.mjs#socialLinks, code:website/build.mjs#other, code:website/build.mjs#render, code:website/content.mjs

## 2026-12-14 -- website: closing band shows Play centred + WhatsApp/Instagram/YouTube/LinkedIn grid (N100)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:website/assets/site.css, code:website/build.mjs#ctaBlock
- added (1): code:website/build.mjs#ctaSocial
- removed (1): code:website/build.mjs#waBtn

## 2026-12-14 -- website: social buttons only in the footer as a 2x2 grid; closing band back to Play + WhatsApp (N100)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:website/assets/site.css, code:website/build.mjs#ctaBlock
- added (1): code:website/build.mjs#waBtn
- removed (1): code:website/build.mjs#ctaSocial

## 2026-12-14 -- website: closing band keeps only the Play button (N100)
- changed (2): code:CLAUDE.md, code:website/build.mjs#ctaBlock
- removed (1): code:website/build.mjs#waBtn

## 2026-12-14 -- website: closing-band Play button bigger with a pulsing halo (N100, look only)
- changed (2): code:CLAUDE.md, code:website/assets/site.css

## 2026-12-15 -- BIDDING (owner 2026-12-15): drivers send a fare, the customer picks a bid; server assigns and fixes the fare; rules refuse a driver claiming a bidding load, a ride start without a fare and an old-style booking; ring text bid lines; escalation stops once a bid exists; website + helper text (N101)
- changed (26): fn:deleteUnmatchedBookings, fn:escalateUnmatchedBookings, file:firestore.rules, file:functions/ringText.js, file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/helpKnowledge.js#other, code:functions/index.js#other, code:functions/index.js#fn:deleteUnmatchedBookings, code:functions/index.js#fn:escalateUnmatchedBookings, code:functions/rideDelete.js, code:functions/ringText.js, code:scripts/rulesTest/access.mjs, code:scripts/rulesTest/customerBlock.mjs, code:scripts/rulesTest/deletedAccount.mjs, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminRatesDiesel, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#ActiveRide, code:src/App.jsx#DriverHome, code:src/App.jsx#App, code:website/build.mjs#other, code:website/content.mjs
- added (23): code:functions/index.js#sendBidWonRing, code:src/AdminPanel.jsx#AdminBiddingSwitch, code:src/firebaseClient.js#submitBidCall, code:src/firebaseClient.js#withdrawBidCall, code:src/firebaseClient.js#acceptBidCall, code:functions/bidding.js#other, code:functions/bidding.js#BID_COLLECTION, code:functions/bidding.js#bidDocId, code:functions/bidding.js#etaMinutes, code:functions/bidding.js#isNum, code:functions/bidding.js#mobileOf, code:functions/bidding.js#planSubmitBid, code:functions/bidding.js#planAcceptBid, code:functions/bidding.js#wonRingLoad, code:functions/bidding.js#register, code:functions/bidding.js#exportsList, code:scripts/rulesTest/bidding.mjs, code:scripts/serverTests/bidding.cjs, code:src/BidUI.jsx#imports, code:src/BidUI.jsx#L, code:src/BidUI.jsx#BidBox, code:src/BidUI.jsx#BidsPanel, code:src/biddingRules.js

## 2026-12-15 -- Bidding follow-up: no ring on acceptance, one-tap pick, remove fare strip and Wrong fare button
- changed (15): file:functions/ringText.js, file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/bidding.js#register, code:functions/index.js#other, code:functions/ringText.js, code:scripts/serverTests/bidding.cjs, code:scripts/verifyInvariants.mjs#checks, code:src/AgreeFare.jsx, code:src/App.jsx#imports, code:src/App.jsx#ActiveRide, code:src/App.jsx#DriverHome, code:src/BidUI.jsx#BidsPanel, code:src/agreedFareRules.js
- added (1): code:functions/index.js#notifyBidWinner
- removed (2): code:functions/index.js#sendBidWonRing, code:src/firebaseClient.js#reportWrongFareCall

## 2026-12-15 -- Driver new-load card: fare box moved to the top of the card
- changed (2): code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#DriverHome

## 2026-12-15 -- CLAUDE.md note: driver new-load card fare box first
- changed (1): code:CLAUDE.md

## 2026-12-15 -- Driver load card: compact, no customer name, no vehicle question, waiting state after the bid, customer booked someone else notice
- changed (6): code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#RideTypeBanner, code:src/App.jsx#DriverHome, code:src/App.jsx#DriverApp, code:src/BidUI.jsx#BidBox
- added (4): code:src/BidUI.jsx#BidWaiting, code:src/BidUI.jsx#LOST_SEEN_KEY, code:src/BidUI.jsx#readSeen, code:src/BidUI.jsx#BidLostToast

## 2026-12-15 -- Driver bidding card follow-up 2: docs and toast position
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:src/BidUI.jsx#BidLostToast

## 2026-12-15 -- Bid box label: fare at market rate
- changed (2): code:CLAUDE.md, code:src/BidUI.jsx#BidBox

## 2026-12-15 -- Bidding is permanent: Admin switch and settings.biddingMode removed; route-record checks
- changed (9): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/serverTests/bidding.cjs, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminRatesDiesel, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#App, code:src/biddingRules.js
- removed (1): code:src/AdminPanel.jsx#AdminBiddingSwitch

## 2026-12-15 -- Website and helper facts aligned with the latest bidding changes
- changed (3): code:CLAUDE.md, code:functions/helpKnowledge.js#other, code:website/build.mjs#other

## 2026-12-15 -- Customer booking: bidding note above the Pickup box (owner request)
- changed (6): code:CLAUDE.md, code:functions/helpKnowledge.js#other, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerBooking, code:src/fareNote.js

## 2026-12-15 -- Final booking button reads Send; bidding note above Pickup (owner requests)
- changed (5): code:CLAUDE.md, code:functions/helpKnowledge.js#other, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerBooking

## 2026-12-15 -- Helper test marker follows the Send wording
- changed (1): code:scripts/serverTests/helper.cjs#other

## 2026-12-15 -- Website: Send wording
- changed (2): code:website/build.mjs#other, code:website/content.mjs

## 2026-12-15 -- Driver bid box: no vehicle tag for a one-vehicle transporter; fare label bold + highlighted (owner 2026-12-15)
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/BidUI.jsx#BidBox

## 2026-12-15 -- Driver bid label blinks slowly (owner 2026-12-15)
- changed (3): code:CLAUDE.md, code:src/BidUI.jsx#BidBox, code:src/index.css

## 2026-12-16 -- Customer activity shows one try per customer, the furthest; no try counts / not-finished labels (owner 2026-12-16)
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow, code:src/customerFlow.js#groupSessionsByCustomer, code:src/customerFlow.js#bookingPrefillFromTries
- added (2): code:src/AdminCustomerFlow.jsx#stagePillMeta, code:src/customerFlow.js#furthestTry
- removed (1): code:src/AdminCustomerFlow.jsx#STATUS_META

## 2026-12-16 -- Admin sheet: one Send action per row, ring for a transporter vehicle, bidding is the only ring format, Admin picks the bid (adminAcceptBid); busy vehicles hidden (N103)
- changed (18): fn:adminRingDriver, file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/adminBooking.js#buildAdminRingDoc, code:functions/bidding.js#planSubmitBid, code:functions/bidding.js#planAcceptBid, code:functions/bidding.js#register, code:functions/index.js#fn:adminRingDriver, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#imports, code:src/AdminBookForCustomer.jsx#failText, code:src/AdminBookForCustomer.jsx#ringStatusOf, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/App.jsx#imports, code:src/App.jsx#DriverHome, code:src/App.jsx#DriverApp, code:src/biddingRules.js
- added (52): code:scripts/serverTests/adminRingDriver.cjs#Module, code:scripts/serverTests/adminRingDriver.cjs#path, code:scripts/serverTests/adminRingDriver.cjs#store, code:scripts/serverTests/adminRingDriver.cjs#col, code:scripts/serverTests/adminRingDriver.cjs#STAMP, code:scripts/serverTests/adminRingDriver.cjs#HttpsError, code:scripts/serverTests/adminRingDriver.cjs#makeQuery, code:scripts/serverTests/adminRingDriver.cjs#fakeDb, code:scripts/serverTests/adminRingDriver.cjs#authUsers, code:scripts/serverTests/adminRingDriver.cjs#sent, code:scripts/serverTests/adminRingDriver.cjs#real, code:scripts/serverTests/adminRingDriver.cjs#other, code:scripts/serverTests/adminRingDriver.cjs#fns, code:scripts/serverTests/adminRingDriver.cjs#call, code:scripts/serverTests/adminRingDriver.cjs#admin, code:scripts/serverTests/adminRingDriver.cjs#base, code:scripts/serverTests/adminRingDriver.cjs#near, code:scripts/serverTests/adminRingDriver.cjs#drv, code:scripts/serverTests/bidding.cjs#B, code:scripts/serverTests/bidding.cjs#other, code:scripts/serverTests/bidding.cjs#bad, code:scripts/serverTests/bidding.cjs#ok, code:scripts/serverTests/bidding.cjs#rad, code:scripts/serverTests/bidding.cjs#haversineKm, code:scripts/serverTests/bidding.cjs#hasLoadConflict, code:scripts/serverTests/bidding.cjs#helpers, code:scripts/serverTests/bidding.cjs#booking, code:scripts/serverTests/bidding.cjs#driver, code:scripts/serverTests/bidding.cjs#ctx, code:scripts/serverTests/bidding.cjs#sub, code:scripts/serverTests/bidding.cjs#s, code:scripts/serverTests/bidding.cjs#fv, code:scripts/serverTests/bidding.cjs#fp, code:scripts/serverTests/bidding.cjs#fleetSub, code:scripts/serverTests/bidding.cjs#bid, code:scripts/serverTests/bidding.cjs#acc, code:scripts/serverTests/bidding.cjs#a, code:scripts/serverTests/bidding.cjs#fa, code:scripts/serverTests/bidding.cjs#ar, code:scripts/serverTests/bidding.cjs#arf, ... +12 more (see git diff of scripts/criteria.lock.json)
- removed (2): code:scripts/serverTests/adminRingDriver.cjs, code:scripts/serverTests/bidding.cjs

## 2026-12-16 -- Admin sheet button label Send -> Ring (owner 2026-12-16), label only
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer

## 2026-12-16 -- invariant text tweak for Ring label
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-16 -- Customer activity: journey tag from the real booking, timeline removed, FLOW_STAGES order pickup before vehicle (owner 2026-12-16)
- changed (6): code:scripts/verifyInvariants.mjs#checks, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminCustomerFlow.jsx#STAGE_TEXT, code:src/AdminCustomerFlow.jsx#stagePillMeta, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow, code:src/customerFlow.js#FLOW_STAGES
- added (3): code:src/AdminCustomerFlow.jsx#TAG_COLOURS, code:src/customerFlow.js#JOURNEY_BOOKING_EXPIRY_MS, code:src/customerFlow.js#journeyStage
- removed (2): code:src/AdminCustomerFlow.jsx#clock, code:src/AdminCustomerFlow.jsx#EVENT_TEXT

## 2026-12-16 -- docs for customer activity journey tag
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-12-17 -- Categories: 700 -> 750 kg label; NEW 12000 (22ft truck), 16000 (10 wheeler), 18000 (32ft MXL container) rows; 17 rows total (owner 2026-12-17, N105)
- changed (20): app:CUSTOMER_LIST_CATEGORY_KG, app:CATEGORY_MEMBER_MAX_KG, app:CUSTOMER_LIST_CATEGORY_NAMES, app:CUSTOMER_LIST_CATEGORY_DIM_MODELS, app:customerListCategoryDims, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/helpKnowledge.js#other, code:functions/tripLock.js#RING_CATEGORY_MAX_KG, code:functions/tripLock.js#RING_CATEGORY_MEMBER_MAX_KG, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_KG, code:src/App.jsx#CATEGORY_MEMBER_MAX_KG, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_NAMES, code:src/App.jsx#CUSTOMER_LIST_CATEGORY_DIM_MODELS, code:src/App.jsx#customerListCategoryDims, code:src/vehicleArt.jsx#VEHICLE_ART_SPECS, code:website/build.mjs#other, code:website/content.mjs

## 2026-12-17 -- Fare: 12000 kg tier gets its own numbers (22ft truck priced above the 6 wheeler); golden grid regenerated; KNOWN_DIP 12000 = 710 (owner 2026-12-17)
- changed (6): app:DEFAULT_FARE_TIERS, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/golden/fares.json, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#DEFAULT_FARE_TIERS

## 2026-12-17 -- Category sync: owner scripts (whyNoDriver, driverSupplyReport, auditDriverCapacities) use the 17-row table; comments updated (owner 2026-12-17)
- changed (4): file:functions/tripLock.js, code:scripts/auditDriverCapacities.js, code:scripts/driverSupplyReport.js, code:scripts/whyNoDriver.js

## 2026-12-17 -- Vehicles arranged by entered weight: picker, Admin driver lists, transporter vehicles (owner 2026-12-17, N106)
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminDriverList, code:src/VehicleModelPicker.jsx, code:src/transporters.js

## 2026-12-17 -- Live Dashboard install pages sorted by entered vehicle weight (owner 2026-12-17)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminFleet

## 2026-12-17 -- re-point Uninstall invariant to the weight-sorted list
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-17 -- auditDriverCapacities.js: add read-only --by-category list
- added (11): code:scripts/auditDriverCapacities.js#admin, code:scripts/auditDriverCapacities.js#path, code:scripts/auditDriverCapacities.js#other, code:scripts/auditDriverCapacities.js#SHOW_ALL, code:scripts/auditDriverCapacities.js#BY_CATEGORY, code:scripts/auditDriverCapacities.js#db, code:scripts/auditDriverCapacities.js#trip, code:scripts/auditDriverCapacities.js#CATEGORY_NAMES, code:scripts/auditDriverCapacities.js#categoryOf, code:scripts/auditDriverCapacities.js#MODELS, code:scripts/auditDriverCapacities.js#modelFor
- removed (1): code:scripts/auditDriverCapacities.js

## 2026-12-17 -- whyNoDriver.js: add read-only --simulate mode
- changed (1): code:scripts/whyNoDriver.js

## 2026-12-17 -- ring: Current radius 15 -> 25 km; duty-off drivers rung as a last resort in escalation rounds for 6-wheeler-and-above bookings (owner 2026-12-17, N107)
- changed (16): app:isDriverBroadcastEligible, app:CURRENT_BID_RADIUS_KM, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/helpKnowledge.js#other, code:functions/index.js#HEALTH_CHECK_RADIUS_KM, code:functions/index.js#checkSourceMarkers, code:functions/tripLock.js#RING_RADIUS_KM, code:functions/tripLock.js#evaluateNewLoadDriver, code:functions/tripLock.js#exportsList, code:scripts/verifyInvariants.mjs#checks, code:scripts/whyNoDriver.js, code:src/App.jsx#CURRENT_BID_RADIUS_KM, code:src/App.jsx#isDriverBroadcastEligible, code:src/App.jsx#CustomerBooking
- added (2): code:functions/tripLock.js#RING_OFF_DUTY_MIN_LOAD_KG, code:src/App.jsx#RING_OFF_DUTY_MIN_LOAD_KG

## 2026-12-17 -- vehicle catalogue: 6 models added between 10000 and 20000 kg (owner 2026-12-17, N108; payloads unverified estimates)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/vehicleModels.js#VEHICLE_MODEL_CATALOG

## 2026-12-17 -- Vehicle catalogue: +BharatBenz 1917R, Eicher Pro 3018, Mahindra Furio 17, Ashok Leyland Boss 1920 HE between 10000 and 20000 kg (owner 2026-12-17)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/vehicleModels.js#VEHICLE_MODEL_CATALOG

## 2026-12-17 -- Website (owner 2026-12-17): pain-led hero, answers + audience sections, phone bar with Call, grouped vehicles, consent-gated tracking script, legal pages on the website domain
- changed (5): code:scripts/verifyInvariants.mjs#checks, code:website/assets/site.css, code:website/build.mjs#cards, code:website/build.mjs#other, code:website/content.mjs
- added (2): code:website/build.mjs#kgText, code:website/build.mjs#CAT_GROUPS

## 2026-12-17 -- Website conversion pass (owner 2026-12-17): hero, answers, audience, grouped vehicles, phone bar with Call, ad tags, consent-gated tracking (off), legal pages on the site domain
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:website/assets/site.css

## 2026-12-17 -- site.js lock refresh after commit (website conversion pass)
- added (1): code:website/assets/site.js

## 2026-12-17 -- bidding auto-book after 2 min, fare notices, no-driver notice; website + helper wording
- changed (17): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/bidding.js#planAcceptBid, code:functions/bidding.js#register, code:functions/bidding.js#exportsList, code:functions/helpKnowledge.js#other, code:functions/index.js#other, code:functions/index.js#CUSTOMER_ALERT_TEXT, code:scripts/serverTests/bidding.cjs#other, code:scripts/serverTests/bidding.cjs#fns, code:scripts/serverTests/bidding.cjs#seed, code:scripts/verifyInvariants.mjs#checks, code:src/BidUI.jsx#imports, code:src/BidUI.jsx#BidsPanel, code:website/build.mjs#other, code:website/content.mjs
- added (22): fn:onBidFare, fn:bidSweep, code:functions/bidding.js#AUTO_BOOK_AFTER_MS, code:functions/bidding.js#AUTO_BOOK_MAX_ETA_MIN, code:functions/bidding.js#NO_DRIVER_AFTER_MS, code:functions/bidding.js#bidEta, code:functions/bidding.js#pickAutoBid, code:functions/bidding.js#planAutoBook, code:functions/bidding.js#msOf, code:functions/bidding.js#needsNoDriverNotice, code:functions/index.js#sendCustomerPlainPush, code:functions/index.js#notifyNoDriver, code:functions/index.js#fn:onBidFare, code:functions/index.js#biddingFns, code:functions/index.js#fn:bidSweep, code:scripts/serverTests/bidding.cjs#ob, code:scripts/serverTests/bidding.cjs#T0, code:scripts/serverTests/bidding.cjs#ab, code:scripts/serverTests/bidding.cjs#sysAcc, code:scripts/serverTests/bidding.cjs#nd, code:scripts/serverTests/bidding.cjs#noDriverTold, code:src/firebaseClient.js#autoBookNowCall

## 2026-12-17 -- bid list: lowest fare green, choose-driver button green
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/BidUI.jsx#BidsPanel

## 2026-12-18 -- OTP screen names the channel (WhatsApp vs SMS)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#useOtpFlow, code:src/App.jsx#OtpStep

## 2026-12-18 -- WhatsApp OTP stays the channel on a resend (3 messages), SMS-instead link, 8 s AiSensy timeout, Firebase reCAPTCHA pre-load
- changed (13): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/aisensy.js#sendAiSensy, code:functions/aisensy.js#exportsList, code:functions/aisensyFunctions.js#exportsList, code:scripts/serverTests/aisensy.cjs#DAY, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#useOtpFlow, code:src/App.jsx#OtpStep, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#DriverOnboarding, code:src/phoneOtp.js#prepareOtp, code:src/phoneOtp.js#sendPhoneOtp
- added (3): code:functions/aisensy.js#SEND_TIMEOUT_MS, code:functions/aisensyFunctions.js#WA_MAX_PER_WINDOW, code:src/phoneOtp.js#preloadVerifier

## 2026-12-18 -- N114: no-push-token drivers rung via live-watch backup; Admin No push token box
- changed (5): fns:escalateOneBooking, fn:onDirectRequestBroadcast, code:functions/index.js#fn:onDirectRequestBroadcast, code:functions/index.js#escalateOneBooking, code:src/AdminPanel.jsx#AdminDriverList
- added (1): code:scripts/serverTests/ringNoToken.cjs

## 2026-12-18 -- N114: no-push-token drivers rung via live-watch backup; Admin No push token box
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks

## 2026-12-18 -- N115: ring screen fare box + Send quote for bidding loads (native, ships with next build); ring push carries bidding/distance/weightPlain
- changed (10): fns:sendDirectRequestRingAlert, code:CLAUDE.md, code:android/app/src/main/java/com/apnatransport/app/AppFirebaseMessagingService.java, code:android/app/src/main/java/com/apnatransport/app/LoadWatcher.java, code:android/app/src/main/java/com/apnatransport/app/RingingBookingActivity.java, code:android/app/src/main/res/layout/activity_ringing_booking.xml, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#sendDirectRequestRingAlert, code:scripts/serverTests/ringNoToken.cjs, code:scripts/verifyInvariants.mjs#checks

## 2026-12-18 -- N116 ring text for a bidding load tells the driver to press Accept then enter the fare in the app (no native build)
- changed (5): file:functions/ringText.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/ringText.js, code:scripts/serverTests/ringNoToken.cjs

## 2026-12-18 -- N116 invariant re-pointed to the new bidding ring line
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-18 -- N116 ring text: header line + separated customer / distance / weight for a bidding load (installed screen, no native build)
- changed (5): file:functions/ringText.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/ringText.js, code:scripts/serverTests/ringNoToken.cjs

## 2026-12-18 -- N117: new native ring screen keeps customer / distance / weight / Advance / Round trip blocks; push + LoadWatcher carry customerName, advanceText, roundTrip
- changed (11): fns:sendDirectRequestRingAlert, code:CLAUDE.md, code:android/app/src/main/java/com/apnatransport/app/AppFirebaseMessagingService.java, code:android/app/src/main/java/com/apnatransport/app/LoadWatcher.java, code:android/app/src/main/java/com/apnatransport/app/RingingBookingActivity.java, code:android/app/src/main/res/layout/activity_ringing_booking.xml, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:functions/index.js#sendDirectRequestRingAlert, code:scripts/serverTests/ringNoToken.cjs, code:scripts/verifyInvariants.mjs#checks

## 2026-12-18 -- N117 follow-up: re-point the 2026-10-31 ring-screen invariant (native screen now has its own customer block; an ordinary load keeps the full text)
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-18 -- N117 layout: fare box + note in own highlighted card above pickup/drop on the new ring screen
- changed (4): code:CLAUDE.md, code:android/app/src/main/res/layout/activity_ringing_booking.xml, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks

## 2026-12-18 -- N118: Customer activity details show the vehicle between Pickup and Drop; recorder: a new try inherits vehicle/pickup/drop until booked
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow, code:src/customerFlow.js#createFlowRecorder

## 2026-12-18 -- N119 chat support WhatsApp = 7972399892 (owner 2026-12-18), onboarding stays on AiSensy 9185220988
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/leadClick.js, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#ADMIN_WHATSAPP, code:src/supportWhatsapp.js

## 2026-12-18 -- N119 contract citation renamed
- changed (1): code:docs/SYSTEM_CONTRACTS.md

## 2026-12-18 -- N120 one-time WhatsApp opt-in prompt (owner 2026-12-18); App.jsx imports + App() mount only
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#App
- added (1): code:src/WhatsappOptInPrompt.jsx

## 2026-12-21 -- Added read-only owner script scripts/usefulDrivers.js (+ its server test): counts drivers who can take a ride without any issue; writes nothing
- added (2): code:scripts/serverTests/usefulDrivers.cjs, code:scripts/usefulDrivers.js

## 2026-12-21 -- Step 0: Admin call log (adminCallLog rules + src files); WhatsApp opt-in DEFAULT YES (functions/aisensy.js waOptedOut, appAudience, sign-up boxes ticked, prompt unmounted) per owner 2026-12-21
- changed (22): file:firestore.rules, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/aisensy.js#optInVerdict, code:functions/aisensy.js#exportsList, code:functions/appAudience.js, code:scripts/serverTests/aisensy.cjs#DAY, code:scripts/serverTests/appAudience.cjs, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminCustomers, code:src/App.jsx#imports, code:src/App.jsx#CustomerOnboarding, code:src/App.jsx#runDriverSignupFinalize, code:src/App.jsx#DriverOnboarding, code:src/App.jsx#CustomerProfileEdit, code:src/App.jsx#DriverProfileEdit, code:src/App.jsx#App, code:src/WhatsappOptIn.jsx
- added (4): code:functions/aisensy.js#waOptedOut, code:scripts/rulesTest/adminCallLog.mjs, code:src/adminCallLog.jsx, code:src/adminCallLogic.js

## 2026-12-21 -- WhatsApp opt-in default yes, second round: a stored whatsappOptIn false is respected as a manual opt-out (owner 2026-12-21: leave the ones who opted out manually)
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/aisensy.js#waOptedOut, code:scripts/serverTests/aisensy.cjs#DAY, code:scripts/serverTests/appAudience.cjs, code:scripts/verifyInvariants.mjs#checks, code:src/WhatsappOptIn.jsx

## 2026-12-22 -- Website: Book now button (N124) -- website files + one new invariant part; no app, ring, fare or category block changed
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:website/assets/site.css, code:website/assets/site.js, code:website/build.mjs#other, code:website/content.mjs
- added (1): code:website/build.mjs#bookBtn

## 2026-12-22 -- Website Book now goes direct to the customer screens: new /book entry path (entryLink.js, main.jsx stays in the browser); no ring, fare, category or booking-UI block changed
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/entryLink.js, code:src/main.jsx, code:website/content.mjs

## 2026-12-24 -- Weights read 1,700 kg (formatKgNumber) through the app and website, and the vehicle-list weight chip is a blue box: owner-requested change to the frozen category label text / customer vehicle list; category table, fares, ring and rules unchanged
- changed (23): app:customerListCategoryLabel, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#other, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#kycProblemText, code:src/App.jsx#customerListCategoryLabel, code:src/App.jsx#CustomerBooking, code:src/App.jsx#formatKgLabel, code:src/App.jsx#DriverHome, code:src/BidUI.jsx#imports, code:src/BidUI.jsx#BidBox, code:src/BidUI.jsx#BidsPanel, code:src/FleetOwner.jsx#imports, code:src/FleetOwner.jsx#FleetSetup, code:src/FleetOwner.jsx#FleetAssignSheet, code:src/FleetOwner.jsx#AdminFleetVehicles, code:src/VehicleModelPicker.jsx, code:website/build.mjs#imports, code:website/build.mjs#kgText, code:website/build.mjs#CAT_GROUPS, code:website/build.mjs#other
- added (1): code:src/kgFormat.js

## 2026-12-24 -- Admin call note box: a remark per person on the adminCallLog entry (owner 2026-12-24)
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminCustomers, code:src/adminCallLogic.js
- added (12): code:src/adminCallLog.jsx#imports, code:src/adminCallLog.jsx#rows, code:src/adminCallLog.jsx#unsubscribe, code:src/adminCallLog.jsx#listeners, code:src/adminCallLog.jsx#ensureSubscription, code:src/adminCallLog.jsx#useAdminCallLog, code:src/adminCallLog.jsx#logAdminCall, code:src/adminCallLog.jsx#saveAdminCallNote, code:src/adminCallLog.jsx#NOTE_T, code:src/adminCallLog.jsx#CallNote, code:src/adminCallLog.jsx#CallChip, code:src/adminCallLog.jsx#CallChipLine
- removed (1): code:src/adminCallLog.jsx

## 2026-12-24 -- Read-only funnel script scripts/funnel30Days.js (owner 2026-12-24: measure the 30-day customer funnel); no app / rules / functions change
- added (1): code:scripts/funnel30Days.js

## 2026-12-24 -- funnel30Days.js: diagnostics section (read-only script)
- changed (1): code:scripts/funnel30Days.js

## 2026-12-24 -- No ride is ever deleted (owner 2026-12-24): expireUnmatchedBookings cancels instead of deleting, adminDeleteBookings + rideDelete.js + Danger Zone + per-ride Delete removed, adminDeleteAccount cancels unfinished rides, firestore.rules bookings delete = false
- changed (18): fn:adminDeleteAccount, file:firestore.rules, file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/index.js#other, code:functions/index.js#fn:adminDeleteAccount, code:functions/unmatchedExpiry.js, code:scripts/serverTests/unmatchedExpiry.cjs, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminFinance, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#App, code:src/customerFlow.js#JOURNEY_BOOKING_EXPIRY_MS, code:src/customerFlow.js#journeyStage
- added (3): fn:expireUnmatchedBookings, code:functions/index.js#fn:expireUnmatchedBookings, code:scripts/rulesTest/noRideDelete.mjs
- removed (8): fn:deleteUnmatchedBookings, fn:adminDeleteBookings, code:functions/index.js#fn:deleteUnmatchedBookings, code:functions/index.js#fn:adminDeleteBookings, code:functions/rideDelete.js, code:scripts/serverTests/rideDelete.cjs, code:src/AdminPanel.jsx#DeleteRideControls, code:src/firebaseClient.js#adminDeleteBookings

## 2026-12-25 -- Admin Drivers: new Vehicle category tile (driverCategoryIndex helper, PCMC_CENTER, AdminDriverList); owner 2026-12-25. Admin display only, no rule changed
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminDriverList
- added (2): code:src/AdminPanel.jsx#PCMC_CENTER, code:src/App.jsx#driverCategoryIndex

## 2026-12-25 -- Daily funnel snapshot (funnelDailySnapshot + funnelDaily rules), Admin waiting-for-a-driver panel, MIDC hubs in the supply report, legal wording draft; owner 2026-12-25. No existing rule changed
- changed (10): file:firestore.rules, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/index.js#other, code:scripts/driverSupplyReport.js, code:scripts/funnel30Days.js, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminBookings
- added (24): fn:funnelDailySnapshot, code:functions/index.js#fn:funnelDailySnapshot, code:docs/LEGAL_WORDING_DRAFT.md, code:functions/funnelSnapshot.js#IST_OFFSET_MS, code:functions/funnelSnapshot.js#DAY_MS, code:functions/funnelSnapshot.js#STAGES, code:functions/funnelSnapshot.js#GPS_LIVE_MS, code:functions/funnelSnapshot.js#FRESH_LOCATION_MS, code:functions/funnelSnapshot.js#POCKET_RADIUS_KM, code:functions/funnelSnapshot.js#FAST_FARE_MS, code:functions/funnelSnapshot.js#POCKETS, code:functions/funnelSnapshot.js#tsMs, code:functions/funnelSnapshot.js#kmBetween, code:functions/funnelSnapshot.js#istDayRange, code:functions/funnelSnapshot.js#median, code:functions/funnelSnapshot.js#rankOf, code:functions/funnelSnapshot.js#gotFare, code:functions/funnelSnapshot.js#assigned, code:functions/funnelSnapshot.js#buildDaySnapshot, code:functions/funnelSnapshot.js#exportsList, code:scripts/serverTests/funnelSnapshot.cjs, code:src/AdminFunnelDaily.jsx, code:src/AdminWaitingRequests.jsx, code:src/waitingRequests.js

## 2026-12-25 -- Admin Drivers: Vehicle category tile moved above GPS/KYC as a horizontal tile, location + push-token tags per driver, Low wallet tile hidden; plus daily funnel / waiting panel (owner 2026-12-25)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminDriverList
- added (1): code:scripts/rulesTest/funnelDaily.mjs

## 2026-12-25 -- Terms, Privacy and delete-data text brought in line with the app (no commission, bidding fares, OTP, rides kept); owner 2026-12-25 Apply legal draft. Static pages only
- changed (9): code:CLAUDE.md, code:docs/LEGAL_WORDING_DRAFT.md, code:docs/SYSTEM_CONTRACTS.md, code:meta-pages/delete-data.html, code:meta-pages/terms.html, code:public/delete-data.html, code:public/privacy.html, code:public/terms.html, code:scripts/verifyInvariants.mjs#checks

## 2026-12-25 -- Admin call note box removed (owner 2026-12-25)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/adminCallLogic.js
- added (1): code:src/adminCallLog.jsx
- removed (12): code:src/adminCallLog.jsx#imports, code:src/adminCallLog.jsx#rows, code:src/adminCallLog.jsx#unsubscribe, code:src/adminCallLog.jsx#listeners, code:src/adminCallLog.jsx#ensureSubscription, code:src/adminCallLog.jsx#useAdminCallLog, code:src/adminCallLog.jsx#logAdminCall, code:src/adminCallLog.jsx#saveAdminCallNote, code:src/adminCallLog.jsx#NOTE_T, code:src/adminCallLog.jsx#CallNote, code:src/adminCallLog.jsx#CallChip, code:src/adminCallLog.jsx#CallChipLine

## 2026-12-26 -- Ring: push token belongs to the driver record that saved it last (owner 2026-12-26 category mismatch report)
- changed (12): fns:escalateOneBooking, fn:onDirectRequestBroadcast, fn:adminRingDriver, file:functions/tripLock.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:functions/index.js#fn:onDirectRequestBroadcast, code:functions/index.js#escalateOneBooking, code:functions/index.js#fn:adminRingDriver, code:functions/tripLock.js#exportsList, code:scripts/verifyInvariants.mjs#checks
- added (4): code:functions/tripLock.js#tokenSavedAtMs, code:functions/tripLock.js#staleTokenMobiles, code:scripts/ringLeakAudit.js, code:scripts/serverTests/ringSharedToken.cjs

## 2026-12-26 -- Ring: push token belongs to the driver record that saved it last (owner 2026-12-26 category mismatch report), contract wording
- changed (2): code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks

## 2026-12-26 -- Ring records why each driver was rung (ringWhy), owner 2026-12-26
- changed (9): fns:escalateOneBooking, fn:onDirectRequestBroadcast, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:functions/index.js#fn:onDirectRequestBroadcast, code:functions/index.js#escalateOneBooking, code:scripts/ringLeakAudit.js, code:scripts/serverTests/ringSharedToken.cjs
- added (1): code:functions/index.js#ringWhyEntry

## 2026-12-26 -- Ring records why each driver was rung (ringWhy), invariant import text
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-26 -- Driver data audit script (owner 2026-12-26)
- added (17): code:scripts/driverDataAudit.js#path, code:scripts/driverDataAudit.js#fs, code:scripts/driverDataAudit.js#trip, code:scripts/driverDataAudit.js#aud, code:scripts/driverDataAudit.js#DAY, code:scripts/driverDataAudit.js#tsMs, code:scripts/driverDataAudit.js#CATEGORY_NAMES, code:scripts/driverDataAudit.js#catName, code:scripts/driverDataAudit.js#PLATE, code:scripts/driverDataAudit.js#MIN_SANE_KG, code:scripts/driverDataAudit.js#days, code:scripts/driverDataAudit.js#auditDrivers, code:scripts/driverDataAudit.js#csvCell, code:scripts/driverDataAudit.js#main, code:scripts/driverDataAudit.js#exportsList, code:scripts/driverDataAudit.js#other, code:scripts/serverTests/driverDataAudit.cjs

## 2026-12-26 -- Driver data audit script (owner 2026-12-26)
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks

## 2026-12-26 -- Driver data audit: one list file per problem
- changed (1): code:scripts/driverDataAudit.js#main

## 2026-12-26 -- Driver data audit: install split = the app's rule
- changed (4): code:docs/SYSTEM_CONTRACTS.md, code:scripts/driverDataAudit.js#auditDrivers, code:scripts/driverDataAudit.js#main, code:scripts/serverTests/driverDataAudit.cjs
- added (1): code:scripts/driverDataAudit.js#installStatus

## 2026-12-26 -- Driver data audit: reconciliation of every number (owner 2026-12-26)
- changed (4): code:docs/SYSTEM_CONTRACTS.md, code:scripts/driverDataAudit.js#auditDrivers, code:scripts/driverDataAudit.js#main, code:scripts/serverTests/driverDataAudit.cjs

## 2026-12-26 -- Admin Drivers tiles each get their own condition (owner 2026-12-26): GPS = installed drivers who shared a location, KYC = Complete / Incomplete only, Status = GPS-shared AND KYC-complete drivers by duty, Vehicle category + No push token = installed and uninstalled
- changed (3): code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminDriverList
- added (1): code:src/driverTiles.js

## 2026-12-26 -- docs + invariant text for the Admin Drivers tile conditions (owner 2026-12-26)
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks

## 2026-12-26 -- KYC tile keeps its Pending approval list; Status uses the KYC Complete (Approved) list (owner 2026-12-26)
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminDriverList, code:src/driverTiles.js

## 2026-12-26 -- Admin Drivers: Ready for loads funnel tile above Vehicle category (N135), display only
- changed (6): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminDriverList, code:src/driverTiles.js

## 2026-12-26 -- Customer vehicle list: weight tag bigger and bolder (owner request 2026-12-26), look only
- changed (2): code:CLAUDE.md, code:src/App.jsx#CustomerBooking

## 2026-12-27 -- Admin driver rows: ring tick (N136); WhatsApp OTP default campaign OTP Login after otp_login_v3 was paused (N137)
- changed (9): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/aisensy.js#DEFAULT_CAMPAIGN, code:scripts/serverTests/aisensy.cjs#DAY, code:scripts/verifyInvariants.mjs#checks, code:src/AdminAiSensySettings.jsx, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminDriverList, code:src/driverTiles.js

## 2026-12-27 -- Dead-code clean-up #2 (owner 2026-12-27): unused imports / params / TWA helpers / the unmounted WhatsApp opt-in prompt file / dead website CSS removed; no rule changed (N138)
- changed (30): code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminAiSensySettings.jsx, code:src/AdminBookForCustomer.jsx#imports, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminFunnelDaily.jsx, code:src/AdminHelperLog.jsx#imports, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminCustomers, code:src/AdminPanel.jsx#AdminFinance, code:src/AdminPanel.jsx#AdminPanel, code:src/AdminPickupOtp.jsx, code:src/AdminSearchableList.jsx, code:src/AdminSmsSettings.jsx, code:src/AdminSwitchRole.jsx, code:src/AdminWaitingRequests.jsx, code:src/AgreeFare.jsx, code:src/App.jsx#App, code:src/CountPill.jsx, code:src/FleetOwner.jsx#imports, code:src/HelperWidget.jsx#HelperWidget, code:src/SettingsDropdown.jsx, code:src/VehicleModelPicker.jsx, code:src/WhatsappOptIn.jsx, code:src/adminCallLog.jsx, code:src/googleMapsContext.jsx, code:website/assets/site.css
- removed (4): code:src/App.jsx#TWA_PACKAGE_ID, code:src/App.jsx#isRunningInOwnTwa, code:src/App.jsx#androidSettingsBridgeUrl, code:src/WhatsappOptInPrompt.jsx

## 2026-12-27 -- Dead-code clean-up #2 docs (N138)
- changed (2): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md

## 2026-12-27 -- Admin Delete all rides button: adminDeleteAllRides callable + rideDelete.js restored behind the typed phrase; rules still refuse client deletes (N139)
- changed (7): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminBookings
- added (6): fn:adminDeleteAllRides, code:functions/index.js#fn:adminDeleteAllRides, code:src/firebaseClient.js#adminDeleteAllRides, code:functions/rideDelete.js, code:scripts/serverTests/rideDelete.cjs, code:src/AdminDeleteAllRides.jsx

## 2026-12-28 -- Admin WhatsApp button (no pre-filled text) on every customer / driver row; in-app support WhatsApp links carry no default text (N140)
- changed (16): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#imports, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminCustomerFlow.jsx#imports, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminCustomers, code:src/AdminWaitingRequests.jsx, code:src/FleetOwner.jsx#imports, code:src/FleetOwner.jsx#AdminFleetVehicles, code:src/supportWhatsapp.js
- added (1): code:src/AdminWhatsappButton.jsx

## 2026-12-28 -- Admin WhatsApp button: 24-hour per-person lock (waLastAt in adminCallLog, double tap lifts) (N140)
- changed (13): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminCustomerFlow.jsx#AdminCustomerFlow, code:src/AdminPanel.jsx#AdminFleet, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminDriverList, code:src/AdminPanel.jsx#AdminCustomers, code:src/AdminWaitingRequests.jsx, code:src/AdminWhatsappButton.jsx, code:src/FleetOwner.jsx#AdminFleetVehicles, code:src/adminCallLog.jsx, code:src/adminCallLogic.js

## 2026-12-28 -- Contract N140 text: WhatsApp 24-hour lock described
- changed (1): code:docs/SYSTEM_CONTRACTS.md

## 2026-12-28 -- How-it-works video on the website (home + /how-it-works) and a menu entry in the customer and driver apps (N141)
- changed (9): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#imports, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerApp, code:src/App.jsx#DriverApp, code:website/assets/site.css, code:website/build.mjs#other
- added (4): code:src/App.jsx#howItWorksVideoUrl, code:website/build.mjs#VIDEO, code:website/build.mjs#videoBlock, code:website/build.mjs#videoSchema

## 2026-12-28 -- Track the how-it-works video + poster files (N141)
- added (2): code:website/assets/how-it-works-poster.jpg, code:website/assets/how-it-works.mp4

## 2026-12-28 -- How-it-works video: the 300 Rs bonus section cut out (N141)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:website/assets/how-it-works.mp4, code:website/build.mjs#VIDEO, code:website/build.mjs#videoBlock

## 2026-12-29 -- ESTIMATE FARE RANGE + DRIVER BID SIGNAL (N142): owner-requested estimate range, soft driver warning, Admin rate editor, server stamp
- changed (16): file:firestore.rules, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/bidding.js#other, code:functions/bidding.js#planSubmitBid, code:functions/index.js#other, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminRatesDiesel, code:src/App.jsx#imports, code:src/App.jsx#CustomerBooking, code:src/App.jsx#App, code:src/BidUI.jsx#imports, code:src/BidUI.jsx#BidBox, code:src/BidUI.jsx#BidsPanel
- added (12): code:src/BidUI.jsx#ESTIMATE_TAG_STYLE, code:src/BidUI.jsx#EstimateRange, code:src/BidUI.jsx#EstimateTagChip, code:functions/estimateFare.js, code:scripts/rulesTest/estimateRatesLog.mjs, code:scripts/serverTests/estimateFare.cjs, code:src/AdminEstimateRates.jsx#imports, code:src/AdminEstimateRates.jsx#T, code:src/AdminEstimateRates.jsx#rowName, code:src/AdminEstimateRates.jsx#diffEstimateRates, code:src/AdminEstimateRates.jsx#AdminEstimateRates, code:src/estimateFare.js

## 2026-12-29 -- Owner 2026-12-29: hidden fare formula deleted (calculateFare, priceOutstation, diesel/market, saved-rate scaling, Rate Calculator, Set Fare, switches, adminBookForCustomer); the estimate range is the only price; round trip = double distance (N143)
- changed (45): app:DEFAULT_FARE_TIERS, fn:adminRingDriver, file:firestore.rules, file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:firestore.rules, code:functions/adminBooking.js#validateAdminBookingInput, code:functions/adminBooking.js#fareFields, code:functions/adminBooking.js#buildAdminRingDoc, code:functions/adminBooking.js#exportsList, code:functions/agreedFare.js#fareFlag, code:functions/agreedFare.js#planSetFare, code:functions/estimateFare.js, code:functions/index.js#other, code:functions/index.js#fn:adminRingDriver, code:package.json, code:scripts/criteria.mjs#BLOCKS, code:scripts/fareEngine.mjs, code:scripts/rulesTest/bidding.mjs, code:scripts/serverTests/agreedFare.cjs#other, code:scripts/serverTests/agreedFare.cjs#B, code:scripts/serverTests/bidding.cjs#booking, code:scripts/serverTests/estimateFare.cjs, code:scripts/verifyInvariants.mjs#imports, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#imports, code:src/AdminBookForCustomer.jsx#AdminBookForCustomer, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminBookings, code:src/AdminPanel.jsx#AdminFareInfo, code:src/AdminPanel.jsx#AdminRatesDiesel, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#imports, code:src/App.jsx#EN_LABELS, code:src/App.jsx#MR_LABELS, code:src/App.jsx#DEFAULT_FARE_TIERS, code:src/App.jsx#CustomerBooking, code:src/App.jsx#CustomerApp, code:src/App.jsx#DriverApp, ... +5 more (see git diff of scripts/criteria.lock.json)
- added (1): code:scripts/serverTests/adminRingDriver.cjs
- removed (136): app:DIESEL_BASELINE_PRICE_PER_LITRE, app:DIESEL_MILEAGE_BY_TIER_MAX_KG, app:calculateFare, app:priceOutstation, app:priceCorrectionFactor, app:getAdminRouteOverride, app:findExactAdminRoute, app:getRouteScaleRatio, app:resolveFareForCapacity, app:resolveFareForTier, app:applyDieselToSavedRates, app:enforceMonotonicFares, app:findFareOutliers, app:interpolateOutlierFare, app:routeMatchRadiusKm, app:ROUTE_MATCH_RADIUS_KM, fn:adminBookForCustomer, code:functions/adminBooking.js#MAX_FARE, code:functions/adminBooking.js#buildAdminBookingDoc, code:functions/index.js#agreedFareModeOnServer, code:functions/index.js#fn:adminBookForCustomer, code:scripts/deleteAllRouteRates.mjs#imports, code:scripts/deleteAllRouteRates.mjs#__dirname, code:scripts/deleteAllRouteRates.mjs#keyPath, code:scripts/deleteAllRouteRates.mjs#other, code:scripts/deleteAllRouteRates.mjs#apply, code:scripts/deleteAllRouteRates.mjs#dryRun, code:scripts/deleteAllRouteRates.mjs#exportDirIndex, code:scripts/deleteAllRouteRates.mjs#exportDir, code:scripts/deleteAllRouteRates.mjs#serviceAccount, code:scripts/deleteAllRouteRates.mjs#db, code:scripts/deleteAllRouteRates.mjs#collectDocs, code:scripts/deleteAllRouteRates.mjs#deleteAll, code:scripts/deleteAllRouteRates.mjs#main, code:scripts/golden/fares.json, code:scripts/importMaharashtraDefaults.mjs#imports, code:scripts/importMaharashtraDefaults.mjs#__dirname, code:scripts/importMaharashtraDefaults.mjs#keyPath, code:scripts/importMaharashtraDefaults.mjs#other, code:scripts/importMaharashtraDefaults.mjs#serviceAccount, ... +96 more (see git diff of scripts/criteria.lock.json)

## 2026-12-29 -- Owner 2026-12-29: Admin Saved Routes screen replaced by the Completed Trips log with Balanced / Low / High tags (N144)
- changed (9): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminBookForCustomer.jsx#failText, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminRatesDiesel, code:src/AdminPanel.jsx#AdminPanel, code:src/App.jsx#EN_LABELS, code:src/App.jsx#App
- added (1): code:src/AdminCompletedTrips.jsx
- removed (2): code:src/AdminPanel.jsx#AdminFareRoutes, code:src/AdminPanel.jsx#AdminRouteAverages

## 2026-12-29 -- Windows fix: estimateFare server test imports the app copy through a file URL (the owner's Windows machine failed the invariant)
- changed (1): code:scripts/serverTests/estimateFare.cjs

## 2026-12-29 -- Owner 2026-12-29: vehicle list rows show the 0-3 km estimate range (N145)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-12-29 -- Owner 2026-12-29: 0-3 km estimate chip made evident (N145 look)
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-12-29 -- Owner 2026-12-29: 0-3 km label reads Price 0-3km, highlighted
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-12-29 -- Owner 2026-12-29: customer sees only Price 0-3km, driver card shows it too (BasePriceBox)
- changed (8): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerBooking, code:src/BidUI.jsx#imports, code:src/BidUI.jsx#BidBox, code:src/BidUI.jsx#BidsPanel
- added (1): code:src/BidUI.jsx#BasePriceBox

## 2026-12-29 -- Owner 2026-12-29: driver fare box pre-filled with the estimate mid (N146)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/BidUI.jsx#BidBox

## 2026-12-29 -- Driver fare box pre-fill uses the same rounded figure as the middle chip (N146)
- changed (2): code:scripts/verifyInvariants.mjs#checks, code:src/BidUI.jsx#BidBox

## 2026-12-29 -- Owner 2026-12-29: no trip range on screen; Price 0-3km shows the exact base fare
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking, code:src/BidUI.jsx#imports, code:src/BidUI.jsx#BasePriceBox, code:src/BidUI.jsx#BidBox

## 2026-12-29 -- Owner 2026-12-29: vehicle-list Price 0-3km pill orange so it does not mix with the weight chip
- changed (2): code:CLAUDE.md, code:src/App.jsx#CustomerBooking

## 2026-12-29 -- Owner 2026-12-29: review-screen Price 0-3km pill orange
- changed (4): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking, code:src/BidUI.jsx#BasePriceBox

## 2026-12-29 -- Owner 2026-12-29: review screen shows Estimate total fare on the km line, Price 0-3km box removed (N147)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerBooking

## 2026-12-29 -- Owner 2026-12-29: Price 0-3km renamed Base fare everywhere in the app
- changed (4): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking, code:src/BidUI.jsx#BasePriceBox

## 2026-12-29 -- Owner 2026-12-29: vehicle-list Base fare pill softer teal
- changed (2): code:CLAUDE.md, code:src/App.jsx#CustomerBooking

## 2026-12-29 -- Owner 2026-12-29: Base fare box removed from driver card + waiting screen, Estimate fare label, ring screen fare box pre-filled (N148, native next build)
- changed (12): fns:sendDirectRequestRingAlert, code:CLAUDE.md, code:android/app/src/main/java/com/apnatransport/app/AppFirebaseMessagingService.java, code:android/app/src/main/java/com/apnatransport/app/LoadWatcher.java, code:android/app/src/main/java/com/apnatransport/app/RingingBookingActivity.java, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#sendDirectRequestRingAlert, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking, code:src/BidUI.jsx#imports, code:src/BidUI.jsx#BidBox, code:src/BidUI.jsx#BidsPanel
- added (2): code:functions/index.js#ringRatesCache, code:functions/index.js#ringEstimateMid
- removed (1): code:src/BidUI.jsx#BasePriceBox

## 2026-12-29 -- Owner 2026-12-29: est km above Pickup/Drop on driver load card (N149)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#DriverHome

## 2026-12-29 -- Owner 2026-12-29: est km line on driver load card, km chip kept (N149)
- changed (3): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:src/App.jsx#DriverHome

## 2026-12-29 -- Owner 2026-12-29: invoice Base fare label renamed Fare; driver fare box fills itself when the estimate arrives (N146/N148)
- changed (6): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerHistory, code:src/App.jsx#DriverTripSummary, code:src/BidUI.jsx#imports, code:src/BidUI.jsx#BidBox

## 2026-12-29 -- Owner 2026-12-29: booking stores estimateFare (the customer's shown Estimate fare); driver fare box opens with it
- changed (4): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#App, code:src/BidUI.jsx#BidBox

## 2026-12-29 -- Owner 2026-12-29: Base fare renamed 0-3km Fare (wording)
- changed (4): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/AdminEstimateRates.jsx#AdminEstimateRates, code:src/App.jsx#CustomerBooking

## 2026-12-29 -- Owner 2026-12-29: fare text grey in the BidBox and the ring screen (native, next build)
- changed (4): code:CLAUDE.md, code:android/app/src/main/res/layout/activity_ringing_booking.xml, code:scripts/verifyInvariants.mjs#checks, code:src/BidUI.jsx#BidBox

## 2026-12-29 -- Owner 2026-12-29: Android-style permission questions before the Settings-only permission steps (frozen PermissionGate wrapped only)
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerApp, code:src/App.jsx#DriverHome, code:src/App.jsx#App
- added (1): code:src/PermissionAsk.jsx

## 2026-12-29 -- Owner 2026-12-29: one combined permission question for the three lock-screen steps
- changed (4): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#DriverHome, code:src/PermissionAsk.jsx

## 2026-12-29 -- Owner 2026-12-29: shorter permission question text
- changed (2): code:CLAUDE.md, code:src/PermissionAsk.jsx

## 2026-12-29 -- Owner 2026-12-29: tell the driver when a permission Settings screen cannot be opened (openers call settingsOpenFailed)
- changed (7): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#openNativeSettingsBridge, code:src/App.jsx#openOverlaySettings, code:src/App.jsx#openAutoStartSettings, code:src/PermissionAsk.jsx

## 2026-12-29 -- Owner 2026-12-29: permission gates re-read the permission after the driver returns from Settings and show a notice if still OFF (frozen PermissionGate: openers wrapped only)
- changed (6): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#CustomerApp, code:src/App.jsx#DriverHome, code:src/PermissionAsk.jsx
- added (4): code:src/App.jsx#trackSettingsOpen, code:src/App.jsx#noteAppLeft, code:src/App.jsx#permissionIsStillOff, code:src/App.jsx#settingsStillOffAfterReturn

## 2026-12-29 -- Owner 2026-12-29: Admin test ring added (new adminTestRing callable); the driver's own Test bell button removed from LoadBellButton (explicit request); sendTestRing left exported
- changed (9): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#other, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminNotify, code:src/App.jsx#imports, code:src/App.jsx#LoadBellButton
- added (5): fn:adminTestRing, code:functions/index.js#fn:adminTestRing, code:src/firebaseClient.js#adminTestRing, code:functions/adminTestRing.js, code:scripts/serverTests/adminTestRing.cjs

## 2026-12-29 -- Owner 2026-12-29 asked for fewer permission taps: driver PermissionGate no longer auto-opens autostart; denied location shows Android's own box first (hosting only)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#DriverHome

## 2026-12-30 -- Owner 2026-12-30: review-screen figure label Estimate fare -> Basic fare (wording only, hosting only)
- changed (3): code:CLAUDE.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#CustomerBooking

## 2026-12-30 -- Owner 2026-12-30: driver load card shows Checking until his own bids are read, so a quote sent from the ring screen is not asked for again (hosting only)
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#DriverHome
- added (1): code:src/BidUI.jsx#BidChecking

## 2026-12-30 -- re-point bidding screens check at the bids subscription with a loaded flag
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-30 -- Owner 2026-12-30: ring screen hands a typed fare to the app when it cannot send it itself (native, next build)
- changed (7): code:CLAUDE.md, code:android/app/src/main/java/com/apnatransport/app/RingingBookingActivity.java, code:android/app/src/main/java/com/apnatransport/app/RingingBridgePlugin.java, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#App

## 2026-12-30 -- contract row N154 wording (pin name)
- changed (1): code:docs/SYSTEM_CONTRACTS.md

## 2026-12-30 -- Owner 2026-12-30: Admin message on the ring screen shown as a message (native, next build); test ring cap 800 chars
- changed (7): code:CLAUDE.md, code:android/app/src/main/java/com/apnatransport/app/AppFirebaseMessagingService.java, code:android/app/src/main/java/com/apnatransport/app/RingingBookingActivity.java, code:android/app/src/main/res/layout/activity_ringing_booking.xml, code:functions/adminTestRing.js, code:scripts/serverTests/adminTestRing.cjs, code:scripts/verifyInvariants.mjs#checks

## 2026-12-30 -- Owner 2026-12-30: ring screen shows est. distance just above Pickup (native layout, next build)
- changed (4): code:CLAUDE.md, code:android/app/src/main/res/layout/activity_ringing_booking.xml, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks

## 2026-12-30 -- Owner 2026-12-30: Meta SDK removed from the Android app (unused, placeholder ids); unused parseReferrer deleted
- changed (8): file:android/app/src/main/AndroidManifest.xml, code:CLAUDE.md, code:android/app/build.gradle, code:android/app/src/main/AndroidManifest.xml, code:android/app/src/main/res/values/strings.xml, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/entryLink.js

## 2026-12-30 -- Owner 2026-12-30: Meta SDK text removed from public/privacy.html
- changed (2): code:CLAUDE.md, code:public/privacy.html

## 2026-12-30 -- Owner 2026-12-30: native launcher badge bump on new load rings while the app is closed (next native build)
- changed (6): code:CLAUDE.md, code:android/app/build.gradle, code:android/app/src/main/java/com/apnatransport/app/AppFirebaseMessagingService.java, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/appBadge.js
- added (1): code:android/app/src/main/java/com/apnatransport/app/BadgeCounter.java

## 2026-12-30 -- Owner 2026-12-30: standing note - wait for owner before triggering build 48, always share the batch list
- changed (1): code:CLAUDE.md

## 2026-12-31 -- Owner 2026-12-31: Admin ring to customers (loud tray notification) + photo on announcements
- changed (11): fn:sendAdminNotification, file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/index.js#fn:sendAdminNotification, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#imports, code:src/AdminPanel.jsx#AdminNotify, code:src/App.jsx#AnnouncementAlertBanner, code:src/App.jsx#AnnouncementsInbox, code:src/firebaseClient.js#sendAdminNotification
- added (13): fn:cleanupAdminBroadcastImage, fn:adminRingCustomer, code:functions/index.js#customerRing, code:functions/index.js#ANNOUNCEMENT_IMAGE_MAX_BYTES, code:functions/index.js#decodeAnnouncementImage, code:functions/index.js#fn:cleanupAdminBroadcastImage, code:functions/index.js#fn:adminRingCustomer, code:src/App.jsx#announcementPhotoDataUrl, code:src/App.jsx#AnnouncementImage, code:src/firebaseClient.js#adminRingCustomer, code:functions/adminRingCustomer.js, code:scripts/serverTests/adminAnnouncementPhoto.cjs, code:scripts/serverTests/adminRingCustomer.cjs

## 2026-12-31 -- invariants now run the two new server tests
- changed (1): code:scripts/verifyInvariants.mjs#checks

## 2026-12-31 -- Owner 2026-12-31: speed up OTP (minInstances on 4 OTP functions, parallel role lookups)
- changed (11): fn:otpSignIn, fn:checkMobileRegistered, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/aisensyFunctions.js#exportsList, code:functions/index.js#fn:otpSignIn, code:functions/index.js#fn:checkMobileRegistered, code:functions/index.js#mobileHasRoleAccount, code:functions/roleLock.js, code:functions/smsFunctions.js#exportsList, code:scripts/verifyInvariants.mjs#checks

## 2026-12-31 -- Owner 2026-12-31: OTP Firebase-only (no AiSensy/DLT-SMS channel), minInstances on checkMobileRegistered + otpSignIn, parallel role lookups
- changed (7): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/aisensyFunctions.js#exportsList, code:functions/smsFunctions.js#exportsList, code:scripts/verifyInvariants.mjs#checks, code:src/phoneOtp.js#prepareOtp, code:src/phoneOtp.js#sendPhoneOtp
- added (1): code:src/phoneOtp.js#FIREBASE_ONLY_OTP

## 2027-01-01 -- Admin ring to customers, driver-style 10 s (N161): adminRingCustomer style driver + closeDriverStyleRing, Admin button, tests
- changed (7): fn:adminRingCustomer, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:functions/adminRingCustomer.js, code:functions/index.js#fn:adminRingCustomer, code:scripts/verifyInvariants.mjs#checks, code:src/AdminPanel.jsx#AdminNotify
- added (18): code:functions/index.js#closeDriverStyleRing, code:scripts/serverTests/adminRingCustomer.cjs#Module, code:scripts/serverTests/adminRingCustomer.cjs#path, code:scripts/serverTests/adminRingCustomer.cjs#store, code:scripts/serverTests/adminRingCustomer.cjs#col, code:scripts/serverTests/adminRingCustomer.cjs#STAMP, code:scripts/serverTests/adminRingCustomer.cjs#autoId, code:scripts/serverTests/adminRingCustomer.cjs#HttpsError, code:scripts/serverTests/adminRingCustomer.cjs#makeQuery, code:scripts/serverTests/adminRingCustomer.cjs#fakeDb, code:scripts/serverTests/adminRingCustomer.cjs#sent, code:scripts/serverTests/adminRingCustomer.cjs#failToken, code:scripts/serverTests/adminRingCustomer.cjs#real, code:scripts/serverTests/adminRingCustomer.cjs#other, code:scripts/serverTests/adminRingCustomer.cjs#fns, code:scripts/serverTests/adminRingCustomer.cjs#call, code:scripts/serverTests/adminRingCustomer.cjs#admin, code:scripts/serverTests/adminRingCustomer.cjs#cus
- removed (1): code:scripts/serverTests/adminRingCustomer.cjs

## 2027-01-01 -- Speed: scoped throttled bookings/drivers/withdrawals/recharge lists for customer and driver phones, html.lite on low-end phones (N162)
- changed (10): file:index.html, file:src/firestoreStore.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:index.html, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#App, code:src/firestoreStore.js#imports, code:src/index.css
- added (2): code:src/firestoreStore.js#subscribeQueries, code:src/mergedList.js

## 2027-01-01 -- Pickup chosen at once: warm address functions, spinner on suggestion tap, current location no longer waits for the address (N163)
- changed (7): file:src/firebaseClient.js, code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/App.jsx#imports, code:src/App.jsx#LocationField, code:src/App.jsx#CustomerBooking
- added (2): code:src/firebaseClient.js#geoWarmedAt, code:src/firebaseClient.js#warmGeoFunctions

## 2027-01-02 -- Added docs/VEHICLE_IMAGE_PROMPTS.md: owner's prompt pack for generating 17 vehicle-category pictures (docs only, no app change)
- added (1): code:docs/VEHICLE_IMAGE_PROMPTS.md

## 2027-01-02 -- Realistic 3D-style vehicle pictures: vehicleArt.jsx rewritten (N164), art invariant re-pointed
- changed (5): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/vehicleArt.jsx#VEHICLE_ART_SPECS, code:src/vehicleArt.jsx#CategoryVehicleArt
- added (4): code:src/vehicleArt.jsx#S, code:src/vehicleArt.jsx#CX, code:src/vehicleArt.jsx#CZ, code:src/vehicleArt.jsx#OUT
- removed (12): code:src/vehicleArt.jsx#INK, code:src/vehicleArt.jsx#GLASS_TOP, code:src/vehicleArt.jsx#GLASS_BOT, code:src/vehicleArt.jsx#OUTLINE, code:src/vehicleArt.jsx#GROUND, code:src/vehicleArt.jsx#WHEEL_R, code:src/vehicleArt.jsx#WHEEL_Y, code:src/vehicleArt.jsx#FLOOR, code:src/vehicleArt.jsx#CAB_BOTTOM, code:src/vehicleArt.jsx#DEPTH, code:src/vehicleArt.jsx#RISE, code:src/vehicleArt.jsx#ThreeWheelerArt

## 2027-01-02 -- Vehicle list uses the owner's generated vehicle pictures (public/vehicles/cat-N.webp) for 15 categories; drawings stay as fallback (N165)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/vehicleArt.jsx#CategoryVehicleArt
- added (16): code:src/vehicleArt.jsx#VEHICLE_PHOTO_CATEGORIES, code:public/vehicles/cat-0.webp, code:public/vehicles/cat-1.webp, code:public/vehicles/cat-10.webp, code:public/vehicles/cat-11.webp, code:public/vehicles/cat-12.webp, code:public/vehicles/cat-14.webp, code:public/vehicles/cat-15.webp, code:public/vehicles/cat-2.webp, code:public/vehicles/cat-3.webp, code:public/vehicles/cat-4.webp, code:public/vehicles/cat-5.webp, code:public/vehicles/cat-6.webp, code:public/vehicles/cat-7.webp, code:public/vehicles/cat-8.webp, code:public/vehicles/cat-9.webp

## 2027-01-02 -- Vehicle pictures also for categories 13 and 16 (owner's duplicate images) (N165)
- changed (4): code:CLAUDE.md, code:docs/SYSTEM_CONTRACTS.md, code:scripts/verifyInvariants.mjs#checks, code:src/vehicleArt.jsx#VEHICLE_PHOTO_CATEGORIES
- added (2): code:public/vehicles/cat-13.webp, code:public/vehicles/cat-16.webp
