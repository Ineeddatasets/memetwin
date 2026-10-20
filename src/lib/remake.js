// Video remakes: each recorded 3-second clip plays next to the original animated meme, one after
// another, then a short end card. Encoded on the device: H.264 MP4 through WebCodecs + mp4-muxer,
// or (older browsers) a real-time MediaRecorder capture of the canvas. Nothing is uploaded.
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { canvasBackground, resolvePalette } from './colors.js';
import { decodeAnimated, frameAt, isAnimated } from './anim.js';
import { loadImage, loadMemeImage } from './images.js';

const DISPLAY = '"Bricolage Grotesque Variable", system-ui, sans-serif';
const BODY = '"Geist Variable", system-ui, sans-serif';
const FPS = 30;
const END_CARD_S = 1.2;

export const REMAKE_LAYOUTS = {
  vertical: { W: 1080, H: 1920, label: '9:16', hint: 'TikTok, Reels and Shorts' },
  wide: { W: 1920, H: 1080, label: '16:9', hint: 'YouTube and desktop' },
};

export const hasRemakes = (state) => state.clips?.some((c) => c?.frames?.length > 1);

// Panels: the original and the remake, stacked (9:16) or side by side (16:9).
function panels(L) {
  const k = Math.min(L.W, L.H) / 1080;
  const head = 190 * k, foot = 130 * k, pad = 56 * k, gap = 28 * k;
  if (L.H > L.W) {
    const h = (L.H - head - foot - gap) / 2;
    return { k, head, foot, a: { x: pad, y: head, w: L.W - pad * 2, h }, b: { x: pad, y: head + h + gap, w: L.W - pad * 2, h } };
  }
  const w = (L.W - pad * 2 - gap) / 2;
  return { k, head, foot, a: { x: pad, y: head, w, h: L.H - head - foot }, b: { x: pad + w + gap, y: head, w, h: L.H - head - foot } };
}

function cover(ctx, img, r, radius) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, radius);
  ctx.clip();
  ctx.fillStyle = '#0f131b';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  if (img) {
    const iw = img.naturalWidth || img.videoWidth || img.width, ih = img.naturalHeight || img.videoHeight || img.height;
    const s = Math.max(r.w / iw, r.h / ih);
    ctx.drawImage(img, r.x + (r.w - iw * s) / 2, r.y + (r.h - ih * s) / 2, iw * s, ih * s);
  }
  ctx.restore();
}

function pill(ctx, text, x, y, k, bg, fg) {
  ctx.save();
  ctx.font = `700 ${30 * k}px ${BODY}`;
  const w = ctx.measureText(text).width + 36 * k, h = 50 * k;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 18 * k, y + h / 2 + 1);
  ctx.restore();
}

function drawFrame(ctx, L, P, pal, seg, t, header) {
  const { k } = P;
  ctx.fillStyle = canvasBackground(ctx, pal, L.W, L.H);
  ctx.fillRect(0, 0, L.W, L.H);
  ctx.fillStyle = pal.ink;
  ctx.textAlign = 'center';
  ctx.font = `800 ${86 * k}px ${DISPLAY}`;
  ctx.fillText(header || 'MEMETWIN', L.W / 2, P.head * 0.62, L.W - 120 * k);
  ctx.globalAlpha = 0.6;
  ctx.font = `600 ${26 * k}px ${BODY}`;
  ctx.fillText(`REMAKE ${seg.n} OF ${seg.of}`, L.W / 2, P.head * 0.86);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  const r = 28 * k;
  const original = seg.anim ? frameAt(seg.anim, t * 1000) : seg.still;
  const remake = seg.frames[Math.min(seg.frames.length - 1, Math.floor(t * seg.fps))];
  cover(ctx, original, P.a, r);
  cover(ctx, remake, P.b, r);
  pill(ctx, 'THE ORIGINAL', P.a.x + 20 * k, P.a.y + 20 * k, k, 'rgba(15,19,27,0.78)', '#fff');
  pill(ctx, 'OUR REMAKE', P.b.x + 20 * k, P.b.y + 20 * k, k, pal.accent || '#d9381e', '#fff');
  if (seg.score != null) pill(ctx, `${seg.score}% match`, P.b.x + 20 * k, P.b.y + P.b.h - 70 * k, k, 'rgba(15,19,27,0.78)', '#fff');

  ctx.fillStyle = pal.ink;
  ctx.textAlign = 'center';
  ctx.font = `600 ${34 * k}px ${BODY}`;
  ctx.fillText(seg.name || '', L.W / 2, L.H - P.foot * 0.45, L.W - 120 * k);
  ctx.textAlign = 'left';
}

function drawEndCard(ctx, L, pal, footer) {
  const k = Math.min(L.W, L.H) / 1080;
  ctx.fillStyle = canvasBackground(ctx, pal, L.W, L.H);
  ctx.fillRect(0, 0, L.W, L.H);
  ctx.fillStyle = pal.ink;
  ctx.textAlign = 'center';
  ctx.font = `800 ${120 * k}px ${DISPLAY}`;
  ctx.fillText('memetwin', L.W / 2, L.H / 2);
  ctx.font = `600 ${38 * k}px ${BODY}`;
  ctx.globalAlpha = 0.75;
  ctx.fillText(footer || 'Find your meme twin', L.W / 2, L.H / 2 + 80 * k, L.W - 120 * k);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

async function prepare(state) {
  const segs = [];
  const idx = state.clips.map((c, i) => (c?.frames?.length > 1 ? i : -1)).filter((i) => i >= 0);
  for (const [n, i] of idx.entries()) {
    const clip = state.clips[i];
    const meme = state.memes[i];
    const [frames, anim, still] = await Promise.all([
      Promise.all(clip.frames.map((f) => loadImage(f))),
      meme && isAnimated(meme) ? decodeAnimated(meme, { maxFrames: 72 }).catch(() => null) : null,
      meme && !isAnimated(meme) ? loadMemeImage(meme.url).catch(() => null) : null,
    ]);
    const score = state.scores?.[i]?.score;
    segs.push({ frames, fps: clip.fps, anim, still, name: meme?.name, n: n + 1, of: idx.length, score: typeof score === 'number' ? score : null });
  }
  return segs;
}

function totalFrames(segs, seconds) {
  return segs.length * Math.round(seconds * FPS) + Math.round(END_CARD_S * FPS);
}

// Draw frame number f of the whole video.
function drawAt(ctx, L, P, pal, segs, seconds, f, state) {
  const per = Math.round(seconds * FPS);
  const s = Math.floor(f / per);
  if (s < segs.length) drawFrame(ctx, L, P, pal, segs[s], (f % per) / FPS, state.header);
  else drawEndCard(ctx, L, pal, state.footer);
}

async function pickCodec(W, H) {
  if (typeof VideoEncoder === 'undefined') return null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) {
    try {
      const { supported } = await VideoEncoder.isConfigSupported({ codec, width: W, height: H, bitrate: 6_000_000, framerate: FPS });
      if (supported) return codec;
    } catch { /* try the next profile */ }
  }
  return null;
}

async function encodeMp4(ctx, canvas, L, n, draw, onProgress) {
  const codec = await pickCodec(L.W, L.H);
  if (!codec) return null;
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: 'avc', width: L.W, height: L.H, frameRate: FPS }, fastStart: 'in-memory' });
  let failure = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => { failure = e; },
  });
  encoder.configure({ codec, width: L.W, height: L.H, bitrate: 6_000_000, framerate: FPS });
  for (let f = 0; f < n; f++) {
    if (failure) throw failure;
    draw(f);
    const frame = new VideoFrame(canvas, { timestamp: Math.round((f * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    encoder.encode(frame, { keyFrame: f % (FPS * 2) === 0 });
    frame.close();
    // Don't flood the encoder queue on slow phones.
    while (encoder.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5));
    if (f % 10 === 0) { onProgress?.(f / n); await new Promise((r) => setTimeout(r, 0)); }
  }
  await encoder.flush();
  encoder.close();
  if (failure) throw failure;
  muxer.finalize();
  return { blob: new Blob([target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
}

// Fallback: play the frames onto the canvas in real time and record it.
async function recordRealtime(canvas, n, draw, onProgress) {
  if (!canvas.captureStream || typeof MediaRecorder === 'undefined') throw new Error('This browser can’t make videos. Try Chrome, Edge or Safari.');
  const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
  const stream = canvas.captureStream(FPS);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((r) => { rec.onstop = r; });
  draw(0);
  rec.start();
  const t0 = performance.now();
  for (let f = 0; f < n; f++) {
    draw(f);
    onProgress?.(f / n);
    const wait = t0 + ((f + 1) * 1000) / FPS - performance.now();
    await new Promise((r) => setTimeout(r, Math.max(0, wait)));
  }
  rec.stop();
  await done;
  const mime = rec.mimeType || type || 'video/webm';
  return { blob: new Blob(chunks, { type: mime }), ext: mime.includes('mp4') ? 'mp4' : 'webm' };
}

/** Build the side-by-side remake video. Returns { blob, ext }. */
export async function renderRemakeVideo(state, { layout = 'vertical', onProgress } = {}) {
  const L = REMAKE_LAYOUTS[layout];
  const segs = await prepare(state);
  if (!segs.length) throw new Error('No video remakes were recorded yet.');
  await document.fonts.load(`800 86px ${DISPLAY}`).catch(() => {});
  const seconds = Math.max(...state.clips.filter(Boolean).map((c) => c.frames.length / c.fps));
  const canvas = document.createElement('canvas');
  canvas.width = L.W;
  canvas.height = L.H;
  const ctx = canvas.getContext('2d');
  const pal = resolvePalette(state.paletteId, state.customBg);
  const P = panels(L);
  const n = totalFrames(segs, seconds);
  const draw = (f) => drawAt(ctx, L, P, pal, segs, seconds, f, state);
  const out = (await encodeMp4(ctx, canvas, L, n, draw, onProgress)) || (await recordRealtime(canvas, n, draw, onProgress));
  onProgress?.(1);
  return out;
}
