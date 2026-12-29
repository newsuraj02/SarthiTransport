// ADMIN: ESTIMATE RATES (owner 2026-12-29, contract N142). Admin -> Rates -> "Estimate fare range": the base fare up to 3 km and the per-km rate after 3 km of every vehicle category, the range percentages
// (customer range = mid -10 % .. +20 %), the soft-warning percentage for drivers (+30 % above the top of the range), an active switch per vehicle, a PREVIEW tool and the change history.
// Saved to settings/main.estimateRates (read by every app; the server uses the same numbers to stamp bookings), so a rate change needs NO app release. Every save writes one line to `estimateRatesLog`
// (who / when / what changed, old -> new). Rows marked "to confirm" are the ones the owner's list did not have (interpolated); editing a row clears the mark.
import { useEffect, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { C, fmt, customerListCategoryName, customerListCategoryLabel } from "./App.jsx";
import { patchDoc, createDoc, subscribeRecent, subscribeDoc } from "./firestoreStore";
import { normalizeEstimateRates, estimateFareRange, estimateWarnLimit, ESTIMATE_CATEGORY_KG } from "./estimateFare.js";

const T = (lang, en, hi, mr) => (lang === "en" ? en : lang === "mr" ? (mr || hi) : hi);
const rowName = (i, lang) => `${customerListCategoryName(i, lang)} · ${customerListCategoryLabel(i, lang)}`;
// What changed between two normalized configs: [{ what, from, to }].
export function diffEstimateRates(a, b) {
  const out = [];
  for (const k of ["lowPct", "highPct", "warnPct"]) if (a[k] !== b[k]) out.push({ what: k, from: a[k], to: b[k] });
  b.vehicles.forEach((v, i) => {
    const o = a.vehicles[i];
    for (const k of ["base", "perKm", "active"]) if (o[k] !== v[k]) out.push({ what: `${v.kg}:${k}`, from: o[k], to: v[k] });
  });
  return out;
}

export default function AdminEstimateRates({ lang }) {
  const [stored, setStored] = useState(null); // settings/main.estimateRates, live
  useEffect(() => subscribeDoc("settings", "main", (d) => setStored(d && d.estimateRates ? d.estimateRates : null)), []);
  const saved = useMemo(() => normalizeEstimateRates(stored), [stored]);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState("");
  const [log, setLog] = useState(null);
  const [pvCat, setPvCat] = useState(1);
  const [pvKm, setPvKm] = useState("10");
  useEffect(() => { setDraft(saved); }, [saved]);
  useEffect(() => {
    if (!open) return undefined;
    return subscribeRecent("estimateRatesLog", (rows) => setLog(rows.slice(0, 10)), "at", 10, () => setLog([]));
  }, [open]);
  const changes = diffEstimateRates(saved, draft);
  const setRow = (i, patch) => setDraft((d) => ({ ...d, vehicles: d.vehicles.map((v, j) => (j === i ? { ...v, ...patch, toConfirm: undefined } : v)) }));
  const num = (s) => (s === "" ? 0 : Number(String(s).replace(/[^0-9.]/g, "")) || 0);
  const save = async () => {
    if (!changes.length || busy) return;
    setBusy(true); setFlash("");
    try {
      const cfg = normalizeEstimateRates(draft);
      // a row the owner had not confirmed stays marked until somebody edits it (the edit clears `toConfirm`)
      cfg.vehicles = cfg.vehicles.map((v, i) => { const keep = saved.vehicles[i].toConfirm && !changes.some((c) => c.what.startsWith(`${v.kg}:`)); const { toConfirm, ...rest } = v; return keep ? { ...rest, toConfirm: true } : rest; });
      await patchDoc("settings", "main", { estimateRates: cfg });
      await createDoc("estimateRatesLog", `${Date.now()}`, { at: Date.now(), by: "Admin", changes: changes.slice(0, 60) });
      setFlash(T(lang, "Saved. Every app uses the new rates; no release needed.", "सेव हो गया। सभी ऐप नए रेट इस्तेमाल करेंगे; रिलीज़ की ज़रूरत नहीं।", "सेव्ह झाले. सर्व अ‍ॅप नवे रेट वापरतील; रिलीज नको."));
    } catch (e) { console.error(e); setFlash(T(lang, "Couldn't save -- try again.", "सेव नहीं हो पाया — फिर कोशिश करें।", "सेव्ह झाले नाही — पुन्हा प्रयत्न करा.")); }
    setBusy(false);
  };
  const pv = estimateFareRange({ rates: draft, categoryKg: ESTIMATE_CATEGORY_KG[pvCat], distanceKm: Number(pvKm) });
  const warn = estimateWarnLimit(pv);
  const field = "w-full rounded-md px-2 py-1.5 text-sm font-bold text-right";
  const fst = { background: C.paper, border: `1.5px solid ${C.line}`, color: C.ink };
  return (
    <div data-admin-estimate-rates className="rounded-xl shadow-sm mb-3" style={{ background: C.paper, border: `1px solid ${C.line}` }}>
      <button type="button" aria-expanded={open} data-estimate-rates-toggle onClick={() => setOpen((o) => !o)} className="w-full flex items-center justify-between gap-2 p-4 text-left">
        <h3 className="text-sm font-bold min-w-0 break-words" style={{ color: C.ink }}>{T(lang, "Estimate fare range (shown to customers and drivers)", "अनुमानित भाड़ा रेंज (ग्राहक और ड्राइवर को दिखती है)", "अपेक्षित भाडे रेंज (ग्राहक आणि ड्रायव्हरला दिसते)")}</h3>
        <ChevronDown size={18} color={C.ink} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-3">
          <p className="text-[11px]" style={{ color: C.inkSoft }}>{T(lang, "Estimate = 0-3km fare (up to 3 km) + (km − 3) × per-km. It is an ESTIMATE only: drivers still send their own fare and the customer chooses. Toll, parking, loading and waiting are not included.", "अनुमान = 0-3 किमी भाड़ा (3 किमी तक) + (किमी − 3) × प्रति किमी। यह सिर्फ़ अनुमान है: ड्राइवर अपना भाड़ा खुद भेजते हैं, ग्राहक चुनता है। टोल, पार्किंग, लोडिंग, वेटिंग शामिल नहीं।", "अंदाज = 0-3 किमी भाडे (3 किमी पर्यंत) + (किमी − 3) × प्रति किमी. हा फक्त अंदाज आहे; ड्रायव्हर स्वतःचे भाडे पाठवतात, ग्राहक निवडतो. टोल, पार्किंग, लोडिंग, वेटिंग समाविष्ट नाही.")}</p>
          <div className="grid grid-cols-3 gap-2">
            {[["lowPct", T(lang, "Range low %", "रेंज नीचे %", "रेंज खाली %"), -90, 0], ["highPct", T(lang, "Range high %", "रेंज ऊपर %", "रेंज वर %"), 0, 300], ["warnPct", T(lang, "Driver warning above high %", "ड्राइवर चेतावनी (ऊपर के बाद) %", "ड्रायव्हर इशारा (वरच्या नंतर) %")]].map(([k, label]) => (
              <label key={k} className="block text-[10px] font-bold" style={{ color: C.inkSoft }}>{label}
                <input data-estimate-pct={k} inputMode="numeric" value={String(draft[k])} onChange={(e) => { const raw = e.target.value.replace(/[^0-9-]/g, ""); setDraft((d) => ({ ...d, [k]: raw === "" || raw === "-" ? 0 : Number(raw) })); }} className={field} style={fst} />
              </label>
            ))}
          </div>
          <div className="rounded-lg overflow-hidden" style={{ border: `1px solid ${C.line}` }}>
            <div className="grid grid-cols-[1fr_72px_62px_44px] gap-1 px-2 py-1 text-[10px] font-extrabold" style={{ background: C.bg, color: C.inkSoft }}>
              <span>{T(lang, "Vehicle", "गाड़ी", "गाडी")}</span><span className="text-right">{T(lang, "Base ≤3 km ₹", "बेस ≤3 किमी ₹", "बेस ≤3 किमी ₹")}</span><span className="text-right">{T(lang, "Per km ₹", "प्रति किमी ₹", "प्रति किमी ₹")}</span><span className="text-center">{T(lang, "On", "चालू", "चालू")}</span>
            </div>
            {draft.vehicles.map((v, i) => (
              <div key={v.kg} data-estimate-row={v.kg} className="grid grid-cols-[1fr_72px_62px_44px] gap-1 px-2 py-1 items-center" style={{ borderTop: `1px solid ${C.line}`, opacity: v.active ? 1 : 0.55 }}>
                <div className="text-[11px] font-bold break-words min-w-0" style={{ color: C.ink }}>{rowName(i, lang)}{v.toConfirm && <span data-estimate-toconfirm className="ml-1 rounded px-1 text-[9px] font-black" style={{ background: "#FFE680", color: C.ink }}>{T(lang, "to confirm", "पुष्टि करें", "खात्री करा")}</span>}</div>
                <input data-estimate-base inputMode="numeric" value={String(v.base)} onChange={(e) => setRow(i, { base: num(e.target.value) })} className={field} style={fst} />
                <input data-estimate-perkm inputMode="decimal" value={String(v.perKm)} onChange={(e) => setRow(i, { perKm: num(e.target.value) })} className={field} style={fst} />
                <input data-estimate-active type="checkbox" checked={v.active} onChange={(e) => setRow(i, { active: e.target.checked })} className="mx-auto w-5 h-5" />
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" data-estimate-save disabled={!changes.length || busy} onClick={save} className="flex-1 rounded-lg py-2.5 text-sm font-extrabold text-white" style={{ background: changes.length && !busy ? C.navy : "#B6C0CF" }}>
              {T(lang, `Save rates${changes.length ? ` (${changes.length} change${changes.length > 1 ? "s" : ""})` : ""}`, `रेट सेव करें${changes.length ? ` (${changes.length} बदलाव)` : ""}`, `रेट सेव्ह करा${changes.length ? ` (${changes.length} बदल)` : ""}`)}
            </button>
            {changes.length > 0 && <button type="button" data-estimate-reset onClick={() => setDraft(saved)} className="rounded-lg px-3 py-2.5 text-xs font-bold" style={{ border: `1.5px solid ${C.line}`, color: C.inkSoft }}>{T(lang, "Undo", "वापस", "परत")}</button>}
          </div>
          {flash && <div data-estimate-flash className="rounded-lg p-2 text-xs font-bold text-center text-white" style={{ background: C.success }}>{flash}</div>}
          <div data-estimate-preview className="rounded-lg p-2.5" style={{ background: C.bg, border: `1px solid ${C.line}` }}>
            <div className="text-xs font-extrabold mb-1.5" style={{ color: C.ink }}>{T(lang, "Preview (uses the numbers above, even unsaved)", "प्रीव्यू (ऊपर के नंबर, बिना सेव किए भी)", "प्रीव्ह्यू (वरचे आकडे, सेव्ह न करताही)")}</div>
            <div className="grid grid-cols-2 gap-2">
              <select data-estimate-preview-cat value={pvCat} onChange={(e) => setPvCat(Number(e.target.value))} className="rounded-md px-2 py-1.5 text-xs font-bold" style={fst}>
                {ESTIMATE_CATEGORY_KG.map((kg, i) => <option key={kg} value={i}>{rowName(i, lang)}</option>)}
              </select>
              <input data-estimate-preview-km inputMode="numeric" value={pvKm} onChange={(e) => setPvKm(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="km" className="rounded-md px-2 py-1.5 text-sm font-bold" style={fst} />
            </div>
            {pv ? (
              <div className="mt-2 text-xs space-y-0.5" style={{ color: C.ink }}>
                <div>{T(lang, "Mid estimate", "बीच का अनुमान", "मध्य अंदाज")}: <b data-estimate-preview-mid>{fmt(pv.mid)}</b></div>
                <div>{T(lang, "Customer sees", "ग्राहक को दिखेगा", "ग्राहकाला दिसेल")}: <b data-estimate-preview-range>{fmt(pv.low)} – {fmt(pv.high)}</b></div>
                <div>{T(lang, "Driver signal", "ड्राइवर संकेत", "ड्रायव्हर संकेत")}: <b>{fmt(pv.low)} / {fmt(Math.round(pv.mid / 10) * 10)} / {fmt(pv.high)}</b> · {T(lang, "warning above", "चेतावनी इसके ऊपर", "इशारा याच्या वर")} <b>{fmt(warn)}</b></div>
              </div>
            ) : <div className="mt-2 text-xs" style={{ color: C.inkSoft }}>{T(lang, "No estimate for this vehicle / distance (switched off or no distance).", "इस गाड़ी / दूरी के लिए अनुमान नहीं (बंद है या दूरी नहीं)।", "या गाडी / अंतरासाठी अंदाज नाही (बंद आहे किंवा अंतर नाही).")}</div>}
          </div>
          <div data-estimate-history>
            <div className="text-xs font-extrabold mb-1" style={{ color: C.ink }}>{T(lang, "Change history (last 10 saves)", "बदलाव का इतिहास (पिछले 10)", "बदलांचा इतिहास (शेवटचे 10)")}</div>
            {log == null && <p className="text-xs" style={{ color: C.inkSoft }}>…</p>}
            {log && log.length === 0 && <p className="text-xs" style={{ color: C.inkSoft }}>{T(lang, "No saved change yet.", "अभी कोई बदलाव सेव नहीं।", "अजून कोणताही बदल सेव्ह नाही.")}</p>}
            {(log || []).map((l) => (
              <div key={l.id} className="rounded-md p-2 mb-1 text-[11px]" style={{ background: C.bg, border: `1px solid ${C.line}`, color: C.ink }}>
                <div className="font-bold">{new Date(l.at).toLocaleString("en-IN")} · {l.by}</div>
                {(l.changes || []).map((c, i) => <div key={i}>{c.what}: {String(c.from)} → <b>{String(c.to)}</b></div>)}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
