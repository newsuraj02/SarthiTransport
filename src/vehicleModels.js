// VEHICLE MODEL CATALOGUE (owner 2026-11-10, from "Apna_Transport_Vehicle_Weights.xlsx"): the driver's KYC picks a COMPANY and a MODEL from this list and the
// vehicle's weight (payload, in kg) is filled in from here -- the driver never types a weight. 47 models, one fixed payload each. A model that is not in the list
// is entered as "My model is not listed" + a weight category (see resolveVehicleChoice); the weight is then the category's limit, never free text.
// Weights are PAYLOAD (not gross vehicle weight). Several are the sheet's own estimates (12/16-wheelers); change them HERE only.
// Pure data + a pure resolver: no React, no imports, so the invariants can load and run it.

// Owner 2026-12-17 ("add the vehicles in between 10000kg to 20000kg so that user can select their vehicle directly"): 6 models were ADDED at the END of their company's list (so the saved
// "m:<company>:<model>" choice indexes of the older models are unchanged): Ecomet 1615 HE 10500, Pro 3019 12000, Blazo X 25 16000, Pro 6025 16000, Blazo X 28 18000, Pro 6028 18000.
// Owner 2026-12-17 (second round, "add the vehicle company brands that are in between 10000kg to 20000kg"): + BharatBenz 1917R 10900 (a NEW company, appended last; web listings give 10886 kg, one says 12 t), Eicher Pro 3018 11000,
// Mahindra Furio 17 11000, Ashok Leyland Boss 1920 HE 12000 (the last three are my ESTIMATES: no payload figure was found). No Tata model was added: none with a known payload sits in this range.
// THEIR PAYLOADS ARE UNVERIFIED ESTIMATES (published GVW minus a typical kerb weight, NOT from the owner's sheet): the owner must confirm them against the sheet / RC -- the weight decides the
// category (22ft truck 10001-12000, 10 wheeler 12001-16000, 32ft MXL container 16001-18000) and so who is rung. The two existing 10-wheelers at 20000 kg stay in "20 ton container".
export const VEHICLE_MODEL_CATALOG = [
  { company: "Tata Motors", models: [
    { name: "Ace Gold", kg: 700 }, { name: "Ace HT+", kg: 1000 }, { name: "Intra V10", kg: 1000 }, { name: "Intra V20 Gold", kg: 1200 },
    { name: "Intra V30", kg: 1700 }, { name: "Intra V50 Gold", kg: 1700 }, { name: "Intra V70 Gold", kg: 2000 }, { name: "407 Gold SFC", kg: 2500 },
    { name: "709g LPT", kg: 4000 }, { name: "Signa 2818.T (10-wheeler)", kg: 20000 }, { name: "Signa 3518.T (12-wheeler)", kg: 25000 },
    { name: "Signa 3521.T (12-wheeler)", kg: 25000 }, { name: "Signa 4225.T (14-wheeler)", kg: 32000 }, { name: "Signa 4825.T (16-wheeler)", kg: 35000 },
  ] },
  { company: "Mahindra", models: [
    { name: "Alfa Plus (3-wheeler)", kg: 500 }, { name: "Jeeto", kg: 700 }, { name: "Bolero Maxi Truck", kg: 1000 }, { name: "Bolero Maxi Truck Plus", kg: 1200 },
    { name: "Bolero Pik-Up", kg: 1700 }, { name: "Bolero Maxx Pik-Up HD", kg: 2000 }, { name: "Blazo X 35 (12-wheeler)", kg: 25000 }, { name: "Blazo X 48 (16-wheeler)", kg: 35000 },
    { name: "Blazo X 25 (10-wheeler)", kg: 16000 }, { name: "Blazo X 28 (10-wheeler)", kg: 18000 },
    { name: "Furio 17", kg: 11000 },
  ] },
  { company: "Ashok Leyland", models: [
    { name: "Dost+", kg: 1700 }, { name: "Bada Dost i3", kg: 1700 }, { name: "Bada Dost i4", kg: 2000 }, { name: "AVTR 2820 (10-wheeler)", kg: 20000 },
    { name: "3520 (12-wheeler)", kg: 25000 }, { name: "4825 (16-wheeler)", kg: 35000 },
    { name: "Ecomet 1615 HE (6-tyre)", kg: 10500 }, { name: "Boss 1920 HE", kg: 12000 },
  ] },
  { company: "Maruti Suzuki", models: [{ name: "Super Carry", kg: 700 }] },
  { company: "Eicher (VECV)", models: [
    { name: "Pro 2049", kg: 2500 }, { name: "Pro 2059", kg: 4000 }, { name: "Pro 2095 XP Plus", kg: 7500 }, { name: "Pro 3015 (6-tyre)", kg: 10000 },
    { name: "Pro 6035 (12-wheeler)", kg: 25000 },
    { name: "Pro 3018", kg: 11000 }, { name: "Pro 3019", kg: 12000 }, { name: "Pro 6025 (10-wheeler)", kg: 16000 }, { name: "Pro 6028 (10-wheeler)", kg: 18000 },
  ] },
  { company: "Piaggio", models: [{ name: "Ape Xtra LDX (3-wheeler)", kg: 500 }, { name: "Ape Xtra Bada 700 (3-wheeler)", kg: 700 }] },
  { company: "Bajaj", models: [{ name: "Maxima C (3-wheeler)", kg: 500 }] },
  { company: "BharatBenz", models: [{ name: "1917R", kg: 10900 }] },
];

// A weight that can really be a truck's payload: 300 kg (a small 3-wheeler) up to the 35 ton maximum. Anything else (1.7, 12, 250000) is a typing mistake and is never kept.
export const MIN_SANE_CAPACITY_KG = 300;
export const MAX_SANE_CAPACITY_KG = 35000;
export const isSaneCapacityKg = (kg) => { const n = Number(kg); return n >= MIN_SANE_CAPACITY_KG && n <= MAX_SANE_CAPACITY_KG; };
// The customer-list category index a weight belongs to (first category whose limit is >= the weight); `categoryOptions` = customerListCategoryOptions(lang).
export function categoryIndexForKg(kg, categoryOptions = []) {
  const w = Number(kg);
  const i = categoryOptions.findIndex((o) => w <= (o.memberMaxKg != null ? o.memberMaxKg : o.capacityKg)); // memberMaxKg = the heaviest vehicle IN that category (mirrors customerListCategoryIndex)
  return i < 0 ? Math.max(categoryOptions.length - 1, 0) : categoryOptions[i].index;
}

// JUNK VEHICLE NAMES (owner 2026-11-13: a driver's vehicle read "meri maujuda gaadi nhi hai......." -- before 2026-11-10 the KYC form had a FREE-TEXT vehicle-name box and whatever was
// typed there was saved as the driver's vehicle type; the picker that replaced it cannot create text, but the old record stays and "Keep my current vehicle" would have kept it).
// looksLikeVehicleName is a junk DETECTOR, not an allow-list (older real names such as "Tata 407" or "Bolero" must still pass): false for sentences, filler words, runs of dots / marks,
// long text, no letters at all. A catalogue "Company Model" label always passes.
const VEHICLE_NAME_JUNK_WORDS = /^(meri|mera|mere|apni|apna|nhi|nahi|nahin|hai|hain|hu|hoon|maujuda|mojuda|mauzuda|koi|nothing|none|na|no|not|gaadi|gadi|chune|chuno|please|pls|sir|ok|test|abc|xyz|ghar|kuch|abhi|paas|my|is|have|dont|do)$/i;
export function looksLikeVehicleName(name) {
  const n = String(name == null ? "" : name).trim();
  if (!n) return false;
  const lower = n.toLowerCase();
  for (const c of VEHICLE_MODEL_CATALOG) for (const m of c.models) if (`${c.company} ${m.name}`.toLowerCase() === lower) return true;
  if (n.length > 40) return false;
  if (/\.{2,}|[!?,;"]/.test(n)) return false;
  if (!/[a-z\u0900-\u097f]/i.test(n)) return false;                 // digits / marks only
  const words = lower.split(/\s+/);
  if (words.length > 5) return false;                                 // a sentence, not a vehicle
  const junk = words.filter((w) => VEHICLE_NAME_JUNK_WORDS.test(w)).length;
  if (junk >= 2) return false;                                        // "meri gaadi nhi hai"
  if (words.length === 1 && junk === 1) return false;                 // "nahi", "test"
  return true;
}
// The vehicle name WITHOUT its company, for display only (owner 2026-11-25: "don't show the brand name (Tata Motors, Eicher, Mahindra, Piaggio ...)"): "Tata Motors Ace Gold" -> "Ace Gold".
// The SAVED name still carries the company (nothing stored changes); a name that is not a catalogue "Company Model" is returned as it is.
export function vehicleNameWithoutCompany(name) {
  const n = String(name == null ? "" : name).trim();
  for (const c of VEHICLE_MODEL_CATALOG) { const p = `${c.company} `; if (n.toLowerCase().startsWith(p.toLowerCase()) && n.length > p.length) return n.slice(p.length); }
  return n;
}
export const VEHICLE_CHOICE_SAVED = "saved";   // OLD "keep my current vehicle" choice (owner 2026-12-09: the row is GONE -- nothing offers it or defaults to it; only an old persisted draft can still hold it)
export const VEHICLE_CHOICE_OTHER = "other";   // "my model is not listed" -> a weight category is picked
export const vehicleModelChoice = (ci, mi) => `m:${ci}:${mi}`;
// OWNER 2026-12-09 ("Remove 'meri maujuda gaadi rakhe' permanently ... the Maxima vehicle is already in the list so why does this appear every time"): a driver who already has a vehicle used to start on a
// separate "Keep my current vehicle: <name>" row that DUPLICATED the very model sitting in the list. Now the saved vehicle is simply PRE-SELECTED in the list: a catalogue "Company Model" (or the bare model name)
// -> that row; a vehicle saved through "Other" (its name is a weight-category name at that category's limit) -> "Other" + that category; anything else (an old free-text name) -> nothing is pre-selected
// (the driver picks again; Admin / the KYC form still keep an untouched sane saved vehicle, see keepSavedVehicle).
export function savedVehicleChoice(saved, categoryOptions = []) {
  const name = String((saved && saved.name) || "").trim().toLowerCase();
  const kg = Number(saved && saved.kg);
  if (!name) return { choice: "", categoryIndex: null };
  for (let ci = 0; ci < VEHICLE_MODEL_CATALOG.length; ci++) {
    const c = VEHICLE_MODEL_CATALOG[ci];
    for (let mi = 0; mi < c.models.length; mi++) {
      const full = `${c.company} ${c.models[mi].name}`.toLowerCase();
      if (name === full || name === c.models[mi].name.toLowerCase()) return { choice: vehicleModelChoice(ci, mi), categoryIndex: null };
    }
  }
  const opt = categoryOptions.find((o) => String(o.nameEn || "").toLowerCase() === name && Number(o.capacityKg) === kg);
  if (opt) return { choice: VEHICLE_CHOICE_OTHER, categoryIndex: opt.index };
  return { choice: "", categoryIndex: null };
}
// An untouched saved vehicle that is still sane is KEPT when nothing is picked (opening a form never rewrites it); junk names / insane weights are not.
export function keepSavedVehicle(saved) {
  const kg = Number(saved && saved.kg);
  return saved && String(saved.name || "").trim() && looksLikeVehicleName(saved.name) && isSaneCapacityKg(kg) ? { name: String(saved.name).trim(), kg, company: null, model: null } : null;
}
export function parseVehicleModelChoice(choice) {
  const m = /^m:(\d+):(\d+)$/.exec(String(choice || ""));
  if (!m) return null;
  const company = VEHICLE_MODEL_CATALOG[Number(m[1])];
  const model = company && company.models[Number(m[2])];
  return model ? { ci: Number(m[1]), mi: Number(m[2]), company: company.company, model: model.name, kg: model.kg } : null;
}

// The vehicle the driver ended up with, from the picker's state. `categoryOptions` = customerListCategoryOptions(lang) (the 15 customer-list categories;
// each { index, capacityKg, nameEn }), `saved` = { name, kg } already on the driver. Returns { name, kg, company, model } or null while nothing valid is chosen.
//  - a catalogue model  -> name "Tata Motors Ace Gold", the sheet's weight
//  - "my model is not listed" + category -> name = the category's English name (e.g. "Pickup"), weight = the category's limit
//  - "saved" -> exactly what the driver already had (never rewritten by opening the form)
export function resolveVehicleChoice(choice, { categoryOptions = [], categoryIndex = null, saved = null } = {}) {
  if (choice === VEHICLE_CHOICE_SAVED) {
    const kg = Number(saved && saved.kg);
    return saved && String(saved.name || "").trim() && looksLikeVehicleName(saved.name) && isSaneCapacityKg(kg) ? { name: String(saved.name).trim(), kg, company: null, model: null } : null;
  }
  if (choice === VEHICLE_CHOICE_OTHER) {
    if (categoryIndex == null || categoryIndex === "") return null; // Number(null) is 0 -- nothing picked must not become the first category
    const opt = categoryOptions.find((o) => o.index === Number(categoryIndex));
    return opt && opt.capacityKg > 0 ? { name: opt.nameEn, kg: opt.capacityKg, company: null, model: null } : null;
  }
  const m = parseVehicleModelChoice(choice);
  return m ? { name: `${m.company} ${m.model}`, kg: m.kg, company: m.company, model: m.model } : null;
}
