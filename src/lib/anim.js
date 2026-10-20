// Animated references (GIFs and short MP4 loops): detect them and decode them into frames,
// so exports can show a good still frame (PNG/Story) or the full animation (boomerang GIF).
import { parseGIF, decompressFrames } from 'gifuct-js';
import { memeSrc } from './memes.js';

export const isVideo = (m) => !!m && (m.format === 'mp4' || /\.mp4(\?|#|$)/i.test(m.url || ''));
export const isGif = (m) => !!m && /\.gif(\?|#|$)/i.test(m.url || '');
export const isAnimated = (m) => !!m && (m.animated || isVideo(m) || isGif(m));

const MAX_W = 480;
const cache = new Map();

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Keep at most `max` frames, merging the delays of skipped frames so timing stays right.
function thin(frames, delays, max) {
  if (frames.length <= max) return { frames, delays };
  const step = frames.length / max;
  const outF = [], outD = [];
  for (let i = 0; i < max; i++) {
    const a = Math.floor(i * step), b = Math.floor((i + 1) * step);
    outF.push(frames[a]);
    outD.push(delays.slice(a, b).reduce((s, d) => s + d, 0));
  }
  return { frames: outF, delays: outD };
}

// Try our proxy first (export-safe, cached), then the original URL (GIF hosts send CORS headers).
async function fetchBytes(url) {
  for (const src of [...new Set([memeSrc(url), url])]) {
    try {
      const r = await fetch(src);
      if (r.ok) return await r.arrayBuffer();
    } catch { /* try the next source */ }
  }
  throw new Error('Could not load this GIF');
}

async function decodeGif(url, max) {
  const buf = await fetchBytes(url);
  const gif = parseGIF(buf);
  const raw = decompressFrames(gif, true);
  const W = gif.lsd.width, H = gif.lsd.height;
  const scale = Math.min(1, MAX_W / W);
  const full = canvas(W, H);
  const ctx = full.getContext('2d', { willReadFrequently: true });
  const patch = canvas(1, 1);
  const pctx = patch.getContext('2d');
  const frames = [], delays = [];
  let prev = null, restore = null;

  for (const f of raw) {
    if (prev?.disposalType === 2) ctx.clearRect(prev.dims.left, prev.dims.top, prev.dims.width, prev.dims.height);
    if (prev?.disposalType === 3 && restore) ctx.putImageData(restore, 0, 0);
    restore = f.disposalType === 3 ? ctx.getImageData(0, 0, W, H) : null;
    const { width, height, left, top } = f.dims;
    patch.width = width;
    patch.height = height;
    pctx.putImageData(new ImageData(f.patch, width, height), 0, 0);
    ctx.drawImage(patch, left, top);
    const snap = canvas(Math.round(W * scale), Math.round(H * scale));
    snap.getContext('2d').drawImage(full, 0, 0, snap.width, snap.height);
    frames.push(snap);
    delays.push(Math.max(20, f.delay || 100));
    prev = f;
  }
  return thin(frames, delays, max);
}

function waitFor(el, event) {
  return new Promise((resolve, reject) => {
    const ok = () => { cleanup(); resolve(); };
    const bad = () => { cleanup(); reject(new Error('Video could not be read')); };
    const cleanup = () => { el.removeEventListener(event, ok); el.removeEventListener('error', bad); };
    el.addEventListener(event, ok, { once: true });
    el.addEventListener('error', bad, { once: true });
  });
}

async function openVideo(src) {
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  v.crossOrigin = 'anonymous';
  v.src = src;
  await waitFor(v, 'loadeddata');
  return v;
}

async function decodeVideo(url, max) {
  let v;
  try { v = await openVideo(memeSrc(url)); } catch { v = await openVideo(url); }
  const duration = Math.min(v.duration || 2, 8);
  const n = Math.max(2, Math.min(max, Math.round(duration * 10)));
  const scale = Math.min(1, MAX_W / v.videoWidth);
  const frames = [], delays = [];
  for (let i = 0; i < n; i++) {
    v.currentTime = ((i + 0.5) * duration) / n;
    await waitFor(v, 'seeked');
    const c = canvas(Math.round(v.videoWidth * scale), Math.round(v.videoHeight * scale));
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    frames.push(c);
    delays.push((duration * 1000) / n);
  }
  v.removeAttribute('src');
  v.load();
  return { frames, delays };
}

/** Decode an animated meme/sticker into { frames: canvas[], delays: ms[], total }. Cached per URL. */
export function decodeAnimated(item, { maxFrames = 24 } = {}) {
  const key = `${item.url}|${maxFrames}`;
  if (!cache.has(key)) {
    const p = (isVideo(item) ? decodeVideo(item.url, maxFrames) : decodeGif(item.url, maxFrames))
      .then((r) => ({ ...r, total: r.delays.reduce((s, d) => s + d, 0) }))
      .catch((err) => { cache.delete(key); throw err; });
    cache.set(key, p);
  }
  return cache.get(key);
}

// The frame showing at time t (ms), looping.
export function frameAt(anim, t) {
  if (!anim?.frames?.length) return null;
  let rest = t % anim.total;
  for (let i = 0; i < anim.frames.length; i++) {
    rest -= anim.delays[i];
    if (rest < 0) return anim.frames[i];
  }
  return anim.frames[anim.frames.length - 1];
}

// A representative still for PNG/Story exports and match scoring: the middle frame.
export async function stillFrame(item) {
  const anim = await decodeAnimated(item);
  return anim.frames[Math.floor(anim.frames.length / 2)];
}
