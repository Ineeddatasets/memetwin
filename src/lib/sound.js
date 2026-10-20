// Tiny synthesized retro sound effects (no audio files). Muted by default; App toggles `setMuted`.
let ctx = null;
let muted = true;

export function setMuted(value) {
  muted = value;
  if (!muted) audio(); // unlock audio context on the user gesture that unmuted
}

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'square', gain = 0.06, when = 0 } = {}) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, { gain = 0.15, filter = 2000, wobble = 0 } = {}) {
  const ac = audio();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = filter;
  const g = ac.createGain();
  const t = ac.currentTime;
  g.gain.setValueAtTime(gain, t);
  if (wobble) {
    for (let k = 0; k < dur * wobble; k++) {
      g.gain.setValueAtTime(gain * (k % 2 ? 0.5 : 1), t + k / wobble);
    }
  }
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(bp).connect(g).connect(ac.destination);
  src.start();
}

export const sfx = {
  tick: () => !muted && tone(660, 0.08),
  finalTick: () => !muted && tone(990, 0.12),
  ready: () => !muted && tone(440, 0.1, { type: 'triangle' }),
  shutter: () => {
    if (muted) return;
    noise(0.05, { gain: 0.3, filter: 3500 });
    setTimeout(() => noise(0.07, { gain: 0.25, filter: 1800 }), 70);
  },
  whir: (dur = 2) => !muted && noise(dur, { gain: 0.05, filter: 600, wobble: 18 }),
  pop: () => !muted && tone(880, 0.06, { type: 'triangle', gain: 0.05 }),
  success: () => {
    if (muted) return;
    tone(660, 0.1, { type: 'triangle' });
    tone(990, 0.16, { type: 'triangle', when: 0.09 });
  },
};
