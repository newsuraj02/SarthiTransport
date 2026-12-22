// Apna Transport website: the ONLY script on the site (owner 2026-12-17). Plain JavaScript, no libraries.
// (1) Ad tags: a visit that arrives with utm_ tags (an Instagram / Meta ad) keeps them on the Play Store links, so an install is credited to the ad instead of "organic".
// (2) Visit tracking (Google Analytics 4 / Meta pixel) loads ONLY if an id is set in website/content.mjs AND the visitor taps Accept on the consent bar.
(function () {
  var d = document;
  var ls = null, ss = null;
  try { ls = window.localStorage; } catch (e) {}
  try { ss = window.sessionStorage; } catch (e) {}
  var hi = (d.documentElement.getAttribute("lang") || "en") === "hi";

  // ---- (1) ad tags -> Play referrer (no personal data: only the five utm_ words)
  try {
    var q = new URLSearchParams(window.location.search);
    var keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
    var got = [];
    keys.forEach(function (k) {
      var v = (q.get(k) || "").replace(/[^\w\-. +]/g, "").slice(0, 80);
      if (v) got.push([k, v]);
    });
    if (got.length && ss) { try { ss.setItem("apna_utm", JSON.stringify(got)); } catch (e) {} }
    if (!got.length && ss) { try { got = JSON.parse(ss.getItem("apna_utm") || "[]"); } catch (e) { got = []; } }
    if (got.length) {
      var ref = got.map(function (p) { return p[0] + "=" + encodeURIComponent(p[1]); }).join("&");
      var links = d.querySelectorAll("a[data-play]");
      for (var i = 0; i < links.length; i++) {
        links[i].href = links[i].href.replace(/referrer=[^&]*/, "referrer=" + encodeURIComponent(ref));
      }
    }
  } catch (e) {}

  // ---- (2) tracking, only with an id AND consent
  function meta(n) { var m = d.querySelector('meta[name="' + n + '"]'); return m ? m.getAttribute("content") : ""; }
  var ga = meta("ga4-id"), px = meta("meta-pixel-id");
  if (!ga && !px) return;
  var KEY = "apna_consent";

  function loadTrackers() {
    if (ga) {
      var s = d.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(ga); d.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date()); window.gtag("config", ga);
    }
    if (px) {
      !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, d, "script", "https://connect.facebook.net/en_US/fbevents.js");
      window.fbq("init", px); window.fbq("track", "PageView");
    }
    // every Play button / Call link / Book now tap is an event
    d.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest("a[data-play],a[data-call],a[data-book]") : null;
      if (!a) return;
      var play = a.hasAttribute("data-play"), book = a.hasAttribute("data-book");
      var name = book ? "book_click" : play ? "play_click" : "call_click";
      if (window.gtag) window.gtag("event", name, { link_type: book ? "web_app" : play ? a.getAttribute("data-play") : "phone" });
      if (window.fbq) window.fbq("trackCustom", book ? "BookClick" : play ? "PlayClick" : "CallClick");
    }, true);
  }

  function bar() {
    var b = d.createElement("div");
    b.className = "consent"; b.setAttribute("role", "dialog"); b.setAttribute("aria-label", hi ? "कुकी सहमति" : "Cookie consent");
    var p = d.createElement("p");
    p.textContent = hi ? "हम गिनते हैं कि कितने लोग साइट और विज्ञापन से आए, ताकि इसे बेहतर बना सकें। क्या आप सहमत हैं?" : "We count visits and which ads brought them, to improve the site. Is that OK?";
    var yes = d.createElement("button"); yes.type = "button"; yes.className = "btn sm"; yes.textContent = hi ? "ठीक है" : "Accept";
    var no = d.createElement("button"); no.type = "button"; no.className = "btn sm ghost"; no.textContent = hi ? "नहीं" : "No thanks";
    function done(v) { try { if (ls) ls.setItem(KEY, v); } catch (e) {} if (b.parentNode) b.parentNode.removeChild(b); if (v === "yes") loadTrackers(); }
    yes.onclick = function () { done("yes"); }; no.onclick = function () { done("no"); };
    b.appendChild(p); b.appendChild(yes); b.appendChild(no);
    d.body.appendChild(b);
  }

  var c = ""; try { c = ls ? ls.getItem(KEY) : ""; } catch (e) {}
  if (c === "yes") loadTrackers(); else if (c !== "no") { if (d.body) bar(); else d.addEventListener("DOMContentLoaded", bar); }
})();
