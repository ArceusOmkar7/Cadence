// Replays recorded sessions through the app's own detector, features and XGBoost models, and writes data.json.
// Run: node --experimental-transform-types --import ./ts-hook.mjs data.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { EventDetector } from "../../recorder/src/detector.ts";
import { LiveClassifier } from "../../recorder/src/ml/liveClassifier.ts";
import { featsLive, CH, PK } from "../../recorder/src/ml/featuresLive.ts";
import { rollPitch } from "../../recorder/src/protocol.ts";

const ROOT = new URL("../../", import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, ROOT), "utf8"));
const csv = (p) => {
  const [head, ...rows] = readFileSync(new URL(p, ROOT), "utf8").trim().split(/\r?\n/);
  const h = head.split(",");
  return rows.map((r) => Object.fromEntries(r.split(",").map((v, i) => [h[i], v])));
};
const SESSION = "dataset/20261025-172341/";
const cfg = json("recorder/config/detector.json");
const models = { fast: json("recorder/public/models/stroke_live160.json"), accurate: json("recorder/public/models/stroke_live320.json") };
const derived = csv(SESSION + "derived.csv");
const analog = csv(SESSION + "analog.csv");
const events = csv(SESSION + "events.csv");
const sets = new Map();
for (const r of derived) { if (!sets.has(r.set_id)) sets.set(r.set_id, []); sets.get(r.set_id).push(r); }

const rec = (r) => ({ tUs: +r.t_us, q: [+r.qw, +r.qx, +r.qy, +r.qz], accH: [+r.acc_x_g, +r.acc_y_g, +r.acc_z_g], gyroH: [+r.gyro_x_dps, +r.gyro_y_dps, +r.gyro_z_dps] });

function replay(rows, mode) {
  const out = [];
  const c = new LiveClassifier(models, cfg);
  c.mode = mode; c.onResult = (r) => out.push(r);
  for (const r of rows) c.push(rec(r), +r.boot_id, 0);
  return out;
}

const found = [];
for (const [setId, rows] of sets) {
  const fast = replay(rows, "fast"), acc = replay(rows, "accurate");
  const labelled = events.filter((e) => e.set_id === setId && e.status !== "deleted");
  for (const f of fast) {
    const e = labelled.find((x) => Math.abs(+x.t_peak_us - f.tPeakUs) < 30000);
    const a = acc.find((x) => x.tPeakUs === f.tPeakUs);
    if (!e || !a || f.status !== "ok" || a.status !== "ok") continue;
    found.push({ setId, label: e.label, fast: f, accurate: a, rows });
  }
}

// feature vectors of every recorded event, to place each clip's value among them (pin heights)
function features(rows, tPeakUs, postMs) {
  const n = PK + 1 + Math.trunc((postMs * 200) / 1000), t0 = tPeakUs - PK * 5000;
  const t = rows.map((r) => +r.t_us), w = new Float64Array(n * CH);
  let j = 0;
  while (j < t.length - 2 && t[j + 1] <= t0) j++;
  const vals = (r) => { const [roll, pitch] = rollPitch([+r.qw, +r.qx, +r.qy, +r.qz]); return [+r.gyro_x_dps, +r.gyro_y_dps, +r.gyro_z_dps, +r.acc_x_g, +r.acc_y_g, +r.acc_z_g, roll * 180 / Math.PI, pitch * 180 / Math.PI]; };
  for (let k = 0; k < n; k++) {
    const tk = t0 + k * 5000;
    while (j < t.length - 2 && t[j + 1] <= tk) j++;
    const a = (tk - t[j]) / (t[j + 1] - t[j]), v0 = vals(rows[j]), v1 = vals(rows[j + 1]);
    for (let c = 0; c < CH; c++) w[k * CH + c] = v0[c] + a * (v1[c] - v0[c]);
  }
  return featsLive(w, n, postMs);
}
const all = {};
for (const mode of ["fast", "accurate"]) all[mode] = found.map((x) => features(x.rows, x[mode].tPeakUs, models[mode].post_ms));
const ranks = (mode, i) => models[mode].features.map((name) => {
  const v = all[mode][i][name];
  return Math.round(100 * all[mode].filter((o) => o[name] < v).length / (all[mode].length - 1)) / 100;
});

const CLASSES = ["forehand_drive", "backhand_drive", "smash", "push"];
const clips = CLASSES.map((cls) => {
  // not the best-looking example: the MEDIAN confidence among the correctly read ones
  const ok = found.filter((x) => x.label === cls && x.fast.label === cls && x.accurate.label === cls)
    .sort((a, b) => a.fast.confidence - b.fast.confidence);
  const pick = ok[Math.floor(ok.length / 2)];
  const i = found.indexOf(pick), peak = pick.fast.tPeakUs;
  const det = new EventDetector(cfg);
  const samples = [];
  for (const r of pick.rows) {
    det.push(+r.t_us, rec(r).gyroH, rec(r).accH);
    const t = (+r.t_us - peak) / 1000;
    if (t >= -900 && t <= 600) samples.push([t, det.energy, +r.curl_thumb, +r.curl_index, +r.curl_middle, +r.curl_ring, +r.curl_little, +r.pressure_pct, +r.gyro_x_dps, +r.gyro_y_dps, +r.gyro_z_dps, +r.acc_x_g, +r.acc_y_g, +r.acc_z_g]);
  }
  const volts = analog.filter((a) => a.set_id === pick.setId && Math.abs(+a.t_us - peak) < 6000)
    .reduce((m, a) => ((m[a.channel] = +a.raw * (a.channel === "5" ? 125e-6 : 31.25e-6)), m), {});
  const every = (k) => samples.filter((_, n) => n % k === 0).map((s) => s.map((v) => Math.round(v * 1000) / 1000));
  const result = (mode) => ({
    probs: pick[mode].probs.map((p) => Math.round(p * 1000) / 1000), label: pick[mode].label,
    tClass: (pick[mode].tClassUs - peak) / 1000, ranks: ranks(mode, i),
  });
  return {
    label: cls, set: pick.setId, samples: every(2), volts,
    tDetect: (pick.fast.tDetectUs - peak) / 1000, peak: pick.fast.peakEnergy,
    fast: result("fast"), accurate: result("accurate"), matched: ok.length,
  };
});

// per-channel ADC rate while streaming, from the longest gap-free view of the first stroke set
const set0 = analog.filter((a) => a.set_id === clips[0].set);
const span = (+set0.at(-1).t_us - +set0[0].t_us) / 1e6;
const adcHz = [0, 1, 2, 3, 4, 5].map((c) => Math.round(set0.filter((a) => +a.channel === c).length / span));

const data = {
  classes: models.fast.classes, features: models.fast.features.length,
  trees: models.fast.seeds.reduce((s, x) => s + x.trees.length, 0), seeds: models.fast.seeds.length,
  threshold: cfg.highThreshold, cfg, channels: json(SESSION + "meta.json").adc.channels, adcHz,
  evidence: { fast: models.fast.evidence, accurate: models.accurate.evidence }, events: found.length, clips,
};
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify(data));
console.log(JSON.stringify({ ...data, clips: clips.map((c) => ({ ...c, samples: c.samples.length, fast: { ...c.fast, ranks: c.fast.ranks.length }, accurate: { ...c.accurate, ranks: c.accurate.ranks.length } })) }, null, 1));
