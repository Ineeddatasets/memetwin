// Generates the ad soundtrack (music + sound effects) from scratch: every sound is synthesized here,
// so the track is original and free to use in ads. Timings match the scenes in src/Ad.jsx (30 fps).
//   node scripts/make-audio.mjs  ->  public/audio/memetwin-soundtrack.wav (48 kHz, 16-bit stereo)
import { mkdirSync, writeFileSync } from 'node:fs';

const SR = 48000;
const DUR = 806 / 30; // TOTAL frames / fps
const N = Math.ceil(DUR * SR);
const f = (frame) => frame / 30; // video frame -> seconds

// 90 BPM: every scene cut in the ad lands on an eighth note of this grid.
const Q = 60 / 90;          // quarter note
const S16 = Q / 4;          // sixteenth
const BAR = 4 * Q;
const DROP = f(80);         // headline, after the countdown flash

// ---------- helpers ----------
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const noise = () => rnd() * 2 - 1;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const len = (s) => Math.max(1, Math.round(s * SR));

class BQ {
  constructor(type, freq, q = 0.707) { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.type = type; this.set(freq, q); }
  set(freq, q = this.q) {
    this.q = q;
    const w = 2 * Math.PI * Math.min(Math.max(freq, 10), SR * 0.45) / SR, c = Math.cos(w), s = Math.sin(w), a = s / (2 * q);
    let b0, b1, b2;
    if (this.type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
    else if (this.type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
    else { b0 = a; b1 = 0; b2 = -a; }
    const a0 = 1 + a;
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = -2 * c / a0; this.a2 = (1 - a) / a0;
    return this;
  }
  p(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

const bus = () => ({ L: new Float32Array(N), R: new Float32Array(N) });
const drums = bus(), music = bus(), sfx = bus(), send = bus();

// Mix a mono signal in at time t (seconds). pan -1..1, rev = reverb send amount.
function place(sig, t, { gain = 1, pan = 0, rev = 0, to = sfx } = {}) {
  const start = Math.round(t * SR);
  const gl = gain * Math.cos((pan + 1) * Math.PI / 4), gr = gain * Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < sig.length; i++) {
    const k = start + i;
    if (k < 0 || k >= N) continue;
    to.L[k] += sig[i] * gl; to.R[k] += sig[i] * gr;
    if (rev) { send.L[k] += sig[i] * gl * rev; send.R[k] += sig[i] * gr * rev; }
  }
}
function placeSt(l, r, t, { gain = 1, rev = 0, to = music } = {}) {
  const start = Math.round(t * SR);
  for (let i = 0; i < l.length; i++) {
    const k = start + i;
    if (k < 0 || k >= N) continue;
    to.L[k] += l[i] * gain; to.R[k] += r[i] * gain;
    if (rev) { send.L[k] += l[i] * gain * rev; send.R[k] += r[i] * gain * rev; }
  }
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) * d));

// ---------- drums ----------
function kick(punch = 1) {
  const n = len(0.45), o = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += 2 * Math.PI * (44 + 120 * punch * Math.exp(-t * 32)) / SR;
    o[i] = Math.sin(ph) * Math.exp(-t * 7) + (t < 0.004 ? noise() * 0.4 * (1 - t / 0.004) : 0);
  }
  return o;
}
function clap() {
  const n = len(0.32), o = new Float32Array(n), bp = new BQ('bp', 1400, 0.9), hp = new BQ('hp', 600);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let e = Math.exp(-t * 16) * 0.8;
    for (const b of [0, 0.011, 0.022]) if (t >= b) e += Math.exp(-(t - b) * 220) * 0.6;
    o[i] = hp.p(bp.p(noise())) * e * 2.2;
  }
  return o;
}
function hat(open = false) {
  const n = len(open ? 0.32 : 0.06), o = new Float32Array(n), hp = new BQ('hp', 7500, 0.8);
  for (let i = 0; i < n; i++) o[i] = hp.p(noise()) * Math.exp(-(i / SR) * (open ? 11 : 70));
  return o;
}
function crash(dur = 2.2) {
  const n = len(dur), o = new Float32Array(n), hp = new BQ('hp', 4200, 0.6), bp = new BQ('bp', 6500, 0.5);
  for (let i = 0; i < n; i++) { const x = noise(); o[i] = (hp.p(x) * 0.7 + bp.p(x) * 0.5) * Math.exp(-(i / SR) * 2.4); }
  return o;
}
function snare() {
  const n = len(0.2), o = new Float32Array(n), bp = new BQ('bp', 2200, 0.7);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    o[i] = bp.p(noise()) * Math.exp(-t * 22) * 1.4 + Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t * 30) * 0.5;
  }
  return o;
}

// ---------- tonal instruments ----------
function saw(ph) { return 2 * (ph - Math.floor(ph + 0.5)); }
function bassNote(freq, dur) {
  const n = len(dur + 0.03), o = new Float32Array(n), lp = new BQ('lp', 800, 1.1);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    p1 += freq / SR; p2 += freq / 2 / SR;
    if (i % 32 === 0) lp.set(260 + 1500 * Math.exp(-t * 12));
    const rel = t > dur ? Math.max(0, 1 - (t - dur) / 0.03) : 1;
    o[i] = (lp.p(saw(p1)) * 0.8 + Math.sin(2 * Math.PI * p2) * 0.55) * Math.min(1, t / 0.004) * rel;
  }
  return o;
}
function pluck(freq, bright = 1) {
  const n = len(0.45), o = new Float32Array(n), lp = new BQ('lp', 4000, 1.4);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    p1 += freq * 1.0035 / SR; p2 += freq * 0.9965 / SR;
    if (i % 32 === 0) lp.set(500 + 5200 * bright * Math.exp(-t * 20));
    o[i] = lp.p(saw(p1) + saw(p2)) * 0.5 * env(t, 0.002, 8);
  }
  return o;
}
// Warm stereo pad: detuned saws per note, slow attack.
function pad(notes, dur, cutoff = 1500) {
  const n = len(dur + 0.5), l = new Float32Array(n), r = new Float32Array(n);
  const lpL = new BQ('lp', cutoff, 0.8), lpR = new BQ('lp', cutoff, 0.8);
  const ph = notes.map(() => [rnd(), rnd(), rnd()]);
  const det = [0.994, 1, 1.006];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let sl = 0, sr = 0;
    notes.forEach((m, k) => {
      const fr = mtof(m);
      for (let v = 0; v < 3; v++) {
        ph[k][v] += fr * det[v] / SR;
        const s = saw(ph[k][v]);
        if (v === 0) sl += s; else if (v === 2) sr += s; else { sl += s * 0.5; sr += s * 0.5; }
      }
    });
    if (i % 64 === 0) { const c = cutoff * (1 + 0.15 * Math.sin(t * 1.3)); lpL.set(c); lpR.set(c); }
    const a = Math.min(1, t / 0.35) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.5) : 1);
    l[i] = lpL.p(sl) * a * 0.12; r[i] = lpR.p(sr) * a * 0.12;
  }
  return [l, r];
}
// "Vocal chop" lead: a saw through vowel formants, with a little scoop into each note.
function chop(freq, dur) {
  const n = len(dur + 0.06), o = new Float32Array(n);
  const f1 = new BQ('bp', 750, 5), f2 = new BQ('bp', 1200, 6), f3 = new BQ('bp', 2700, 8);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const fr = freq * (1 - 0.06 * Math.exp(-t * 40)) * (1 + 0.006 * Math.sin(2 * Math.PI * 5.5 * t) * Math.min(1, t * 4));
    ph += fr / SR;
    const s = saw(ph);
    const a = Math.min(1, t / 0.008) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.06) : 1) * (0.75 + 0.25 * Math.exp(-t * 6));
    o[i] = (f1.p(s) * 1.0 + f2.p(s) * 0.7 + f3.p(s) * 0.35) * a * 2.4;
  }
  return o;
}
function stab(notes, dur = 0.5, cutoff = 2600) {
  const n = len(dur), o = new Float32Array(n), lp = new BQ('lp', cutoff, 1);
  const ph = notes.map(() => [rnd(), rnd()]);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let s = 0;
    notes.forEach((m, k) => { const fr = mtof(m); ph[k][0] += fr * 1.004 / SR; ph[k][1] += fr * 0.996 / SR; s += saw(ph[k][0]) + saw(ph[k][1]); });
    if (i % 32 === 0) lp.set(cutoff * (0.35 + 0.65 * Math.exp(-t * 6)));
    o[i] = lp.p(s) * 0.16 * env(t, 0.004, 3.2);
  }
  return o;
}

// ---------- sound effects ----------
function beep(freq, dur = 0.13) {
  const n = len(dur), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR; o[i] = (Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(4 * Math.PI * freq * t)) * Math.min(1, t / 0.002) * Math.exp(-t * 18); }
  return o;
}
function shutter() {
  const n = len(0.22), o = new Float32Array(n), hp1 = new BQ('hp', 2200), hp2 = new BQ('hp', 1400), bp = new BQ('bp', 3400, 3);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += (60 + 90 * Math.exp(-t * 40)) / SR;
    let x = Math.sin(2 * Math.PI * ph) * Math.exp(-t * 35) * 0.5;
    if (t < 0.018) x += hp1.p(noise()) * Math.exp(-t * 260) * 1.1;
    if (t >= 0.065 && t < 0.11) { const u = t - 0.065; x += (hp2.p(noise()) * 1.3 + bp.p(noise()) * 0.8) * Math.exp(-u * 150); }
    o[i] = x;
  }
  return o;
}
function riser(dur, lo = 250, hi = 7000) {
  const n = len(dur), o = new Float32Array(n), bp = new BQ('bp', lo, 2.2);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, u = t / dur;
    const fr = lo * Math.pow(hi / lo, u);
    if (i % 32 === 0) bp.set(fr);
    ph += (180 * Math.pow(9, u)) / SR;
    o[i] = (bp.p(noise()) * 1.6 + Math.sin(2 * Math.PI * ph) * 0.12) * u * u;
  }
  return o;
}
function reverse(sig, dur) { const n = Math.min(sig.length, len(dur)); const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = sig[n - 1 - i]; return o; }
function whoosh(dur = 0.45, lo = 350, hi = 2600) {
  const n = len(dur), o = new Float32Array(n), bp = new BQ('bp', lo, 1.3);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if (i % 32 === 0) bp.set(lo + (hi - lo) * Math.sin(Math.PI * Math.min(1, u * 1.2)));
    o[i] = bp.p(noise()) * Math.pow(Math.sin(Math.PI * u), 2) * 1.8;
  }
  return o;
}
function pop(freq = 900) {
  const n = len(0.09), o = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; ph += (freq * Math.exp(-t * 30) + 220) / SR; o[i] = Math.sin(2 * Math.PI * ph) * Math.min(1, t / 0.001) * Math.exp(-t * 40); }
  return o;
}
function tick(freq = 2600) {
  const n = len(0.04), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR; o[i] = (Math.sin(2 * Math.PI * freq * t) * 0.8 + noise() * 0.2) * Math.exp(-t * 110); }
  return o;
}
function printer(dur) {
  const n = len(dur), o = new Float32Array(n), bp = new BQ('bp', 1500, 1.4), lp = new BQ('lp', 420), hp = new BQ('hp', 3000);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += 96 / SR;
    const fade = Math.min(1, t / 0.08, (dur - t) / 0.1);
    const step = (t * 15) % 1; // stepper motor clicks
    o[i] = (lp.p(saw(ph)) * 0.35 + bp.p(noise()) * (0.45 + 0.3 * Math.sin(2 * Math.PI * 29 * t)) + hp.p(noise()) * Math.exp(-step * 40) * 0.5) * fade;
  }
  return o;
}
function thud() {
  const n = len(0.35), o = new Float32Array(n), lp = new BQ('lp', 900), bp = new BQ('bp', 420, 2);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += (40 + 70 * Math.exp(-t * 28)) / SR;
    o[i] = Math.sin(2 * Math.PI * ph) * Math.exp(-t * 11) + lp.p(noise()) * Math.exp(-t * 45) * 0.6 + bp.p(noise()) * Math.exp(-t * 30) * 0.8;
  }
  return o;
}
function subDrop(dur = 0.9) {
  const n = len(dur), o = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; ph += (30 + 60 * Math.exp(-t * 3)) / SR; o[i] = Math.sin(2 * Math.PI * ph) * Math.exp(-t * 3.5); }
  return o;
}
function rewind(dur = 0.5) {
  const n = len(dur), o = new Float32Array(n), bp = new BQ('bp', 2000, 3);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, u = t / dur;
    const fr = 1400 * Math.pow(0.18, u) * (1 + 0.25 * Math.sin(2 * Math.PI * 22 * t));
    ph += fr / SR;
    if (i % 32 === 0) bp.set(fr * 2);
    o[i] = (saw(ph) * 0.35 + bp.p(noise()) * 0.9) * Math.sin(Math.PI * u);
  }
  return o;
}
function sparkle(count = 9, spacing = 0.035) {
  const scale = [84, 86, 88, 91, 93, 96, 98, 100, 103];
  const n = len(count * spacing + 0.7), o = new Float32Array(n);
  for (let k = 0; k < count; k++) {
    const fr = mtof(scale[(k * 4) % scale.length]), start = len(k * spacing);
    for (let i = 0; i < len(0.6) && start + i < n; i++) { const t = i / SR; o[start + i] += Math.sin(2 * Math.PI * fr * t) * Math.exp(-t * 7) * 0.35 * (1 - k / (count * 1.4)); }
  }
  return o;
}

// ---------- arrangement ----------
// I - V - vi - IV in C, one chord per bar.
const CHORDS = [
  { root: 36, pad: [60, 64, 67, 71], arp: [60, 64, 67, 72, 76] },
  { root: 43, pad: [59, 62, 67, 74], arp: [59, 62, 67, 71, 74] },
  { root: 45, pad: [60, 64, 69, 72], arp: [57, 60, 64, 69, 72] },
  { root: 41, pad: [60, 64, 65, 69], arp: [57, 60, 65, 69, 72] },
];
const CUT = { pairs: f(180), camera: f(330), print: f(460), montage: f(590), end: f(706) };
const LOGO = f(706 + 4);          // end-card logo lands
const FINAL = DROP + 8 * BAR + 3 * Q; // last chord, on beat 4 of bar 9
const breakdown = (t) => t >= CUT.camera && t < CUT.print;

// Intro: low pad under the 3-2-1 countdown.
{ const [l, r] = pad([48, 55, 60, 64], DROP - 0.1, 600); placeSt(l, r, 0, { gain: 0.8, rev: 0.3 }); }

const KICKS = [0, 7, 10];
const BASS = [[0, 0], [3, 12], [6, 0], [8, 0], [11, 12], [14, 7]]; // [step, semitones above root]
const HOOK = [
  [[0, 72, 2], [3, 74, 1], [4, 76, 3], [8, 79, 2], [11, 76, 1], [12, 74, 4]],
  [[0, 72, 2], [3, 71, 1], [4, 72, 2], [6, 74, 2], [8, 76, 5], [14, 74, 2]],
];
const kickTimes = [];

for (let b = 0; DROP + b * BAR < FINAL; b++) {
  const t0 = DROP + b * BAR;
  const ch = CHORDS[b % 4];
  const bd = breakdown(t0) || breakdown(t0 + BAR - 0.01);
  const montage = t0 + BAR > CUT.montage && t0 < CUT.end;

  // pad (held for the bar; darker in the breakdown)
  { const [l, r] = pad(ch.pad, BAR, bd ? 700 : 1700); placeSt(l, r, t0, { gain: 1, rev: 0.35 }); }

  for (let s = 0; s < 16; s++) {
    const t = t0 + s * S16;
    if (t >= FINAL) break;
    const inBd = breakdown(t);
    // drums
    if (!inBd) {
      if (KICKS.includes(s)) { place(kick(), t, { gain: 0.95, to: drums }); kickTimes.push(t); }
      if (s === 4 || s === 12) place(clap(), t, { gain: 0.5, pan: 0.05, rev: 0.25, to: drums });
      const open = montage && s % 4 === 2;
      place(hat(open), t, { gain: open ? 0.16 : (s % 2 ? 0.07 : 0.12), pan: 0.3, to: drums });
    } else if (s === 0 || s === 8) {
      place(kick(0.6), t, { gain: 0.45, to: drums }); kickTimes.push(t); // heartbeat
    }
    // bass
    const bn = BASS.find(([st]) => st === s);
    if (bn && !inBd) place(bassNote(mtof(ch.root + bn[1]), S16 * 1.6), t, { gain: 0.42, to: music });
    // arpeggio
    const idx = [0, 1, 2, 3, 4, 3, 2, 1][s % 8];
    place(pluck(mtof(ch.arp[idx] + (montage && s % 2 ? 12 : 0)), inBd ? 0.25 : 1), t, { gain: inBd ? 0.1 : 0.085, pan: s % 2 ? 0.45 : -0.45, rev: 0.25, to: music });
  }

  // vocal-chop hook: pairs scene, second half of the print scene, montage
  const hookOn = (t0 >= CUT.pairs - 0.01 && t0 < CUT.camera) || (t0 >= CUT.print + BAR * 0.5 && t0 < CUT.end);
  if (hookOn && !bd) {
    for (const [s, m, d] of HOOK[b % 2]) {
      const t = t0 + s * S16;
      if (t < FINAL) place(chop(mtof(m), d * S16 * 0.95), t, { gain: 0.2, pan: -0.1, rev: 0.3, to: music });
    }
  }
}

// Snare roll building out of the breakdown into the print scene.
for (let k = 0; k < 16; k++) {
  const t = CUT.print - 2 * Q + k * (2 * Q / 16);
  place(snare(), t, { gain: 0.12 + 0.3 * (k / 16), pan: 0.1, rev: 0.2, to: drums });
}

// Final chord + tail.
place(stab([48, 55, 60, 64, 67, 74], 1.4, 3200), FINAL, { gain: 1.2, rev: 0.5, to: music });
place(kick(), FINAL, { gain: 1, to: drums }); kickTimes.push(FINAL);
place(crash(1.6), FINAL, { gain: 0.25, rev: 0.3, to: drums });
place(bassNote(mtof(36), 0.9), FINAL, { gain: 0.45, to: music });

// ---------- sound effects, synced to the picture ----------
// 1. Countdown 3-2-1, riser, shutter flash, swell into the drop.
[0, 20, 40].forEach((fr, k) => place(beep(k === 2 ? 1568 : 1046), f(fr) + 0.02, { gain: 0.35, rev: 0.2 }));
place(riser(f(60) - f(28), 220, 6000), f(28), { gain: 0.28, rev: 0.3 });
place(shutter(), f(60), { gain: 0.9, rev: 0.25 });
place(subDrop(1.0), f(60), { gain: 0.35 });
place(reverse(crash(1.2), DROP - f(60)), f(60), { gain: 0.35 });
place(crash(), DROP, { gain: 0.3, rev: 0.3, to: drums });

// 2. Headline words pop in, then the "meme twin." pill.
[4, 9, 14, 28, 34].forEach((d, k) => place(pop(700 + k * 90), f(80 + d) + 0.03, { gain: 0.32, pan: -0.2 + k * 0.1 }));
place(pop(520), f(80 + 46) + 0.02, { gain: 0.5 });
place(sparkle(5, 0.03), f(80 + 50), { gain: 0.35, rev: 0.5, pan: 0.2 });

// 3. Pose + meme pairs: whoosh on the title, tick per row, pop on each "=".
place(whoosh(0.4), CUT.pairs - 0.1, { gain: 0.35 });
[0, 1, 2, 3].forEach((i) => {
  place(tick(2400 + i * 200), f(180 + 10 + i * 16) + 0.04, { gain: 0.3, pan: -0.3 });
  place(pop(1100), f(180 + 20 + i * 16) + 0.05, { gain: 0.25, pan: 0.3 });
});

// 4. Phone camera: phone slides up, 3-2-1 beeps, shutter, photo flies to the tray.
place(whoosh(0.5, 250, 1800), CUT.camera - 0.05, { gain: 0.4 });
[40, 60, 80].forEach((fr, k) => place(beep(k === 2 ? 1568 : 1046, 0.1), f(330 + fr) + 0.02, { gain: 0.28, rev: 0.15 }));
place(riser(f(100) - f(70), 400, 5000), f(330 + 70), { gain: 0.16 });
place(shutter(), f(330 + 100), { gain: 0.85, rev: 0.25 });
place(whoosh(0.4, 600, 3200), f(330 + 106), { gain: 0.3, pan: -0.3 });
place(tick(1800), f(330 + 120), { gain: 0.35, pan: -0.3 });
place(pop(600), f(330 + 121), { gain: 0.3, pan: -0.3 });

// 5. Strip prints, then fans into three themes.
place(printer(f(70) - f(8)), f(460 + 8), { gain: 0.32 });
place(tick(1500), f(460 + 70), { gain: 0.3 });
place(whoosh(0.55, 300, 3000), f(460 + 74), { gain: 0.5 });
place(sparkle(7), f(460 + 80), { gain: 0.28, rev: 0.5, pan: -0.2 });

// 6. Montage: a hit on every card.
place(thud(), f(590 + 2), { gain: 0.7 });                                  // Meme of the Day stamp
place(stab([36, 43, 48], 0.6, 1200), f(619), { gain: 0.9, rev: 0.3 });    // Battle mode
place(subDrop(0.7), f(619), { gain: 0.4 });
place(crash(1.0), f(619), { gain: 0.18, to: drums });
place(rewind(0.45), f(648), { gain: 0.35 });                              // Boomerang GIFs
place(sparkle(9, 0.028), f(677), { gain: 0.35, rev: 0.5, pan: 0.2 });     // Party mode

// 7. End card: whoosh in, big hit as the logo lands, shimmer.
place(reverse(crash(0.8), 0.5), LOGO - 0.5, { gain: 0.3 });
place(kick(), LOGO, { gain: 0.9, to: drums }); kickTimes.push(LOGO);
place(stab([48, 55, 60, 64, 67], 0.9, 3500), LOGO, { gain: 1, rev: 0.4, to: music });
place(crash(2.0), LOGO, { gain: 0.3, rev: 0.3, to: drums });
place(subDrop(0.9), LOGO, { gain: 0.4 });
place(sparkle(9), LOGO + 0.1, { gain: 0.3, rev: 0.6, pan: -0.2 });
place(pop(800), f(706 + 32), { gain: 0.3 }); // "Free in your browser" pill

// ---------- mix ----------
// Sidechain: duck the music a little on every kick (the "pumping" pop sound).
kickTimes.sort((a, b) => a - b);
let ki = 0;
const breakdownLp = [new BQ('lp', 20000), new BQ('lp', 20000)];
for (let i = 0; i < N; i++) {
  const t = i / SR;
  while (ki + 1 < kickTimes.length && kickTimes[ki + 1] <= t) ki++;
  const dt = t - kickTimes[ki];
  const duck = dt >= 0 && dt < 0.4 ? 1 - 0.38 * Math.exp(-dt * 11) : 1;
  // Breakdown: music filtered down in the camera scene, opening up again into the print scene.
  if (i % 64 === 0) {
    let c = 20000;
    if (t >= CUT.camera && t < CUT.print) c = 900 * Math.pow(18, Math.max(0, (t - (CUT.print - 1.4)) / 1.4));
    breakdownLp[0].set(c); breakdownLp[1].set(c);
  }
  music.L[i] = breakdownLp[0].p(music.L[i]) * duck;
  music.R[i] = breakdownLp[1].p(music.R[i]) * duck;
}

// Small Schroeder reverb on the send bus.
function reverb(x, offset) {
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ buf: new Float32Array(Math.round((d + offset) * 1.09)), i: 0, lp: 0 }));
  const aps = [556, 441, 225].map((d) => ({ buf: new Float32Array(Math.round((d + offset) * 1.09)), i: 0 }));
  const out = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    let s = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.lp = y * 0.6 + c.lp * 0.4;
      c.buf[c.i] = x[n] + c.lp * 0.82;
      c.i = (c.i + 1) % c.buf.length;
      s += y;
    }
    s *= 0.25;
    for (const a of aps) {
      const y = a.buf[a.i];
      const v = s + y * 0.5;
      a.buf[a.i] = v;
      a.i = (a.i + 1) % a.buf.length;
      s = y - v * 0.5;
    }
    out[n] = s;
  }
  return out;
}
const revL = reverb(send.L, 0), revR = reverb(send.R, 23);

const outL = new Float32Array(N), outR = new Float32Array(N);
const hpL = new BQ('hp', 28), hpR = new BQ('hp', 28);
for (let i = 0; i < N; i++) {
  outL[i] = hpL.p(drums.L[i] * 0.9 + music.L[i] + sfx.L[i] + revL[i] * 0.55);
  outR[i] = hpR.p(drums.R[i] * 0.9 + music.R[i] + sfx.R[i] + revR[i] * 0.55);
}

// Glue: gentle soft clip, then normalize to -1 dBFS peak.
let peak = 0;
for (let i = 0; i < N; i++) for (const o of [outL, outR]) peak = Math.max(peak, Math.abs(o[i]));
const drive = 1.6, pre = 1 / peak;
peak = 0;
for (let i = 0; i < N; i++) {
  for (const o of [outL, outR]) { o[i] = Math.tanh(o[i] * pre * drive) / Math.tanh(drive); peak = Math.max(peak, Math.abs(o[i])); }
}
const target = Math.pow(10, -1 / 20) / peak;
let sum = 0;
for (let i = 0; i < N; i++) {
  const fade = Math.min(1, (N - i) / (0.03 * SR));
  outL[i] *= target * fade; outR[i] *= target * fade;
  sum += outL[i] * outL[i] + outR[i] * outR[i];
}

// ---------- write WAV ----------
const data = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, outL[i])) * 32767), i * 4);
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, outR[i])) * 32767), i * 4 + 2);
}
const head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8);
head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
head.writeUInt32LE(SR, 24); head.writeUInt32LE(SR * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34);
head.write('data', 36); head.writeUInt32LE(data.length, 40);
mkdirSync(new URL('../public/audio/', import.meta.url), { recursive: true });
const out = new URL('../public/audio/memetwin-soundtrack.wav', import.meta.url);
writeFileSync(out, Buffer.concat([head, data]));
const rmsDb = 10 * Math.log10(sum / (2 * N));
console.log(`Wrote ${out.pathname} (${DUR.toFixed(2)}s, RMS ${rmsDb.toFixed(1)} dBFS)`);
