// Live code for the figure. Appended after the kit and the constants written by build.mjs.
const root = document.querySelector(".iso-stage");
const svg = root.querySelector("svg");
const $ = (s) => svg.querySelector(s);
const $$ = (s) => [...svg.querySelectorAll(s)];
const readout = document.querySelector("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth01 = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const SPEED = 250; // clip milliseconds per real second: quarter speed
const END = 1400, START = -900;
const chartX = (t) => CH.x0 + ((t - CH.t0) / (CH.t1 - CH.t0)) * (CH.x1 - CH.x0);
const chartY = (e) => CH.y0 - Math.sqrt(Math.min(e, 5) / 5) * CH.span;

const el = {
  carriage: $("[data-carriage]"), fingers: $$("[data-finger]"), trace: $("[data-trace]"), win: $("[data-window]"),
  bridge: $("[data-bridge]"), pen: $("[data-pen]"), flags: $$("[data-flag]"), peak: $("[data-peak]"),
  pins: $$("[data-pin]"), floats: $$("[data-float]"), rods: $$("[data-rod]"), packets: $$("[data-packet]"),
  bits: $$("[data-bit]"), ball: $("[data-ball]"), wifi: $("[data-wifi]"),
  chips: Object.fromEntries($$("[data-chip]").map((c) => [c.dataset.chip, c])),
};
const ui = {
  clips: [...document.querySelectorAll("[data-clip]")], modes: [...document.querySelectorAll("[data-mode]")],
  play: document.querySelector("[data-play]"), scrub: document.querySelector("[data-scrub]"),
  tabs: [...document.querySelectorAll("[data-tab]")], title: document.querySelector("[data-title]"),
  text: document.querySelector("[data-text]"), live: document.querySelector("[data-live]"),
};

let clip = 0, mode = "fast", t = START, playing = !still.matches, tour = true, stage = "sense", visible = true, frame = 0, last = 0;
const pose = [0, 0, 0, 0, 0], pinH = new Array(DATA.features).fill(1.5);
const set = (node, name, value) => { if (node.getAttribute(name) !== value) node.setAttribute(name, value); };

// samples: [t, energy, curl×5, pressure, gx, gy, gz, ax, ay, az]
function sample(c, time) {
  const s = c.samples;
  if (time <= s[0][0]) return s[0];
  if (time >= s[s.length - 1][0]) return s[s.length - 1];
  let lo = 0, hi = s.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m][0] <= time) lo = m; else hi = m; }
  const a = (time - s[lo][0]) / (s[hi][0] - s[lo][0]);
  return s[lo].map((v, i) => v + a * (s[hi][i] - v));
}

const hop = (a, b, u, lift) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u + Math.sin(Math.PI * u) * lift];
const ANT = [-77, 60, 72], PHONE = [19 + SHIFT, 28, 58], RELAY = [40 + SHIFT, -84, 53];

function draw() {
  const c = DATA.clips[clip], r = c[mode], s = sample(c, t), energy = s[1];
  const post = mode === "fast" ? 160 : 320;

  // glove: cradle travel and finger curl from the recording
  const shift = -Math.min(energy, 4) * 3;
  set(el.carriage, "transform", translateAlong(P, [0, shift, 0]));
  el.fingers.forEach((g, i) => {
    const k = Math.round(clamp(s[2 + i], 0, 1) * (POSES[i].length - 1));
    if (k !== pose[i]) { pose[i] = k; g.innerHTML = POSES[i][k]; }
  });
  const gyro = Math.hypot(s[8], s[9], s[10]);
  el.chips.imu.style.opacity = String(clamp(gyro / 600, 0.08, 1));
  const phase = (((t % 40) + 40) % 40) / 40;
  el.chips.ads1.style.opacity = String(0.25 + 0.5 * (phase < 0.5));
  el.chips.ads2.style.opacity = String(0.25 + 0.5 * (phase >= 0.5));
  el.chips.esp.style.opacity = String(0.2 + 0.6 * smooth01(1 - phase * 2));
  el.bits.forEach((b, i) => {
    const u = ((((t / 120 + i / 3) % 1) + 1) % 1);
    const p = iso([LEAD_X[2 + (i % 2)], 27 + u * 34, 70 + Math.sin(Math.PI * u) * 5], P);
    b.setAttribute("cx", p[0]); b.setAttribute("cy", p[1]);
    b.style.opacity = String(t > 600 ? 0 : Math.sin(Math.PI * u));
  });

  // packets: one every 40 ms of glove time; the flight time on screen is illustrative
  const first = Math.floor(t / 40) * 40;
  el.packets.forEach((g, i) => {
    const u = (t - (first - i * 40)) / 160;
    if (u < 0 || u > 1 || t > 600) { set(g, "opacity", "0"); return; }
    const from = [ANT[0], ANT[1] + shift, ANT[2]];
    const p = u < 0.55 ? hop(from, PHONE, u / 0.55, 30) : hop(PHONE, RELAY, (u - 0.55) / 0.45, 26);
    set(g, "transform", translateAlong(P, p));
    set(g, "opacity", String(smooth01(Math.min(u, 1 - u) * 8).toFixed(2)));
  });
  el.wifi.style.opacity = String(0.35 + 0.65 * smooth01(1 - phase));

  // recorder
  const pt = Math.min(t, CH.t1);
  const points = c.samples.filter((v) => v[0] <= pt).map((v) => iso([chartX(v[0]), chartY(v[1]), CH.z], P));
  points.push(iso([chartX(pt), chartY(energy), CH.z], P));
  set(el.trace, "d", "M" + points.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L"));
  set(el.bridge, "transform", translateAlong(P, [chartX(pt) - CH.x0, 0, 0]));
  set(el.pen, "transform", translateAlong(P, [chartX(pt) - CH.x0, chartY(energy) - CH.y0, 0]));
  const found = smooth01((t - c.tDetect) / 60);
  [-480, post].forEach((edge, i) => set(el.flags[i], "transform", translateAlong(P, [chartX(edge) - CH.x0, 0, (found - 1) * 15])));
  const quad = [[chartX(-480), -62], [chartX(post), -62], [chartX(post), -14], [chartX(-480), -14]].map(([x, y]) => iso([x, y, CH.z - 0.3], P));
  set(el.win, "d", "M" + quad.map((p) => p.join(" ")).join("L") + "Z");
  el.win.style.opacity = String(0.16 * found);
  const atPeak = sample(c, 0)[1], pk = iso([chartX(0), chartY(atPeak), CH.z + 0.2], P);
  set(el.peak, "transform", `translate(${pk[0]} ${pk[1]})`);
  set(el.peak, "opacity", String(found));

  // features, then votes: both appear when the window has fully arrived
  const up = smooth01((t - r.tClass) / 90);
  el.pins.forEach((g, i) => {
    const h = Math.round((1.5 + up * r.ranks[i] * 17) * 2) / 2;
    if (h === pinH[i]) return;
    pinH[i] = h;
    g.innerHTML = solidSvg(cylinder(PIN_AT[i][0], PIN_AT[i][1], 1.9, 8, h, P, 10), { tone: "hi" });
  });
  const rise = smooth01((t - r.tClass - 60) / 140), best = r.probs.indexOf(Math.max(...r.probs));
  el.floats.forEach((g, i) => {
    const z = r.probs[i] * VOTE_H * rise;
    set(g, "transform", translateAlong(P, [0, 0, z]));
    g.toggleAttribute("data-win", rise > 0.5 && i === best);
    set(el.rods[i], "d", segment([VOTE_X[i], VOTE_Y, 11], [VOTE_X[i], VOTE_Y, 11.1 + z], P));
  });

  // rally: the ball goes out and comes back once the stroke is read
  const u = clamp((t - r.tClass - 200) / 800, 0, 1);
  const near = TABLE.y + TABLE.d - 7, far = TABLE.y + 7;
  const leg = u < 0.5 ? u * 2 : (u - 0.5) * 2;
  const by = u < 0.5 ? near + (far - near) * leg : far + (near - far) * leg;
  const bounce = leg < 0.7 ? Math.sin((leg / 0.7) * Math.PI) * 24 + (1 - leg / 0.7) * 3 : Math.sin(((leg - 0.7) / 0.3) * Math.PI * 0.5) * 9;
  set(el.ball, "transform", translateAlong(P, [TABLE.x + TABLE.w / 2 - 4, by, 29 + bounce]));

  // words
  const name = NAMES[c.label];
  const ms = Math.round(t);
  let say = `${name} · t ${ms >= 0 ? "+" : "−"}${Math.abs(ms)} ms · energy ${energy.toFixed(2)}`;
  if (t >= r.tClass + 60) say += ` · read: ${NAMES[r.label]} ${(Math.max(...r.probs) * 100).toFixed(1)}%`;
  else if (t >= c.tDetect) say += " · peak found, waiting for the window";
  if (readout.textContent !== say) readout.textContent = say;
  ui.live.textContent = liveLine(c, r, s, energy);
  if (document.activeElement !== ui.scrub) ui.scrub.value = String(ms);
}

const FINGER = ["thumb", "index", "middle", "ring", "little"];
function liveLine(c, r, s, energy) {
  const volts = (ch) => (c.volts[ch] === undefined ? "—" : c.volts[ch].toFixed(3) + " V");
  const ready = t >= r.tClass;
  switch (stage) {
    case "sense": return "Curl now: " + FINGER.map((f, i) => `${f} ${Math.round(s[2 + i] * 100)}%`).join(" · ") + ` · palm ${Math.round(s[7])}%`;
    case "hand": return `At the peak: thumb ${volts(3)} · index ${volts(2)} · middle ${volts(0)} · ring ${volts(4)} · little ${volts(1)} · palm ${volts(5)}`;
    case "wire": return `Over these four wires every second: 200 motion samples and about ${DATA.adcHz.reduce((a, b) => a + b, 0)} converter readings.`;
    case "wrist": return `Gyro (°/s) ${s[8].toFixed(0)}, ${s[9].toFixed(0)}, ${s[10].toFixed(0)} · acceleration without gravity (g) ${s[11].toFixed(2)}, ${s[12].toFixed(2)}, ${s[13].toFixed(2)}`;
    case "air": return "Record sizes: motion 85 bytes × 200/s, converter reading 12 bytes.";
    case "detect": return `Energy ${energy.toFixed(2)} · this swing's peak ${c.peak.toFixed(2)} · reported ${Math.round(c.tDetect)} ms after the peak`;
    case "feat": return ready ? `Window closed at +${Math.round(r.tClass)} ms: 93 pins set.` : "Waiting for the window to fill.";
    case "vote": return ready ? DATA.classes.map((n, i) => `${NAMES[n]} ${(r.probs[i] * 100).toFixed(1)}%`).join(" · ") : "No answer yet.";
    case "game": return ready ? `Returns the ball as a ${NAMES[r.label].toLowerCase()}, intensity from peak energy ${c.peak.toFixed(2)}.` : "The ball waits at the paddle until the stroke is read.";
  }
  return "";
}

function pickStage(id, byUser = true) {
  stage = id;
  const [, name, words] = STAGES.find((x) => x[0] === id);
  ui.title.textContent = name;
  ui.text.textContent = words;
  ui.tabs.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === id)));
  if (byUser) { svg.setAttribute("data-focus", id); frameStage(id); }
  draw();
}
// On a narrow screen the whole bench is small, so the picked part fills the card.
const WHOLE = svg.getAttribute("viewBox");
function frameStage(id) {
  svg.setAttribute("viewBox", WHOLE);
  if (!matchMedia("(max-width: 620px)").matches) return;
  const toBox = svg.getScreenCTM().inverse();
  const rects = $$('[data-stage="' + id + '"]').map((g) => g.getBoundingClientRect()).filter((r) => r.width);
  const a = new DOMPoint(Math.min(...rects.map((r) => r.left)), Math.min(...rects.map((r) => r.top))).matrixTransform(toBox);
  const b = new DOMPoint(Math.max(...rects.map((r) => r.right)), Math.max(...rects.map((r) => r.bottom))).matrixTransform(toBox);
  const [, , W, H] = WHOLE.split(" ").map(Number);
  const w = Math.max((b.x - a.x) * 1.2, (b.y - a.y) * 1.2 * (W / H), W / 5), h = w * (H / W);
  svg.setAttribute("viewBox", [(a.x + b.x - w) / 2, (a.y + b.y - h) / 2, w, h].join(" "));
}
function pickClip(i, byUser) {
  clip = i; t = still.matches ? END : START;
  if (byUser) tour = false;
  ui.clips.forEach((b, n) => b.setAttribute("aria-pressed", String(n === i)));
  draw(); run();
}
function setPlaying(on) {
  playing = on;
  ui.play.textContent = on ? "Pause" : "Play";
  ui.play.setAttribute("aria-pressed", String(!on));
  if (on && t >= END) t = START;
  run();
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 0;
  last = now;
  t += dt * SPEED;
  if (t >= END + 200) {
    if (tour) { pickClipQuiet((clip + 1) % DATA.clips.length); }
    t = START;
  }
  draw();
  frame = playing && visible ? requestAnimationFrame(tick) : 0;
}
function pickClipQuiet(i) { clip = i; ui.clips.forEach((b, n) => b.setAttribute("aria-pressed", String(n === i))); }
function run() { if (!frame && playing && visible) { last = 0; frame = requestAnimationFrame(tick); } }

ui.clips.forEach((b) => b.addEventListener("click", () => pickClip(Number(b.dataset.clip), true)));
ui.modes.forEach((b) => b.addEventListener("click", () => {
  mode = b.dataset.mode;
  ui.modes.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  draw();
}));
ui.play.addEventListener("click", () => setPlaying(!playing));
ui.scrub.addEventListener("input", () => { t = Number(ui.scrub.value); tour = false; setPlaying(false); draw(); });
ui.tabs.forEach((b) => { b.addEventListener("click", () => pickStage(b.dataset.tab)); });
svg.addEventListener("pointerover", (e) => {
  const g = e.target.closest("[data-stage]");
  if (g && g.dataset.stage !== "body" && g.dataset.stage !== stage) pickStage(g.dataset.stage);
});
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const n = "1234".indexOf(e.key);
  if (n >= 0) pickClip(n, true);
  else if (e.key === " " && !e.target.closest("button,input")) { e.preventDefault(); setPlaying(!playing); }
});
root.addEventListener("click", () => svg.setAttribute("viewBox", WHOLE)); // tap the drawing to see the whole bench again
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }).observe(root);

if (still.matches) { t = END; setPlaying(false); }
pickStage("sense", false);
run();
