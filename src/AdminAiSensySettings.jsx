// ADMIN -> SETTINGS -> "WhatsApp (AiSensy)" (owner 2026-12-03: "Admin on/off switch and test button for each, all off by default; daily sending limit; API key only as a Firebase secret AISENSY_API_KEY").
// Mirrors AdminSmsSettings.jsx: ONLY dropdown rows (one for the daily limits, one per message) and NO Save button of its own -- the Settings screen's single "Save Changes" calls save() through the ref below and
// learns of unsaved edits through onDirtyChange (N60). Saved in Firestore `aisensyConfig/main` (Admin only, firestore.rules). The API KEY is the Firebase secret AISENSY_API_KEY and is never kept or shown here.
// "Send test WhatsApp" sends one message to the number typed here with the last SAVED settings and shows AiSensy's own reply; it works while the switch is still off. The OTP switch stays LOCKED until a test OTP
// WhatsApp went through, so a wrong setup can never lock people out of login (they always fall back to SMS / Firebase).
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { C } from "./App.jsx";
import { subscribeDoc, mergeDoc } from "./firestoreStore";
import { sendTestWhatsapp } from "./firebaseClient";
import SettingsDropdown from "./SettingsDropdown.jsx";

const KINDS = [
  { k: "otp", en: "Sign-up / login OTP", hi: "साइन-अप / लॉगिन OTP", mr: "साइन-अप / लॉगिन OTP", cat: "Authentication", campaign: "otp_login_v3" },
  { k: "bookingConfirmed", en: "Booking confirmed (to the customer)", hi: "बुकिंग कन्फर्म (ग्राहक को)", mr: "बुकिंग कन्फर्म (ग्राहकाला)", cat: "Utility", campaign: "booking_confirmed_v2" },
  { k: "newLoad", en: "New load (to drivers)", hi: "नया लोड (ड्राइवर को)", mr: "नवीन लोड (ड्रायव्हरला)", cat: "Utility", campaign: "driver_new_load_v2" },
  { k: "kycReminder", en: "KYC reminder (Admin's bulk button)", hi: "KYC रिमाइंडर (एडमिन का बटन)", mr: "KYC रिमाइंडर (अ‍ॅडमिन बटण)", cat: "Marketing", campaign: "driver_kyc_reminder_v2" },
];
// EVERYTHING IS OFF by default (owner): a switch only turns on when Admin ticks it and saves.
const blank = () => ({ dailyLimit: "200", dailyOtpLimit: "300", otpTestedAt: 0, templates: Object.fromEntries(KINDS.map(({ k, campaign }) => [k, { enabled: false, campaignName: campaign }])) });
const fromDoc = (d) => {
  const b = blank(); if (!d) return b;
  if (d.dailyLimit != null) b.dailyLimit = String(d.dailyLimit);
  if (d.dailyOtpLimit != null) b.dailyOtpLimit = String(d.dailyOtpLimit);
  b.otpTestedAt = Number(d.otpTestedAt) || 0;
  for (const { k, campaign } of KINDS) { const t = (d.templates && d.templates[k]) || {}; b.templates[k] = { enabled: t.enabled === true, campaignName: String(t.campaignName || "") || campaign }; }
  return b;
};
const todayKey = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, "");

const AdminAiSensySettings = forwardRef(function AdminAiSensySettings({ lang = "en", openRow = "", setOpenRow = () => {}, onDirtyChange = () => {} }, ref) {
  const T = (en, hi, mr) => (lang === "en" ? en : lang === "mr" ? (mr || hi) : hi);
  const [cfg, setCfg] = useState(blank());
  const [loaded, setLoaded] = useState(false);
  const [dirty, setDirty] = useState(false); // nothing is saved yet, but also nothing needs saving: every switch is already off
  const editedRef = useRef(false);
  const [today, setToday] = useState(null);
  const [testMobile, setTestMobile] = useState("");
  const [results, setResults] = useState({});
  const [busy, setBusy] = useState("");
  useEffect(() => subscribeDoc("aisensyConfig", "main", (d) => {
    if (d) { if (editedRef.current) setCfg((cur) => ({ ...cur, otpTestedAt: Number(d.otpTestedAt) || 0 })); else { setCfg(fromDoc(d)); setDirty(false); } }
    setLoaded(true);
  }), []);
  useEffect(() => subscribeDoc("waDaily", `day_${todayKey()}`, (d) => setToday(d || { sent: 0, otp: 0, skipped: 0 })), []);
  useEffect(() => { onDirtyChange(dirty); }, [dirty]); // eslint-disable-line react-hooks/exhaustive-deps
  const upd = (patch) => { editedRef.current = true; setCfg((c) => ({ ...c, ...patch })); setDirty(true); };
  const updT = (k, patch) => { editedRef.current = true; setCfg((c) => ({ ...c, templates: { ...c.templates, [k]: { ...c.templates[k], ...patch } } })); setDirty(true); };
  const num = (v, d) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 0 ? n : d; };
  const save = async () => {
    try {
      const templates = Object.fromEntries(KINDS.map(({ k, campaign }) => [k, { enabled: cfg.templates[k].enabled === true && (k !== "otp" || cfg.otpTestedAt > 0), campaignName: (cfg.templates[k].campaignName || "").trim() || campaign }]));
      await mergeDoc("aisensyConfig", "main", { dailyLimit: num(cfg.dailyLimit, 200), dailyOtpLimit: num(cfg.dailyOtpLimit, 300), templates });
      editedRef.current = false; setDirty(false);
      return { ok: true };
    } catch (e) { return { ok: false, message: String((e && e.message) || e).slice(0, 120) }; }
  };
  useImperativeHandle(ref, () => ({ save }));
  const test = async (k) => {
    if (!/^[6-9]\d{9}$/.test(testMobile)) { setResults((r) => ({ ...r, [k]: { ok: false, detail: T("Type a 10-digit mobile number first.", "पहले 10 अंकों का मोबाइल नंबर लिखें।", "आधी 10 अंकी मोबाइल नंबर लिहा.") } })); return; }
    setBusy(k); setResults((r) => ({ ...r, [k]: null }));
    const r = await sendTestWhatsapp(k, testMobile);
    setResults((x) => ({ ...x, [k]: r }));
    setBusy("");
  };
  const inp = "w-full rounded-lg px-3 py-2 text-sm font-semibold";
  const inpStyle = { border: `1.5px solid ${C.line}`, color: C.ink, background: C.paper };
  const lbl = "text-[11px] font-bold mb-1 block";
  const toggle = (id) => setOpenRow(openRow === id ? "" : id);
  const unsavedNote = dirty && (
    <div data-wa-test-needs-save className="text-[10px] font-bold leading-snug" style={{ color: C.safety }}>{T("Tests use the last SAVED settings -- press Save Changes (bottom of the page) first.", "टेस्ट आख़िरी सेव की हुई सेटिंग्स से होते हैं -- पहले नीचे \"बदलाव सेव करें\" दबाएँ।", "टेस्ट शेवटच्या सेव्ह केलेल्या सेटिंग्जने होतात -- आधी खाली \"बदल सेव्ह करा\" दाबा.")}</div>
  );
  return (
    <div data-aisensy-settings>
      <div className="text-[11px] font-extrabold mb-1.5 mt-3" style={{ color: C.inkSoft }}>{T("WhatsApp (AiSensy)", "WhatsApp (AiSensy)", "WhatsApp (AiSensy)")}</div>
      <SettingsDropdown id="wa-limits" title={T("WhatsApp -- daily limits", "WhatsApp -- रोज़ की सीमा", "WhatsApp -- दैनिक मर्यादा")} open={openRow === "wa-limits"} onToggle={() => toggle("wa-limits")}>
        <p className="text-[11px] leading-snug" style={{ color: C.inkSoft }}>
          {T("The API key is NOT entered here: it is the Firebase secret AISENSY_API_KEY. Every message below is OFF until you tick it and press Save Changes. When a daily limit is reached, further messages are skipped (OTP falls back to SMS / Firebase) -- nothing breaks. The count restarts every day at midnight India time. Booking confirmed, New load and the KYC reminder only go to people who ticked \"I agree to receive WhatsApp messages\" (people who signed up before this existed have not).",
            "API की यहाँ नहीं डाली जाती: वह Firebase सीक्रेट AISENSY_API_KEY है। नीचे हर मैसेज तब तक बंद है जब तक आप टिक करके \"बदलाव सेव करें\" न दबाएँ। रोज़ की सीमा पूरी होने पर बाकी मैसेज छोड़ दिए जाते हैं (OTP SMS / Firebase से जाता है) -- कुछ टूटता नहीं। गिनती रोज़ भारतीय समय की आधी रात को शून्य होती है। बुकिंग कन्फर्म, नया लोड और KYC रिमाइंडर सिर्फ़ उन्हें जाते हैं जिन्होंने \"मैं WhatsApp मैसेज पाने के लिए सहमत हूँ\" टिक किया है (इससे पहले साइन-अप करने वालों ने नहीं किया)।",
            "API की येथे टाकली जात नाही: ती Firebase सीक्रेट AISENSY_API_KEY आहे. खालील प्रत्येक मेसेज तुम्ही टिक करून \"बदल सेव्ह करा\" दाबेपर्यंत बंद आहे. रोजची मर्यादा संपल्यावर पुढचे मेसेज वगळले जातात (OTP SMS / Firebase ने जातो) -- काही बिघडत नाही. मोजणी दररोज भारतीय वेळेनुसार मध्यरात्री शून्य होते. बुकिंग कन्फर्म, नवीन लोड आणि KYC रिमाइंडर फक्त \"मी WhatsApp मेसेज घेण्यास सहमत आहे\" टिक केलेल्यांनाच जातात (आधी साइन-अप केलेल्यांनी केलेले नाही).")}
        </p>
        {!loaded && <div className="text-[11px]" style={{ color: C.inkSoft }}>{T("Loading...", "लोड हो रहा है...", "लोड होत आहे...")}</div>}
        <div className="grid grid-cols-2 gap-2">
          <div><label className={lbl} style={{ color: C.inkSoft }}>{T("Daily limit: booking / new load / KYC (together)", "रोज़ की सीमा: बुकिंग / नया लोड / KYC (कुल)", "रोजची मर्यादा: बुकिंग / नवीन लोड / KYC (एकूण)")}</label><input data-wa-daily-limit className={inp} style={inpStyle} inputMode="numeric" value={cfg.dailyLimit} onChange={(e) => upd({ dailyLimit: e.target.value.replace(/\D/g, "").slice(0, 6) })} /></div>
          <div><label className={lbl} style={{ color: C.inkSoft }}>{T("Daily limit: OTP", "रोज़ की सीमा: OTP", "रोजची मर्यादा: OTP")}</label><input data-wa-daily-otp-limit className={inp} style={inpStyle} inputMode="numeric" value={cfg.dailyOtpLimit} onChange={(e) => upd({ dailyOtpLimit: e.target.value.replace(/\D/g, "").slice(0, 6) })} /></div>
        </div>
        <div data-wa-today className="text-[11px] font-bold" style={{ color: C.ink }}>
          {T("Today", "आज", "आज")}: {(today && today.sent) || 0} / {num(cfg.dailyLimit, 200)} · OTP {(today && today.otp) || 0} / {num(cfg.dailyOtpLimit, 300)} · {T("skipped", "छोड़े गए", "वगळले")} {(today && today.skipped) || 0}
        </div>
      </SettingsDropdown>
      {KINDS.map(({ k, cat, ...names }) => {
        const t = cfg.templates[k]; const r = results[k];
        const badge = <span className="text-[10px] font-bold" style={{ color: t.enabled ? C.success : C.inkSoft }}>{t.enabled ? T("On", "चालू", "चालू") : T("Off", "बंद", "बंद")}</span>;
        return (
          <SettingsDropdown key={k} id={`wa-${k}`} title={`WhatsApp -- ${T(names.en, names.hi, names.mr)}`} badge={badge} open={openRow === `wa-${k}`} onToggle={() => toggle(`wa-${k}`)}>
            <div data-wa-kind={k} className="space-y-2">
              <label className="flex items-center gap-1 text-[11px] font-bold" style={{ color: C.inkSoft }}>
                <input type="checkbox" data-wa-enabled={k} checked={t.enabled && (k !== "otp" || cfg.otpTestedAt > 0)} disabled={k === "otp" && !(cfg.otpTestedAt > 0)} onChange={(e) => updT(k, { enabled: e.target.checked })} /> {T("On", "चालू", "चालू")}
              </label>
              <div><label className={lbl} style={{ color: C.inkSoft }}>{T("AiSensy campaign name (the template name; must be Live)", "AiSensy कैंपेन का नाम (टेम्पलेट का नाम; Live होना चाहिए)", "AiSensy कॅम्पेनचे नाव (टेम्पलेटचे नाव; Live असावे)")} · Meta: {cat}</label>
                <input data-wa-campaign className={inp} style={inpStyle} value={t.campaignName} onChange={(e) => updT(k, { campaignName: e.target.value })} /></div>
              {k === "otp" && (
                <p className="text-[10px] leading-snug" style={{ color: C.inkSoft }}>{cfg.otpTestedAt > 0 ? T("A test OTP WhatsApp was sent successfully, so you may switch this on. If WhatsApp ever fails, or the person asks for the OTP again, they get the SMS / Firebase OTP.", "टेस्ट OTP WhatsApp सफलता से गया, इसलिए आप इसे चालू कर सकते हैं। WhatsApp फेल हो या OTP दोबारा माँगा जाए तो SMS / Firebase वाला OTP मिलेगा।", "टेस्ट OTP WhatsApp यशस्वी गेला, म्हणून हे चालू करू शकता. WhatsApp अयशस्वी झाल्यास किंवा OTP पुन्हा मागितल्यास SMS / Firebase OTP मिळेल.") : T("Locked: send a test OTP WhatsApp first and make sure it arrives (and shows the copy-code button).", "लॉक है: पहले टेस्ट OTP WhatsApp भेजकर देखें कि वह पहुँचा (और कॉपी-कोड बटन दिखा)।", "लॉक: आधी टेस्ट OTP WhatsApp पाठवून तो पोहोचला का (आणि कॉपी-कोड बटण दिसले का) ते पहा.")}</p>
              )}
              <div><label className={lbl} style={{ color: C.inkSoft }}>{T("Mobile number for the test", "टेस्ट के लिए मोबाइल नंबर", "टेस्टसाठी मोबाइल नंबर")}</label><input data-wa-test-mobile className={inp} style={inpStyle} inputMode="numeric" maxLength={10} value={testMobile} onChange={(e) => setTestMobile(e.target.value.replace(/\D/g, ""))} /></div>
              {unsavedNote}
              <div className="flex items-center gap-2">
                <button type="button" data-wa-test={k} onClick={() => test(k)} disabled={busy === k} className="rounded-lg px-3 py-1.5 text-xs font-extrabold" style={{ background: C.navy, color: "#FFFFFF" }}>{busy === k ? T("Sending...", "भेज रहे हैं...", "पाठवत आहे...") : T("Send test WhatsApp", "टेस्ट WhatsApp भेजें", "टेस्ट WhatsApp पाठवा")}</button>
                {r && <span data-wa-test-result className="text-[11px] font-bold break-words min-w-0" style={{ color: r.ok ? C.success : C.safety }}>{r.ok ? T("Accepted by AiSensy ✓ -- check the phone", "AiSensy ने ले लिया ✓ -- फोन देखें", "AiSensy ने स्वीकारले ✓ -- फोन पहा") : `${r.reason || ""} ${r.detail || ""}`}</span>}
              </div>
            </div>
          </SettingsDropdown>
        );
      })}
    </div>
  );
});
export default AdminAiSensySettings;
