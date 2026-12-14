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

const HERO_ART = `<svg viewBox="0 96 520 344" role="img" aria-label="" class="scene" preserveAspectRatio="xMidYMid slice"><defs>
<linearGradient id="hSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#071735"/><stop offset=".45" stop-color="#1c3d73"/><stop offset=".78" stop-color="#6c7fa3"/><stop offset="1" stop-color="#e7b36b"/></linearGradient>
<radialGradient id="hSun" cx="0.86" cy="0.78" r="0.55"><stop offset="0" stop-color="#ffd48a" stop-opacity=".95"/><stop offset=".35" stop-color="#ffb35c" stop-opacity=".35"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0"/></radialGradient>
<linearGradient id="hRoad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3345"/><stop offset=".25" stop-color="#171d2a"/><stop offset="1" stop-color="#0a0d14"/></linearGradient>
<linearGradient id="hBox" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfcfe"/><stop offset=".6" stop-color="#dde3ec"/><stop offset="1" stop-color="#b4bfce"/></linearGradient>
<linearGradient id="hBand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdb45"/><stop offset="1" stop-color="#d9a800"/></linearGradient>
<linearGradient id="hCab" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f78e6"/><stop offset=".5" stop-color="#1253c4"/><stop offset="1" stop-color="#0a3283"/></linearGradient>
<linearGradient id="hGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9dcff"/><stop offset=".55" stop-color="#5d8fcb"/><stop offset="1" stop-color="#21416e"/></linearGradient>
<radialGradient id="hRim" cx="0.38" cy="0.35" r="0.8"><stop offset="0" stop-color="#f4f7fb"/><stop offset=".6" stop-color="#9aa6b8"/><stop offset="1" stop-color="#5f6b7e"/></radialGradient>
<linearGradient id="hBeam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff1bd" stop-opacity=".6"/><stop offset="1" stop-color="#fff1bd" stop-opacity="0"/></linearGradient>
<radialGradient id="hVig" cx="0.5" cy="0.5" r="0.75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
<filter id="hBlur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
<filter id="hSoft"><feGaussianBlur stdDeviation=".7"/></filter>
<filter id="hGlow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="hGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
</defs>
<rect width="520" height="440" fill="url(#hSky)"/>
<rect width="520" height="440" fill="url(#hSun)"/>
<circle cx="446" cy="338" r="30" fill="#ffe3a6" opacity=".9" filter="url(#hSoft)"/>
<g fill="#33507f" opacity=".55" filter="url(#hSoft)"><rect x="0" y="286" width="34" height="70"/><rect x="38" y="262" width="26" height="94"/><rect x="68" y="296" width="40" height="60"/><rect x="112" y="272" width="22" height="84"/><rect x="150" y="300" width="46" height="56"/><rect x="330" y="290" width="30" height="66"/><rect x="364" y="268" width="24" height="88"/><rect x="392" y="298" width="38" height="58"/><rect x="470" y="280" width="30" height="76"/><rect x="496" y="304" width="30" height="52"/></g>
<g fill="#16294d" opacity=".92"><rect x="-6" y="304" width="44" height="52"/><rect x="42" y="282" width="30" height="74"/><rect x="76" y="312" width="38" height="44"/><rect x="438" y="296" width="34" height="60"/><rect x="476" y="268" width="28" height="88"/><rect x="496" y="300" width="34" height="56"/></g>
<g fill="#ffc46b" opacity=".75"><rect x="48" y="290" width="3" height="3"/><rect x="58" y="300" width="3" height="3"/><rect x="48" y="312" width="3" height="3"/><rect x="484" y="278" width="3" height="3"/><rect x="494" y="290" width="3" height="3"/><rect x="484" y="304" width="3" height="3"/><rect x="448" y="308" width="3" height="3"/><rect x="458" y="322" width="3" height="3"/><rect x="12" y="320" width="3" height="3"/></g>
<rect y="330" width="520" height="30" fill="#f2c27e" opacity=".22" filter="url(#hBlur)"/>
<rect y="346" width="520" height="94" fill="url(#hRoad)"/>
<rect y="346" width="520" height="3" fill="#56627a" opacity=".7"/>
<rect y="349" width="520" height="2" fill="#000" opacity=".35"/>
<g fill="#e9c35e" opacity=".82"><rect x="8" y="420" width="62" height="4" rx="1"/><rect x="104" y="420" width="62" height="4" rx="1"/><rect x="200" y="420" width="62" height="4" rx="1"/><rect x="296" y="420" width="62" height="4" rx="1"/><rect x="392" y="420" width="62" height="4" rx="1"/><rect x="488" y="420" width="62" height="4" rx="1"/></g>
<g stroke="#fff" stroke-linecap="round" opacity=".07"><line x1="0" y1="372" x2="60" y2="372" stroke-width="1.5"/><line x1="10" y1="384" x2="46" y2="384" stroke-width="1.5"/><line x1="0" y1="396" x2="70" y2="396" stroke-width="1.5"/></g>
<ellipse cx="248" cy="392" rx="206" ry="11" fill="#000" opacity=".55" filter="url(#hGlow)"/>
<path d="M94 344 H430 V352 H94 Z" fill="#0b0f16"/>
<rect x="228" y="350" width="62" height="22" rx="6" fill="#7c8799"/><rect x="228" y="350" width="62" height="7" rx="3" fill="#c3ccd9" opacity=".5"/>
<rect x="64" y="162" width="236" height="170" rx="5" fill="url(#hBox)"/>
<g stroke="#8f9bb0" stroke-width="1" opacity=".55"><line x1="92" y1="168" x2="92" y2="326"/><line x1="120" y1="168" x2="120" y2="326"/><line x1="148" y1="168" x2="148" y2="326"/><line x1="176" y1="168" x2="176" y2="326"/><line x1="204" y1="168" x2="204" y2="326"/><line x1="232" y1="168" x2="232" y2="326"/><line x1="260" y1="168" x2="260" y2="326"/></g>
<rect x="64" y="162" width="236" height="5" rx="2" fill="#fff"/>
<rect x="64" y="250" width="236" height="24" fill="url(#hBand)"/><rect x="64" y="250" width="236" height="2" fill="#fff" opacity=".6"/><rect x="64" y="272" width="236" height="2" fill="#000" opacity=".18"/>
<circle cx="112" cy="262" r="7" fill="#0e1726"/><path d="M112 268c0 0-4-4-4-7a4 4 0 0 1 8 0c0 3-4 7-4 7z" fill="#ffcc00"/>
<rect x="64" y="322" width="236" height="10" fill="#8794a8"/>
<g opacity=".9"><rect x="82" y="311" width="14" height="4" fill="#c1272d"/><rect x="96" y="311" width="14" height="4" fill="#f3f3f3"/><rect x="110" y="311" width="14" height="4" fill="#c1272d"/><rect x="124" y="311" width="14" height="4" fill="#f3f3f3"/><rect x="138" y="311" width="14" height="4" fill="#c1272d"/><rect x="152" y="311" width="14" height="4" fill="#f3f3f3"/><rect x="166" y="311" width="14" height="4" fill="#c1272d"/><rect x="180" y="311" width="14" height="4" fill="#f3f3f3"/><rect x="194" y="311" width="14" height="4" fill="#c1272d"/><rect x="208" y="311" width="14" height="4" fill="#f3f3f3"/><rect x="222" y="311" width="14" height="4" fill="#c1272d"/><rect x="236" y="311" width="14" height="4" fill="#f3f3f3"/><rect x="250" y="311" width="14" height="4" fill="#c1272d"/><rect x="264" y="311" width="14" height="4" fill="#f3f3f3"/></g>
<rect x="64" y="162" width="7" height="170" fill="#aeb9c9"/><rect x="65" y="296" width="5" height="20" rx="1.5" fill="#d3262e"/><rect x="65" y="296" width="5" height="20" rx="1.5" fill="#ff5a5f" opacity=".5" filter="url(#hGlow)"/>
<path d="M306 214 H364 Q378 214 385 225 L406 258 Q411 266 411 276 V332 H306 Z" fill="url(#hCab)"/>
<path d="M306 214 H364 Q378 214 385 225 L392 236 H306 Z" fill="#fff" opacity=".13"/>
<path d="M318 226 H360 Q368 226 373 233 L392 258 H318 Z" fill="url(#hGlass)"/>
<path d="M326 228 L352 228 L336 258 L322 258 Z" fill="#fff" opacity=".22"/>
<rect x="316" y="262" width="66" height="64" rx="4" fill="none" stroke="#06235c" stroke-width="1.5" opacity=".7"/>
<rect x="366" y="288" width="12" height="3" rx="1.5" fill="#d7e0ee"/>
<rect x="306" y="326" width="105" height="6" fill="#06235c" opacity=".55"/>
<g fill="#ffb23f"><rect x="338" y="209" width="6" height="3" rx="1"/><rect x="350" y="209" width="6" height="3" rx="1"/><rect x="362" y="209" width="6" height="3" rx="1"/></g>
<rect x="408" y="242" width="7" height="30" rx="3" fill="#10151d"/><rect x="402" y="252" width="8" height="3" fill="#10151d"/>
<rect x="400" y="292" width="12" height="14" rx="3" fill="#fff6d6"/><rect x="396" y="288" width="20" height="22" rx="6" fill="#ffe9a8" opacity=".75" filter="url(#hGlow)"/>
<rect x="396" y="318" width="22" height="12" rx="3" fill="#0d121a"/>
<rect x="338" y="332" width="26" height="6" rx="1" fill="#2a3240"/>
<path d="M129 360 a36 36 0 0 1 72 0 Z" fill="#06080c"/><path d="M329 360 a36 36 0 0 1 72 0 Z" fill="#06080c"/>
<g><circle cx="165" cy="360" r="29" fill="#0b0e14"/><circle cx="165" cy="360" r="25" fill="none" stroke="#1d2431" stroke-width="2.5"/><circle cx="165" cy="360" r="16" fill="url(#hRim)"/><circle cx="165" cy="360" r="9" fill="#6b778b"/><circle cx="165" cy="360" r="4" fill="#2b3340"/><g fill="#3a4354"><circle cx="165" cy="349" r="1.8"/><circle cx="174.5" cy="354.5" r="1.8"/><circle cx="174.5" cy="365.5" r="1.8"/><circle cx="165" cy="371" r="1.8"/><circle cx="155.5" cy="365.5" r="1.8"/><circle cx="155.5" cy="354.5" r="1.8"/></g><path d="M141 345 A29 29 0 0 1 186 336" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2"/></g>
<g><circle cx="365" cy="360" r="29" fill="#0b0e14"/><circle cx="365" cy="360" r="25" fill="none" stroke="#1d2431" stroke-width="2.5"/><circle cx="365" cy="360" r="16" fill="url(#hRim)"/><circle cx="365" cy="360" r="9" fill="#6b778b"/><circle cx="365" cy="360" r="4" fill="#2b3340"/><g fill="#3a4354"><circle cx="365" cy="349" r="1.8"/><circle cx="374.5" cy="354.5" r="1.8"/><circle cx="374.5" cy="365.5" r="1.8"/><circle cx="365" cy="371" r="1.8"/><circle cx="355.5" cy="365.5" r="1.8"/><circle cx="355.5" cy="354.5" r="1.8"/></g><path d="M341 345 A29 29 0 0 1 386 336" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2"/></g>
<polygon points="414,300 520,314 520,392 414,314" fill="url(#hBeam)" style="mix-blend-mode:screen"/>
<ellipse cx="470" cy="392" rx="52" ry="5" fill="#ffe7a8" opacity=".12"/>
<rect width="520" height="440" fill="url(#hVig)"/>
<rect width="520" height="440" filter="url(#hGrain)" opacity=".09" style="mix-blend-mode:overlay"/>
</svg>`;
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
    <p class="lead">${t("Apna Transport connects you with local drivers. You agree the fare, we take no commission. Free for customers and drivers.", "अपना ट्रांसपोर्ट आपको स्थानीय ड्राइवरों से जोड़ता है। किराया आप तय करते हैं, हम कोई कमीशन नहीं लेते। ग्राहक और ड्राइवर दोनों के लिए मुफ़्त।")}</p>
    <p class="cta-row">${playBtn(t, "general", "hero")} <a class="btn ghost" href="${u("/how-it-works")}">${t("See how it works", "कैसे काम करता है")}</a></p>
  </div>
  <div class="hero-art" aria-hidden="true">${HERO_ART}</div>
</div></section>

<section class="trust"><div class="wrap trust-in">
  <div>${ICON.percent}<p><b>${t("0% commission", "0% कमीशन")}</b><span>${t("on trip fares", "ट्रिप के किराये पर")}</span></p></div>
  <div>${ICON.shield}<p><b>${t("Verified drivers", "जाँचे हुए ड्राइवर")}</b><span>${t("KYC approved", "KYC अप्रूव")}</span></p></div>
  <div>${ICON.pin}<p><b>${t("Live tracking", "लाइव ट्रैकिंग")}</b><span>${t("on the map", "मैप पर")}</span></p></div>
  <div>${ICON.wallet}<p><b>${t("Free to use", "इस्तेमाल मुफ़्त")}</b><span>${t("customers and drivers", "ग्राहक और ड्राइवर")}</span></p></div>
</div></section>
<section class="sec alt"><div class="wrap">
  <div class="sec-head"><p class="kicker">${t("Booking", "बुकिंग")}</p><h2>${t("Three steps from pickup to delivery", "पिकअप से डिलीवरी तक तीन कदम")}</h2></div>
  <div class="three">
    <div class="card"><span class="n">1</span><h3>${t("Pick pickup and vehicle", "पिकअप और गाड़ी चुनें")}</h3><p>${t("Enter the pickup in Pune, choose a vehicle.", "पुणे में पिकअप डालें, गाड़ी चुनें।")}</p></div>
    <div class="card"><span class="n">2</span><h3>${t("Add drop, a driver accepts", "ड्रॉप डालें, ड्राइवर स्वीकार करे")}</h3><p>${t("Drop anywhere in India. The first nearby driver to accept comes to you.", "ड्रॉप पूरे भारत में। पास का जो ड्राइवर पहले स्वीकार करे वह आता है।")}</p></div>
    <div class="card"><span class="n">3</span><h3>${t("Call, agree, go", "कॉल करें, तय करें, चलें")}</h3><p>${t("Agree the fare, share the OTP, track live.", "किराया तय करें, OTP दें, लाइव ट्रैक करें।")}</p></div>
  </div>
  <p class="cta-row">${playBtn(t, "customer", "inline")} <a class="btn ghost" href="${u("/how-it-works")}">${t("Full process", "पूरा प्रोसेस")}</a></p>
</div></section>

<section class="sec"><div class="wrap">
  <div class="sec-head"><p class="kicker">${t("Who it is for", "यह किसके लिए है")}</p><h2>${t("Two sides, one app", "दो पक्ष, एक ऐप")}</h2></div>
  <div class="grid2">
    <div class="card aud cus"><div class="aud-h">${ICON.user}<p class="kicker">${t("For customers", "ग्राहकों के लिए")}</p></div><div class="aud-b"><h3>${t("Need to move goods?", "माल भेजना है?")}</h3>
      <ul class="tick"><li>${t("14 vehicle sizes, 3 wheeler to heavy truck", "3 व्हीलर से भारी ट्रक तक 14 साइज़")}</li><li>${t("Round trip and advance booking", "राउंड ट्रिप और एडवांस बुकिंग")}</li><li>${t("Free, pay only the driver", "मुफ़्त, भुगतान सिर्फ़ ड्राइवर को")}</li></ul>
      <p>${playBtn(t, "customer", "incard")} <a class="more" href="${u("/book-a-vehicle")}">${t("Learn more →", "और जानें →")}</a></p></div></div>
    <div class="card aud drv"><div class="aud-h">${ICON.truck}<p class="kicker">${t("For drivers and owners", "ड्राइवर और मालिकों के लिए")}</p></div><div class="aud-b"><h3>${t("Own a goods vehicle?", "माल गाड़ी के मालिक हैं?")}</h3>
      <ul class="tick"><li>${t("Loads near you, on your phone", "आपके पास के लोड, आपके फ़ोन पर")}</li><li>${t("Free, no commission: keep the full fare", "मुफ़्त, कोई कमीशन नहीं: पूरा किराया आपका")}</li><li>${t("Several vehicles? One account", "कई गाड़ियाँ? एक अकाउंट")}</li></ul>
      <p>${playBtn(t, "driver", "incard")} <a class="more" href="${u("/drivers")}">${t("How to join →", "कैसे जुड़ें →")}</a></p></div></div>
  </div>
</div></section>

<section class="sec alt"><div class="wrap">
  <div class="sec-head"><p class="kicker">${t("Vehicles", "गाड़ियाँ")}</p><h2>${t("Pick the size that fits your load", "अपने माल के हिसाब से साइज़ चुनें")}</h2></div>
  <div class="chips">${CATEGORIES.map((c) => `<span class="chip">${lang === "hi" ? c.hi : c.en}<i>${c.kg}${c.kg.startsWith("above") ? "" : " kg"}</i></span>`).join("")}</div>
  <p><a class="btn ghost" href="${u("/vehicles")}">${t("Sizes and uses", "साइज़ और इस्तेमाल")}</a></p>
</div></section>

<section class="sec"><div class="wrap">
  <div class="sec-head"><p class="kicker">${t("Trust", "भरोसा")}</p><h2>${t("Built to be trusted", "भरोसे के लिए बनाया गया")}</h2></div>
  ${cards([
    [t("Drivers are checked", "ड्राइवरों की जाँच"), t("Documents approved by our team before any load.", "किसी भी लोड से पहले दस्तावेज़ हमारी टीम द्वारा अप्रूव।"), "shield", "g"],
    [t("Pickup OTP", "पिकअप OTP"), t("The trip starts only with the OTP on your phone.", "ट्रिप आपके फ़ोन के OTP से ही शुरू होती है।"), "otp"],
    [t("Follow the trip live", "ट्रिप लाइव देखें"), t("See the vehicle on the map, pickup to drop.", "पिकअप से ड्रॉप तक मैप पर गाड़ी देखें।"), "pin", "y"],
    [t("Help when you need it", "ज़रूरत पर मदद"), t("WhatsApp and phone support.", "WhatsApp और फ़ोन सपोर्ट।"), "chat"],
  ])}
</div></section>

<section class="sec alt"><div class="wrap page-narrow">
  <div class="sec-head"><p class="kicker">FAQ</p><h2>${t("Common questions", "आम सवाल")}</h2></div>
  ${faqHtml(FAQ.slice(0, 5), lang)}<p><a href="${u("/faq")}"><b>${t("All questions →", "सभी सवाल →")}</b></a></p>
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
  const head = kind === "driver" ? [t("Get loads near you", "अपने पास के लोड पाएँ"), t("Free. No commission.", "मुफ़्त। कोई कमीशन नहीं।")]
    : kind === "customer" ? [t("Need a vehicle today?", "आज गाड़ी चाहिए?"), t("Free for customers. Pay the driver directly.", "ग्राहकों के लिए मुफ़्त। भुगतान सीधे ड्राइवर को।")]
    : [t("Move goods or earn with your vehicle", "माल भेजें या अपनी गाड़ी से कमाएँ"), t("Free for customers and drivers. No commission.", "ग्राहक और ड्राइवर दोनों के लिए मुफ़्त। कोई कमीशन नहीं।")];
  return `<section class="cta"><div class="wrap"><h2>${head[0]}</h2><p>${head[1]}</p><p class="cta-row c">${playBtn(t, kind, "final")} ${waBtn(t)}</p></div></section>`;
}

// ---- HOW IT WORKS
P({
  path: "/how-it-works", cta: "general", crumb: ["How it works", "कैसे काम करता है"],
  title: ["How Apna Transport Works – Booking a Goods Vehicle Step by Step", "अपना ट्रांसपोर्ट कैसे काम करता है – माल गाड़ी बुकिंग स्टेप बाय स्टेप"],
  desc: ["How Apna Transport works for customers and drivers: pickup, vehicle, drop, driver accepts, fare agreed on a call, pickup OTP, live tracking.", "ग्राहकों और ड्राइवरों के लिए अपना ट्रांसपोर्ट कैसे काम करता है: पिकअप, गाड़ी, ड्रॉप, ड्राइवर का स्वीकार करना, कॉल पर तय किराया, पिकअप OTP, लाइव ट्रैकिंग।"],
  body: (t, u, lang) => `
<section class="wrap page"><h1>${t("How Apna Transport works", "अपना ट्रांसपोर्ट कैसे काम करता है")}</h1>
<p class="lead">${t("From the first tap to delivery.", "पहले टैप से डिलीवरी तक।")}</p>
<p class="jump"><a class="chip" href="#customers">${t("For customers", "ग्राहकों के लिए")}</a> <a class="chip" href="#drivers">${t("For drivers", "ड्राइवरों के लिए")}</a></p>
<h2 id="customers">${t("For customers", "ग्राहकों के लिए")}</h2>
${stepList([
    [t("Log in", "लॉगिन करें"), t("Name, mobile number and the SMS OTP. No password.", "नाम, मोबाइल नंबर और SMS OTP। कोई पासवर्ड नहीं।")],
    [t("Enter the pickup", "पिकअप डालें"), t("Type it or use your current location. Pickups are accepted in Pune for now.", "लिखें या मौजूदा लोकेशन लें। अभी पिकअप पुणे में लिए जाते हैं।")],
    [t("Choose a vehicle", "गाड़ी चुनें"), t("Tap the category that fits your load. Each shows its weight limit and how far the nearest vehicle is.", "अपने माल के हिसाब से श्रेणी चुनें। हर श्रेणी में वज़न सीमा और सबसे पास की गाड़ी की दूरी दिखती है।")],
    [t("Enter the drop", "ड्रॉप डालें"), t("Anywhere in India. Tick Round trip first if the vehicle must return; use Advance Booking for a later day.", "पूरे भारत में कहीं भी। गाड़ी को लौटना हो तो पहले राउंड ट्रिप टिक करें; बाद के दिन के लिए एडवांस बुकिंग चुनें।")],
    [t("Book now", "अभी बुक करें"), t("Nearby drivers are alerted. If nobody accepts within an hour, the request closes and you can book again.", "पास के ड्राइवरों को अलर्ट जाता है। एक घंटे में कोई स्वीकार न करे तो रिक्वेस्ट बंद हो जाती है; फिर बुक कर सकते हैं।")],
    [t("Call and agree the fare", "कॉल करें, किराया तय करें"), t("After a driver accepts, call, agree the fare and enter it in the app. Cancel there if you cannot agree.", "ड्राइवर के स्वीकार करने पर कॉल करें, किराया तय करें और ऐप में डालें। सहमति न बने तो वहीं कैंसिल करें।")],
    [t("OTP and tracking", "OTP और ट्रैकिंग"), t("Give the driver the 4-digit OTP when the vehicle arrives. Track the trip live and pay the driver directly.", "गाड़ी आने पर ड्राइवर को 4 अंकों का OTP दें। ट्रिप लाइव देखें और ड्राइवर को सीधे भुगतान करें।")],
  ])}
<h2 id="drivers">${t("For drivers", "ड्राइवरों के लिए")}</h2>
${stepList([
    [t("Sign up and get approved", "साइन-अप करें, अप्रूव हों"), t("Choose Partner (Driver and Owner), fill the form. Our team approves it.", "पार्टनर (ड्राइवर और ओनर) चुनें, फॉर्म भरें। हमारी टीम अप्रूव करती है।")],
    [t("Switch Duty on", "ड्यूटी ऑन करें"), t("Matching loads near you ring on your phone, even when the app is closed.", "आपके पास के मेल खाते लोड फ़ोन पर बजते हैं, ऐप बंद हो तब भी।")],
    [t("Accept", "स्वीकार करें"), t("The first driver to accept gets the trip.", "जो ड्राइवर पहले स्वीकार करे उसे ट्रिप मिलती है।")],
    [t("Call, agree the fare, take the OTP", "कॉल करें, किराया तय करें, OTP लें"), t("Enter the agreed fare, then the customer's OTP at pickup.", "तय किराया डालें, फिर पिकअप पर ग्राहक का OTP।")],
    [t("Drive and end the trip", "चलाएँ और ट्रिप खत्म करें"), t("The app opens Google Maps to the drop. The customer pays you directly.", "ऐप ड्रॉप का रूट Google Maps में खोलता है। ग्राहक आपको सीधे भुगतान करता है।")],
  ])}
<p class="small">${t("Advance Booking: choose tomorrow, the day after or in 3 days. Pickup time is 8:00 AM.", "एडवांस बुकिंग: कल, परसों या 3 दिन बाद चुनें। पिकअप सुबह 8:00 बजे।")}</p>
</section>`,
});

// ---- BOOK A VEHICLE (customers)
P({
  path: "/book-a-vehicle", cta: "customer", crumb: ["For customers", "ग्राहकों के लिए"],
  title: ["Book a Tempo, Mini Truck or Pickup in Pune – For Customers | Apna Transport", "पुणे में टेम्पो, मिनी ट्रक या पिकअप बुक करें – ग्राहकों के लिए | अपना ट्रांसपोर्ट"],
  desc: ["Book a goods vehicle in Pune for shifting, shop deliveries and wholesale loads. Free for customers, pay the driver directly.", "पुणे में शिफ्टिंग, दुकान की डिलीवरी और थोक माल के लिए माल गाड़ी बुक करें। ग्राहकों के लिए मुफ़्त, भुगतान सीधे ड्राइवर को।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("Book a goods vehicle in Pune", "पुणे में माल गाड़ी बुक करें")}</h1>
<p class="lead">${t("Free for customers. Pay the driver directly.", "ग्राहकों के लिए मुफ़्त। भुगतान सीधे ड्राइवर को।")}</p>
${cards([
    [t("Home and office shifting", "घर और ऑफिस की शिफ्टिंग"), t("Pickup 8ft and 10ft truck for 1–2 BHK; 14ft truck for larger homes.", "1–2 BHK के लिए पिकअप 8 फीट और 10 फीट ट्रक; बड़े घरों के लिए 14 फीट ट्रक।"), "truck"],
    [t("Shop and wholesale", "दुकान और थोक"), t("Mini truck, Mini pickup and Pickup for cartons and stock.", "कार्टन और स्टॉक के लिए मिनी ट्रक, मिनी पिकअप और पिकअप।"), "truck", "y"],
    [t("Factory and industrial", "फैक्ट्री और औद्योगिक"), t("6 wheeler and container trucks for heavy goods.", "भारी माल के लिए 6 चक्का और कंटेनर ट्रक।"), "truck", "g"],
    [t("Long distance", "लंबी दूरी"), t("Pickup in Pune, drop in any city in India.", "पुणे से पिकअप, भारत के किसी भी शहर में ड्रॉप।"), "pin"],
  ])}
<h2>${t("Keep ready", "तैयार रखें")}</h2>
<ul class="tick"><li>${t("A phone number that receives SMS.", "SMS पा सकने वाला फ़ोन नंबर।")}</li><li>${t("Exact pickup and drop places (an area, landmark or street, not just a city).", "पिकअप और ड्रॉप की सही जगह (इलाका, लैंडमार्क या सड़क, सिर्फ़ शहर नहीं)।")}</li><li>${t("Approximate weight and size of the goods.", "माल का अंदाज़न वज़न और आकार।")}</li><li>${t("Someone at pickup to give the OTP.", "पिकअप पर OTP देने वाला कोई व्यक्ति।")}</li></ul>
<p><a class="btn" href="${u("/vehicles")}">${t("Choose the right vehicle", "सही गाड़ी चुनें")}</a> <a class="btn ghost" href="${u("/fare-and-payment")}">${t("Fare and payment", "किराया और भुगतान")}</a></p>
</section>`,
});

// ---- VEHICLES
P({
  path: "/vehicles", cta: "customer", crumb: ["Vehicles", "गाड़ियाँ"],
  title: ["Goods Vehicles, Sizes & Capacity – 3 Wheeler to 16 Wheeler | Apna Transport", "माल गाड़ियाँ, साइज़ और क्षमता – 3 व्हीलर से 16 चक्का | अपना ट्रांसपोर्ट"],
  desc: ["All 14 vehicle categories on Apna Transport with weight capacity and approximate body size in feet.", "अपना ट्रांसपोर्ट की सभी 14 गाड़ी श्रेणियाँ, वज़न क्षमता और अंदाज़न बॉडी साइज़ (फीट में) के साथ।"],
  body: (t, u, lang) => `
<section class="wrap page"><h1>${t("Vehicles you can book", "बुक होने वाली गाड़ियाँ")}</h1>
<p class="lead">${t("14 categories. Body size is approximate (length × width × height, feet).", "14 श्रेणियाँ। बॉडी साइज़ अंदाज़न (लंबाई × चौड़ाई × ऊँचाई, फीट)।")}</p>
<div class="tablewrap"><table class="stack">
<thead><tr><th>${t("Category", "श्रेणी")}</th><th>${t("Max load", "अधिकतम लोड")}</th><th>${t("Body size (ft)", "बॉडी साइज़ (फीट)")}</th><th>${t("Typical use", "आम इस्तेमाल")}</th></tr></thead>
<tbody>${CATEGORIES.map((c) => `<tr><th scope="row">${lang === "hi" ? c.hi : c.en}</th><td data-l="${t("Max load", "अधिकतम लोड")}">${c.kg}${c.kg.startsWith("above") ? "" : " kg"}</td><td data-l="${t("Body size (ft)", "बॉडी साइज़ (फीट)")}">${c.size}</td><td data-l="${t("Typical use", "आम इस्तेमाल")}">${lang === "hi" ? c.useHi : c.useEn}</td></tr>`).join("")}</tbody></table></div>
<p><a href="${u("/guide/choose-the-right-goods-vehicle")}"><b>${t("How to choose the right vehicle →", "सही गाड़ी कैसे चुनें →")}</b></a></p>
</section>`,
});

// ---- DRIVERS
P({
  path: "/drivers", cta: "driver", crumb: ["For drivers", "ड्राइवरों के लिए"],
  title: ["Become an Apna Transport Driver – Free, No Commission | Pune", "अपना ट्रांसपोर्ट ड्राइवर बनें – मुफ़्त, कोई कमीशन नहीं | पुणे"],
  desc: ["Own a tempo, pickup or truck? Join Apna Transport free, complete KYC, switch Duty on and get nearby loads. No commission.", "टेम्पो, पिकअप या ट्रक के मालिक हैं? अपना ट्रांसपोर्ट से मुफ़्त जुड़ें, KYC पूरा करें, ड्यूटी ऑन करें और पास के लोड पाएँ। कोई कमीशन नहीं।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("Drive with Apna Transport", "अपना ट्रांसपोर्ट के साथ चलाएँ")}</h1>
<div class="callout"><b>${t("Free for drivers. No commission.", "ड्राइवरों के लिए मुफ़्त। कोई कमीशन नहीं।")}</b> ${t("The customer pays you directly and you keep the fare.", "ग्राहक आपको सीधे भुगतान करता है और किराया आपका रहता है।")}</div>
<h2>${t("To sign up you need", "साइन-अप के लिए चाहिए")}</h2>
<ul class="tick"><li>${t("A mobile number for the SMS OTP", "SMS OTP के लिए मोबाइल नंबर")}</li><li>${t("Your photo and driving licence photo", "आपकी फोटो और ड्राइविंग लाइसेंस की फोटो")}</li><li>${t("Your vehicle model, picked from the list (weight is set automatically)", "आपकी गाड़ी का मॉडल, सूची से (वज़न अपने-आप भरता है)")}</li><li>${t("Vehicle registration number, like MH12AB1234", "गाड़ी का रजिस्ट्रेशन नंबर, जैसे MH12AB1234")}</li></ul>
<p>${t("Everything is mandatory. Our team approves your KYC; until then you cannot accept loads.", "सब कुछ अनिवार्य है। हमारी टीम KYC अप्रूव करती है; तब तक आप लोड स्वीकार नहीं कर सकते।")}</p>
<h2>${t("How you get loads", "लोड कैसे मिलते हैं")}</h2>
<ul class="tick"><li>${t("Switch Duty on.", "ड्यूटी ऑन करें।")}</li><li>${t("A load rings on your phone when its category suits your vehicle, it is near you and you are free.", "लोड तब बजता है जब उसकी श्रेणी आपकी गाड़ी से मेल खाए, वह आपके पास हो और आप खाली हों।")}</li><li>${t("Allow notifications, location and battery permissions. The app's load bell shows what is missing.", "नोटिफ़िकेशन, लोकेशन और बैटरी की अनुमति दें। ऐप की लोड-घंटी बताती है क्या बाकी है।")}</li></ul>
<h2>${t("A trip", "एक ट्रिप")}</h2>
${stepList([
    [t("Accept", "स्वीकार करें"), t("The first driver to accept gets the trip.", "जो पहले स्वीकार करे उसे ट्रिप मिलती है।")],
    [t("Call and agree the fare", "कॉल करें, किराया तय करें"), t("Enter the agreed fare in the app.", "तय किराया ऐप में डालें।")],
    [t("Take the OTP at pickup", "पिकअप पर OTP लें"), t("The customer gives you a 4-digit OTP. Load and go.", "ग्राहक 4 अंकों का OTP देता है। माल चढ़ाएँ और चलें।")],
    [t("End the trip at the drop", "ड्रॉप पर ट्रिप खत्म करें"), t("The customer pays you directly.", "ग्राहक आपको सीधे भुगतान करता है।")],
  ])}
<p class="small">${t("The app uses your location while you are on duty, so nearby loads can reach you.", "ड्यूटी पर रहते समय ऐप आपकी लोकेशन इस्तेमाल करता है, ताकि पास के लोड आप तक पहुँचें।")}</p>
<p>${playBtn(t, "driver", "inline")}</p>
<p class="small">${t("In the app, choose Partner (Driver and Owner).", "ऐप में पार्टनर (ड्राइवर और ओनर) चुनें।")}</p>
</section>`,
});

// ---- TRANSPORTERS
P({
  path: "/transporters", cta: "driver", crumb: ["For transporters", "ट्रांसपोर्टरों के लिए"],
  title: ["Apna Transport for Transporters & Fleet Owners – Manage Several Vehicles", "ट्रांसपोर्टर और फ्लीट मालिकों के लिए अपना ट्रांसपोर्ट – कई गाड़ियाँ संभालें"],
  desc: ["Fleet owners can add several vehicles with their drivers, receive loads on one phone and send trip details to the driver on WhatsApp. Free, no commission.", "फ्लीट मालिक अपनी कई गाड़ियाँ और ड्राइवर जोड़ सकते हैं, एक फ़ोन पर लोड पा सकते हैं और ड्राइवर को WhatsApp पर ट्रिप भेज सकते हैं। मुफ़्त, कोई कमीशन नहीं।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("For transporters and fleet owners", "ट्रांसपोर्टर और फ्लीट मालिकों के लिए")}</h1>
<p class="lead">${t("Run all your vehicles from one phone. Free, no commission.", "अपनी सारी गाड़ियाँ एक फ़ोन से चलाएँ। मुफ़्त, कोई कमीशन नहीं।")}</p>
${stepList([
    [t("Start as a partner", "पार्टनर के रूप में शुरू करें"), t("Sign up as Partner (Driver and Owner) with your own vehicle.", "अपनी गाड़ी के साथ पार्टनर (ड्राइवर और ओनर) के रूप में साइन-अप करें।")],
    [t("Add new vehicle", "नई गाड़ी जोड़ें"), t("In My Profile, tap Add new vehicle. Add each vehicle with its driver's name, mobile, photo and licence.", "माई प्रोफ़ाइल में नई गाड़ी जोड़ें दबाएँ। हर गाड़ी के साथ ड्राइवर का नाम, मोबाइल, फोटो और लाइसेंस जोड़ें।")],
    [t("Vehicles get approved", "गाड़ियाँ अप्रूव होती हैं"), t("Only approved vehicles receive loads.", "सिर्फ़ अप्रूव गाड़ियों को लोड मिलते हैं।")],
    [t("Accept and pick the vehicle", "स्वीकार करें, गाड़ी चुनें"), t("A matching load rings on your phone. One tap per vehicle, each counted separately.", "मेल खाता लोड आपके फ़ोन पर बजता है। हर गाड़ी के लिए एक टैप, हर गाड़ी अलग गिनी जाती है।")],
    [t("Send the trip to your driver", "ड्राइवर को ट्रिप भेजें"), t("One tap sends pickup, drop and a trip link on WhatsApp. The driver needs no app: the link takes the customer's OTP.", "एक टैप में पिकअप, ड्रॉप और ट्रिप लिंक WhatsApp पर चला जाता है। ड्राइवर को ऐप नहीं चाहिए: लिंक पर ग्राहक का OTP डलता है।")],
  ])}
<p class="small">${t("You end the trip in the app. A driver without the app is not shown live on the customer's map.", "ट्रिप आप ऐप में खत्म करते हैं। बिना ऐप वाले ड्राइवर की गाड़ी ग्राहक के मैप पर लाइव नहीं दिखती।")}</p>
<p>${playBtn(t, "driver", "inline")}</p>
</section>`,
});

// ---- FARE & PAYMENT
P({
  path: "/fare-and-payment", cta: "general", crumb: ["Fare & payment", "किराया और भुगतान"],
  title: ["Fare and Payment on Apna Transport – Agreed With the Driver, No Commission", "अपना ट्रांसपोर्ट पर किराया और भुगतान – ड्राइवर से तय, कोई कमीशन नहीं"],
  desc: ["How fares work on Apna Transport: you agree the fare with the driver on a call and pay the driver directly. Free for customers and drivers, no commission.", "अपना ट्रांसपोर्ट पर किराया कैसे काम करता है: आप कॉल पर ड्राइवर से किराया तय करते हैं और उसे सीधे भुगतान करते हैं। ग्राहक और ड्राइवर दोनों के लिए मुफ़्त, कोई कमीशन नहीं।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("Fare and payment", "किराया और भुगतान")}</h1>
<p class="lead">${t("You and the driver agree the fare. Apna Transport takes no commission and no fee.", "किराया आप और ड्राइवर तय करते हैं। अपना ट्रांसपोर्ट कोई कमीशन या शुल्क नहीं लेता।")}</p>
${stepList([
    [t("Book without a price", "बिना कीमत के बुक करें"), t("The app shows categories and distance, not a fare.", "ऐप श्रेणियाँ और दूरी दिखाता है, किराया नहीं।")],
    [t("Driver accepts, you call", "ड्राइवर स्वीकार करे, आप कॉल करें"), t("Talk and agree the amount.", "बात करके रकम तय करें।")],
    [t("Enter the fare", "किराया डालें"), t("Either of you enters it in the app. The first entry counts.", "आप में से कोई ऐप में डाले। पहली एंट्री मानी जाती है।")],
    [t("OTP opens", "OTP खुलता है"), t("The pickup OTP works only after the fare is entered.", "किराया डालने के बाद ही पिकअप OTP चलता है।")],
  ])}
<h2>${t("Paying", "भुगतान")}</h2>
<p>${t("Pay the driver directly, as agreed. The app does not collect the fare or store card details.", "तय के अनुसार ड्राइवर को सीधे भुगतान करें। ऐप किराया नहीं लेता और कार्ड की जानकारी सेव नहीं करता।")}</p>
<h2>${t("If you disagree", "असहमति हो तो")}</h2>
<ul class="tick"><li>${t("Before the trip: tap Cancel ride and book again.", "ट्रिप से पहले: कैंसिल राइड दबाएँ और फिर बुक करें।")}</li><li>${t("A fare you did not agree to: tap Wrong fare to report it.", "जिस किराये पर सहमति नहीं थी: गलत किराया दबाकर रिपोर्ट करें।")}</li></ul>
</section>`,
});

// ---- SAFETY
P({
  path: "/safety", cta: "general", crumb: ["Safety & trust", "सुरक्षा और भरोसा"],
  title: ["Safety and Trust on Apna Transport – KYC, OTP, Live Tracking", "अपना ट्रांसपोर्ट पर सुरक्षा और भरोसा – KYC, OTP, लाइव ट्रैकिंग"],
  desc: ["How Apna Transport keeps trips safer: driver KYC approval, pickup OTP, live tracking and support.", "अपना ट्रांसपोर्ट ट्रिप को कैसे ज़्यादा सुरक्षित रखता है: ड्राइवर KYC अप्रूवल, पिकअप OTP, लाइव ट्रैकिंग और सपोर्ट।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("Safety and trust", "सुरक्षा और भरोसा")}</h1>
<p class="lead">${t("These steps reduce risk. They cannot remove it, so follow the tips below too.", "ये कदम जोखिम घटाते हैं, खत्म नहीं करते। नीचे के सुझाव भी अपनाएँ।")}</p>
${cards([
    [t("Driver KYC", "ड्राइवर KYC"), t("Photo, licence, vehicle and registration number, approved by our team before any load.", "फोटो, लाइसेंस, गाड़ी और रजिस्ट्रेशन नंबर, किसी भी लोड से पहले हमारी टीम द्वारा अप्रूव।"), "shield", "g"],
    [t("Pickup OTP", "पिकअप OTP"), t("The trip starts only when the driver enters the OTP only you can see.", "ट्रिप तभी शुरू होती है जब ड्राइवर वह OTP डाले जो सिर्फ़ आपको दिखता है।"), "otp"],
    [t("Live tracking", "लाइव ट्रैकिंग"), t("See the vehicle on the map during the trip.", "ट्रिप के दौरान मैप पर गाड़ी देखें।"), "pin", "y"],
    [t("Recorded fare", "दर्ज किराया"), t("The agreed fare shows on both phones. Either side can report a wrong fare.", "तय किराया दोनों फ़ोन पर दिखता है। कोई भी पक्ष गलत किराया रिपोर्ट कर सकता है।"), "wallet"],
    [t("Help in the app", "ऐप में मदद"), t("Call and WhatsApp support is one tap away.", "कॉल और WhatsApp सपोर्ट एक टैप दूर है।"), "chat"],
  ])}
<h2>${t("Tips for customers", "ग्राहकों के लिए सुझाव")}</h2>
<ul class="tick"><li>${t("Give the OTP only after you see the vehicle and its number matches the app.", "OTP तभी दें जब गाड़ी देख लें और उसका नंबर ऐप से मिल जाए।")}</li><li>${t("Agree the fare before loading. Pay only the agreed amount.", "लोडिंग से पहले किराया तय करें। सिर्फ़ तय रकम दें।")}</li><li>${t("Do not send cash or jewellery in a goods vehicle.", "माल गाड़ी में नकद या गहने न भेजें।")}</li></ul>
<p class="small"><a href="${SITE.privacy}" rel="noopener">${t("Privacy Policy", "प्राइवेसी पॉलिसी")}</a> · <a href="${SITE.deleteData}" rel="noopener">${t("Delete your data", "डेटा हटाएँ")}</a></p>
</section>`,
});

// ---- PUNE
P({
  path: "/pune-goods-transport", cta: "customer", crumb: ["Pune service area", "पुणे सेवा क्षेत्र"],
  title: ["Goods Transport in Pune – Tempo, Mini Truck, Pickup Booking | Apna Transport", "पुणे में माल ढुलाई – टेम्पो, मिनी ट्रक, पिकअप बुकिंग | अपना ट्रांसपोर्ट"],
  desc: ["Book a tempo, mini truck or pickup in Pune and nearby areas. Pickup in Pune, drop anywhere in India.", "पुणे और आसपास के इलाकों में टेम्पो, मिनी ट्रक या पिकअप बुक करें। पिकअप पुणे में, ड्रॉप पूरे भारत में।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("Goods transport in Pune", "पुणे में माल ढुलाई")}</h1>
<p class="lead">${t("Pickup in Pune. Drop anywhere in India.", "पिकअप पुणे में। ड्रॉप पूरे भारत में।")}</p>
<h2>${t("Pickup area", "पिकअप का क्षेत्र")}</h2>
<p>${t("Pune and the areas around it, including Pimpri-Chinchwad, Hinjewadi, Hadapsar and Chakan. Pickups elsewhere show \"currently unavailable\".", "पुणे और आसपास के इलाके, जिनमें पिंपरी-चिंचवड, हिंजवडी, हडपसर और चाकण शामिल हैं। दूसरी जगह के पिकअप पर \"फ़िलहाल उपलब्ध नहीं\" दिखता है।")}</p>
<h2>${t("Common uses", "आम इस्तेमाल")}</h2>
<ul class="tick"><li>${t("Local shifting, 1–3 BHK", "लोकल शिफ्टिंग, 1–3 BHK")}</li><li>${t("Shop, market and wholesale deliveries", "दुकान, मंडी और थोक की डिलीवरी")}</li><li>${t("Goods from Chakan, Bhosari, Hinjewadi and Hadapsar", "चाकण, भोसरी, हिंजवडी और हडपसर से माल")}</li><li>${t("Pune to Mumbai, Nashik, Kolhapur, Hyderabad, Bengaluru and more", "पुणे से मुंबई, नाशिक, कोल्हापुर, हैदराबाद, बेंगलुरु और बहुत कुछ")}</li></ul>
<p><a class="btn" href="${u("/how-it-works")}">${t("How to book", "बुक कैसे करें")}</a> <a class="btn ghost" href="${u("/vehicles")}">${t("Vehicle sizes", "गाड़ियों के साइज़")}</a></p>
</section>`,
});

// ---- GUIDE
P({
  path: "/guide/choose-the-right-goods-vehicle", cta: "customer", crumb: ["Guide: choose a vehicle", "गाइड: गाड़ी चुनना"],
  title: ["How to Choose the Right Goods Vehicle for Your Load (Tempo, Pickup, Truck)", "अपने माल के लिए सही गाड़ी कैसे चुनें (टेम्पो, पिकअप, ट्रक)"],
  desc: ["Choose between a 3 wheeler, mini truck, pickup, 10ft and 14ft truck, container and heavy truck by weight, size, distance and type of goods.", "वज़न, आकार, दूरी और माल के हिसाब से 3 व्हीलर, मिनी ट्रक, पिकअप, 10 और 14 फीट ट्रक, कंटेनर और भारी ट्रक में से चुनें।"],
  body: (t, u, lang) => `
<section class="wrap page"><h1>${t("How to choose the right goods vehicle", "सही माल गाड़ी कैसे चुनें")}</h1>
<p class="lead">${t("Too small cannot take the load. Too big costs more than it should.", "बहुत छोटी गाड़ी लोड नहीं ले पाती। बहुत बड़ी ज़रूरत से ज़्यादा खर्च कराती है।")}</p>
<h2>${t("1. Weight", "1. वज़न")}</h2>
<p>${t("Add up everything, including packing. Pick the category whose maximum load is above it.", "पैकिंग समेत सब जोड़ें। ऐसी श्रेणी चुनें जिसका अधिकतम लोड उससे ज़्यादा हो।")}</p>
<div class="tablewrap"><table><thead><tr><th>${t("Load up to", "लोड तक")}</th><th>${t("Category", "श्रेणी")}</th></tr></thead><tbody>
${CATEGORIES.filter((c) => c.kg !== "above 32000").map((c) => `<tr><td>${c.kg} kg</td><th scope="row">${lang === "hi" ? c.hi : c.en}</th></tr>`).join("")}
</tbody></table></div>
<h2>${t("2. Size and shape", "2. आकार")}</h2>
<p>${t("Light but bulky goods (foam, furniture) need more length or height than their weight suggests. Check the body sizes on the Vehicles page.", "हल्का पर भारी-भरकम माल (फोम, फर्नीचर) को वज़न से ज़्यादा लंबाई या ऊँचाई चाहिए। गाड़ियाँ पेज पर बॉडी साइज़ देखें।")}</p>
<h2>${t("3. Distance and goods", "3. दूरी और माल")}</h2>
<ul class="tick"><li>${t("Long distance or weather-sensitive goods: a covered container.", "लंबी दूरी या मौसम से डरने वाला माल: ढका कंटेनर।")}</li><li>${t("House shifting: 1 BHK Pickup, 2 BHK Pickup 8ft or 10ft truck, 3 BHK 14ft truck (rough guide).", "घर की शिफ्टिंग: 1 BHK पिकअप, 2 BHK पिकअप 8 फीट या 10 फीट ट्रक, 3 BHK 14 फीट ट्रक (मोटा अंदाज़ा)।")}</li><li>${t("Heavy materials (steel, tiles, cement): 6 wheeler or heavier.", "भारी सामान (स्टील, टाइल्स, सीमेंट): 6 चक्का या भारी।")}</li></ul>
<p>${t("In doubt, go one category up and tell the driver what you are moving.", "संदेह हो तो एक श्रेणी ऊपर लें और ड्राइवर को बताएँ क्या भेज रहे हैं।")}</p>
<p><a class="btn" href="${u("/vehicles")}">${t("See all vehicles", "सभी गाड़ियाँ देखें")}</a></p>
</section>`,
});

// ---- FAQ
P({
  path: "/faq", cta: "general", crumb: ["FAQ", "सवाल-जवाब"],
  title: ["Apna Transport FAQ – Booking, Fare, OTP, Drivers, Vehicles", "अपना ट्रांसपोर्ट सवाल-जवाब – बुकिंग, किराया, OTP, ड्राइवर, गाड़ियाँ"],
  desc: ["Answers to common questions about Apna Transport: where it works, how to book, fares, payment, OTP, becoming a driver and support.", "अपना ट्रांसपोर्ट के आम सवालों के जवाब: कहाँ काम करता है, बुकिंग कैसे करें, किराया, भुगतान, OTP, ड्राइवर कैसे बनें और सपोर्ट।"],
  schema: (lang) => [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q[lang === "hi" ? 1 : 0], acceptedAnswer: { "@type": "Answer", text: f.a[lang === "hi" ? 1 : 0] } })) }],
  body: (t, u, lang) => `
<section class="wrap page"><h1>${t("Frequently asked questions", "अक्सर पूछे जाने वाले सवाल")}</h1>
${faqHtml(FAQ, lang)}
<p>${t("More help: ", "और मदद: ")}<a href="${u("/contact")}"><b>${t("Contact us", "हमसे संपर्क करें")}</b></a></p>
</section>`,
});

// ---- ABOUT
P({
  path: "/about", cta: "general", crumb: ["About", "हमारे बारे में"],
  title: ["About Apna Transport – A Goods Transport Mediator App for Pune", "अपना ट्रांसपोर्ट के बारे में – पुणे के लिए माल ढुलाई मध्यस्थ ऐप"],
  desc: ["Apna Transport is a mediator app that connects people who need goods moved with independent drivers and transporters, starting in Pune. Free, no commission.", "अपना ट्रांसपोर्ट एक मध्यस्थ ऐप है जो माल भेजने वालों को स्वतंत्र ड्राइवरों और ट्रांसपोर्टरों से जोड़ता है, शुरुआत पुणे से। मुफ़्त, कोई कमीशन नहीं।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("About Apna Transport", "अपना ट्रांसपोर्ट के बारे में")}</h1>
<p class="lead">${t("Apna Transport is a mediator. We connect customers with independent drivers and transporters. Free for both sides, no commission.", "अपना ट्रांसपोर्ट एक मध्यस्थ है। हम ग्राहकों को स्वतंत्र ड्राइवरों और ट्रांसपोर्टरों से जोड़ते हैं। दोनों के लिए मुफ़्त, कोई कमीशन नहीं।")}</p>
<h2>${t("What we do", "हम क्या करते हैं")}</h2>
<p>${t("We run the app, check driver documents, alert nearby drivers and help both sides when something goes wrong.", "हम ऐप चलाते हैं, ड्राइवर के दस्तावेज़ जाँचते हैं, पास के ड्राइवरों को अलर्ट भेजते हैं और कुछ गड़बड़ हो तो दोनों की मदद करते हैं।")}</p>
<h2>${t("What we do not do", "हम क्या नहीं करते")}</h2>
<ul class="tick"><li>${t("We do not own the vehicles. Independent drivers and transporters do the trips.", "गाड़ियाँ हमारी नहीं हैं। ट्रिप स्वतंत्र ड्राइवर और ट्रांसपोर्टर करते हैं।")}</li><li>${t("We do not collect the fare. The customer pays the driver directly.", "हम किराया नहीं लेते। ग्राहक सीधे ड्राइवर को देता है।")}</li><li>${t("We do not insure goods. See the Terms of Use.", "हम माल का बीमा नहीं करते। उपयोग की शर्तें देखें।")}</li></ul>
<p>${t("We are starting in Pune and will add more cities.", "हम पुणे से शुरू कर रहे हैं और और शहर जोड़ेंगे।")}</p>
<p class="small"><a href="${SITE.terms}" rel="noopener">${t("Terms of Use", "उपयोग की शर्तें")}</a> · <a href="${SITE.privacy}" rel="noopener">${t("Privacy Policy", "प्राइवेसी पॉलिसी")}</a></p>
</section>`,
});

// ---- CONTACT
P({
  path: "/contact", cta: "general", crumb: ["Contact", "संपर्क"],
  title: ["Contact Apna Transport – Phone, WhatsApp and Email Support", "अपना ट्रांसपोर्ट से संपर्क – फ़ोन, WhatsApp और ईमेल सपोर्ट"],
  desc: ["Contact Apna Transport support by phone, WhatsApp or email.", "फ़ोन, WhatsApp या ईमेल पर अपना ट्रांसपोर्ट सपोर्ट से संपर्क करें।"],
  body: (t, u) => `
<section class="wrap page"><h1>${t("Contact us", "हमसे संपर्क करें")}</h1>
<div class="grid">
<div class="card"><div class="ic">${ICON.call}</div><h3>${t("Call", "कॉल")}</h3><p><a href="tel:${SITE.phone}">${SITE.phoneShow}</a></p></div>
<div class="card"><div class="ic g">${ICON.chat}</div><h3>WhatsApp</h3><p><a href="${SITE.wa}" rel="noopener">${SITE.waShow}</a></p></div>
<div class="card"><div class="ic y">${ICON.link}</div><h3>${t("Email", "ईमेल")}</h3><p><a href="mailto:${SITE.email}">${SITE.email}</a></p></div>
</div>
<p class="small"><a href="${SITE.deleteData}" rel="noopener">${t("Delete your account and data", "अपना अकाउंट और डेटा हटाएँ")}</a></p>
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
  <div><strong>Apna Transport</strong><p>${t("Goods vehicles on your phone. Pune.", "आपके फ़ोन पर माल गाड़ियाँ। पुणे।")}</p><p>${playBtn(t, "general", "foot")}</p></div>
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
