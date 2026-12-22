// Shared facts + text for the Apna Transport website (English + Hindi).
// RULE: every sentence here must match what the app does TODAY. When the app changes, change the line here too (docs/SYSTEM_CONTRACTS.md N100).

export const SITE = {
  base: "https://www.apnatransportapp.in",
  name: "Apna Transport",
  play: "https://play.google.com/store/apps/details?id=com.apnatransport.app&referrer=utm_source%3Dwebsite%26utm_medium%3Dorganic%26utm_campaign%3Dapnatransport_com",
  playCustomer: "https://play.google.com/store/apps/details?id=com.apnatransport.app&referrer=utm_source%3Dwebsite%26utm_medium%3Dorganic%26utm_campaign%3Dwebsite_customer",
  playDriver: "https://play.google.com/store/apps/details?id=com.apnatransport.app&referrer=utm_source%3Dwebsite%26utm_medium%3Dorganic%26utm_campaign%3Dwebsite_driver",
  // Owner 2026-12-22: the "Book now" button opens the app's own web version, so a customer can book straight from the website (N124); /book skips the role choice and never redirects to Play. It is the app's site, NOT the website's own hosting site.
  book: "https://sarthi-transport-74865.web.app/book",
  phone: "+917972399892",
  phoneShow: "+91 79723 99892",
  wa: "https://wa.me/919185220988",
  waShow: "+91 91852 20988",
  email: "sarthitransport726@gmail.com",
  // Owner 2026-12-14: social profiles shown in the footer, on /contact and in the Organization JSON-LD (sameAs).
  youtube: "https://www.youtube.com/@APNA_TRANSPORT",
  instagram: "https://www.instagram.com/apna_transport_/",
  linkedin: "https://www.linkedin.com/company/apnatransportapp",
  // Owner 2026-12-17: the legal pages are served from the website's own domain (build.mjs copies public/privacy.html, terms.html and delete-data.html
  // into dist unchanged -- ONE source, the app's own copies; the old web.app addresses keep working for Play Console / Meta).
  privacy: "https://www.apnatransportapp.in/privacy",
  terms: "https://www.apnatransportapp.in/terms",
  deleteData: "https://www.apnatransportapp.in/delete-data",
  // Visit tracking (owner 2026-12-17). EMPTY = nothing is loaded and no consent banner shows. Paste a GA4 id ("G-XXXXXXXXXX") and / or a Meta pixel id (digits) to switch it on;
  // the scripts then load ONLY after the visitor taps Accept. The Privacy Policy must mention it before you do (legal text, not edited here).
  ga4: "",
  metaPixel: "",
};

// The 17 customer categories, light -> heavy (the app's own table: src/App.jsx CUSTOMER_LIST_CATEGORY_*).
// size = approximate body length x width x height in feet (the app's own VEHICLE_MODEL_SPECS); actual vehicles vary.
export const CATEGORIES = [
  { en: "3 wheeler", hi: "3 व्हीलर", kg: "500", size: "5.5 × 4.5 × 4.5", useEn: "Small parcels, shop deliveries, a few boxes or a small appliance", useHi: "छोटे पार्सल, दुकान की डिलीवरी, कुछ डिब्बे या छोटा उपकरण" },
  { en: "Mini truck", hi: "मिनी ट्रक", kg: "750", size: "7 × 4.5 × 4.5", useEn: "Small shop stock, a few cartons, a washing machine or a fridge", useHi: "दुकान का छोटा माल, कुछ कार्टन, वॉशिंग मशीन या फ्रिज" },
  { en: "Mini pickup", hi: "मिनी पिकअप", kg: "1000", size: "7–7.5 × 4.5 × 4.5–5", useEn: "Bigger shop loads, furniture pieces, one-room shifting items", useHi: "दुकान का बड़ा माल, फर्नीचर, एक कमरे का सामान" },
  { en: "Pickup", hi: "पिकअप", kg: "1200", size: "7.5 × 4.5 × 5", useEn: "Vegetables and fruit, packed goods, 1 BHK shifting", useHi: "सब्ज़ी-फल, पैक किया माल, 1 BHK शिफ्टिंग" },
  { en: "Pickup 8ft", hi: "पिकअप 8 फीट", kg: "1700", size: "8 × 5 × 5", useEn: "Heavier cartons, agricultural produce, 1–2 BHK shifting", useHi: "भारी कार्टन, कृषि उपज, 1–2 BHK शिफ्टिंग" },
  { en: "Pickup 9ft", hi: "पिकअप 9 फीट", kg: "2000", size: "8.5 × 5 × 5.5", useEn: "Longer or heavier goods, building material in small quantity", useHi: "लंबा या भारी माल, थोड़ी मात्रा में निर्माण सामग्री" },
  { en: "10ft truck", hi: "10 फीट ट्रक", kg: "2500", size: "10 × 5.5 × 6", useEn: "2 BHK shifting, wholesale cartons, machinery parts", useHi: "2 BHK शिफ्टिंग, थोक कार्टन, मशीन के पुर्ज़े" },
  { en: "14ft truck", hi: "14 फीट ट्रक", kg: "4000", size: "14 × 6 × 6.5", useEn: "3 BHK shifting, large wholesale loads, factory goods", useHi: "3 BHK शिफ्टिंग, बड़ा थोक माल, फैक्ट्री का माल" },
  { en: "20ft container", hi: "20 फीट कंटेनर", kg: "7500", size: "20 × 6.5 × 7.5", useEn: "Covered loads over long distances, bulky or weather-sensitive goods", useHi: "लंबी दूरी का ढका माल, भारी या मौसम से बचाने वाला माल" },
  { en: "6 wheeler", hi: "6 चक्का", kg: "10000", size: "17.5 × 7 × 7.5", useEn: "Heavy loads such as steel, tiles, bagged goods", useHi: "स्टील, टाइल्स, बोरी वाला माल जैसा भारी लोड" },
  { en: "22ft truck", hi: "22 फीट ट्रक", kg: "12000", size: "22 × 7.5 × 7.5", useEn: "Heavy bulk and industrial loads, large furniture or machinery", useHi: "भारी बल्क और औद्योगिक माल, बड़ा फर्नीचर या मशीनरी" },
  { en: "10 wheeler", hi: "10 चक्का", kg: "16000", size: "24 × 7.5 × 7.5", useEn: "Very heavy loads such as steel, cement and long-distance freight", useHi: "स्टील, सीमेंट जैसा बहुत भारी माल और लंबी दूरी का फ्रेट" },
  { en: "32ft MXL container", hi: "32 फीट MXL कंटेनर", kg: "18000", size: "32 × 8 × 8", useEn: "Large covered loads and warehouse freight over long distances", useHi: "बड़े ढके लोड और लंबी दूरी का गोदाम माल" },
  { en: "20 ton container", hi: "20 टन कंटेनर", kg: "20000", size: "32 × 7.5 × 8", useEn: "Large industrial and warehouse loads over long distances", useHi: "बड़े औद्योगिक और गोदाम के लोड, लंबी दूरी" },
  { en: "12/14 wheeler", hi: "12/14 चक्का", kg: "25000", size: "34–36 × 8 × 8–8.5", useEn: "Very heavy bulk cargo and long-haul freight", useHi: "बहुत भारी बल्क माल और लंबी दूरी की माल ढुलाई" },
  { en: "16 wheeler", hi: "16 चक्का", kg: "32000", size: "40 × 8 × 8.5", useEn: "Heaviest standard freight, full trailer loads", useHi: "सबसे भारी सामान्य माल, पूरे ट्रेलर का लोड" },
  { en: "32t+ truck", hi: "32 टन+ ट्रक", kg: "above 32000", size: "40 × 8.5 × 9", useEn: "Oversized or extra-heavy cargo above 32 ton", useHi: "32 टन से ऊपर का बड़ा या अत्यधिक भारी माल" },
];

// FAQ: used by the FAQ page, the home page (first 5) and the FAQPage structured data. Short answers only.
export const FAQ = [
  { q: ["What is Apna Transport?", "अपना ट्रांसपोर्ट क्या है?"], a: ["A mobile app that connects people who need goods moved with goods-vehicle drivers and transporters. We are a mediator, not a carrier.", "एक मोबाइल ऐप जो माल भेजने वालों को माल गाड़ी के ड्राइवरों और ट्रांसपोर्टरों से जोड़ता है। हम मध्यस्थ हैं, ट्रांसपोर्ट कंपनी नहीं।"] },
  { q: ["Is it free? Is there a commission?", "क्या यह मुफ़्त है? क्या कमीशन लगता है?"], a: ["Free for customers and drivers. No commission on trip fares: the customer pays the agreed fare to the driver directly.", "ग्राहक और ड्राइवर दोनों के लिए मुफ़्त। ट्रिप के किराये पर कोई कमीशन नहीं: ग्राहक तय किराया सीधे ड्राइवर को देता है।"] },
  { q: ["Where does it work?", "यह कहाँ काम करता है?"], a: ["Pickups in Pune and nearby areas such as Pimpri-Chinchwad, Hinjewadi, Hadapsar and Chakan. The drop can be anywhere in India.", "पिकअप पुणे और आसपास के इलाकों (पिंपरी-चिंचवड, हिंजवडी, हडपसर, चाकण) में। ड्रॉप पूरे भारत में कहीं भी।"] },
  { q: ["How do I book?", "बुक कैसे करूँ?"], a: ["Log in with your mobile number and OTP, enter the pickup, choose a vehicle, enter the drop and tap Send. Nearby drivers send their fares; you choose one, then share the pickup OTP at pickup.", "मोबाइल नंबर और OTP से लॉगिन करें, पिकअप डालें, गाड़ी चुनें, ड्रॉप डालें और भेजें दबाएँ। आस-पास के ड्राइवर अपना भाड़ा भेजते हैं; आप एक चुनें और पिकअप पर OTP दें।"] },
  { q: ["How is the fare decided?", "किराया कैसे तय होता है?"], a: ["Nearby drivers send their own fare after you book. You see them as they arrive and choose one. If you have not chosen two minutes after the first fare arrives, the app books the best fare from a nearby driver for you. The app shows no price before booking. You can cancel a booking at any time.", "बुकिंग के बाद आस-पास के ड्राइवर अपना भाड़ा भेजते हैं। आप उन्हें आते हुए देखते हैं और एक चुनते हैं। पहला भाड़ा आने के दो मिनट तक आपने नहीं चुना तो ऐप पास के ड्राइवर का सबसे अच्छा भाड़ा आपके लिए बुक कर देता है। बुकिंग से पहले ऐप कीमत नहीं दिखाता। बुकिंग कभी भी कैंसिल की जा सकती है।"] },
  { q: ["How do I pay?", "भुगतान कैसे करूँ?"], a: ["Pay the driver directly, as agreed. The app does not collect the fare or store card details.", "तय के अनुसार ड्राइवर को सीधे भुगतान करें। ऐप किराया नहीं लेता और कार्ड की जानकारी सेव नहीं करता।"] },
  { q: ["What is the pickup OTP?", "पिकअप OTP क्या है?"], a: ["A 4-digit code on your phone. Give it to the driver at pickup to start the trip. It works only after the fare is entered.", "आपके फ़ोन पर 4 अंकों का कोड। ट्रिप शुरू करने के लिए पिकअप पर ड्राइवर को दें। यह किराया डालने के बाद ही चलता है।"] },
  { q: ["What if no driver sends a fare?", "कोई ड्राइवर भाड़ा न भेजे तो?"], a: ["We widen the search to more vehicles. If no driver is chosen within an hour, the request closes and you can book again.", "हम और गाड़ियों तक खोज बढ़ाते हैं। एक घंटे में कोई ड्राइवर न चुना जाए तो रिक्वेस्ट बंद हो जाती है और आप फिर बुक कर सकते हैं।"] },
  { q: ["Can I book for a later day?", "क्या बाद के दिन के लिए बुक कर सकता हूँ?"], a: ["Yes. Advance Booking: tomorrow, the day after or in 3 days, pickup at 8:00 AM.", "हाँ। एडवांस बुकिंग: कल, परसों या 3 दिन बाद, पिकअप सुबह 8:00 बजे।"] },
  { q: ["What is Round trip?", "राउंड ट्रिप क्या है?"], a: ["The vehicle goes to the drop and comes back to the pickup. Tick Round trip on the first screen, before the pickup.", "गाड़ी ड्रॉप तक जाकर पिकअप पर लौटती है। पिकअप से पहले पहली स्क्रीन पर राउंड ट्रिप टिक करें।"] },
  { q: ["Can I track my goods?", "क्या माल को ट्रैक कर सकता हूँ?"], a: ["Yes. You see the vehicle live on the map during the trip.", "हाँ। ट्रिप के दौरान मैप पर गाड़ी लाइव दिखती है।"] },
  { q: ["Which vehicle should I choose?", "कौन सी गाड़ी चुनूँ?"], a: ["Choose by weight and size. If unsure, go one category up. See the Vehicles page.", "वज़न और आकार के हिसाब से चुनें। संदेह हो तो एक श्रेणी ऊपर लें। गाड़ियाँ पेज देखें।"] },
  { q: ["Is there an iPhone app? Which languages?", "क्या iPhone ऐप है? कौन सी भाषाएँ?"], a: ["Android only for now. English, Hindi and Marathi.", "अभी सिर्फ़ Android। अंग्रेज़ी, हिंदी और मराठी।"] },
  { q: ["How do I become a driver?", "ड्राइवर कैसे बनूँ?"], a: ["Install the app, choose Partner (Driver and Owner), sign up with your mobile and OTP, and fill the form: photo, driving licence photo, vehicle model and registration number. Our team approves it, then switch Duty on.", "ऐप इंस्टॉल करें, पार्टनर (ड्राइवर और ओनर) चुनें, मोबाइल और OTP से साइन-अप करें और फॉर्म भरें: फोटो, ड्राइविंग लाइसेंस की फोटो, गाड़ी का मॉडल और रजिस्ट्रेशन नंबर। हमारी टीम अप्रूव करती है, फिर ड्यूटी ऑन करें।"] },
  { q: ["Why am I not getting loads?", "मुझे लोड क्यों नहीं मिल रहे?"], a: ["Check: Duty is on, KYC is approved and complete, you are free, you are near the pickup, the category suits your vehicle, and notification, location and battery permissions are allowed.", "जाँचें: ड्यूटी ऑन है, KYC अप्रूव और पूरा है, आप खाली हैं, आप पिकअप के पास हैं, श्रेणी आपकी गाड़ी से मेल खाती है, और नोटिफ़िकेशन, लोकेशन व बैटरी की अनुमतियाँ चालू हैं।"] },
  { q: ["I own several vehicles. Can I join?", "मेरे पास कई गाड़ियाँ हैं। क्या जुड़ सकता हूँ?"], a: ["Yes. Add each vehicle and its driver in the app. Loads ring on your phone; you pick the vehicle and the driver gets the trip on WhatsApp.", "हाँ। ऐप में हर गाड़ी और उसका ड्राइवर जोड़ें। लोड आपके फ़ोन पर बजते हैं; आप गाड़ी चुनते हैं और ड्राइवर को ट्रिप WhatsApp पर मिलती है।"] },
  { q: ["Who is responsible for my goods?", "माल की ज़िम्मेदारी किसकी है?"], a: ["Apna Transport is a technology platform and not the carrier. Read the Terms of Use for each side's responsibilities.", "अपना ट्रांसपोर्ट एक टेक्नोलॉजी प्लेटफ़ॉर्म है, वाहक नहीं। हर पक्ष की ज़िम्मेदारियों के लिए उपयोग की शर्तें पढ़ें।"] },
  { q: ["How is my data used?", "मेरा डेटा कैसे इस्तेमाल होता है?"], a: ["See the Privacy Policy. You can request deletion on the Delete your data page.", "प्राइवेसी पॉलिसी देखें। डेटा हटाने का अनुरोध डेटा हटाएँ पेज पर करें।"] },
  { q: ["How do I contact support?", "सपोर्ट से कैसे संपर्क करूँ?"], a: ["WhatsApp Support in the app, call +91 79723 99892, or email sarthitransport726@gmail.com.", "ऐप में WhatsApp सपोर्ट, +91 79723 99892 पर कॉल, या sarthitransport726@gmail.com पर ईमेल।"] },
];
