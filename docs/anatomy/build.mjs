// Cadence anatomy figure. Builds a standalone page from data.json (see data.mjs).
//   node build.mjs            -> cadence-anatomy.html (light or dark, following the system)
// Needs the "anatomy" skill's drawing kit (ANATOMY env var, default ~/.claude/skills/anatomy).
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = process.env.ANATOMY ?? join(homedir(), ".claude/skills/anatomy");
const load = (p) => import(pathToFileURL(join(SKILL, p)).href);
const k = await load("kit/iso-kit.mjs");
const G = await load("kit/lathe.mjs");
const T = await load("kit/tube.mjs");
const { kitScript } = await load("scripts/inline-kit.mjs");
const DATA = JSON.parse(readFileSync(join(HERE, "data.json"), "utf8"));

const WIDTH = 1000, HEIGHT = 660;
const P = k.fitProjection(
  [...k.boxCorners({ x: -170, y: -195, w: 148, d: 387 }, -14, 0), ...k.boxCorners({ x: 26, y: -128, w: 280, d: 278 }, -14, 0), [-110, -130, 70], [66, -84, 55], [-78, 150, 70]],
  WIDTH, HEIGHT, { pad: 22, azimuth: 40, elevation: 37 },
);

// ---------- drawing helpers ----------
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, tone = "lo", extra) => k.lineSvg(d, { tone, ...extra });
const D = (points, size = 0.5, tone = "mid") => k.dotsSvg(points.map(at), { size, tone });
const box = (x, y, z, w, d, h, o = {}) => S(k.slabOf({ x, y, w, d, r: o.r ?? 1.2 }, z, h, P, o.steps ?? 3, o.bevel ?? 0), { tone: o.tone ?? "mid", crease: o.crease, lit: o.lit });
const cyl = (x, y, r, z, h, o = {}) => S(k.cylinder(x, y, r, z, h, P, o.steps ?? 24, o.bevel ?? 0), { tone: o.tone ?? "mid", crease: o.crease, lit: o.lit });
const seg = (a, b) => k.segment(a, b, P);
const poly = (pts, cls) => `<path class="${cls}" d="${k.pathOf(pts.map(at), true)}"/>`;
const text = (x, y, z, s, size = 3.4, tone = "mid", along = "x") => k.faceTextSvg(k.topMatrix([x, y], z, P, along), s, { size, tone, anchor: "middle" });
const group = (stage, body, extra = "") => `<g data-stage="${stage}" ${extra}>${body}</g>`;
const wire = (pts, tone, width = 1.6) => `<path class="iso-line" data-tone="${tone}" d="${k.pathOf(pts.map(at))}" style="stroke-width:${width}"/>`;
const tube = (pts, r, tone = "mid") => T.tubePieces(G.fillet(pts, r * 4), r, P, { maxLength: 400 }).map((p) => T.tubeSvg(p, { tone })).join("");
const turned = (from, axis, profile, style = {}) => S(G.solidOf(profile, G.frameAlong(from, G.unit3(axis)), P), { tone: "mid", ...style });
const screws = (pts, z, r = 1.7) => L(pts.map(([x, y]) => k.ring(x, y, r, z, P, 12)).join(""), "lo") + D(pts.map(([x, y]) => [x, y, z]), 0.6);

function plate(x, y, w, d) {
  const plan = { x, y, w, d, r: 10 };
  const out = [`<path class="iso-halo" d="${k.haloOf(plan, -16, 12, P)}"/>`];
  const feet = k.corners(plan, 18).sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P));
  for (const [fx, fy] of feet) out.push(cyl(fx, fy, 8, -18, 2, { tone: "lo" }), cyl(fx, fy, 6, -16, 4));
  out.push(S(k.slabOf(plan, -12, 12, P, 8, 1.6), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(plan, 5), 0, P), "lo"), screws(k.corners(plan, 11), 0, 2.2));
  return out.join("");
}

// ---------- glove: fingers (13 curl poses each) ----------
const FINGERS = [
  { name: "thumb", base: [-115, -16, 50], u: [-0.82, -0.57], len: 62, r: 9, bend: [8, 24, 42] },
  { name: "index", base: [-108, -52, 52], u: [0, -1], len: 66, r: 8.6, bend: [15, 43, 63] },
  { name: "middle", base: [-87, -52, 52], u: [0, -1], len: 76, r: 9, bend: [15, 43, 63] },
  { name: "ring", base: [-66, -52, 52], u: [0, -1], len: 69, r: 8.6, bend: [15, 43, 63] },
  { name: "little", base: [-47, -52, 52], u: [0, -1], len: 55, r: 7.6, bend: [15, 43, 63] },
];
const STEPS = 12;
function finger({ base, u, len, r, bend }, curl) {
  const fr = [0.44, 0.31, 0.25], parts = [];
  const ul = Math.hypot(u[0], u[1]), ux = u[0] / ul, uy = u[1] / ul;
  let p = base;
  fr.forEach((f, i) => {
    const th = (bend[i] * curl * Math.PI) / 180, l = len * f;
    const dir = [ux * Math.cos(th), uy * Math.cos(th), -Math.sin(th)];
    const up = [ux * Math.sin(th), uy * Math.sin(th), Math.cos(th)];
    const end = G.add3(p, G.mul3(dir, l));
    parts.push({ p, end, dir, up, l, r: r * (1 - i * 0.07) });
    p = end;
  });
  const side = [-uy, ux, 0];
  const top = (s, t, w) => G.add3(G.add3(G.add3(s.p, G.mul3(s.dir, t)), G.mul3(s.up, s.r + 0.5)), G.mul3(side, w));
  const out = [];
  for (let i = 2; i >= 0; i--) {
    const s = parts[i], F = G.frameAlong(s.p, s.dir), tip = i === 2, rr = s.r;
    const profile = tip
      ? [[0, rr], [s.l - rr * 0.8, rr * 0.92, 1], [s.l - rr * 0.35, rr * 0.74, 1], [s.l - rr * 0.08, rr * 0.42, 1], [s.l, 0, 1]]
      : [[0, rr], [s.l, rr * 0.94]];
    out.push(S(G.solidOf(profile, F, P), { tone: "mid", inner: L(G.arcOf(F, Math.min(5, s.l * 0.3), rr, P), "faint") }));
    // flex strip: one ribbon per phalanx with its printed ladder
    const w = 3, L0 = i === 0 ? 2 : 0, L1 = tip ? s.l - 6 : s.l;
    const quad = [top(s, L0, -w), top(s, L1, -w), top(s, L1, w), top(s, L0, w)];
    out.push(poly(quad, "cd-strip"));
    let rungs = "";
    for (let t = L0 + 2.5; t < L1 - 1; t += 3.4) rungs += seg(top(s, t, -w), top(s, t, w));
    out.push(L(rungs, "mid"));
    if (i < 2) out.push(poly([top(s, L1, -w), top(parts[i + 1], 0, -w), top(parts[i + 1], 0, w), top(s, L1, w)], "cd-strip"));
    if (i > 0) out.push(S(G.sphereOf(s.p, s.r * 0.96, P), { tone: "mid" }), poly([top(parts[i - 1], parts[i - 1].l, -w), top(s, 0, -w), top(s, 0, w), top(parts[i - 1], parts[i - 1].l, w)], "cd-strip"));
  }
  return out.join("");
}
const POSES = FINGERS.map((f) => Array.from({ length: STEPS + 1 }, (_, i) => finger(f, i / STEPS)));

// ---------- glove station ----------
function lids() {
  const out = [];
  out.push(box(-164, -188, 0, 46, 46, 7, { r: 7, steps: 6, bevel: 1.2 }));
  out.push(L(k.planOutline({ x: -159, y: -183, w: 36, d: 36, r: 4 }, 7, P), "faint"), screws([[-157, -181], [-125, -181], [-157, -149], [-125, -149]], 7));
  // paddle and ball
  out.push(cyl(-84, -166, 22, 0, 4, { steps: 48, tone: "hi" }), L(k.ring(-84, -166, 18.5, 4, P, 48), "lo"));
  out.push(box(-63, -171, 0, 9, 10, 5, { r: 2 }), box(-54, -170, 0, 24, 8, 6, { r: 3, tone: "hi" }));
  out.push(L([-48, -42, -36].map((x) => seg([x, -170, 6], [x, -162, 6])).join(""), "faint"));
  out.push(cyl(-36, -137, 7, 0, 1.5), S(G.sphereOf([-36, -137, 7.5], 6, P), { tone: "hi" }));
  return out.join("");
}
function rails() {
  const out = [];
  for (const x of [-118, -48]) {
    out.push(box(x - 5, -46, 0, 16, 6, 8, { bevel: 0.5 }));
    out.push(box(x, -40, 0, 6, 216, 4, { bevel: 0.4 }), D([[x + 3, -32, 4], [x + 3, 172, 4]], 0.6));
  }
  const strip = { x: -35, y: -100, w: 8, d: 250, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const t = k.topTicks(-96, 146, 6, 5, -34.4, 0.6, [2.4, 4.2], P, "y");
  out.push(L(t.minor, "lo"), L(t.major, "mid"));
  return out.join("");
}
function cradle() {
  const out = [];
  out.push(box(-122, -22, 4, 80, 188, 7, { r: 6, steps: 5, bevel: 0.8 }));
  out.push(screws([[-114, -14], [-50, -14], [-114, 158], [-50, 158]], 11));
  out.push(box(-90, -22, 11, 26, 22, 33, { r: 4 }), L(k.sideSeam({ x: -90, y: -22, w: 26, d: 22, r: 4 }, 18, P, 3), "faint"));
  for (const y of [56, 100]) out.push(box(-96, y, 11, 36, 9, 13, { r: 2 }), D([[-91, y + 4.5, 24], [-65, y + 4.5, 24]], 0.5));
  return out.join("");
}
const PALM = { x: -118, y: -54, w: 80, d: 80, r: 18 };
function palm() {
  const out = [];
  out.push(S(k.slabOf(PALM, 44, 16, P, 8, 1.4), { tone: "mid", inner: L(k.sideSeam(PALM, 51, P, 8), "faint") }));
  out.push(L(k.planOutline(k.insetPlan(PALM, 4), 60, P, 8), "faint"));
  const cuff = { x: -112, y: 24, w: 68, d: 20, r: 8 };
  out.push(S(k.slabOf(cuff, 43, 18, P, 6, 1), { tone: "mid" }));
  let ribs = "";
  for (let x = -102; x <= -54; x += 5) ribs += seg([x, 24.6, 61], [x, 43.4, 61]);
  out.push(L(ribs, "lo", { free: true }));
  // palm sensor tail: the FSR itself is under the palm, its lead comes round the thumb side
  out.push(wire([[-118.4, 4, 47], [-119, 3, 61], [-108, 2, 67]], "mid", 2.2), D([[-118.4, 4, 47]], 1.4, "hi"));
  return out.join("");
}
function sensorWires() {
  const out = [];
  const entry = [-101, -96, -86, -68, -55];
  FINGERS.forEach((f, i) => {
    const [bx, by] = f.base;
    const from = i === 0 ? [-117, -17, 60] : [bx, -50, 61.5];
    const to = i === 0 ? [-108, -12, 68] : [entry[i], -32, 68];
    const mid = i === 0 ? [-117, -14, 69] : [bx, -44, 69];
    out.push(tube([from, mid, to], 0.9), D([from, to], 1.1, "hi"));
  });
  return out.join("");
}
function openBox(x, y, w, d, z, inside) {
  const out = [box(x, y, z, w, d, 2.5, { r: 4, steps: 4, bevel: 0.6 })];
  out.push(box(x, y, z + 2.5, w, 3.5, 9, { r: 1.4 }), box(x, y + 3.5, z + 2.5, 3.5, d - 7, 9, { r: 1.4 }));
  for (const [px, py] of [[x + 7, y + 7], [x + w - 7, y + 7], [x + 7, y + d - 7], [x + w - 7, y + d - 7]]) out.push(cyl(px, py, 2.4, z + 2.5, 5, { steps: 14 }), D([[px, py, z + 7.5]], 0.9, "faint"));
  out.push(inside(z + 2.5));
  out.push(box(x + w - 3.5, y + 3.5, z + 2.5, 3.5, d - 7, 3, { r: 1.4 }), box(x, y + d - 3.5, z + 2.5, w, 3.5, 3, { r: 1.4 }));
  return out.join("");
}
const pins = (x0, x1, y, z, n) => D(Array.from({ length: n }, (_, i) => [x0 + ((x1 - x0) * i) / (n - 1), y, z]), 0.65, "hi");
const chip = (x, y, z, w, d, id, label) =>
  box(x, y, z, w, d, 2.2, { tone: "hi", r: 0.6 }) + (id ? `<path class="cd-glow" data-chip="${id}" d="${k.slabOf({ x: x + 0.8, y: y + 0.8, w: w - 1.6, d: d - 1.6, r: 0.5 }, z + 2.2, 0.1, P, 2).top}"/>` : "") + D([[x + 1.4, y + 1.4, z + 2.3]], 0.5) + (label ? text(x + w / 2, y + d - 1.4, z + 2.4, label, 2.6) : "");
function handBox() {
  return openBox(-108, -46, 62, 62, 60, (z) => {
    const out = [];
    [[-102, "48", "ads1"], [-76, "49", "ads2"]].forEach(([x, addr, id]) => {
      out.push(box(x, -40, z, 24, 18, 1.4, { tone: "lo" }), pins(x + 2.5, x + 21.5, -37.5, z + 1.4, 10), chip(x + 7, -34, z + 1.4, 10, 8, id), text(x + 12, -23, z + 1.5, "0x" + addr, 3.2, "hi"));
    });
    out.push(box(-91, -18, z, 24, 17, 1.4, { tone: "lo" }), pins(-88.5, -69.5, -15.8, z + 1.4, 8), chip(-83, -13, z + 1.4, 8, 8, "imu"), text(-79, -2, z + 1.5, "6500", 3, "hi"));
    for (let i = 0; i < 6; i++) {
      const x = -99 + i * 7.6;
      out.push(L(seg([x, 0.5, z], [x, 3, z + 2]) + seg([x, 10, z + 2], [x, 12.5, z]), "mid"));
      out.push(turned([x, 3, z + 2], [0, 1, 0], [[0, 1.5], [7, 1.5]], { tone: "hi" }), L([1.6, 3, 4.4].map((s) => G.arcOf(G.frameAlong([x, 3, z + 2], [0, 1, 0]), s, 1.5, P)).join(""), "mid"));
      out.push(D([[x, 0.5, z], [x, 12.5, z]], 0.6));
    }
    out.push(cyl(-58, -12, 3.6, z, 8, { tone: "hi" }), L(k.ring(-58, -12, 2.2, z + 8, P, 14), "lo"), box(-61, -4, z, 6, 3.4, 2.2, { tone: "hi", r: 0.5 }));
    return out.join("");
  });
}
const LEAD_X = [-88, -83, -78, -73], LEAD_TONE = ["red", "mid", "green", "blue"];
const sleeveX = (i) => -80.5 + (i - 1.5) * 2.2;
function lead() {
  const out = [];
  LEAD_X.forEach((x, i) => out.push(wire([[x, 27, 66], [x, 31, 70], [sleeveX(i), 35, 70]], LEAD_TONE[i]), D([[x, 27, 66]], 1.1, "hi")));
  const F = G.frameAlong([-80.5, 35, 70], [0, 1, 0]);
  out.push(S(G.solidOf([[0, 6], [10, 6]], F, P), { tone: "lo", inner: L([2.5, 5, 7.5].map((s) => G.arcOf(F, s, 6, P)).join(""), "mid") }));
  return out.join("");
}
// the same four wires climbing over the wrist box wall, down to the board
const leadIn = () => LEAD_X.map((x, i) => wire([[sleeveX(i), 45, 70], [x, 50, 77], [x, 55, 77], [x, 61, 68.5]], LEAD_TONE[i]) + D([[x, 61, 68.5]], 1.1, "hi")).join("");
const bus = () => [0, 1, 2].map((i) => `<circle class="cd-bit" data-bit="${i}" r="1.8"/>`).join("");
// forearm with its two straps, painted far to near so each piece covers the one behind it
function forearm() {
  const radius = (y) => 18 + ((y - 44) / 88) * 3;
  return [[44, 50], [50, 57, 1], [57, 116], [116, 123, 1], [123, 132]].map(([a, b, strap]) => {
    const F = G.frameAlong([-78, a, 42], [0, 1, 0]), grow = strap ? 1.4 : 0;
    return S(G.solidOf([[0, radius(a) + grow], [b - a, radius(b) + grow]], F, P), { tone: strap ? "hi" : "mid", inner: strap ? L(G.arcOf(F, 2, radius(a) + grow, P) + G.arcOf(F, 5, radius(a) + grow, P), "faint") : "" });
  }).join("");
}
function wristBox() {
  const inside = openBox(-96, 52, 38, 62, 63, (z) => {
    const out = [box(-91, 56, z + 0.6, 28, 52, 1.6, { tone: "lo" })];
    const b = z + 2.2;
    out.push(pins(-88.5, -88.5, 60, b, 2), D(Array.from({ length: 15 }, (_, i) => [-88.6, 70 + i * 2.5, b]), 0.65, "hi"));
    out.push(box(-85, 58, b, 16, 25, 0.8, { tone: "mid", r: 0.6 }));
    out.push(L(k.onTop([[-84, 60], [-82, 60], [-82, 64], [-79.5, 64], [-79.5, 60], [-77, 60], [-77, 64], [-74.5, 64], [-74.5, 60], [-70, 60]], b + 0.9, P), "hi", { free: true }));
    out.push(chip(-84, 67, b + 0.8, 14, 14, "esp"), text(-77, 76, b + 3.1, "ESP8266", 2.8, "hi"));
    out.push(box(-83, 88, b, 8, 6, 1.6, { tone: "hi", r: 0.5 }));
    out.push(box(-88, 100, b, 6, 5, 2, { tone: "hi" }), cyl(-85, 102.5, 1.5, b + 2, 1, { steps: 12 }), box(-72, 100, b, 6, 5, 2, { tone: "hi" }), cyl(-69, 102.5, 1.5, b + 2, 1, { steps: 12 }));
    out.push(box(-81.5, 102, b, 9, 8, 3, { tone: "hi", r: 1 }));
    out.push(D(Array.from({ length: 15 }, (_, i) => [-65.4, 70 + i * 2.5, b]), 0.65, "hi"));
    return out.join("");
  });
  return inside;
}
function power() {
  const out = [tube([[-77, 111, 68], [-77, 124, 72], [-77, 134, 71], [-77, 141, 62]], 2, "hi")];
  return out.join("");
}
function powerBank() {
  const out = [box(-92, 134, 11, 28, 24, 33, { r: 3 })];
  out.push(box(-102, 130, 44, 50, 34, 18, { r: 6, steps: 6, bevel: 1.2, tone: "hi" }));
  out.push(L(k.sideSeam({ x: -102, y: 130, w: 50, d: 34, r: 6 }, 53, P, 6), "faint"));
  out.push(box(-82, 138, 62, 10, 6, 1.4, { r: 1 }), D([0, 1, 2, 3].map((i) => [-94 + i * 5, 157, 62]), 0.9, "hi"), text(-70, 154, 62.1, "5 V", 4.4, "mid"));
  return out.join("");
}

// ---------- Wi-Fi: phone hotspot and relay ----------
function phone() {
  const out = [box(6, 8, 0, 26, 40, 5, { r: 4, bevel: 0.8 }), screws([[11, 13], [11, 43]], 5, 1.4)];
  out.push(box(16, 12, 5, 6, 32, 50, { r: 2.4, tone: "hi", steps: 4 }));
  const arc = (r) => k.pathOf(Array.from({ length: 13 }, (_, i) => { const a = -0.8 + (1.6 * i) / 12; return at([22.1, 28 + r * Math.sin(a), 22 + r * Math.cos(a)]); }));
  out.push(L(k.pathOf([[22.1, 15, 9], [22.1, 41, 9], [22.1, 41, 51], [22.1, 15, 51]].map(at), true), "lo"));
  out.push(`<g data-wifi>${L(arc(6) + arc(11) + arc(16), "hi", { free: true })}</g>`, D([[22.1, 28, 22]], 1.5, "hi"));
  return out.join("");
}
function relay() {
  const out = [box(32, -92, 0, 28, 34, 15, { r: 3, bevel: 0.8 })];
  out.push(cyl(40, -84, 3.4, 15, 4), cyl(40, -84, 1.3, 19, 30, { crease: "none", tone: "hi" }), S(G.sphereOf([40, -84, 51], 3, P), { tone: "hi" }));
  out.push(D([[52, -66, 15], [46, -66, 15]], 1.6, "hi"), L(k.lineOnTop([46, -80], [56, -80], 15, P) + k.lineOnTop([46, -76], [53, -76], 15, P), "lo", { free: true }), text(46, -69, 15.1, "relay", 3.6));
  return out.join("");
}

// ---------- detector: strip chart recorder ----------
const CH = { x0: 82, x1: 220, t0: -900, t1: 600, y0: -17, span: 43, z: 9 };
const chartX = (t) => CH.x0 + ((t - CH.t0) / (CH.t1 - CH.t0)) * (CH.x1 - CH.x0);
const chartY = (e) => CH.y0 - Math.sqrt(Math.min(e, 5) / 5) * CH.span;
const roller = (x) => {
  const F = G.frameAlong([x, -62, 13], [0, 1, 0]);
  return box(x - 3, -66, 8, 6, 4, 8, { r: 1 }) + S(G.solidOf([[0, 4.6], [48, 4.6]], F, P), { tone: "hi", inner: L(G.arcOf(F, 4, 4.6, P) + G.arcOf(F, 44, 4.6, P), "faint") }) + box(x - 3, -14, 8, 6, 4, 8, { r: 1 }) + D([[x, -12, 16], [x, -64, 16]], 0.8);
};
function recorderBed() {
  const out = [box(70, -70, 0, 162, 64, 8, { r: 4, bevel: 1 }), screws([[75, -9.5], [227, -9.5]], 8, 1.4)];
  out.push(roller(75));
  out.push(poly([[80, -62, CH.z - 0.4], [222, -62, CH.z - 0.4], [222, -14, CH.z - 0.4], [80, -14, CH.z - 0.4]], "cd-paper"));
  let grid = "";
  for (let t = -800; t <= 500; t += 100) grid += seg([chartX(t), -62, CH.z - 0.4], [chartX(t), -14, CH.z - 0.4]);
  out.push(L(grid, "faint"), L(seg([80, CH.y0, CH.z - 0.4], [222, CH.y0, CH.z - 0.4]), "lo"));
  out.push(`<path class="cd-window" data-window d=""/>`);
  out.push(`<path class="iso-line cd-trace" data-trace data-free d=""/>`);
  const ty = chartY(DATA.threshold);
  out.push(cyl(81, ty, 1.6, 8, 4, { steps: 10 }), cyl(223, ty, 1.6, 8, 4, { steps: 10 }), L(seg([81, ty, 12], [223, ty, 12]), "red"));
  out.push(text(214, ty - 2.4, 12, "0.35", 4, "hi"), `<g data-peak opacity="0"><circle r="3" class="cd-bit"/></g>`);
  out.push(roller(227));
  return out.join("");
}
const bridge = () =>
  box(CH.x0 - 2, -69, 8, 4, 4, 20, { r: 1 }) + box(CH.x0 - 1.4, -67, 25, 2.8, 56, 3, { r: 1, tone: "hi" }) + box(CH.x0 - 2, -12, 8, 4, 4, 20, { r: 1 }) + D([[CH.x0, -10, 28], [CH.x0, -67, 28]], 0.9);
const pen = () => L(seg([CH.x0, CH.y0, CH.z], [CH.x0, CH.y0, 24]), "lit") + box(CH.x0 - 3.4, CH.y0 - 3, 23.5, 6.8, 6, 6.5, { tone: "hi", lit: true, r: 1.4 }) + D([[CH.x0, CH.y0, CH.z]], 1.3, "hi");
const flag = (i) => `<g data-flag="${i}">${cyl(CH.x0, -9, 1.2, 8, 16, { steps: 8 })}${poly([[CH.x0, -9, 24], [CH.x0 + 7, -9, 21.5], [CH.x0, -9, 19]], "cd-flag")}</g>`;

// ---------- features: 93-pin bed ----------
const pinAt = (i) => [78.5 + (i % 31) * 4.9, 9 + Math.floor(i / 31) * 9];
const pinSvg = (i, h) => { const [x, y] = pinAt(i); return S(k.cylinder(x, y, 1.9, 8, h, P, 10), { tone: "hi" }); };
function pinDeck() {
  const out = [box(70, 2, 0, 162, 31, 8, { r: 4, bevel: 1 })];
  out.push(L(Array.from({ length: DATA.features }, (_, i) => k.ring(...pinAt(i), 2.3, 8, P, 10)).join(""), "faint"));
  for (let i = 0; i < DATA.features; i++) out.push(`<g data-pin="${i}">${pinSvg(i, 1.5)}</g>`);
  return out.join("");
}

// ---------- vote: five float gauges ----------
const VOTE_X = [88, 114, 140, 166, 192], VOTE_Y = 70, VOTE_H = 32, SHIFT = 24;
const SHORT = ["FH", "BH", "SM", "PU", "none"];
function votes() {
  const out = [box(72, 55, 0, 136, 38, 8, { r: 4, bevel: 1 }), screws([[77, 59], [203, 59]], 8, 1.4)];
  VOTE_X.forEach((x, i) => {
    out.push(cyl(x, VOTE_Y, 10, 8, 3, { steps: 32 }));
    out.push(box(x - 1.5, VOTE_Y - 12.5, 8, 3, 3, VOTE_H + 12, { r: 0.8 }));
    out.push(`<path class="iso-line" data-tone="mid" data-free="start" data-rod="${i}" d="${seg([x, VOTE_Y, 11], [x, VOTE_Y, 11.1])}" style="stroke-width:2.4"/>`);
    out.push(`<g data-float="${i}">${cyl(x, VOTE_Y, 8, 11, 5, { tone: "hi", steps: 32, bevel: 0.8 })}${D([[x, VOTE_Y, 16]], 1, "hi")}</g>`);
    out.push(L(seg([x - 10, VOTE_Y, 11], [x - 10, VOTE_Y, VOTE_H + 17]) + seg([x + 10, VOTE_Y, 11], [x + 10, VOTE_Y, VOTE_H + 17]) + k.ring(x, VOTE_Y, 10, VOTE_H + 17, P, 32), "lo", { free: true }));
    out.push(L(k.sideArc(x, VOTE_Y, 10, 16 + VOTE_H / 2, P, 14), "faint", { free: true }));
    out.push(text(x, VOTE_Y + 18, 8.1, SHORT[i], 5.4, "hi"));
  });
  return out.join("");
}

// ---------- game: a small rally table ----------
const TABLE = { x: 238, y: 8, w: 30, d: 112 };
function table() {
  const { x, y, w, d } = TABLE, out = [];
  for (const [lx, ly] of [[x + 3, y + 6], [x + w - 3, y + 6], [x + 3, y + d - 6], [x + w - 3, y + d - 6]]) out.push(cyl(lx, ly, 1.8, 0, 22, { steps: 10, crease: "none" }));
  out.push(box(x, y, 22, w, d, 3, { r: 1.4, tone: "hi", bevel: 0.6 }));
  out.push(L(k.planOutline({ x: x + 2, y: y + 2, w: w - 4, d: d - 4, r: 0.5 }, 25, P, 2) + k.lineOnTop([x + w / 2, y + 2], [x + w / 2, y + d - 2], 25, P), "mid"));
  out.push(cyl(x + w / 2, y + 7, 6, 25, 1.6, { tone: "mid" }), box(x + w / 2 - 1.2, y - 1, 25, 2.4, 3, 1.6));
  const ny = y + d / 2;
  out.push(box(x - 2, ny - 1, 22, 2, 2, 12, { r: 0.4 }));
  let mesh = "";
  for (let q = x + 4; q < x + w; q += 4) mesh += seg([q, ny, 25], [q, ny, 33]);
  out.push(L(mesh + seg([x, ny, 33], [x + w, ny, 33]) + seg([x, ny, 29], [x + w, ny, 29]) + seg([x, ny, 25], [x + w, ny, 25]), "mid"));
  out.push(box(x + w, ny - 1, 22, 2, 2, 12, { r: 0.4 }));
  out.push(cyl(x + w / 2, y + d - 7, 6, 25, 1.6, { tone: "hi" }));
  return out.join("");
}

const packet = (i) => `<g data-packet="${i}" opacity="0">${S(k.slabOf({ x: -4, y: -4, w: 8, d: 8, r: 1.4 }, -2, 4, P, 2), { tone: "hi", lit: true })}</g>`;
const ball = () => `<g data-ball transform="${k.translateAlong(P, [253, 113, 30])}"><circle cx="${at([0, 0, 0])[0]}" cy="${at([0, 0, 0])[1]}" r="4.6" class="cd-ball"/></g>`;

const fingerGroups = FINGERS.map((f, i) => group("sense", POSES[i][0], `data-finger="${i}"`)).join("");
const svg = k.figureSvg({
  width: WIDTH, height: HEIGHT,
  label: "The Cadence glove on a sliding cradle with its hand box and wrist box opened, joined by four wires. Data packets hop through a phone hotspot to a relay. A pen recorder plots the swing energy against a threshold, 93 pins show the features, five float gauges show the classifier's probabilities and a small table tennis table plays the stroke back.",
  body: [
    group("body", plate(-170, -196, 148, 392) + lids() + rails()),
    `<g data-carriage>`,
    group("body", cradle()),
    fingerGroups,
    group("body", palm()),
    group("sense", sensorWires()),
    group("hand", `<g transform="${k.translateAlong(P, [0, 14, 0])}">${handBox()}</g>`),
    group("wire", lead()),
    group("body", forearm()),
    group("wrist", wristBox()),
    group("wire", leadIn() + bus()),
    group("wrist", power() + powerBank()),
    `</g>`,
    `<g transform="${k.translateAlong(P, [SHIFT, 0, 0])}">`,
    group("body", plate(2, -128, 280, 278)),
    group("air", relay()),
    group("detect", recorderBed() + [0, 1].map(flag).join("") + `<g data-bridge>${bridge()}</g><g data-pen>${pen()}</g>`),
    group("air", tube([[60, -84, 7], [90, -84, 7], [90, -67, 14], [90, -67, 8]], 1.6) + D([[60, -84, 7], [90, -67, 8]], 1.8, "hi")),
    group("air", phone()),
    group("feat", pinDeck()),
    group("vote", votes()),
    group("game", table() + ball()),
    `</g>`,
    group("air", [0, 1, 2, 3].map(packet).join("")),
  ],
});

// ---------- page ----------
const NAMES = { forehand_drive: "Forehand drive", backhand_drive: "Backhand drive", smash: "Smash", push: "Push", none: "None" };
const STAGES = [
  ["sense", "Fingers and palm", "Five flex strips and one palm force sensor (under the palm; its tail comes round the thumb side). Each is the top half of a divider over a 10 kΩ resistor, so bending or pressing changes a voltage. Flex signals sit near 0.2 V."],
  ["hand", "Hand box", "An MPU6500 (0x68; ±16 g, ±2000 °/s, 200 Hz into its FIFO) and two ADS1115 converters at 860 SPS. 0x48 reads middle, little, index and thumb on A0–A3; 0x49 reads ring and palm. Streaming, that is about " + DATA.adcHz[0] + " samples/s per channel on 0x48 and " + DATA.adcHz[4] + " on 0x49."],
  ["wire", "Four wires", "3.3 V (red), ground (grey), SDA (green) and SCL (blue), I²C at 400 kHz. Moving the dividers into the hand box cut the link from 11 wires to 4."],
  ["wrist", "Wrist box", "A NodeMCU ESP8266, powered over USB. It timestamps each sample, runs a Mahony orientation filter (no magnetometer, so heading drifts), removes gravity to get hand-frame acceleration, and smooths finger curl with a One Euro filter."],
  ["air", "Wi-Fi and relay", "Binary records leave as UDP datagrams of about 1000 bytes, about 25 a second, over a phone hotspot. A browser cannot receive UDP, so a relay on the laptop passes them on over WebSocket. Measured loss: 0.2% in five minutes."],
  ["detect", "Stroke detector", "Energy = √((|gyro|/500 °/s)² + (|acc|/2 g)²), smoothed over 50 ms. Tracking starts above 0.35; the event is the maximum, reported when energy halves or after 120 ms. Weaker or opposite return swings within 900 ms are dropped. The chart's height is a square-root scale."],
  ["feat", "93 features", "A window from 480 ms before the peak to 160 ms (Fast) or 320 ms (Accurate) after it becomes 93 numbers: turn rates, accelerations, directions, timing and tilt. Each pin's height is where this swing ranks among the " + DATA.events + " labelled detections in the session."],
  ["vote", "The trees vote", "XGBoost: " + DATA.seeds + " models of 1000 trees each, averaged into five probabilities, all in the browser. On held-out sets: " + (DATA.evidence.fast.accuracy * 100).toFixed(1) + "% (Fast), " + (DATA.evidence.accurate.accuracy * 100).toFixed(1) + "% (Accurate). Smash is the weak class: 58% recall, often read as forehand."],
  ["game", "The rally", "A Three.js game in the same page. The stroke read, its timing and its intensity set the return; placement is random because the glove's heading is not reliable. The Train and Use screens consume the same stream."],
];

const css = `
.cd-strip{fill:var(--anatomy-top);stroke:var(--anatomy-mid);stroke-width:.7}
.cd-paper{fill:var(--anatomy-top);stroke:var(--anatomy-lo);stroke-width:.6}
.cd-window{fill:var(--anatomy-blue);opacity:0}
.cd-flag{fill:var(--anatomy-red);stroke:var(--anatomy-hi);stroke-width:.5}
.cd-trace{stroke:var(--anatomy-lit);stroke-width:1.5;fill:none}
.cd-bit{fill:var(--cd-accent)}
.cd-ball{fill:var(--cd-accent);stroke:var(--anatomy-hi);stroke-width:.6}
.cd-glow{fill:var(--cd-accent);stroke:none;opacity:0}
.iso{--cd-accent:#ff9a3c}.iso[data-theme="light"]{--cd-accent:#e8731a}
svg [data-win] .iso-top{fill:var(--cd-accent)}
svg[data-focus="sense"] [data-stage="sense"] :is(.iso-edge,.cd-strip,.tb-edge),svg[data-focus="hand"] [data-stage="hand"] .iso-edge,svg[data-focus="wire"] [data-stage="wire"] .iso-edge,svg[data-focus="wrist"] [data-stage="wrist"] .iso-edge,svg[data-focus="air"] [data-stage="air"] .iso-edge,svg[data-focus="detect"] [data-stage="detect"] .iso-edge,svg[data-focus="feat"] [data-stage="feat"] .iso-edge,svg[data-focus="vote"] [data-stage="vote"] .iso-edge,svg[data-focus="game"] [data-stage="game"] .iso-edge{stroke:var(--cd-accent);stroke-width:1.3}
.iso-stage{overflow:hidden}
.iso-stage svg{display:block;width:100%;height:auto;overflow:hidden}
.cd-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:14px 0 0}
.cd-bar button,.cd-tabs button{font:inherit;font-size:13px;color:var(--anatomy-text);background:var(--anatomy-card);border:1px solid var(--anatomy-faint);border-radius:7px;padding:6px 11px;cursor:pointer}
.cd-bar button[aria-pressed="true"],.cd-tabs button[aria-selected="true"]{color:var(--anatomy-strong);border-color:var(--cd-accent);box-shadow:inset 0 -2px 0 var(--cd-accent)}
.cd-bar button:focus-visible,.cd-tabs button:focus-visible,.cd-bar input:focus-visible,.iso-stage:focus-visible{outline:2px solid var(--cd-accent);outline-offset:2px}
.cd-bar input{flex:1;min-width:160px;accent-color:var(--cd-accent)}
.cd-gap{width:10px}
.cd-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:18px 0 0}
.cd-tabs button b{color:var(--cd-accent);font-variant-numeric:tabular-nums;margin-right:6px}
.cd-panel{border:1px solid var(--anatomy-faint);border-radius:10px;padding:14px 18px;margin:10px 0 0;min-height:128px}
.cd-panel h2{font-size:15px;color:var(--anatomy-strong);margin:0 0 4px}
.cd-panel p{margin:0}
.cd-live{margin-top:8px!important;font-variant-numeric:tabular-nums;color:var(--anatomy-strong);font-size:13px}
@media(max-width:620px){.iso-plate-corner[data-corner="hint"],.iso-plate-corner[data-corner="title"]{display:none}}
`;

const controls = `<div class="cd-bar" role="group" aria-label="Replay controls">
${DATA.clips.map((c, i) => `<button type="button" data-clip="${i}" aria-pressed="${i === 0}">${i + 1} · ${NAMES[c.label]}</button>`).join("")}
<span class="cd-gap"></span><button type="button" data-mode="fast" aria-pressed="true">Fast +160 ms</button><button type="button" data-mode="accurate" aria-pressed="false">Accurate +320 ms</button>
<span class="cd-gap"></span><button type="button" data-play aria-pressed="false">Pause</button><input type="range" data-scrub min="-900" max="1400" step="5" value="-900" aria-label="Time from the swing peak, milliseconds"></div>
<div class="cd-tabs" role="tablist" aria-label="Parts of the system">${STAGES.map(([id, name], i) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${i === 0}"><b>${i + 1}</b>${name}</button>`).join("")}</div>
<div class="cd-panel" role="tabpanel"><h2 data-title></h2><p data-text></p><p class="cd-live" data-live></p></div>`;

const body = k.plateHtml({
  fig: "Fig 1", title: "Cadence: from a swing to a returned ball", hint: "Keys 1–4 pick a stroke · space pauses · hover a part", readout: "ready",
  keys: [
    { mark: "lit", label: "Moving now: pen, packets, bus bits" },
    { mark: "red", label: "3.3 V wire and detector threshold" },
    { mark: "green", label: "SDA" },
    { mark: "blue", label: "SCL" },
  ],
  caption: "Four swings from the 25 Oct 2026 with-ball session, replayed at quarter speed through the app's own detector, features and models. Each is the middle-confidence example among the correctly read ones. The shipped models were trained on these recordings, so the percentages here are optimistic; the held-out figures are in step 8. Time from the Wi-Fi hop is not measured.",
  body: `<div class="iso-stage" tabindex="0" aria-label="Glove anatomy figure. Keys 1 to 4 pick a stroke, space pauses.">${svg}</div>`,
}) + controls;

const slim = {
  ...DATA,
  clips: DATA.clips.map((c) => ({ label: c.label, samples: c.samples, volts: c.volts, tDetect: c.tDetect, peak: c.peak, fast: c.fast, accurate: c.accurate })),
};

const live = readFileSync(join(HERE, "live.js"), "utf8");
const consts = `const P=${JSON.stringify(P)},DATA=${JSON.stringify(slim)},POSES=${JSON.stringify(POSES)},NAMES=${JSON.stringify(NAMES)},STAGES=${JSON.stringify(STAGES)},CH=${JSON.stringify(CH)},VOTE_X=${JSON.stringify(VOTE_X)},VOTE_Y=${VOTE_Y},VOTE_H=${VOTE_H},LEAD_X=${JSON.stringify(LEAD_X)},TABLE=${JSON.stringify(TABLE)},SHIFT=${SHIFT};
const PIN_AT=${JSON.stringify(Array.from({ length: DATA.features }, (_, i) => pinAt(i)))};\n`;

// one page for both themes: follow the viewer's choice (a data-theme on <html>) or the system setting
const followTheme = `
const dark = matchMedia("(prefers-color-scheme: dark)");
const theme = () => { document.body.classList.add("iso"); document.body.dataset.theme = document.documentElement.dataset.theme || (dark.matches ? "dark" : "light"); };
theme(); dark.addEventListener("change", theme);
new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
`;
const page = k.pageHtml({ title: "Cadence anatomy", theme: "light", width: 1180, body: `<style>${css}</style>${body}`, script: kitScript() + consts + followTheme + live });
writeFileSync(join(HERE, "cadence-anatomy.html"), page);
console.log("wrote cadence-anatomy.html", Math.round(page.length / 1024), "KB");
// --artifact <file>: the same page without the document skeleton, which the artifact host adds itself
const out = process.argv[process.argv.indexOf("--artifact") + 1];
if (process.argv.includes("--artifact")) writeFileSync(out, page.replace(/^<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport"[^>]*>/, "").replace(/<\/head><body[^>]*>/, "").replace(/<\/body><\/html>$/, ""));
