// Builds the static website for www.apnatransport.com into website/dist (English at /, Hindi at /hi/).
//   node website/build.mjs
// No framework, no client JavaScript: every page is plain HTML + one small stylesheet, so it loads fast and Google can read all of it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITE, CATEGORIES, FAQ } from "./content.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, "dist");
const LASTMOD = new Date().toISOString().slice(0, 10);

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

// ---------------------------------------------------------------- pages
// Each page: { path, nav?, title:[en,hi], desc:[en,hi], body:(t,u)=>html, schema?:(lang)=>[objects], crumb:[en,hi] }
const pages = [];
const P = (p) => pages.push(p);

const stepList = (items) => `<ol class="steps">${items.map(([h, d], i) => `<li><span class="n">${i + 1}</span><div><h3>${h}</h3><p>${d}</p></div></li>`).join("")}</ol>`;
const svg = (d, extra = "") => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}${extra}</svg>`;
const ICON = {
  link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>'),
  call: svg('<path d="M6 3h3l2 5-2 1.5a11 11 0 0 0 5.500 5.500L16 13l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z"/>'),
  percent: svg('<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.500"/><circle cx="17" cy="17" r="2.500"/>'),
  shield: svg('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.500-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>'),
  otp: svg('<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1.200"/>'),
  pin: svg('<path d="M12 21s-7-6.200-7-11a7 7 0 0 1 14 0c0 4.800-7 11-7 11z"/><circle cx="12" cy="10" r="2.500"/>'),
  truck: svg('<path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>'),
  chat: svg('<path d="M4 5h16v11H9l-5 4z"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  wallet: svg('<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 7l12-3v3"/><circle cx="17" cy="13.500" r="1"/>'),
};
const cards = (items) => `<div class="grid">${items.map(([h, d, ic, tone]) => `<div class="card">${ic ? `<div class="ic ${tone || ""}">${ICON[ic]}</div>` : ""}<h3>${h}</h3><p>${d}</p></div>`).join("")}</div>`;
const faqHtml = (list, lang) => list.map((f) => `<details><summary>${f.q[lang === "hi" ? 1 : 0]}</summary><p>${f.a[lang === "hi" ? 1 : 0]}</p></details>`).join("");

// ---- HOME
P({
  path: "/", crumb: ["Home", "होम"], cta: "general",
  title: ["Apna Transport – Book Mini Truck, Pickup & Goods Vehicle in Pune | No Commission", "अपना ट्रांसपोर्ट – पुणे में मिनी ट्रक, पिकअप और माल गाड़ी बुक करें | कोई कमीशन नहीं"],
  desc: ["Book a tempo, mini truck, pickup or truck in Pune with the Apna Transport app. We only connect you with the driver: you agree the fare, pay the driver directly, no commission.", "अपना ट्रांसपोर्ट ऐप से पुणे में टेम्पो, मिनी ट्रक, पिकअप या ट्रक बुक करें। हम सिर्फ़ आपको ड्राइवर से जोड़ते हैं: किराया आप तय करें, भुगतान सीधे ड्राइवर को, कोई कमीशन नहीं।"],
  body: (t, u, lang) => `
<section class="hero"><div class="wrap hero-in">
  <div class="hero-copy">
    <p class="kicker">${t("Goods transport app · Pune", "माल ढुलाई ऐप · पुणे")}</p>
    <h1>${t("Find a goods vehicle in Pune in minutes.", "पुणे में मिनटों में माल गाड़ी पाएँ।")} <mark class="plate">${t("Pay the driver directly.", "भुगतान सीधे ड्राइवर को।")}</mark></h1>
    <p class="lead">${t("Apna Transport is the mediator that connects you with local drivers. You agree the fare with the driver, and we take no commission. Drop anywhere in India.", "अपना ट्रांसपोर्ट वह मध्यस्थ है जो आपको स्थानीय ड्राइवरों से जोड़ता है। किराया आप ड्राइवर से तय करते हैं और हम कोई कमीशन नहीं लेते। ड्रॉप पूरे भारत में।")}</p>
    <p class="cta-row">${playBtn(t, "general", "hero")} <a class="btn ghost" href="${u("/how-it-works")}">${t("See how it works", "कैसे काम करता है")}</a></p>
    <p class="small">${t("Free for customers · Android · English, हिन्दी, मराठी", "ग्राहकों के लिए मुफ़्त · Android · English, हिन्दी, मराठी")} · ${t("Drive a vehicle?", "गाड़ी चलाते हैं?")} <a href="${u("/drivers")}"><b>${t("Start earning →", "कमाना शुरू करें →")}</b></a></p>
  </div>
  <div class="hero-art" aria-hidden="true">
    <div class="road"></div>
    <div class="phone"><div class="ph-top"></div>
      <div class="ph-hd"><i></i>Apna Transport</div>
      <div class="ph-row"><b>${t("Pickup", "पिकअप")}</b> ${t("Hinjewadi, Pune", "हिंजवडी, पुणे")}</div>
      <div class="ph-veh on"><span>${t("Pickup", "पिकअप")}<em>6 ${t("min away", "मिनट दूर")}</em></span><span class="kg">1200 kg</span></div>
      <div class="ph-veh"><span>${t("10ft truck", "10 फीट ट्रक")}<em>9 ${t("min away", "मिनट दूर")}</em></span><span class="kg">2500 kg</span></div>
      <div class="ph-row"><b>${t("Drop", "ड्रॉप")}</b> ${t("Mumbai", "मुंबई")}</div>
      <div class="ph-btn">${t("Book now", "अभी बुक करें")}</div>
    </div>
    <div class="float a">${ICON.shield}${t("Verified driver", "जाँचा हुआ ड्राइवर")}</div>
    <div class="float b">${ICON.pin}${t("Live on map", "मैप पर लाइव")}</div>
  </div>
</div></section>

<section class="trust"><div class="wrap trust-in">
  <div>${ICON.percent}<p><b>${t("0% commission", "0% कमीशन")}</b><span>${t("on trip fares", "ट्रिप के किराये पर")}</span></p></div>
  <div>${ICON.shield}<p><b>${t("Verified drivers", "जाँचे हुए ड्राइवर")}</b><span>${t("KYC approved", "KYC अप्रूव")}</span></p></div>
  <div>${ICON.pin}<p><b>${t("Live tracking", "लाइव ट्रैकिंग")}</b><span>${t("on the map", "मैप पर")}</span></p></div>
  <div>${ICON.wallet}<p><b>${t("Free for customers", "ग्राहकों के लिए मुफ़्त")}</b><span>${t("pay only the driver", "भुगतान सिर्फ़ ड्राइवर को")}</span></p></div>
</div></section>

<section class="sec"><div class="wrap">
  <div class="sec-head"><p class="kicker">${t("How we work", "हम कैसे काम करते हैं")}</p><h2>${t("We only connect you. Nothing is taken from the fare.", "हम सिर्फ़ आपको जोड़ते हैं। किराये से कुछ नहीं कटता।")}</h2></div>
  ${cards([
    [t("A mediator, not a carrier", "मध्यस्थ, ट्रांसपोर्ट कंपनी नहीं"), t("Apna Transport introduces customers and independent drivers. The driver does the trip; we make the meeting happen.", "अपना ट्रांसपोर्ट ग्राहकों और स्वतंत्र ड्राइवरों की मुलाकात कराता है। ट्रिप ड्राइवर करता है; मिलाने का काम हमारा है।"), "link"],
    [t("You agree the fare", "किराया आप तय करते हैं"), t("After a driver accepts, you talk on a call and agree the fare yourselves. No hidden extras added by us.", "ड्राइवर के स्वीकार करने के बाद आप कॉल पर खुद किराया तय करते हैं। हमारी तरफ़ से कोई छिपा खर्च नहीं।"), "call", "y"],
    [t("No commission", "कोई कमीशन नहीं"), t("The customer pays the driver directly and the driver keeps the fare. We do not take a cut.", "ग्राहक सीधे ड्राइवर को देता है और किराया ड्राइवर का ही रहता है। हम हिस्सा नहीं लेते।"), "percent", "g"],
  ])}
</div></section>

<section class="sec alt"><div class="wrap">
  <div class="sec-head"><p class="kicker">${t("Booking", "बुकिंग")}</p><h2>${t("Three steps from pickup to delivery", "पिकअप से डिलीवरी तक तीन कदम")}</h2></div>
  <div class="three">
    <div class="card"><span class="n">1</span><h3>${t("Pick pickup and vehicle", "पिकअप और गाड़ी चुनें")}</h3><p>${t("Enter the pickup in Pune and choose the vehicle that fits your load.", "पुणे में पिकअप डालें और अपने माल के हिसाब से गाड़ी चुनें।")}</p></div>
    <div class="card"><span class="n">2</span><h3>${t("Add drop, a driver accepts", "ड्रॉप डालें, ड्राइवर स्वीकार करे")}</h3><p>${t("Drop anywhere in India. Nearby drivers are alerted and the first to accept comes to you.", "ड्रॉप पूरे भारत में। पास के ड्राइवरों को अलर्ट जाता है और जो पहले स्वीकार करे वह आता है।")}</p></div>
    <div class="card"><span class="n">3</span><h3>${t("Call, agree, go", "कॉल करें, तय करें, चलें")}</h3><p>${t("Agree the fare on a call, share the pickup OTP, track the trip live.", "कॉल पर किराया तय करें, पिकअप OTP दें, ट्रिप लाइव देखें।")}</p></div>
  </div>
  <p class="cta-row">${playBtn(t, "customer", "inline")} <a class="btn ghost" href="${u("/how-it-works")}">${t("Full process, step by step", "पूरा प्रोसेस, स्टेप बाय स्टेप")}</a></p>
</div></section>

<section class="sec"><div class="wrap">
  <div class="sec-head"><p class="kicker">${t("Who it is for", "यह किसके लिए है")}</p><h2>${t("Two sides, one app", "दो पक्ष, एक ऐप")}</h2></div>
  <div class="grid2">
    <div class="card aud cus"><div class="aud-h">${ICON.user}<p class="kicker">${t("For customers", "ग्राहकों के लिए")}</p></div><div class="aud-b"><h3>${t("Need to move goods?", "माल भेजना है?")}</h3>
      <ul class="tick"><li>${t("Shops, wholesalers, factories and families shifting homes", "दुकानदार, थोक व्यापारी, फैक्ट्री और घर शिफ्ट करने वाले परिवार")}</li><li>${t("14 vehicle sizes, from a 3 wheeler to a heavy truck", "3 व्हीलर से भारी ट्रक तक 14 गाड़ी साइज़")}</li><li>${t("Round trip and advance booking", "राउंड ट्रिप और एडवांस बुकिंग")}</li></ul>
      <p>${playBtn(t, "customer", "incard")} <a class="more" href="${u("/book-a-vehicle")}">${t("Learn more →", "और जानें →")}</a></p></div></div>
    <div class="card aud drv"><div class="aud-h">${ICON.truck}<p class="kicker">${t("For drivers and owners", "ड्राइवर और मालिकों के लिए")}</p></div><div class="aud-b"><h3>${t("Own a goods vehicle?", "माल गाड़ी के मालिक हैं?")}</h3>
      <ul class="tick"><li>${t("Loads come to your phone, near where you are", "लोड आपके फ़ोन पर, आपके पास के")}</li><li>${t("Keep the full fare: no commission on trips", "पूरा किराया आपका: ट्रिप पर कोई कमीशन नहीं")}</li><li>${t("Several vehicles? Manage them from one account", "कई गाड़ियाँ? एक अकाउंट से संभालें")}</li></ul>
      <p>${playBtn(t, "driver", "incard")} <a class="more" href="${u("/drivers")}">${t("How to join →", "कैसे जुड़ें →")}</a></p></div></div>
  </div>
</div></section>

<section class="sec alt"><div class="wrap">
  <div class="sec-head"><p class="kicker">${t("Vehicles", "गाड़ियाँ")}</p><h2>${t("Pick the size that fits your load", "अपने माल के हिसाब से साइज़ चुनें")}</h2><p>${t("From small loading autos to heavy trailers, each with its weight limit and body size.", "छोटे लोडिंग ऑटो से भारी ट्रेलर तक, हर एक की वज़न सीमा और बॉडी साइज़ के साथ।")}</p></div>
  <div class="chips">${CATEGORIES.map((c) => `<span class="chip">${lang === "hi" ? c.hi : c.en}<i>${c.kg}${c.kg.startsWith("above") ? "" : " kg"}</i></span>`).join("")}</div>
  <p><a class="btn ghost" href="${u("/vehicles")}">${t("See sizes and what each one carries", "हर गाड़ी का साइज़ और क्षमता देखें")}</a></p>
</div></section>

<section class="sec"><div class="wrap">
  <div class="sec-head"><p class="kicker">${t("Trust", "भरोसा")}</p><h2>${t("Built to be trusted", "भरोसे के लिए बनाया गया")}</h2></div>
  ${cards([
    [t("Drivers are checked", "ड्राइवरों की जाँच"), t("Every driver submits documents that our team approves before accepting loads.", "हर ड्राइवर दस्तावेज़ देता है, जिन्हें हमारी टीम अप्रूव करती है; इसके बाद ही वह लोड स्वीकार कर सकता है।"), "shield", "g"],
    [t("Pickup OTP", "पिकअप OTP"), t("Your trip starts only when the driver enters the OTP shown on your phone.", "आपकी ट्रिप तभी शुरू होती है जब ड्राइवर आपके फ़ोन पर दिखा OTP डाले।"), "otp"],
    [t("Follow the trip live", "ट्रिप लाइव देखें"), t("See the vehicle on the map from pickup to drop.", "पिकअप से ड्रॉप तक मैप पर गाड़ी देखें।"), "pin", "y"],
    [t("Help when you need it", "ज़रूरत पर मदद"), t("Support on WhatsApp and phone, in Hindi and English.", "हिंदी और अंग्रेज़ी में WhatsApp और फ़ोन पर सपोर्ट।"), "chat"],
  ])}
</div></section>

<section class="sec alt"><div class="wrap page-narrow">
  <div class="sec-head"><p class="kicker">FAQ</p><h2>${t("Common questions", "आम सवाल")}</h2></div>
  ${faqHtml(FAQ.slice(0, 6), lang)}<p><a href="${u("/faq")}"><b>${t("All questions →", "सभी सवाल →")}</b></a></p>
</div></section>`,
});

// ---- shared pieces
const PLAY_ICON = '<svg class="pi" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#34a853" d="M3.6 2.4 13.3 12 3.6 21.6a1.5 1.5 0 0 1-.6-1.2V3.6c0-.5.2-.9.6-1.2z"/><path fill="#fbbc04" d="m17 8.3-3.7 3.7L17 15.7l4-2.3c1-.6 1-2.2 0-2.8z"/><path fill="#ea4335" d="M13.3 12 3.6 21.6c.4.4 1 .5 1.6.2l11.8-6.1z"/><path fill="#4285f4" d="M17 8.3 5.2 2.2c-.6-.3-1.2-.2-1.6.2L13.3 12z"/></svg>';
// The ONE way a download / get-the-app button is made: always a link to the Play Store listing (kind picks the tracking tag).
function playBtn(t, kind, where) {
  const href = kind === "driver" ? SITE.playDriver : kind === "customer" ? SITE.playCustomer : SITE.play;
  const label = kind === "driver" ? t("Get the app on Google Play", "Google Play से ऐप पाएँ") : t("Get it on Google Play", "Google Play पर पाएँ");
  return `<a class="play ${where}" href="${href}" rel="noopener" data-play="${kind}">${PLAY_ICON}<span><small>${t("Free download", "मुफ़्त डाउनलोड")}</small>${label}</span></a>`;
}
const waBtn = (t, label) => `<a class="btn ghost wa" href="${SITE.wa}" rel="noopener">${label || t("Ask us on WhatsApp", "WhatsApp पर पूछें")}</a>`;
function ctaBlock(t, u, kind) {
  const head = kind === "driver" ? [t("Start getting loads near you", "अपने पास के लोड पाना शुरू करें"), t("Sign up in the app, get approved, switch Duty on. No commission on your trips.", "ऐप में साइन-अप करें, अप्रूव हों, ड्यूटी ऑन करें। आपकी ट्रिप पर कोई कमीशन नहीं।")]
    : kind === "customer" ? [t("Need a vehicle today?", "आज गाड़ी चाहिए?"), t("Book in a few minutes. Free for customers, no commission, pay the driver directly.", "कुछ ही मिनट में बुक करें। ग्राहकों के लिए मुफ़्त, कोई कमीशन नहीं, भुगतान सीधे ड्राइवर को।")]
    : [t("Ready to move your goods, or earn with your vehicle?", "माल भेजने या अपनी गाड़ी से कमाने के लिए तैयार?"), t("Download the Apna Transport app. It takes a few minutes to start.", "अपना ट्रांसपोर्ट ऐप डाउनलोड करें। शुरू करने में कुछ ही मिनट लगते हैं।")];
  return `<section class="cta"><div class="wrap"><h2>${head[0]}</h2><p>${head[1]}</p><p class="cta-row c">${playBtn(t, kind, "final")} ${waBtn(t)}</p></div></section>`;
}

// ---- HOW IT WORKS
P({
  path: "/how-it-works", cta: "general", crumb: ["How it works", "कैसे काम करता है"],
  title: ["How Apna Transport Works – Booking a Goods Vehicle Step by Step", "अपना ट्रांसपोर्ट कैसे काम करता है – माल गाड़ी बुकिंग स्टेप बाय स्टेप"],
  desc: ["The full Apna Transport process for customers and drivers: pickup, vehicle choice, drop, driver acceptance, agreed fare, pickup OTP, live tracking, round trip and advance booking.", "ग्राहकों और ड्राइवरों के लिए अपना ट्रांसपोर्ट का पूरा प्रोसेस: पिकअप, गाड़ी का चुनाव, ड्रॉप, ड्राइवर का स्वीकार करना, तय किराया, पिकअप OTP, लाइव ट्रैकिंग, राउंड ट्रिप और एडवांस बुकिंग।"],
  body: (t, u, lang) => `
<section class="wrap page"><h1>${t("How Apna Transport works", "अपना ट्रांसपोर्ट कैसे काम करता है")}</h1>
<p class="lead">${t("This page explains the whole journey of a booking, from the customer's first tap to the end of the trip, and what the driver sees at each point.", "यह पेज एक बुकिंग का पूरा सफ़र समझाता है, ग्राहक के पहले टैप से ट्रिप खत्म होने तक, और हर मोड़ पर ड्राइवर को क्या दिखता है।")}</p>

<p class="jump"><a class="chip" href="#customers">${t("For customers", "ग्राहकों के लिए")}</a> <a class="chip" href="#drivers">${t("For drivers", "ड्राइवरों के लिए")}</a></p>
<h2 id="customers">${t("For customers", "ग्राहकों के लिए")}</h2>
${stepList([
    [t("1. Log in with your mobile number", "1. मोबाइल नंबर से लॉगिन करें"), t("Choose Customer / Grahak, enter your name and mobile number and the OTP sent by SMS. There is no PIN or password. After you log in once you stay logged in until you log out yourself.", "कस्टमर / ग्राहक चुनें, अपना नाम, मोबाइल नंबर और SMS से आया OTP डालें। कोई PIN या पासवर्ड नहीं। एक बार लॉगिन करने के बाद आप खुद लॉगआउट करने तक लॉगिन रहते हैं।")],
    [t("2. Enter the pickup", "2. पिकअप डालें"), t("Type the pickup address or tap Use Current Location. Suggestions appear as you type, like in a maps app. Pickups are accepted inside Pune for now. Your recent trips appear on the first screen so you can repeat them with one tap.", "पिकअप का पता लिखें या मौजूदा लोकेशन इस्तेमाल करें दबाएँ। मैप ऐप की तरह लिखते ही सुझाव आते हैं। अभी पिकअप पुणे के अंदर लिए जाते हैं। पिछली ट्रिप पहली स्क्रीन पर दिखती हैं, एक टैप में दोहराई जा सकती हैं।")],
    [t("3. Choose the vehicle category", "3. गाड़ी की श्रेणी चुनें"), t("You see one row per category with its weight limit and how many minutes away the nearest vehicle is. Tap the one that fits your goods. Tap once and you move to the drop.", "हर श्रेणी की एक पंक्ति दिखती है, वज़न सीमा और सबसे पास की गाड़ी कितने मिनट दूर है, इसके साथ। अपने माल के हिसाब से वाली पर टैप करें। एक टैप से आप ड्रॉप पर पहुँच जाते हैं।")],
    [t("4. Enter the drop", "4. ड्रॉप डालें"), t("The drop can be anywhere in India. The app shows the distance. If you want the vehicle to come back, tick Round trip on the very first screen before the pickup. For a later day, switch to Advance Booking at the top.", "ड्रॉप पूरे भारत में कहीं भी हो सकता है। ऐप दूरी दिखाता है। गाड़ी को वापस भी आना है तो पिकअप से पहले पहली स्क्रीन पर राउंड ट्रिप टिक करें। किसी और दिन के लिए ऊपर से एडवांस बुकिंग चुनें।")],
    [t("5. Tap Book now", "5. अभी बुक करें दबाएँ"), t("Nearby drivers with a suitable vehicle are alerted on their phones. If nobody accepts, we widen the search to more vehicles. If still nobody accepts within an hour, the request closes and you can book again.", "पास के उपयुक्त गाड़ी वाले ड्राइवरों के फ़ोन पर अलर्ट जाता है। कोई स्वीकार न करे तो हम और गाड़ियों तक खोज बढ़ाते हैं। फिर भी एक घंटे में कोई स्वीकार न करे तो रिक्वेस्ट बंद हो जाती है और आप फिर बुक कर सकते हैं।")],
    [t("6. A driver accepts", "6. ड्राइवर स्वीकार करता है"), t("You see the driver's name and vehicle. The first driver to accept gets the trip; the others stop seeing it.", "आपको ड्राइवर का नाम और गाड़ी दिखती है। जो ड्राइवर पहले स्वीकार करता है उसे ट्रिप मिलती है; बाकी को वह दिखना बंद हो जाती है।")],
    [t("7. Call and agree the fare", "7. कॉल करें और किराया तय करें"), t("A screen shows a Call button. Talk to the driver, agree the fare, and either of you enters it in the app. The fare box opens after someone taps Call. If you do not agree, use Cancel ride. If you think the entered fare is wrong, tap Wrong fare.", "एक स्क्रीन पर कॉल बटन दिखता है। ड्राइवर से बात करें, किराया तय करें, और आप में से कोई उसे ऐप में डाल दे। किसी के कॉल दबाने के बाद किराया बॉक्स खुलता है। सहमति न बने तो कैंसिल राइड दबाएँ। डाला हुआ किराया ग़लत लगे तो गलत किराया दबाएँ।")],
    [t("8. Share the pickup OTP", "8. पिकअप OTP बताएँ"), t("When the vehicle arrives, tell the driver the 4-digit OTP on your screen. The driver enters it and loading starts. A wrong OTP is refused.", "गाड़ी पहुँचने पर अपनी स्क्रीन का 4 अंकों का OTP ड्राइवर को बताएँ। ड्राइवर उसे डालता है और लोडिंग शुरू होती है। ग़लत OTP नहीं चलता।")],
    [t("9. Track and receive", "9. ट्रैक करें और माल पाएँ"), t("Follow the vehicle on the live map. The driver ends the trip at the drop (for a Round trip, once the vehicle is back at the pickup). Pay the driver directly as agreed.", "लाइव मैप पर गाड़ी को देखें। ड्राइवर ड्रॉप पर ट्रिप खत्म करता है (राउंड ट्रिप में गाड़ी के पिकअप पर लौटने पर)। जैसा तय हुआ वैसे ड्राइवर को सीधे भुगतान करें।")],
  ].map(([h, d]) => [h.replace(/^\d+\.\s*/, ""), d]))}

<h2 id="drivers">${t("For drivers", "ड्राइवरों के लिए")}</h2>
${stepList([
    [t("Sign up and get approved", "साइन-अप करें और अप्रूव हों"), t("Choose Partner (Driver and Owner), sign up with your mobile number and OTP, upload your photo and driving licence, pick your vehicle model and enter the registration number. Our team approves the form.", "पार्टनर (ड्राइवर और ओनर) चुनें, मोबाइल नंबर और OTP से साइन-अप करें, अपनी फोटो और ड्राइविंग लाइसेंस अपलोड करें, गाड़ी का मॉडल चुनें और रजिस्ट्रेशन नंबर डालें। हमारी टीम फॉर्म अप्रूव करती है।")],
    [t("Switch Duty on", "ड्यूटी ऑन करें"), t("While Duty is on, loads that match your vehicle category and are near you ring on your phone, even when the app is closed.", "ड्यूटी ऑन रहने पर आपकी गाड़ी की श्रेणी से मेल खाते और आपके पास के लोड आपके फ़ोन पर बजते हैं, ऐप बंद हो तब भी।")],
    [t("Accept in one tap", "एक टैप में स्वीकार करें"), t("You see the pickup, drop and distance. Tap Accept. The first driver to accept gets the trip.", "आपको पिकअप, ड्रॉप और दूरी दिखती है। स्वीकार करें दबाएँ। जो पहले स्वीकार करे उसे ट्रिप मिलती है।")],
    [t("Call the customer and agree the fare", "ग्राहक को कॉल करें और किराया तय करें"), t("Agree the fare and enter it in the app. The OTP step opens only after the fare is entered.", "किराया तय करें और ऐप में डालें। किराया डालने के बाद ही OTP का स्टेप खुलता है।")],
    [t("Reach the pickup, get the OTP, load", "पिकअप पहुँचें, OTP लें, माल चढ़ाएँ"), t("Enter the customer's OTP to start. The app hands you to Google Maps for the route to the drop.", "शुरू करने के लिए ग्राहक का OTP डालें। ऐप आपको ड्रॉप के रूट के लिए Google Maps पर भेजता है।")],
    [t("End the trip", "ट्रिप खत्म करें"), t("At the drop, end the trip. The customer pays you directly.", "ड्रॉप पर ट्रिप खत्म करें। ग्राहक आपको सीधे भुगतान करता है।")],
  ])}

<h2>${t("Instant booking vs advance booking", "तुरंत बुकिंग बनाम एडवांस बुकिंग")}</h2>
<div class="tablewrap"><table>
<thead><tr><th></th><th>${t("Instant (Current)", "तुरंत (करंट)")}</th><th>${t("Advance", "एडवांस")}</th></tr></thead>
<tbody>
<tr><td>${t("When", "कब")}</td><td>${t("Now", "अभी")}</td><td>${t("Tomorrow, day after tomorrow or in 3 days, 8:00 AM", "कल, परसों या 3 दिन बाद, सुबह 8:00 बजे")}</td></tr>
<tr><td>${t("Fare", "किराया")}</td><td colspan="2">${t("Agreed with the driver on a call after acceptance", "स्वीकार होने के बाद कॉल पर ड्राइवर से तय")}</td></tr>
<tr><td>${t("Round trip option", "राउंड ट्रिप विकल्प")}</td><td colspan="2">${t("Yes", "हाँ")}</td></tr>
</tbody></table></div>
<p class="small">${t("The driver is not blocked for the whole day by an advance booking, only for the time the trip needs.", "एडवांस बुकिंग से ड्राइवर पूरे दिन के लिए रुकता नहीं, सिर्फ़ ट्रिप के ज़रूरी समय के लिए।")}</p>
</section>`,
});

// ---- BOOK A VEHICLE (customers)
P({
  path: "/book-a-vehicle", cta: "customer", crumb: ["For customers", "ग्राहकों के लिए"],
  title: ["Book a Tempo, Mini Truck or Pickup in Pune – For Customers | Apna Transport", "पुणे में टेम्पो, मिनी ट्रक या पिकअप बुक करें – ग्राहकों के लिए | अपना ट्रांसपोर्ट"],
  desc: ["How customers and businesses book goods vehicles in Pune with Apna Transport: shifting, shop deliveries, wholesale loads and long-distance transport. What to keep ready and what to expect.", "ग्राहक और व्यापारी अपना ट्रांसपोर्ट से पुणे में माल गाड़ी कैसे बुक करते हैं: शिफ्टिंग, दुकान की डिलीवरी, थोक माल और लंबी दूरी की ढुलाई। क्या तैयार रखें और क्या उम्मीद करें।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("Book a goods vehicle in Pune", "पुणे में माल गाड़ी बुक करें")}</h1>
<p class="lead">${t("Whether you are shifting a house, sending stock from your shop or moving a full factory load, Apna Transport helps you find a vehicle of the right size near you and gets it to your pickup.", "घर शिफ्ट करना हो, दुकान का माल भेजना हो या फैक्ट्री का पूरा लोड, अपना ट्रांसपोर्ट आपके पास सही साइज़ की गाड़ी ढूँढकर आपके पिकअप तक पहुँचाता है।")}</p>
<h2>${t("What you can move", "क्या-क्या भेज सकते हैं")}</h2>
${cards([
    [t("House and office shifting", "घर और ऑफिस की शिफ्टिंग"), t("Pickup 8ft and 10ft truck are common for 1–2 BHK; 14ft truck for larger homes.", "1–2 BHK के लिए पिकअप 8 फीट और 10 फीट ट्रक आम हैं; बड़े घरों के लिए 14 फीट ट्रक।")],
    [t("Shop and wholesale deliveries", "दुकान और थोक की डिलीवरी"), t("Mini truck, Mini pickup and Pickup for cartons, stock and packed goods.", "कार्टन, स्टॉक और पैक माल के लिए मिनी ट्रक, मिनी पिकअप और पिकअप।")],
    [t("Factory and industrial loads", "फैक्ट्री और औद्योगिक लोड"), t("6 wheeler and container trucks for heavy and bulky goods.", "भारी और बड़े माल के लिए 6 चक्का और कंटेनर ट्रक।")],
    [t("Long-distance freight", "लंबी दूरी की माल ढुलाई"), t("Pick up in Pune and drop in any city in India.", "पुणे से पिकअप और भारत के किसी भी शहर में ड्रॉप।")],
  ])}
<h2>${t("What to keep ready", "क्या तैयार रखें")}</h2>
<ul>
<li>${t("A phone number that can receive an SMS OTP.", "SMS OTP पा सकने वाला फ़ोन नंबर।")}</li>
<li>${t("The exact pickup place and the drop place. Use a specific place such as an area, landmark, building or street, not just a city name.", "पिकअप और ड्रॉप की सही जगह। शहर के नाम की जगह कोई खास जगह जैसे इलाका, लैंडमार्क, बिल्डिंग या सड़क लिखें।")}</li>
<li>${t("The approximate weight and size of your goods, to choose the vehicle category.", "माल का अंदाज़न वज़न और आकार, ताकि सही श्रेणी चुन सकें।")}</li>
<li>${t("Someone at the pickup to give the OTP and help with loading.", "पिकअप पर कोई व्यक्ति, जो OTP दे सके और लोडिंग में मदद करे।")}</li>
<li>${t("Location permission on, so the app can show vehicles near you.", "लोकेशन की अनुमति चालू, ताकि ऐप आपके पास की गाड़ियाँ दिखा सके।")}</li>
</ul>
<h2>${t("What to expect", "क्या उम्मीद करें")}</h2>
<ul>
<li>${t("The app shows, for each category, how far the nearest vehicle is.", "ऐप हर श्रेणी में बताता है कि सबसे पास की गाड़ी कितनी दूर है।")}</li>
<li>${t("The fare is agreed with the driver on a call after the driver accepts. The app does not show a price before booking.", "ड्राइवर के स्वीकार करने के बाद कॉल पर किराया तय होता है। बुकिंग से पहले ऐप कीमत नहीं दिखाता।")}</li>
<li>${t("You pay the driver directly. Apna Transport only connects you: it does not take the trip fare and charges no commission.", "भुगतान सीधे ड्राइवर को। अपना ट्रांसपोर्ट सिर्फ़ जोड़ता है: वह ट्रिप का किराया नहीं लेता और कोई कमीशन नहीं।")}</li>
<li>${t("Availability depends on drivers on duty near you at that moment. If nobody accepts within an hour the request closes and you can try again.", "उपलब्धता उस समय आपके पास ड्यूटी पर मौजूद ड्राइवरों पर निर्भर है। एक घंटे में कोई स्वीकार न करे तो रिक्वेस्ट बंद हो जाती है और आप फिर कोशिश कर सकते हैं।")}</li>
</ul>
<p><a class="btn" href="${u("/vehicles")}">${t("Choose the right vehicle", "सही गाड़ी चुनें")}</a> <a class="btn ghost" href="${u("/fare-and-payment")}">${t("How fare and payment work", "किराया और भुगतान कैसे होता है")}</a></p>
</section>`,
});

// ---- VEHICLES
P({
  path: "/vehicles", cta: "customer", crumb: ["Vehicles", "गाड़ियाँ"],
  title: ["Goods Vehicles, Sizes & Capacity – 3 Wheeler to 16 Wheeler | Apna Transport", "माल गाड़ियाँ, साइज़ और क्षमता – 3 व्हीलर से 16 चक्का | अपना ट्रांसपोर्ट"],
  desc: ["All 14 vehicle categories on Apna Transport with weight capacity and approximate body size in feet: 3 wheeler, mini truck, pickup, 10ft and 14ft truck, 20ft container, 6 wheeler and heavy trucks.", "अपना ट्रांसपोर्ट की सभी 14 गाड़ी श्रेणियाँ, वज़न क्षमता और अंदाज़न बॉडी साइज़ (फीट में) के साथ: 3 व्हीलर, मिनी ट्रक, पिकअप, 10 और 14 फीट ट्रक, 20 फीट कंटेनर, 6 चक्का और भारी ट्रक।"],
  body: (t, u, lang) => `
<section class="wrap page"><h1>${t("Vehicles you can book", "बुक होने वाली गाड़ियाँ")}</h1>
<p class="lead">${t("Apna Transport has 14 vehicle categories. The weight limit is the maximum load of the category. The body size is the approximate loading space (length × width × height in feet); real vehicles vary a little.", "अपना ट्रांसपोर्ट में 14 गाड़ी श्रेणियाँ हैं। वज़न सीमा उस श्रेणी का अधिकतम लोड है। बॉडी साइज़ अंदाज़न लोडिंग जगह है (लंबाई × चौड़ाई × ऊँचाई, फीट में); असली गाड़ियों में थोड़ा फ़र्क़ हो सकता है।")}</p>
<div class="tablewrap"><table class="stack">
<thead><tr><th>${t("Category", "श्रेणी")}</th><th>${t("Max load", "अधिकतम लोड")}</th><th>${t("Body size (ft)", "बॉडी साइज़ (फीट)")}</th><th>${t("Typical use", "आम इस्तेमाल")}</th></tr></thead>
<tbody>${CATEGORIES.map((c) => `<tr><th scope="row">${lang === "hi" ? c.hi : c.en}</th><td data-l="${t("Max load", "अधिकतम लोड")}">${c.kg}${c.kg.startsWith("above") ? "" : " kg"}</td><td data-l="${t("Body size (ft)", "बॉडी साइज़ (फीट)")}">${c.size}</td><td data-l="${t("Typical use", "आम इस्तेमाल")}">${lang === "hi" ? c.useHi : c.useEn}</td></tr>`).join("")}</tbody></table></div>
<h2>${t("Tips for choosing", "चुनने के सुझाव")}</h2>
<ul>
<li>${t("Choose by weight first, then check that the goods fit the body size.", "पहले वज़न से चुनें, फिर देखें कि माल बॉडी साइज़ में आता है या नहीं।")}</li>
<li>${t("If your load is close to the limit, go one category up. Overloading is unsafe and drivers may refuse it.", "लोड सीमा के पास हो तो एक श्रेणी ऊपर लें। ओवरलोड असुरक्षित है और ड्राइवर मना कर सकता है।")}</li>
<li>${t("Tall or long items (poles, pipes, wardrobes) need the length and height to fit, not only the weight.", "ऊँचे या लंबे सामान (पोल, पाइप, अलमारी) के लिए सिर्फ़ वज़न नहीं, लंबाई और ऊँचाई भी फिट होनी चाहिए।")}</li>
<li>${t("For a mixed load, add up the weight of everything, including packing.", "मिले-जुले माल में पैकिंग समेत सब चीज़ों का वज़न जोड़ें।")}</li>
</ul>
<p><a href="${u("/guide/choose-the-right-goods-vehicle")}">${t("Read the full guide: choosing the right goods vehicle →", "पूरी गाइड पढ़ें: सही माल गाड़ी कैसे चुनें →")}</a></p>
</section>`,
});

// ---- DRIVERS
P({
  path: "/drivers", cta: "driver", crumb: ["For drivers", "ड्राइवरों के लिए"],
  title: ["Become an Apna Transport Driver – Get Loads in Pune on Your Phone", "अपना ट्रांसपोर्ट ड्राइवर बनें – पुणे में अपने फ़ोन पर लोड पाएँ"],
  desc: ["Own a tempo, pickup or truck? Sign up on Apna Transport, complete KYC, switch Duty on and get nearby loads on your phone. Documents needed, how approval works, and how a trip runs.", "टेम्पो, पिकअप या ट्रक के मालिक हैं? अपना ट्रांसपोर्ट पर साइन-अप करें, KYC पूरा करें, ड्यूटी ऑन करें और पास के लोड फ़ोन पर पाएँ। कौन से दस्तावेज़, अप्रूवल कैसे होता है, और ट्रिप कैसे चलती है।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("Drive with Apna Transport", "अपना ट्रांसपोर्ट के साथ चलाएँ")}</h1>
<p class="lead">${t("If you own and drive a goods vehicle, Apna Transport brings customers who need your vehicle to your phone, near where you are.", "अगर आप माल गाड़ी के मालिक और ड्राइवर हैं, तो अपना ट्रांसपोर्ट आपके फ़ोन पर, आपके पास के उन ग्राहकों को लाता है जिन्हें आपकी गाड़ी चाहिए।")}</p>
<div class="callout"><b>${t("No commission on your trips.", "आपकी ट्रिप पर कोई कमीशन नहीं।")}</b> ${t("Apna Transport only connects you with customers. The customer pays you directly and you keep the fare.", "अपना ट्रांसपोर्ट सिर्फ़ आपको ग्राहकों से जोड़ता है। ग्राहक आपको सीधे भुगतान करता है और किराया आपका रहता है।")}</div>
<h2>${t("What you need to sign up", "साइन-अप के लिए क्या चाहिए")}</h2>
<ul>
<li>${t("A mobile number that can receive an SMS OTP (no PIN or password).", "SMS OTP पा सकने वाला मोबाइल नंबर (कोई PIN या पासवर्ड नहीं)।")}</li>
<li>${t("A clear photo of yourself.", "आपकी साफ़ फोटो।")}</li>
<li>${t("A clear photo of your driving licence.", "आपके ड्राइविंग लाइसेंस की साफ़ फोटो।")}</li>
<li>${t("Your vehicle: choose the model from the list. Its weight capacity is filled in automatically. If your model is not listed, choose Other and your weight category.", "आपकी गाड़ी: सूची से मॉडल चुनें। उसकी वज़न क्षमता अपने-आप भर जाती है। आपका मॉडल सूची में न हो तो अन्य चुनें और अपनी वज़न श्रेणी चुनें।")}</li>
<li>${t("The vehicle registration number in the format MH12AB1234.", "गाड़ी का रजिस्ट्रेशन नंबर MH12AB1234 फ़ॉर्मेट में।")}</li>
<li>${t("Your confirmation that the documents are yours and correct.", "आपकी पुष्टि कि दस्तावेज़ आपके और सही हैं।")}</li>
</ul>
<p>${t("Everything is mandatory. The account is created only when the form is complete. Our team then approves your KYC. Until it is approved and complete, you cannot accept loads.", "सब कुछ अनिवार्य है। फॉर्म पूरा होने पर ही अकाउंट बनता है। इसके बाद हमारी टीम आपका KYC अप्रूव करती है। अप्रूव और पूरा होने तक आप लोड स्वीकार नहीं कर सकते।")}</p>
<h2>${t("How you get loads", "लोड कैसे मिलते हैं")}</h2>
<ul>
<li>${t("Switch Duty on. Only drivers on duty are alerted.", "ड्यूटी ऑन करें। सिर्फ़ ड्यूटी वाले ड्राइवरों को अलर्ट जाता है।")}</li>
<li>${t("A new load alerts you when its vehicle category suits yours, it is near you and you are not on another trip.", "नया लोड आपको तभी अलर्ट करता है जब उसकी गाड़ी श्रेणी आपकी गाड़ी से मेल खाए, वह आपके पास हो और आप किसी दूसरी ट्रिप पर न हों।")}</li>
<li>${t("When the app is open on its home screen, the load appears on screen with a sound; when it is closed or the phone is locked, the phone rings. For the ring to work, allow notifications, location and battery permissions. The app's load bell lists whatever is missing.", "ऐप होम स्क्रीन पर खुला हो तो लोड स्क्रीन पर आवाज़ के साथ दिखता है; ऐप बंद या फ़ोन लॉक हो तो फ़ोन बजता है। इसके लिए नोटिफ़िकेशन, लोकेशन और बैटरी की अनुमतियाँ दें। ऐप की लोड-घंटी बताती है कि क्या बाकी है।")}</li>
</ul>
<h2>${t("How a trip runs", "ट्रिप कैसे चलती है")}</h2>
${stepList([
    [t("Accept", "स्वीकार करें"), t("Tap Accept. The first driver to accept gets the trip.", "स्वीकार करें दबाएँ। जो पहले स्वीकार करे उसे ट्रिप मिलती है।")],
    [t("Call and agree the fare", "कॉल करके किराया तय करें"), t("Talk to the customer, agree the fare and enter it in the app.", "ग्राहक से बात करें, किराया तय करें और ऐप में डालें।")],
    [t("Go to the pickup, take the OTP", "पिकअप जाएँ, OTP लें"), t("Enter the 4-digit OTP the customer gives you to start loading.", "लोडिंग शुरू करने के लिए ग्राहक का दिया 4 अंकों का OTP डालें।")],
    [t("Drive to the drop", "ड्रॉप तक चलाएँ"), t("The app opens Google Maps with the route to the drop. The customer sees your live location.", "ऐप ड्रॉप के रूट के साथ Google Maps खोलता है। ग्राहक को आपकी लाइव लोकेशन दिखती है।")],
    [t("End the trip", "ट्रिप खत्म करें"), t("End the trip at the drop. The customer pays you directly.", "ड्रॉप पर ट्रिप खत्म करें। ग्राहक आपको सीधे भुगतान करता है।")],
  ])}
<h2>${t("Good to know", "जानने लायक बातें")}</h2>
<ul>
<li>${t("The app uses your location while you are on duty, so customers can see vehicles near them and you can be matched to nearby loads.", "ड्यूटी पर रहते समय ऐप आपकी लोकेशन इस्तेमाल करता है, ताकि ग्राहकों को पास की गाड़ियाँ दिखें और आपको पास के लोड मिलें।")}</li>
<li>${t("The app has a wallet for drivers. How it works is explained in the app and in the Terms of Use.", "ऐप में ड्राइवरों के लिए वॉलेट है। वह कैसे काम करता है यह ऐप और उपयोग की शर्तों में बताया गया है।")}</li>
<li>${t("Support is on WhatsApp inside the app.", "सपोर्ट ऐप के अंदर WhatsApp पर है।")}</li>
</ul>
<p>${playBtn(t, "driver", "inline")}</p>
<p class="small">${t("In the app, choose Partner (Driver and Owner) on the first screen.", "ऐप में पहली स्क्रीन पर पार्टनर (ड्राइवर और ओनर) चुनें।")}</p>
</section>`,
});

// ---- TRANSPORTERS
P({
  path: "/transporters", cta: "driver", crumb: ["For transporters", "ट्रांसपोर्टरों के लिए"],
  title: ["Apna Transport for Transporters & Fleet Owners – Manage Several Vehicles", "ट्रांसपोर्टर और फ्लीट मालिकों के लिए अपना ट्रांसपोर्ट – कई गाड़ियाँ संभालें"],
  desc: ["Fleet owners and transporters can add several vehicles, each with its own driver, to one Apna Transport account, receive loads on one phone and send trip details to the driver on WhatsApp.", "फ्लीट मालिक और ट्रांसपोर्टर एक अपना ट्रांसपोर्ट अकाउंट में कई गाड़ियाँ, हर एक के अपने ड्राइवर के साथ, जोड़ सकते हैं, एक फ़ोन पर लोड पा सकते हैं और ड्राइवर को ट्रिप की जानकारी WhatsApp पर भेज सकते हैं।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("For transporters and fleet owners", "ट्रांसपोर्टर और फ्लीट मालिकों के लिए")}</h1>
<p class="lead">${t("If you own more than one vehicle and have drivers working for you, you can manage them all from your own phone.", "अगर आपके पास एक से ज़्यादा गाड़ियाँ हैं और आपके ड्राइवर काम करते हैं, तो सब कुछ अपने फ़ोन से संभाल सकते हैं।")}</p>
<h2>${t("How it works", "यह कैसे काम करता है")}</h2>
${stepList([
    [t("Start as a partner", "पार्टनर के रूप में शुरू करें"), t("Sign up as Partner (Driver and Owner) with your own vehicle first.", "पहले अपनी गाड़ी के साथ पार्टनर (ड्राइवर और ओनर) के रूप में साइन-अप करें।")],
    [t("Add new vehicle", "नई गाड़ी जोड़ें"), t("In My Profile, tap Add new vehicle. Your profile becomes an owner profile and you reach My vehicles, where you add each vehicle: the model, the registration number and the driver's name, mobile number, photo and licence.", "माई प्रोफ़ाइल में नई गाड़ी जोड़ें दबाएँ। आपकी प्रोफ़ाइल ओनर प्रोफ़ाइल बन जाती है और आप मेरी गाड़ियाँ में पहुँचते हैं, जहाँ हर गाड़ी जोड़ते हैं: मॉडल, रजिस्ट्रेशन नंबर और ड्राइवर का नाम, मोबाइल, फोटो और लाइसेंस।")],
    [t("Vehicles get approved", "गाड़ियाँ अप्रूव होती हैं"), t("Our team approves each vehicle. Only approved, active vehicles are considered for loads.", "हमारी टीम हर गाड़ी अप्रूव करती है। सिर्फ़ अप्रूव और सक्रिय गाड़ियाँ ही लोड के लिए गिनी जाती हैं।")],
    [t("Loads ring on your phone", "लोड आपके फ़ोन पर बजते हैं"), t("When a booking matches any of your free vehicles, your phone is alerted. Each vehicle is counted separately, so one busy vehicle does not block the others.", "बुकिंग आपकी किसी भी खाली गाड़ी से मेल खाए तो आपके फ़ोन पर अलर्ट आता है। हर गाड़ी अलग गिनी जाती है, इसलिए एक व्यस्त गाड़ी बाकी को नहीं रोकती।")],
    [t("Pick the vehicle", "गाड़ी चुनें"), t("If one free vehicle fits, Accept assigns it directly. If several fit, you get one Accept button per vehicle.", "एक खाली गाड़ी फिट बैठे तो स्वीकार करने पर वही असाइन हो जाती है। कई फिट हों तो हर गाड़ी का अलग स्वीकार बटन मिलता है।")],
    [t("Send the trip to your driver", "ड्राइवर को ट्रिप भेजें"), t("One tap on Send on WhatsApp shares the pickup, drop and a private trip link with the driver. The driver does not need the app: the link page lets the driver enter the customer's pickup OTP and mark the delivery.", "एक टैप में WhatsApp पर भेजें से पिकअप, ड्रॉप और ट्रिप का निजी लिंक ड्राइवर को चला जाता है। ड्राइवर को ऐप की ज़रूरत नहीं: लिंक वाले पेज पर ड्राइवर ग्राहक का पिकअप OTP डाल सकता है और डिलीवरी दर्ज कर सकता है।")],
  ])}
<h2>${t("Good to know", "जानने लायक बातें")}</h2>
<ul>
<li>${t("A vehicle driven by a driver without the app has no live GPS on the customer's map.", "बिना ऐप वाले ड्राइवर की गाड़ी ग्राहक के मैप पर लाइव GPS नहीं दिखाती।")}</li>
<li>${t("The owner still ends the trip in the app.", "ट्रिप ऐप में मालिक ही खत्म करता है।")}</li>
</ul>
<p>${playBtn(t, "driver", "inline")}</p>
</section>`,
});

// ---- FARE & PAYMENT
P({
  path: "/fare-and-payment", cta: "general", crumb: ["Fare & payment", "किराया और भुगतान"],
  title: ["Fare and Payment on Apna Transport – How the Fare Is Agreed", "अपना ट्रांसपोर्ट पर किराया और भुगतान – किराया कैसे तय होता है"],
  desc: ["How fares work on Apna Transport: the fare is agreed with the driver on a call, entered in the app and paid directly to the driver. What affects it and what to do if you disagree.", "अपना ट्रांसपोर्ट पर किराया कैसे काम करता है: बुकिंग से पहले कीमत नहीं, ड्राइवर से कॉल पर किराया तय, ऐप में दर्ज, और सीधे ड्राइवर को भुगतान। किराया किन बातों पर निर्भर और असहमति हो तो क्या करें।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("Fare and payment", "किराया और भुगतान")}</h1>
<p class="lead">${t("Apna Transport does not fix the price of your trip. You and the driver agree it, in the open, before the trip starts.", "अपना ट्रांसपोर्ट आपकी ट्रिप की कीमत तय नहीं करता। ट्रिप शुरू होने से पहले आप और ड्राइवर खुलकर उसे तय करते हैं।")}</p>
<h2>${t("How the fare is set", "किराया कैसे तय होता है")}</h2>
${stepList([
    [t("Book without a price", "बिना कीमत के बुक करें"), t("The vehicle list shows each category, its weight limit and how far it is. It does not show a fare.", "गाड़ी की सूची हर श्रेणी, उसकी वज़न सीमा और दूरी दिखाती है। किराया नहीं दिखाती।")],
    [t("The driver accepts", "ड्राइवर स्वीकार करता है"), t("The accepted driver's details appear on both phones with a Call button.", "स्वीकार करने वाले ड्राइवर की जानकारी दोनों फ़ोन पर कॉल बटन के साथ दिखती है।")],
    [t("Call and agree", "कॉल करें और सहमत हों"), t("You and the driver talk and agree the amount. Either of you then enters it in the app. The first one to enter it sets it.", "आप और ड्राइवर बात करके रकम तय करते हैं। फिर आप में से कोई उसे ऐप में डालता है। जो पहले डालता है वही तय माना जाता है।")],
    [t("The OTP step opens", "OTP का स्टेप खुलता है"), t("Only after the fare is entered does the pickup OTP work, so the trip never starts without an agreed amount.", "किराया डालने के बाद ही पिकअप OTP चलता है, इसलिए बिना तय रकम के ट्रिप कभी शुरू नहीं होती।")],
  ])}
<h2>${t("What affects the fare", "किराया किन बातों पर निर्भर है")}</h2>
<ul>
<li>${t("Distance between pickup and drop.", "पिकअप और ड्रॉप के बीच की दूरी।")}</li>
<li>${t("The vehicle category: bigger vehicles cost more to run.", "गाड़ी की श्रेणी: बड़ी गाड़ियाँ चलाने में ज़्यादा खर्च होता है।")}</li>
<li>${t("The load, loading and unloading effort, and any waiting.", "माल, चढ़ाने-उतारने की मेहनत और किसी भी तरह की प्रतीक्षा।")}</li>
<li>${t("Tolls and road conditions on the route, and whether the vehicle returns empty.", "रास्ते का टोल और सड़क की हालत, और गाड़ी खाली लौटेगी या नहीं।")}</li>
<li>${t("A Round trip includes the return journey.", "राउंड ट्रिप में वापसी का सफ़र भी शामिल है।")}</li>
</ul>
<h2>${t("Paying", "भुगतान")}</h2>
<ul>
<li>${t("You pay the driver directly, as agreed on the call. Apna Transport only connects you with the driver: it does not collect the trip fare, takes no commission and does not store your card details.", "आप सीधे ड्राइवर को भुगतान करते हैं, जैसा कॉल पर तय हुआ। अपना ट्रांसपोर्ट सिर्फ़ आपको ड्राइवर से जोड़ता है: वह ट्रिप का किराया नहीं लेता, कोई कमीशन नहीं लेता और आपके कार्ड की जानकारी सेव नहीं करता।")}</li>
<li>${t("Keep the agreed amount in mind; both phones show the fare that was entered.", "तय रकम याद रखें; दोनों फ़ोन पर दर्ज किया हुआ किराया दिखता है।")}</li>
</ul>
<h2>${t("If you disagree", "असहमति हो तो")}</h2>
<ul>
<li>${t("Before the trip starts: use Cancel ride on the fare screen. You can book again.", "ट्रिप शुरू होने से पहले: किराया स्क्रीन पर कैंसिल राइड दबाएँ। आप फिर बुक कर सकते हैं।")}</li>
<li>${t("If the other person entered a fare you did not agree to, tap Wrong fare to report it.", "दूसरे ने ऐसा किराया डाला जिस पर आप सहमत नहीं थे, तो गलत किराया दबाकर रिपोर्ट करें।")}</li>
<li>${t("Contact support on WhatsApp from inside the app.", "ऐप के अंदर से WhatsApp पर सपोर्ट से संपर्क करें।")}</li>
</ul>
</section>`,
});

// ---- SAFETY
P({
  path: "/safety", cta: "general", crumb: ["Safety & trust", "सुरक्षा और भरोसा"],
  title: ["Safety and Trust on Apna Transport – KYC, OTP, Live Tracking", "अपना ट्रांसपोर्ट पर सुरक्षा और भरोसा – KYC, OTP, लाइव ट्रैकिंग"],
  desc: ["How Apna Transport keeps trips safer: driver KYC approval, pickup OTP, live trip tracking, support on WhatsApp and phone, and what you can do to stay safe.", "अपना ट्रांसपोर्ट ट्रिप को कैसे ज़्यादा सुरक्षित रखता है: ड्राइवर KYC अप्रूवल, पिकअप OTP, लाइव ट्रिप ट्रैकिंग, WhatsApp और फ़ोन पर सपोर्ट, और आप सुरक्षित रहने के लिए क्या कर सकते हैं।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("Safety and trust", "सुरक्षा और भरोसा")}</h1>
<p class="lead">${t("Moving goods means handing your belongings to a stranger. These are the things the app does to make that safer. They reduce risk; they cannot remove it, so please also use the tips below.", "माल भेजना यानी अपना सामान किसी अनजान को सौंपना। ऐप इसे सुरक्षित बनाने के लिए ये चीज़ें करता है। ये जोखिम घटाती हैं, खत्म नहीं करतीं, इसलिए नीचे के सुझाव भी अपनाएँ।")}</p>
${cards([
    [t("Driver KYC approval", "ड्राइवर KYC अप्रूवल"), t("A driver must submit a photo, a driving licence photo, the vehicle and its registration number, and our team approves it. A driver with an incomplete form cannot accept loads.", "ड्राइवर को फोटो, ड्राइविंग लाइसेंस की फोटो, गाड़ी और रजिस्ट्रेशन नंबर देना होता है और हमारी टीम उसे अप्रूव करती है। अधूरा फॉर्म वाला ड्राइवर लोड स्वीकार नहीं कर सकता।")],
    [t("Pickup OTP", "पिकअप OTP"), t("The trip starts only when the driver enters the 4-digit OTP that only you can see. A wrong OTP is refused.", "ट्रिप तभी शुरू होती है जब ड्राइवर वह 4 अंकों का OTP डाले जो सिर्फ़ आपको दिखता है। ग़लत OTP नहीं चलता।")],
    [t("Live tracking", "लाइव ट्रैकिंग"), t("You see the vehicle's live location on the map during the trip.", "ट्रिप के दौरान मैप पर गाड़ी की लाइव लोकेशन दिखती है।")],
    [t("A recorded fare", "दर्ज किया हुआ किराया"), t("The agreed fare is entered in the app and visible on both phones. Either side can report a wrong fare.", "तय किराया ऐप में दर्ज होता है और दोनों फ़ोन पर दिखता है। कोई भी पक्ष गलत किराया रिपोर्ट कर सकता है।")],
    [t("Help inside the app", "ऐप के अंदर मदद"), t("A helpline page with calling and WhatsApp support is one tap away.", "कॉल और WhatsApp सपोर्ट वाला हेल्पलाइन पेज एक टैप दूर है।")],
  ])}
<h2>${t("Tips for customers", "ग्राहकों के लिए सुझाव")}</h2>
<ul>
<li>${t("Give the OTP only after you see the vehicle and check that its registration number matches the one in the app.", "OTP तभी दें जब गाड़ी देख लें और उसका रजिस्ट्रेशन नंबर ऐप वाले से मिल जाए।")}</li>
<li>${t("Agree the fare on the call before loading, and pay only the agreed amount.", "लोडिंग से पहले कॉल पर किराया तय करें और सिर्फ़ तय रकम दें।")}</li>
<li>${t("Do not put cash, jewellery or very valuable items in a goods vehicle. Carry them yourself.", "नकद, गहने या बहुत कीमती चीज़ें माल गाड़ी में न रखें। उन्हें खुद साथ ले जाएँ।")}</li>
<li>${t("Pack and label your goods, and note the number of boxes at loading and unloading.", "माल पैक करके लेबल लगाएँ, और लोडिंग-अनलोडिंग पर डिब्बों की गिनती नोट करें।")}</li>
<li>${t("If anything feels wrong, call support or the police helpline from the app.", "कुछ भी गलत लगे तो ऐप से सपोर्ट या पुलिस हेल्पलाइन को कॉल करें।")}</li>
</ul>
<h2>${t("Your data", "आपका डेटा")}</h2>
<p>${t("Read exactly what we collect and why in the", "हम क्या इकट्ठा करते हैं और क्यों, यह")} <a href="${SITE.privacy}" rel="noopener">${t("Privacy Policy", "प्राइवेसी पॉलिसी")}</a> ${t("and request deletion on the", "में पढ़ें, और डेटा हटाने का अनुरोध")} <a href="${SITE.deleteData}" rel="noopener">${t("Delete your data page", "डेटा हटाएँ पेज")}</a>${t(".", " पर करें।")}</p>
</section>`,
});

// ---- PUNE
P({
  path: "/pune-goods-transport", cta: "customer", crumb: ["Pune service area", "पुणे सेवा क्षेत्र"],
  title: ["Goods Transport in Pune – Tempo, Mini Truck, Pickup Booking | Apna Transport", "पुणे में माल ढुलाई – टेम्पो, मिनी ट्रक, पिकअप बुकिंग | अपना ट्रांसपोर्ट"],
  desc: ["Where Apna Transport picks up in Pune and nearby areas, which areas are covered, and how to book a tempo, mini truck or pickup in Pune for local and outstation goods transport.", "अपना ट्रांसपोर्ट पुणे और आसपास के इलाकों में कहाँ से पिकअप करता है, कौन से इलाके आते हैं, और स्थानीय व बाहर के माल के लिए पुणे में टेम्पो, मिनी ट्रक या पिकअप कैसे बुक करें।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("Goods transport in Pune", "पुणे में माल ढुलाई")}</h1>
<p class="lead">${t("Apna Transport currently takes pickups inside Pune. Book a tempo, mini truck, pickup or truck for loads inside the city, to nearby towns or to any city in India.", "अपना ट्रांसपोर्ट अभी पुणे के अंदर पिकअप लेता है। शहर के अंदर, आसपास के कस्बों या भारत के किसी भी शहर के लिए टेम्पो, मिनी ट्रक, पिकअप या ट्रक बुक करें।")}</p>
<h2>${t("Pickup area", "पिकअप का क्षेत्र")}</h2>
<p>${t("A pickup is accepted in Pune and the areas around it. This includes Pune city, Pimpri-Chinchwad, Hinjewadi, Hadapsar and Chakan. A pickup outside this area shows a \"currently unavailable\" note. We plan to add more cities; until then pickups elsewhere are not possible.", "पिकअप पुणे और उसके आसपास के इलाकों में लिया जाता है। इसमें पुणे शहर, पिंपरी-चिंचवड, हिंजवडी, हडपसर और चाकण शामिल हैं। इस क्षेत्र के बाहर के पिकअप पर \"फ़िलहाल उपलब्ध नहीं\" दिखता है। हम और शहर जोड़ना चाहते हैं; तब तक दूसरी जगह से पिकअप संभव नहीं।")}</p>
<h2>${t("Drop area", "ड्रॉप का क्षेत्र")}</h2>
<p>${t("The drop can be anywhere in India. Drop locations are not limited to Maharashtra.", "ड्रॉप पूरे भारत में कहीं भी हो सकता है। ड्रॉप सिर्फ़ महाराष्ट्र तक सीमित नहीं है।")}</p>
<h2>${t("Common uses in Pune", "पुणे में आम इस्तेमाल")}</h2>
<ul>
<li>${t("Local shifting between flats and houses, 1–3 BHK.", "फ्लैट और घरों के बीच लोकल शिफ्टिंग, 1–3 BHK।")}</li>
<li>${t("Shop, market and wholesale deliveries.", "दुकान, मंडी और थोक की डिलीवरी।")}</li>
<li>${t("Moving goods from industrial areas such as Chakan, Bhosari, Hinjewadi and Hadapsar.", "चाकण, भोसरी, हिंजवडी और हडपसर जैसे औद्योगिक इलाकों से माल भेजना।")}</li>
<li>${t("Pune to Mumbai, Nashik, Kolhapur, Hyderabad, Bengaluru and other cities by road.", "पुणे से मुंबई, नाशिक, कोल्हापुर, हैदराबाद, बेंगलुरु और दूसरे शहरों तक सड़क से।")}</li>
</ul>
<p>${t("How quickly a vehicle comes depends on drivers on duty near your pickup at that time. The app shows, for each category, how many minutes away the nearest vehicle is.", "गाड़ी कितनी जल्दी आती है यह उस समय आपके पिकअप के पास ड्यूटी पर मौजूद ड्राइवरों पर निर्भर है। ऐप हर श्रेणी में बताता है कि सबसे पास की गाड़ी कितने मिनट दूर है।")}</p>
<p><a class="btn" href="${u("/how-it-works")}">${t("How to book", "बुक कैसे करें")}</a> <a class="btn ghost" href="${u("/vehicles")}">${t("Vehicle sizes", "गाड़ियों के साइज़")}</a></p>
</section>`,
});

// ---- GUIDE
P({
  path: "/guide/choose-the-right-goods-vehicle", cta: "customer", crumb: ["Guide: choose a vehicle", "गाइड: गाड़ी चुनना"],
  title: ["How to Choose the Right Goods Vehicle for Your Load (Tempo, Pickup, Truck)", "अपने माल के लिए सही गाड़ी कैसे चुनें (टेम्पो, पिकअप, ट्रक)"],
  desc: ["A simple guide to choosing between a 3 wheeler, mini truck, pickup, 10ft and 14ft truck, container and heavy truck by weight, size, distance and type of goods. With a quick table.", "वज़न, आकार, दूरी और माल के प्रकार के हिसाब से 3 व्हीलर, मिनी ट्रक, पिकअप, 10 और 14 फीट ट्रक, कंटेनर और भारी ट्रक में से चुनने की आसान गाइड। एक त्वरित तालिका के साथ।"],
  body: (t, u, lang) => `
<section class="wrap page"><h1>${t("How to choose the right goods vehicle", "सही माल गाड़ी कैसे चुनें")}</h1>
<p class="lead">${t("The wrong vehicle costs you twice: a vehicle that is too small cannot take the load, and one that is too big costs more than it should. Follow these four questions.", "गलत गाड़ी दो बार नुकसान करती है: बहुत छोटी गाड़ी लोड नहीं ले पाती, और बहुत बड़ी ज़रूरत से ज़्यादा खर्च कराती है। इन चार सवालों से चुनें।")}</p>
<h2>${t("1. How heavy is the load?", "1. माल कितना भारी है?")}</h2>
<p>${t("Add up everything, including packing and furniture. Then pick a category whose maximum load is above it. Quick reference:", "पैकिंग और फर्नीचर समेत सब जोड़ें। फिर ऐसी श्रेणी चुनें जिसका अधिकतम लोड उससे ज़्यादा हो। त्वरित संदर्भ:")}</p>
<div class="tablewrap"><table><thead><tr><th>${t("Load up to", "लोड तक")}</th><th>${t("Category", "श्रेणी")}</th></tr></thead><tbody>
${CATEGORIES.filter((c) => c.kg !== "above 32000").map((c) => `<tr><td>${c.kg} kg</td><th scope="row">${lang === "hi" ? c.hi : c.en}</th></tr>`).join("")}
</tbody></table></div>
<h2>${t("2. How big and what shape?", "2. कितना बड़ा और किस आकार का?")}</h2>
<p>${t("Weight is not everything. A light but bulky load (foam, furniture, empty drums) may need a longer or taller body than its weight suggests. Check length, width and height against the body sizes on the Vehicles page.", "सिर्फ़ वज़न काफ़ी नहीं। हल्का पर भारी-भरकम माल (फोम, फर्नीचर, खाली ड्रम) को वज़न से ज़्यादा लंबी या ऊँची बॉडी चाहिए हो सकती है। लंबाई, चौड़ाई और ऊँचाई को गाड़ियाँ पेज के बॉडी साइज़ से मिलाएँ।")}</p>
<h2>${t("3. How far?", "3. कितनी दूर?")}</h2>
<p>${t("For long distances, a covered container protects goods from weather. For short city trips, smaller open vehicles are easier to move in traffic and narrow lanes.", "लंबी दूरी में ढका कंटेनर माल को मौसम से बचाता है। छोटी शहरी ट्रिप में छोटी खुली गाड़ियाँ ट्रैफ़िक और तंग गलियों में आसान रहती हैं।")}</p>
<h2>${t("4. What are you moving?", "4. क्या भेज रहे हैं?")}</h2>
<ul>
<li>${t("House shifting: count rooms. 1 BHK often fits a Pickup; 2 BHK a Pickup 8ft or 10ft truck; 3 BHK a 14ft truck. This is a rough guide; furniture size changes it.", "घर की शिफ्टिंग: कमरे गिनें। 1 BHK अक्सर पिकअप में आता है; 2 BHK पिकअप 8 फीट या 10 फीट ट्रक में; 3 BHK 14 फीट ट्रक में। यह मोटा अंदाज़ा है; फर्नीचर के आकार से बदल सकता है।")}</li>
<li>${t("Shop stock and cartons: Mini truck, Mini pickup or Pickup.", "दुकान का स्टॉक और कार्टन: मिनी ट्रक, मिनी पिकअप या पिकअप।")}</li>
<li>${t("Heavy materials (steel, tiles, bagged cement): 6 wheeler or heavier; they weigh a lot for their size.", "भारी सामान (स्टील, टाइल्स, सीमेंट की बोरियाँ): 6 चक्का या उससे भारी; आकार के हिसाब से इनका वज़न बहुत होता है।")}</li>
<li>${t("Fragile or weather-sensitive goods: prefer a covered body or container.", "नाज़ुक या मौसम से डरने वाला माल: ढकी बॉडी या कंटेनर लें।")}</li>
</ul>
<p>${t("When in doubt, choose one category up and tell the driver what you are moving when you call. The driver can tell you if it fits before the trip starts.", "संदेह हो तो एक श्रेणी ऊपर लें और कॉल पर ड्राइवर को बताएँ कि क्या भेज रहे हैं। ट्रिप शुरू होने से पहले ड्राइवर बता सकता है कि फिट होगा या नहीं।")}</p>
<p><a class="btn" href="${u("/vehicles")}">${t("See all vehicles", "सभी गाड़ियाँ देखें")}</a></p>
</section>`,
});

// ---- FAQ
P({
  path: "/faq", cta: "general", crumb: ["FAQ", "सवाल-जवाब"],
  title: ["Apna Transport FAQ – Booking, Fare, OTP, Drivers, Vehicles", "अपना ट्रांसपोर्ट सवाल-जवाब – बुकिंग, किराया, OTP, ड्राइवर, गाड़ियाँ"],
  desc: ["Answers to common questions about Apna Transport: where it works, how to book, fares, payment, pickup OTP, advance and round trip, becoming a driver, documents and support.", "अपना ट्रांसपोर्ट के आम सवालों के जवाब: कहाँ काम करता है, बुकिंग कैसे करें, किराया, भुगतान, पिकअप OTP, एडवांस और राउंड ट्रिप, ड्राइवर कैसे बनें, दस्तावेज़ और सपोर्ट।"],
  schema: (lang) => [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q[lang === "hi" ? 1 : 0], acceptedAnswer: { "@type": "Answer", text: f.a[lang === "hi" ? 1 : 0] } })) }],
  body: (t, u, lang) => `
<section class="wrap page"><h1>${t("Frequently asked questions", "अक्सर पूछे जाने वाले सवाल")}</h1>
${faqHtml(FAQ, lang)}
<p>${t("Still stuck? ", "फिर भी सवाल है? ")}<a href="${u("/contact")}">${t("Contact us", "हमसे संपर्क करें")}</a>.</p>
</section>`,
});

// ---- ABOUT
P({
  path: "/about", cta: "general", crumb: ["About", "हमारे बारे में"],
  title: ["About Apna Transport – A Goods Transport App for Pune", "अपना ट्रांसपोर्ट के बारे में – पुणे के लिए माल ढुलाई ऐप"],
  desc: ["Apna Transport is an app that connects people who need goods moved with drivers and transporters, starting in Pune. What we do, how we work and what we do not do.", "अपना ट्रांसपोर्ट एक ऐप है जो माल भेजने वालों को ड्राइवरों और ट्रांसपोर्टरों से जोड़ता है, शुरुआत पुणे से। हम क्या करते हैं, कैसे काम करते हैं और क्या नहीं करते।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("About Apna Transport", "अपना ट्रांसपोर्ट के बारे में")}</h1>
<p class="lead">${t("Apna Transport (\"our own transport\") is an app that makes it simple to find a goods vehicle near you, and gives drivers and transporters a steady way to find loads.", "अपना ट्रांसपोर्ट एक ऐप है जो अपने पास की माल गाड़ी ढूँढना आसान बनाता है, और ड्राइवरों व ट्रांसपोर्टरों को लोड पाने का एक नियमित तरीक़ा देता है।")}</p>
<h2>${t("What we do", "हम क्या करते हैं")}</h2>
<p>${t("Apna Transport is a mediator: we connect customers with independent drivers and transporters, and we take no commission. We run the app, check driver documents, alert nearby drivers and help both sides when something goes wrong.", "अपना ट्रांसपोर्ट एक मध्यस्थ है: हम ग्राहकों को स्वतंत्र ड्राइवरों और ट्रांसपोर्टरों से जोड़ते हैं और कोई कमीशन नहीं लेते। हम ऐप चलाते हैं, ड्राइवर के दस्तावेज़ जाँचते हैं, पास के ड्राइवरों को अलर्ट भेजते हैं और कुछ गड़बड़ होने पर दोनों पक्षों की मदद करते हैं।")}</p>
<h2>${t("What we do not do", "हम क्या नहीं करते")}</h2>
<ul>
<li>${t("We do not own the vehicles. Trips are done by independent drivers and transporters.", "गाड़ियाँ हमारी नहीं हैं। ट्रिप स्वतंत्र ड्राइवर और ट्रांसपोर्टर करते हैं।")}</li>
<li>${t("We do not collect the trip fare and we take no commission. The customer pays the driver directly.", "हम ट्रिप का किराया नहीं लेते और कोई कमीशन नहीं लेते। ग्राहक सीधे ड्राइवर को देता है।")}</li>
<li>${t("We do not insure goods. Please read the Terms of Use.", "हम माल का बीमा नहीं करते। कृपया उपयोग की शर्तें पढ़ें।")}</li>
</ul>
<h2>${t("Where we are", "हम कहाँ हैं")}</h2>
<p>${t("We are starting in Pune and will add more cities over time.", "हम पुणे से शुरू कर रहे हैं और समय के साथ और शहर जोड़ेंगे।")}</p>
<p><a href="${SITE.terms}" rel="noopener">${t("Terms of Use", "उपयोग की शर्तें")}</a> · <a href="${SITE.privacy}" rel="noopener">${t("Privacy Policy", "प्राइवेसी पॉलिसी")}</a></p>
</section>`,
});

// ---- CONTACT
P({
  path: "/contact", cta: "general", crumb: ["Contact", "संपर्क"],
  title: ["Contact Apna Transport – Phone, WhatsApp and Email Support", "अपना ट्रांसपोर्ट से संपर्क – फ़ोन, WhatsApp और ईमेल सपोर्ट"],
  desc: ["Contact Apna Transport support by phone, WhatsApp or email for booking help, driver sign-up questions, KYC and account queries.", "बुकिंग में मदद, ड्राइवर साइन-अप, KYC और अकाउंट के सवालों के लिए अपना ट्रांसपोर्ट सपोर्ट से फ़ोन, WhatsApp या ईमेल पर संपर्क करें।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("Contact us", "हमसे संपर्क करें")}</h1>
<div class="grid">
<div class="card"><h3>${t("Call", "कॉल")}</h3><p><a href="tel:${SITE.phone}">${SITE.phoneShow}</a></p></div>
<div class="card"><h3>WhatsApp</h3><p><a href="${SITE.wa}" rel="noopener">${SITE.waShow}</a></p></div>
<div class="card"><h3>${t("Email", "ईमेल")}</h3><p><a href="mailto:${SITE.email}">${SITE.email}</a></p></div>
</div>
<p>${t("For the fastest help, use the WhatsApp Support button inside the app: it opens a chat with a ready message.", "सबसे तेज़ मदद के लिए ऐप के अंदर WhatsApp सपोर्ट बटन इस्तेमाल करें: यह तैयार मैसेज के साथ चैट खोलता है।")}</p>
<h2>${t("Delete your data", "अपना डेटा हटाएँ")}</h2>
<p><a href="${SITE.deleteData}" rel="noopener">${t("How to request deletion of your account and data", "अकाउंट और डेटा हटाने का अनुरोध कैसे करें")}</a></p>
</section>`,
});

// ---------------------------------------------------------------- rendering
const NAV = [
  ["/how-it-works", ["How it works", "कैसे काम करता है"]],
  ["/vehicles", ["Vehicles", "गाड़ियाँ"]],
  ["/book-a-vehicle", ["Customers", "ग्राहक"]],
  ["/drivers", ["Drivers", "ड्राइवर"]],
  ["/transporters", ["Transporters", "ट्रांसपोर्टर"]],
  ["/fare-and-payment", ["Fare & payment", "किराया"]],
  ["/faq", ["FAQ", "सवाल-जवाब"]],
];

const urlFor = (p, lang) => (lang === "hi" ? (p === "/" ? "/hi" : "/hi" + p) : p); // no trailing slash: Firebase "trailingSlash": false
const canon = (p, lang) => SITE.base + urlFor(p, lang);
const fileFor = (p, lang) => path.join(OUT, lang === "hi" ? "hi" : "", p === "/" ? "index.html" : p + ".html");

function render(pg, lang) {
  const hi = lang === "hi";
  const t = (en, h) => (hi ? h : en);
  const u = (p) => urlFor(p, lang);
  const title = pg.title[hi ? 1 : 0];
  const desc = pg.desc[hi ? 1 : 0];
  const body = pg.body(t, u, lang);
  const crumbs = [{ "@type": "ListItem", position: 1, name: t("Home", "होम"), item: canon("/", lang) }];
  if (pg.path !== "/") crumbs.push({ "@type": "ListItem", position: 2, name: pg.crumb[hi ? 1 : 0], item: canon(pg.path, lang) });
  const org = { "@context": "https://schema.org", "@type": "Organization", name: SITE.name, url: SITE.base + "/", logo: SITE.base + "/assets/logo-512.png", email: SITE.email, contactPoint: [{ "@type": "ContactPoint", telephone: SITE.phone, contactType: "customer support", areaServed: "IN", availableLanguage: ["English", "Hindi", "Marathi"] }] };
  const app = { "@context": "https://schema.org", "@type": "MobileApplication", name: SITE.name, operatingSystem: "ANDROID", applicationCategory: "BusinessApplication", downloadUrl: "https://play.google.com/store/apps/details?id=com.apnatransport.app", inLanguage: ["en", "hi", "mr"], offers: { "@type": "Offer", price: "0", priceCurrency: "INR" }, image: SITE.base + "/assets/logo-512.png" };
  const ld = [org, { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs }];
  if (pg.path === "/") ld.push(app, { "@context": "https://schema.org", "@type": "WebSite", name: SITE.name, url: SITE.base + "/" });
  if (pg.schema) ld.push(...pg.schema(lang));
  const nav = NAV.map(([p, l]) => `<a href="${u(p)}"${p === pg.path ? ' aria-current="page"' : ""}>${l[hi ? 1 : 0]}</a>`).join("");
  const other = hi ? "en" : "hi";
  const kind = pg.cta || "general";
  const kindHref = kind === "driver" ? SITE.playDriver : kind === "customer" ? SITE.playCustomer : SITE.play;
  return `<!doctype html>
<html lang="${hi ? "hi" : "en"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canon(pg.path, lang)}">
<link rel="alternate" hreflang="en" href="${canon(pg.path, "en")}">
<link rel="alternate" hreflang="hi" href="${canon(pg.path, "hi")}">
<link rel="alternate" hreflang="x-default" href="${canon(pg.path, "en")}">
<meta name="theme-color" content="#0052CC">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Apna Transport">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canon(pg.path, lang)}">
<meta property="og:image" content="${SITE.base}/assets/og.png">
<meta property="og:locale" content="${hi ? "hi_IN" : "en_IN"}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
<link rel="icon" type="image/png" sizes="192x192" href="/assets/logo-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,600..900&family=Noto+Sans:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;600;700&display=swap">
<link rel="stylesheet" href="/assets/site.css?v=${LASTMOD}">
${ld.map(jsonLd).join("\n")}
</head>
<body>
<a class="skip" href="#main">${t("Skip to content", "सामग्री पर जाएँ")}</a>
<header class="top"><div class="wrap bar">
  <a class="brand" href="${u("/")}"><img src="/assets/logo-192.png" width="36" height="36" alt=""><span>Apna Transport</span></a>
  <nav class="nav" aria-label="${t("Main", "मुख्य")}">${nav}</nav>
  <div class="bar-r"><a class="lang" href="${urlFor(pg.path === "/404" ? "/" : pg.path, other)}" hreflang="${other}" lang="${other}">${hi ? "English" : "हिन्दी"}</a><a class="btn sm gp" href="${kindHref}" rel="noopener" data-play="${kind}">${t("Get the app", "ऐप पाएँ")}</a></div>
  <details class="menu"><summary aria-label="${t("Menu", "मेन्यू")}">☰</summary><div class="menu-in">${nav}</div></details>
</div></header>
<main id="main">${pg.path !== "/" ? `<nav class="crumbs" aria-label="breadcrumb"><a href="${u("/")}">${t("Home", "होम")}</a> › <span>${pg.crumb[hi ? 1 : 0]}</span></nav>` : ""}${body}</main>
${pg.path === "/404" ? "" : ctaBlock(t, u, kind)}
<footer class="foot"><div class="wrap fgrid">
  <div><strong>Apna Transport</strong><p>${t("Goods vehicles on your phone. Starting in Pune.", "आपके फ़ोन पर माल गाड़ियाँ। शुरुआत पुणे से।")}</p><p>${playBtn(t, "general", "foot")}</p></div>
  <div><strong>${t("Customers", "ग्राहक")}</strong><a href="${u("/book-a-vehicle")}">${t("Book a vehicle", "गाड़ी बुक करें")}</a><a href="${u("/vehicles")}">${t("Vehicles", "गाड़ियाँ")}</a><a href="${u("/fare-and-payment")}">${t("Fare & payment", "किराया और भुगतान")}</a><a href="${u("/pune-goods-transport")}">${t("Goods transport in Pune", "पुणे में माल ढुलाई")}</a><a href="${u("/guide/choose-the-right-goods-vehicle")}">${t("Choosing a vehicle", "गाड़ी चुनना")}</a></div>
  <div><strong>${t("Partners", "पार्टनर")}</strong><a href="${u("/drivers")}">${t("For drivers", "ड्राइवरों के लिए")}</a><a href="${u("/transporters")}">${t("For transporters", "ट्रांसपोर्टरों के लिए")}</a><a href="${u("/how-it-works")}">${t("How it works", "कैसे काम करता है")}</a></div>
  <div><strong>${t("Company", "कंपनी")}</strong><a href="${u("/about")}">${t("About", "हमारे बारे में")}</a><a href="${u("/safety")}">${t("Safety", "सुरक्षा")}</a><a href="${u("/faq")}">${t("FAQ", "सवाल-जवाब")}</a><a href="${u("/contact")}">${t("Contact", "संपर्क")}</a><a href="${SITE.privacy}" rel="noopener">${t("Privacy Policy", "प्राइवेसी पॉलिसी")}</a><a href="${SITE.terms}" rel="noopener">${t("Terms of Use", "उपयोग की शर्तें")}</a><a href="${SITE.deleteData}" rel="noopener">${t("Delete your data", "डेटा हटाएँ")}</a></div>
</div><div class="wrap copy">© ${new Date().getFullYear()} Apna Transport · <a href="tel:${SITE.phone}">${SITE.phoneShow}</a> · <a href="mailto:${SITE.email}">${SITE.email}</a></div></footer>
${pg.path === "/404" ? "" : `<div class="sticky" role="region" aria-label="${t("Get the app", "ऐप पाएँ")}"><a class="play stk" href="${kindHref}" rel="noopener" data-play="${kind}">${PLAY_ICON}<span>${t("Get the app · Free", "ऐप पाएँ · मुफ़्त")}</span></a><a class="wa-ic" href="${SITE.wa}" rel="noopener" aria-label="WhatsApp">WhatsApp</a></div>`}
</body></html>`;
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "assets"), { recursive: true });
for (const f of fs.readdirSync(path.join(here, "assets"))) fs.copyFileSync(path.join(here, "assets", f), path.join(OUT, "assets", f));

const urls = [];
for (const pg of pages) {
  for (const lang of ["en", "hi"]) {
    const file = fileFor(pg.path, lang);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, render(pg, lang));
    urls.push({ p: pg.path, lang });
  }
}
const sm = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${pages.map((pg) => ["en", "hi"].map((lang) => `<url><loc>${canon(pg.path, lang)}</loc><lastmod>${LASTMOD}</lastmod><xhtml:link rel="alternate" hreflang="en" href="${canon(pg.path, "en")}"/><xhtml:link rel="alternate" hreflang="hi" href="${canon(pg.path, "hi")}"/><xhtml:link rel="alternate" hreflang="x-default" href="${canon(pg.path, "en")}"/></url>`).join("\n")).join("\n")}\n</urlset>\n`;
fs.writeFileSync(path.join(OUT, "sitemap.xml"), sm);
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE.base}/sitemap.xml\n`);
fs.writeFileSync(path.join(OUT, "404.html"), render({ path: "/404", crumb: ["Page not found", "पेज नहीं मिला"], title: ["Page not found | Apna Transport", "पेज नहीं मिला | अपना ट्रांसपोर्ट"], desc: ["This page does not exist.", "यह पेज मौजूद नहीं है।"], body: (t, u) => `<section class="wrap page"><h1>${t("Page not found", "पेज नहीं मिला")}</h1><p><a class="btn" href="${u("/")}">${t("Go to home", "होम पर जाएँ")}</a></p></section>` }, "en").replace('<meta name="description"', '<meta name="robots" content="noindex"><meta name="description"'));
console.log(`built ${urls.length} pages + sitemap into ${path.relative(process.cwd(), OUT)}`);
