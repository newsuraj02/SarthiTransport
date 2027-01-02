// Vehicle pictures for the customer's category list -- REALISTIC 3D-style drawings (owner 2026-01-02: "use the 16 images as reference and make changes to
// the existing images. Make it realistic just like the above images").
// One parametric 3D model per category (real proportions in metres) drawn through ONE fixed camera: the vehicle faces LEFT and a little toward the viewer
// (front-left three-quarter view, same as the photos), so the front face, the near side and the roof are visible. Every face is a shaded polygon,
// wheels are true ellipses with thick tyres, rims, lug nuts and arches, far-side tyres peek out under the body, and a soft ground shadow sits below.
// Same colour scheme for every vehicle (white cab, deep-blue open deck / white box or container with blue band), NO logos, NO text. THE DRAWINGS BELOW:
// original vector artwork bundled with the app (works offline, crisp at any size).
import React from "react";

// PICTURES (owner 2026-01-02: "Use these images in their respective vehicle category"): the owner generated realistic pictures of the vehicles in
// the app's colours (white cab, brand blue body, yellow line; no logos, no text) and they are used for the categories listed here, cut out
// (transparent background, soft shadow) and shrunk to 640 px wide WebP files in public/vehicles/cat-<index>.webp. A category with no picture
// file, or a picture that fails to load, still shows the 3D-style drawing below, which is the fallback. (13 and 16 use the same two
// pictures as 12 and 15 -- the owner's second copies -- until different ones are generated.)
export const VEHICLE_PHOTO_CATEGORIES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

// Index-aligned with CUSTOMER_LIST_CATEGORY_NAMES in App.jsx (16 weight limits + "above 32000 kg" = 17 drawings).
//   kind: cabover = flat-front cab, hood = short bonnet in front of the cab, three = three wheeler
//   W = body width, cabL / cabH = cab length / roof height, hoodL / hoodH = bonnet length / height, R = wheel radius (metres)
//   wheels = x of every axle from the front bumper (first = front axle); twin = dual tyres on the rear axles
//   body = open deck | box | container, L = length, h = height of the sides / box, floor = height of the deck above the ground
export const VEHICLE_ART_SPECS = [
  { kind: "three", W: 1.4, cabL: 1.15, cabH: 1.8, R: 0.26, wheels: [0.5, 2.35], twin: false, body: { type: "open", L: 1.75, h: 0.3, floor: 0.66, gap: 0.05 } },                       // 3 wheeler
  { kind: "hood", W: 1.5, hoodL: 0.34, hoodH: 0.98, cabL: 1.0, cabH: 1.8, R: 0.27, wheels: [0.42, 2.3], twin: false, body: { type: "open", L: 2.2, h: 0.32, floor: 0.82, gap: 0.05 } }, // Mini truck
  { kind: "hood", W: 1.5, hoodL: 0.34, hoodH: 0.98, cabL: 1.0, cabH: 1.8, R: 0.27, wheels: [0.42, 2.5], twin: false, body: { type: "open", L: 2.5, h: 0.36, floor: 0.82, gap: 0.05 } }, // Mini pickup
  { kind: "hood", W: 1.7, hoodL: 0.95, hoodH: 1.1, cabL: 1.2, cabH: 1.78, R: 0.33, wheels: [0.6, 3.15], twin: false, body: { type: "open", L: 2.1, h: 0.45, floor: 0.96, gap: 0.06 } }, // Pickup
  { kind: "hood", W: 1.82, hoodL: 0.9, hoodH: 1.12, cabL: 1.25, cabH: 1.74, R: 0.35, wheels: [0.6, 3.35], twin: false, body: { type: "open", L: 2.55, h: 0.46, floor: 0.98, gap: 0.06 } }, // Pickup 8ft
  { kind: "hood", W: 1.82, hoodL: 0.9, hoodH: 1.12, cabL: 1.25, cabH: 1.74, R: 0.35, wheels: [0.6, 3.6], twin: false, body: { type: "open", L: 2.8, h: 0.48, floor: 0.98, gap: 0.06 } },  // Pickup 9ft
  { kind: "cabover", W: 1.85, cabL: 1.55, cabH: 2.1, R: 0.35, wheels: [0.75, 3.6], twin: true, body: { type: "box", L: 3.1, h: 1.9, floor: 1.02, gap: 0.08 } },               // 10ft truck
  { kind: "cabover", W: 1.9, cabL: 1.6, cabH: 2.15, R: 0.37, wheels: [0.8, 4.25], twin: true, body: { type: "box", L: 4.3, h: 2.05, floor: 1.06, gap: 0.08 } },               // 14ft truck
  { kind: "cabover", W: 2.2, cabL: 1.8, cabH: 2.4, R: 0.45, wheels: [0.95, 5.0], twin: true, body: { type: "container", L: 6.1, h: 2.3, floor: 1.16, gap: 0.1 } },           // 20ft container
  { kind: "cabover", W: 2.3, cabL: 1.85, cabH: 2.5, R: 0.5, wheels: [1.0, 5.2], twin: true, body: { type: "open", L: 6.1, h: 1.05, floor: 1.22, gap: 0.1 } },                   // 6 wheeler
  { kind: "cabover", W: 2.3, cabL: 1.85, cabH: 2.5, R: 0.5, wheels: [1.0, 5.7], twin: true, body: { type: "box", L: 6.7, h: 2.4, floor: 1.22, gap: 0.1 } },                    // 22ft truck
  { kind: "cabover", W: 2.45, cabL: 1.9, cabH: 2.6, R: 0.52, wheels: [1.05, 5.4, 6.75], twin: true, body: { type: "open", L: 7.4, h: 1.1, floor: 1.26, gap: 0.1 } },            // 10 wheeler
  { kind: "cabover", W: 2.45, cabL: 1.9, cabH: 2.6, R: 0.52, wheels: [1.05, 7.0, 8.35], twin: true, body: { type: "container", L: 9.7, h: 2.4, floor: 1.28, gap: 0.1 } },     // 32ft MXL container
  { kind: "cabover", W: 2.45, cabL: 1.9, cabH: 2.65, R: 0.52, wheels: [1.05, 6.0, 7.35], twin: true, body: { type: "container", L: 8.2, h: 2.4, floor: 1.28, gap: 0.1 } },     // 20 ton container
  { kind: "cabover", W: 2.5, cabL: 1.95, cabH: 2.7, R: 0.52, wheels: [1.0, 2.55, 7.5, 8.85], twin: true, body: { type: "box", L: 9.6, h: 2.5, floor: 1.3, gap: 0.1 } },         // 12/14 wheeler
  { kind: "cabover", W: 2.5, cabL: 1.95, cabH: 2.7, R: 0.52, wheels: [1.0, 2.55, 7.6, 8.95, 10.3], twin: true, body: { type: "box", L: 10.6, h: 2.5, floor: 1.3, gap: 0.1 } }, // 16 wheeler
  { kind: "cabover", W: 2.5, cabL: 2.1, cabH: 3.1, R: 0.52, wheels: [1.0, 4.6, 5.95, 11.7, 13.05, 14.4], twin: true, body: { type: "container", L: 12.2, h: 2.5, floor: 1.4, gap: 0.8 } }, // 32t+ truck (tractor + trailer)
];

// ---- one fixed camera: facing left, a little toward the viewer ----
const S = 30;                         // px per metre (viewBox units)
const CX = 0.8, UX = 0.05;           // along the vehicle: to the right, slightly up (perspective)
const CZ = 0.62, UZ = 0.2;          // across the vehicle: to the LEFT and up (the far side)
const OUT = "rgba(11,19,33,0.55)";

export default function CategoryVehicleArt({ index = 0, className = "", title = "", bold = false }) {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const [photoBad, setPhotoBad] = React.useState(false);
  if (VEHICLE_PHOTO_CATEGORIES.includes(index) && !photoBad) {
    return <img src={`/vehicles/cat-${index}.webp`} alt="" aria-hidden="true" draggable={false} loading="lazy" decoding="async" onError={() => setPhotoBad(true)} className={`${className} object-contain select-none`} style={{ WebkitUserDrag: "none" }} />;
  }
  const sp = VEHICLE_ART_SPECS[Math.min(Math.max(index, 0), VEHICLE_ART_SPECS.length - 1)];
  const g = (n) => `url(#${n}${uid})`;
  const ow = bold ? 1.5 : 0.8;          // the row icon is drawn ~1.7x smaller on screen, so its outline is a little heavier

  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  const P = (X, Y, Z) => {
    const p = [S * (X * CX - Z * CZ), -S * (Y + X * UX + Z * UZ)];
    if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
    if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
    return p;
  };
  const f1 = (n) => n.toFixed(1);
  const pts = (arr) => arr.map((p) => `${f1(p[0])},${f1(p[1])}`).join(" ");
  const el = []; let key = 0;
  const poly = (p3, fill, o = {}) => { el.push(<polygon key={key++} points={pts(p3.map((q) => P(q[0], q[1], q[2])))} fill={fill} stroke={o.stroke || OUT} strokeWidth={o.sw ?? ow} strokeLinejoin="round" opacity={o.opacity} />); };
  const line = (a, b, stroke, sw, o = {}) => { const p = P(a[0], a[1], a[2]), q = P(b[0], b[1], b[2]); el.push(<line key={key++} x1={f1(p[0])} y1={f1(p[1])} x2={f1(q[0])} y2={f1(q[1])} stroke={stroke} strokeWidth={sw} strokeLinecap="round" opacity={o.opacity} strokeDasharray={o.dash} />); };
  const nearQuad = (x0, x1, y0, y1, z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];
  const frontQuad = (x, y0, y1, z0, z1) => [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]];
  const topQuad = (y, x0, x1, z0, z1) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];

  const W = sp.W, R = sp.R;
  const kind = sp.kind;
  const hood = kind === "hood";
  const three = kind === "three";
  const hoodL = hood ? sp.hoodL : 0;
  const hoodH = hood ? sp.hoodH : 0;
  const cabH = sp.cabH;
  const by0 = three ? 0.3 : Math.max(0.26, R * 0.78), by1 = by0 + (three ? 0.2 : 0.24);   // bumper
  const cabY0 = three ? 0.58 : by1 + 0.02;
  const rake = three ? 0.5 : hood ? 0.36 : 0.3;
  const ywB = hood ? hoodH : cabY0 + (cabH - cabY0) * 0.36;                                // where the windshield starts
  const frontTop = hood ? hoodH - 0.07 : ywB;
  const X1 = hoodL + rake;                                                                  // windshield top edge
  const cabEnd = hoodL + sp.cabL;
  const B = sp.body;
  const bx0 = cabEnd + B.gap, bx1 = bx0 + B.L, floor = B.floor;
  const lastX = Math.max(bx1, ...sp.wheels) + R;
  const tw = three ? 0.14 : 0.14 + R * 0.42;           // tyre width

  // ---- ground shadow (soft parallelogram) ----
  const sh = [[-0.3, 0, -0.15], [lastX - 0.1, 0, -0.15], [lastX - 0.1, 0, W + 0.1], [-0.3, 0, W + 0.1]].map((q) => P(q[0], q[1], q[2]));
  el.push(<polygon key={key++} points={pts(sh)} fill={g("shadow")} />);

  // ---- wheels ----
  // a wheel is a circle in a plane z = const: one SVG matrix maps that plane to the screen, so it becomes a true (sheared) ellipse
  const wheelMatrix = (z) => `matrix(${f1(S * CX)} ${f1(-S * UX)} 0 ${f1(-S)} ${f1(-S * z * CZ)} ${f1(-S * z * UZ)})`;
  const wheelBounds = (x, z, r, w) => { for (const zz of [z, z + w]) { P(x - r, 0, zz); P(x + r, 2 * r, zz); } };
  // FAR-SIDE tyres: only what shows below the body, so a truck never reads as having two tyres
  const farWheel = (x, r, z0) => {
    const copies = [];
    for (let k = 3; k >= 0; k--) copies.push(<circle key={k} cx={x} cy={r} r={r} fill={k === 0 ? "#222B39" : "#141A25"} transform={wheelMatrix(z0 + (tw * k) / 3)} />);
    el.push(<g key={key++}>{copies}</g>);
    wheelBounds(x, z0, r, tw);
  };
  // near side: thick tyre, sidewall, rim, hub, lug nuts
  const nearWheel = (x, r, z0, twin) => {
    const t = twin ? tw * 1.9 : tw;
    const out = [];
    for (let k = 5; k >= 1; k--) out.push(<circle key={`t${k}`} cx={x} cy={r} r={r} fill={k % 2 ? "#11161F" : "#161C27"} transform={wheelMatrix(z0 + (t * k) / 5)} />);
    const m = wheelMatrix(z0);
    out.push(<g key="face" transform={m}>
      <circle cx={x} cy={r} r={r} fill="#1B222E" />
      <circle cx={x} cy={r} r={r * 0.95} fill="none" stroke="#2F3949" strokeWidth={r * 0.05} />
      <circle cx={x} cy={r} r={r * 0.66} fill={g("rim")} stroke="#5B6678" strokeWidth={r * 0.025} />
      <circle cx={x} cy={r} r={r * 0.5} fill="none" stroke="#8B97AA" strokeWidth={r * 0.03} />
      <circle cx={x} cy={r} r={r * 0.27} fill="#3A4454" stroke="#1B222E" strokeWidth={r * 0.03} />
      {Array.from({ length: r > 0.4 ? 10 : 6 }, (_, i) => { const a = (i / (r > 0.4 ? 10 : 6)) * Math.PI * 2; return <circle key={i} cx={x + Math.cos(a) * r * 0.38} cy={r + Math.sin(a) * r * 0.38} r={r * 0.045} fill="#1B222E" />; })}
      <circle cx={x} cy={r} r={r * 0.08} fill="#AEB8C8" />
    </g>);
    el.push(<g key={key++}>{out}</g>);
    wheelBounds(x, z0, r, t);
  };

  // far-side tyres first
  if (three) { farWheel(sp.wheels[1], R, W - tw - 0.02); }
  else sp.wheels.forEach((x, i) => farWheel(x, R, W - tw - 0.02));

  // ---- chassis + fuel tank (dark, under the deck; a fuel tank hangs between the axles of the bigger trucks) ----
  const chTop = floor - 0.02, chBot = floor - (three ? 0.16 : 0.3);
  poly(nearQuad(0.15, Math.max(bx1 - 0.1, sp.wheels[sp.wheels.length - 1] + R * 0.6), chBot, chTop, 0.28), g("dark"), { sw: 0 });
  poly(nearQuad(0.15, Math.max(bx1 - 0.1, sp.wheels[sp.wheels.length - 1] + R * 0.6), chBot + 0.06, chBot + 0.1, 0.27), "rgba(255,255,255,0.13)", { sw: 0 });
  if (!three && R > 0.3 && sp.wheels.length >= 2) {
    const fx0 = sp.wheels[0] + R + 0.18, fx1 = Math.min(fx0 + 1.05, sp.wheels[1] - R - 0.15);
    if (fx1 - fx0 > 0.5) poly(nearQuad(fx0, fx1, chBot - 0.32, chBot + 0.14, 0.14), g("tank"), { sw: ow * 0.8 });
  }

  // ---- body (deck / box / container) ----
  if (B.type === "open") {
    const top = floor + B.h;
    poly(topQuad(floor + 0.03, bx0, bx1, 0.05, W - 0.05), g("bin"), { sw: 0 });                     // floor
    poly(nearQuad(bx0, bx1, floor, top, W - 0.05), g("binSide"), { sw: ow * 0.8 });                 // far board, inside face
    poly(nearQuad(bx0, bx1, floor - 0.02, top, 0.0), g("bS"));                                      // near board
    poly(topQuad(top, bx0, bx1, 0.0, 0.08), g("bT"), { sw: ow * 0.7 });                             // rim
    poly(topQuad(top, bx0, bx1, W - 0.08, W - 0.0), g("bT"), { sw: ow * 0.7 });
    poly(frontQuad(bx0, floor, top, 0.0, W), g("bF"), { sw: ow * 0.7 });                            // headboard (front)
    poly(topQuad(top, bx0 - 0.0, bx0 + 0.08, 0.0, W), g("bT"), { sw: ow * 0.7 });
    const ribStep = B.h > 0.8 ? 0.62 : 0.5;
    for (let x = bx0 + ribStep; x < bx1 - 0.2; x += ribStep) { line([x, floor + 0.03, -0.005], [x, top - 0.09, -0.005], "rgba(6,34,92,0.5)", ow * 0.9); line([x + 0.03, floor + 0.03, -0.005], [x + 0.03, top - 0.09, -0.005], "rgba(255,255,255,0.18)", ow * 0.7); }
    line([bx0 + 0.05, floor + B.h * 0.55, -0.006], [bx1 - 0.02, floor + B.h * 0.55, -0.006], "rgba(6,34,92,0.35)", ow * 0.8);
    if (B.h > 0.8) line([bx0 + 0.05, floor + B.h * 0.2, -0.006], [bx1 - 0.02, floor + B.h * 0.2, -0.006], "rgba(6,34,92,0.35)", ow * 0.8);
    poly(nearQuad(bx1 - 0.14, bx1 - 0.02, floor + 0.06, floor + 0.2, -0.008), "#D8232A", { sw: ow * 0.6 });        // tail light
  } else {
    const top = floor + B.h;
    const cont = B.type === "container";
    poly(frontQuad(bx0, floor, top, 0, W), g("wF"));                                                 // front face (above the cab)
    poly(nearQuad(bx0, bx1, floor, top, 0.0), cont ? g("cS2") : g("wS"));                             // near side
    poly(topQuad(top, bx0, bx1, 0, W), g("wT"));                                                    // roof
    if (cont) {
      for (let x = bx0 + 0.2; x < bx1 - 0.1; x += 0.24) line([x, floor + 0.3, -0.004], [x, top - 0.12, -0.004], "rgba(70,90,122,0.34)", ow * 0.8);
      poly(nearQuad(bx0, bx1, floor + B.h * 0.5 - 0.09, floor + B.h * 0.5 + 0.09, -0.006), g("band"), { sw: 0 });
      line([bx0 + 0.02, top - 0.04, -0.01], [bx1 - 0.02, top - 0.04, -0.01], "rgba(255,255,255,0.7)", ow * 0.9);
    } else {
      for (let x = bx0 + 1.25; x < bx1 - 0.6; x += 1.25) line([x, floor + 0.3, -0.004], [x, top - 0.1, -0.004], "rgba(90,105,135,0.35)", ow * 0.9);
      poly(nearQuad(bx0, bx1, floor + 0.55, floor + 0.7, -0.006), g("band"), { sw: 0 });
      line([bx0 + 0.02, top - 0.04, -0.01], [bx1 - 0.02, top - 0.04, -0.01], "rgba(255,255,255,0.75)", ow * 0.9);
    }
    poly(nearQuad(bx0, bx1, floor, floor + 0.3, -0.008), g("bS"), { sw: 0, opacity: 0.95 });         // blue skirt
    line([bx0 + 0.05, floor + 0.36, -0.012], [bx1 - 0.05, floor + 0.36, -0.012], "#D8232A", ow * 1.2, { dash: "7 5" });  // red-and-white reflective tape along the bottom
    line([bx0 + 0.05, floor + 0.36, -0.012], [bx1 - 0.05, floor + 0.36, -0.012], "rgba(255,255,255,0.8)", ow * 0.5);
    poly(nearQuad(bx1 - 0.14, bx1 - 0.02, floor + 0.05, floor + 0.2, -0.014), "#D8232A", { sw: ow * 0.6 });
  }

  // ---- cab ----
  const cabOutline = hood
    ? [[0, cabY0, 0], [0, frontTop, 0], [hoodL, hoodH, 0], [X1, cabH, 0], [cabEnd, cabH, 0], [cabEnd, cabY0, 0]]
    : [[0, cabY0, 0], [0, ywB, 0], [X1, cabH, 0], [cabEnd, cabH, 0], [cabEnd, cabY0, 0]];
  poly(cabOutline, g("cS"), { sw: ow * 1.1 });                                                       // near side
  poly(frontQuad(0, cabY0, frontTop, 0, W), g("cF"), { sw: ow * 1.1 });                              // lower front
  if (hood) poly([[0, frontTop, 0], [hoodL, hoodH, 0], [hoodL, hoodH, W], [0, frontTop, W]], g("wT"), { sw: ow });   // bonnet top
  const Yb = hood ? hoodH : ywB, Xb = hood ? hoodL : 0;
  const ws = (t, z) => [Xb + (X1 - Xb) * t, Yb + (cabH - Yb) * t, z];                               // point on the windshield (t 0 = base, 1 = top)
  poly([ws(0, 0), ws(1, 0), ws(1, W), ws(0, W)], g("cF"), { sw: ow * 1.1 });                        // windshield frame
  const zi = three ? 0.14 : 0.07;
  poly([ws(0.1, zi), ws(0.9, zi), ws(0.9, W - zi), ws(0.1, W - zi)], g("glassF"), { sw: ow * 0.8 });   // windshield glass
  poly([ws(0.14, W * 0.62), ws(0.5, W * 0.66), ws(0.5, W * 0.8), ws(0.14, W * 0.76)], "rgba(255,255,255,0.16)", { sw: 0 });   // reflection
  line(ws(0.14, W * 0.38), ws(0.86, W * 0.56), "rgba(8,14,26,0.7)", ow * 1.2);                           // wiper
  poly(topQuad(cabH, X1, cabEnd, 0, W), g("wT"), { sw: ow * 1.1 });                                  // roof
  line([X1 + 0.03, cabH - 0.02, 0.0], [cabEnd - 0.02, cabH - 0.02, 0.0], "rgba(255,255,255,0.9)", ow);  // roof highlight
  // side window + door
  const wb = Yb + (three ? 0.06 : 0.04), wt = cabH - 0.11;
  const wxf = (y) => Xb + (X1 - Xb) * ((y - Yb) / (cabH - Yb)) + 0.07;
  const wxb = cabEnd - 0.2;
  poly([[wxf(wb), wb, -0.004], [wxb, wb, -0.004], [wxb, wt, -0.004], [wxf(wt), wt, -0.004]], g("glassS"), { sw: ow * 0.9 });
  poly([[wxf(wb) + 0.12, wb + 0.02, -0.006], [wxf(wb) + 0.4, wb + 0.02, -0.006], [wxf(wt) + 0.55, wt - 0.02, -0.006], [wxf(wt) + 0.28, wt - 0.02, -0.006]], "rgba(255,255,255,0.18)", { sw: 0 });
  const doorF = Math.max(Xb + 0.05, X1 - 0.12), doorB = cabEnd - 0.1;
  line([doorF, cabY0 + 0.05, -0.004], [doorF + 0.0, wb, -0.004], "rgba(20,30,50,0.5)", ow);
  line([doorB, cabY0 + 0.05, -0.004], [doorB, wb, -0.004], "rgba(20,30,50,0.5)", ow);
  line([doorF, cabY0 + 0.05, -0.004], [doorB, cabY0 + 0.05, -0.004], "rgba(20,30,50,0.35)", ow);
  poly(nearQuad(doorB - 0.32, doorB - 0.12, wb - 0.1, wb - 0.065, -0.012), "#2B3446", { sw: 0 });  // door handle
  // mirror
  const mx = Xb + (X1 - Xb) * 0.18 + 0.02, my = Yb + (cabH - Yb) * 0.3;
  line([mx, my, -0.01], [mx, my + 0.05, -0.24], "#1B2432", ow * 1.6);
  poly(frontQuad(mx, my - 0.05, my + 0.3, -0.3, -0.16), "#1F2838", { sw: ow * 0.7 });
  poly(frontQuad(mx - 0.004, my - 0.02, my + 0.27, -0.27, -0.19), "#8FA6C8", { sw: 0 });

  // ---- front face: lights, grille, bumper ----
  const ph = frontTop - cabY0;
  if (three) {
    const cx = W / 2, cy = cabY0 + ph * 0.52, rr = Math.min(ph * 0.34, 0.2);
    const ring = Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [-0.004, cy + Math.sin(a) * rr, cx + Math.cos(a) * rr * 0.95]; });
    poly(ring, g("lamp"), { sw: ow * 1.1 });
  } else {
    const lw = Math.min(0.34, W * 0.2), lh = Math.min(0.24, ph * 0.5), ly = cabY0 + (hood ? 0.12 : 0.07);
    for (const z0 of [0.07, W - 0.07 - lw]) {
      poly(frontQuad(-0.004, ly, ly + lh, z0, z0 + lw), g("lamp"), { sw: ow });
      poly(frontQuad(-0.006, ly + lh * 0.55, ly + lh * 0.9, z0 + lw * 0.15, z0 + lw * 0.55), "rgba(255,255,255,0.85)", { sw: 0 });
    }
    const gz0 = 0.07 + lw + 0.08, gz1 = W - 0.07 - lw - 0.08;
    poly(frontQuad(-0.004, cabY0 + 0.06, frontTop - 0.06, gz0, gz1), g("grille"), { sw: ow });
    const slats = 4;
    for (let i = 1; i <= slats; i++) { const y = cabY0 + 0.06 + ((frontTop - cabY0 - 0.12) * i) / (slats + 1); line([-0.008, y, gz0 + 0.03], [-0.008, y, gz1 - 0.03], "rgba(170,185,210,0.55)", ow * 0.9); }
  }
  // bumper
  poly([[-0.09, by0, -0.03], [-0.09, by1, -0.03], [-0.09, by1, W + 0.03], [-0.09, by0, W + 0.03]], g("bump"), { sw: ow });
  poly(topQuad(by1, -0.09, 0.02, -0.03, W + 0.03), "#4C586C", { sw: ow * 0.7 });
  poly(nearQuad(-0.09, 0.02, by0, by1, -0.03), "#1A212D", { sw: ow * 0.7 });

  // ---- near-side wheels (over the body; arches first) ----
  const archFor = (x, r) => {
    const n = 22, a = [];
    for (let i = 0; i <= n; i++) { const t = Math.PI * (i / n); a.push([x + Math.cos(t) * (r + 0.07), r + Math.sin(t) * (r + 0.07), -0.012]); }
    a.push([x - r - 0.07, r * 0.6, -0.012]); a.push([x + r + 0.07, r * 0.6, -0.012]);
    poly(a, "#0F1520", { sw: 0 });
  };
  if (three) {
    archFor(sp.wheels[1], R);
    nearWheel(sp.wheels[1], R, 0.0, false);
    // single front wheel in the middle, under a mudguard
    const fx = sp.wheels[0];
    nearWheel(fx, R, W / 2 - tw / 2, false);
    const mg = []; const n = 16;
    for (let i = 0; i <= n; i++) { const t = Math.PI * (0.05 + 0.9 * (i / n)); mg.push([fx + Math.cos(t) * (R + 0.06), R + Math.sin(t) * (R + 0.06), W / 2 - tw / 2 - 0.03]); }
    for (let i = n; i >= 0; i--) { const t = Math.PI * (0.05 + 0.9 * (i / n)); mg.push([fx + Math.cos(t) * (R + 0.015), R + Math.sin(t) * (R + 0.015), W / 2 - tw / 2 - 0.03]); }
    poly(mg, g("cS"), { sw: ow });
  } else {
    sp.wheels.forEach((x, i) => {
      const rear = i >= 1 && !(sp.wheels.length >= 4 && i === 1 && x < 3.5);
      archFor(x, R);
      nearWheel(x, R, 0.0, sp.twin && rear);
      if (rear && R > 0.3) poly(nearQuad(x + R + 0.06, x + R + 0.22, 0.08, 0.5, 0.0), "#10161F", { sw: 0 }); // mud flap
    });
  }

  // ---- viewBox from everything that was drawn ----
  const pad = 6;
  const vb = `${f1(minX - pad)} ${f1(minY - pad)} ${f1(maxX - minX + 2 * pad)} ${f1(maxY - minY + 2 * pad)}`;

  return (
    <svg viewBox={vb} preserveAspectRatio="xMidYMid meet" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} xmlns="http://www.w3.org/2000/svg">
      {title ? <title>{title}</title> : null}
      <defs>
        <radialGradient id={`shadow${uid}`} cx="0.5" cy="0.5" r="0.62"><stop offset="0" stopColor="rgba(15,27,45,0.5)" /><stop offset="0.6" stopColor="rgba(15,27,45,0.22)" /><stop offset="1" stopColor="rgba(15,27,45,0)" /></radialGradient>
        <linearGradient id={`wS${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="0.3" stopColor="#F2F5FA" /><stop offset="0.8" stopColor="#D9E1EC" /><stop offset="1" stopColor="#BAC6D8" /></linearGradient>
        <linearGradient id={`cS${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FBFCFE" /><stop offset="0.45" stopColor="#E9EEF6" /><stop offset="1" stopColor="#B9C5D8" /></linearGradient>
        <linearGradient id={`cF${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F4F7FB" /><stop offset="1" stopColor="#B3C0D4" /></linearGradient>
        <linearGradient id={`wF${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E6ECF4" /><stop offset="1" stopColor="#B7C3D6" /></linearGradient>
        <linearGradient id={`wT${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#DCE4EF" /></linearGradient>
        <linearGradient id={`bS${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4C93F7" /><stop offset="0.25" stopColor="#2169E0" /><stop offset="0.8" stopColor="#0B49B8" /><stop offset="1" stopColor="#08378F" /></linearGradient>
        <linearGradient id={`bF${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1B5FD6" /><stop offset="1" stopColor="#0A3F9E" /></linearGradient>
        <linearGradient id={`bT${uid}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8DBBFC" /><stop offset="1" stopColor="#5C98F3" /></linearGradient>
        <linearGradient id={`bin${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0A2F75" /><stop offset="1" stopColor="#12419A" /></linearGradient>
        <linearGradient id={`binSide${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1C55C2" /><stop offset="1" stopColor="#0A2F75" /></linearGradient>
        <linearGradient id={`cS2${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F2F5FA" /><stop offset="1" stopColor="#C9D2E0" /></linearGradient>
        <linearGradient id={`band${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2A73EA" /><stop offset="1" stopColor="#0B47B5" /></linearGradient>
        <linearGradient id={`glassF${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7F9BC4" /><stop offset="0.55" stopColor="#3A5682" /><stop offset="1" stopColor="#1E2E4B" /></linearGradient>
        <linearGradient id={`glassS${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8BA5CB" /><stop offset="1" stopColor="#27395A" /></linearGradient>
        <linearGradient id={`dark${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2A3343" /><stop offset="1" stopColor="#10161F" /></linearGradient>
        <linearGradient id={`tank${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9AA6B8" /><stop offset="0.5" stopColor="#6F7C90" /><stop offset="1" stopColor="#3A4454" /></linearGradient>
        <linearGradient id={`bump${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#56627A" /><stop offset="1" stopColor="#1A212D" /></linearGradient>
        <linearGradient id={`grille${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3A4558" /><stop offset="1" stopColor="#111722" /></linearGradient>
        <radialGradient id={`lamp${uid}`} cx="0.4" cy="0.4" r="0.8"><stop offset="0" stopColor="#FFFFFF" /><stop offset="0.5" stopColor="#FFF3C4" /><stop offset="1" stopColor="#E5B948" /></radialGradient>
        <radialGradient id={`rim${uid}`} cx="0.4" cy="0.35" r="0.8"><stop offset="0" stopColor="#F7F9FC" /><stop offset="0.6" stopColor="#BAC4D3" /><stop offset="1" stopColor="#7C889C" /></radialGradient>
      </defs>
      {el}
    </svg>
  );
}
