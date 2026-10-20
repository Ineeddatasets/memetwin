// Meme Maker: turn a photo, a boomerang burst, a video remake clip, a meme template or an upload into
// a meme (PNG) or a looping GIF. The live preview and the export call the same drawMeme(), so what you
// see is exactly what you save. Everything happens on this device.
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { applyFilter } from './filters.js';
import { loadImage, loadMemeImage } from './images.js';
import { decodeAnimated, isAnimated } from './anim.js';
import { drawStickerAt, isDrawnSticker } from './stickers.js';

// Image and drawn stickers are this many `size` units wide (emoji use `size` as their font size).
export const MAKER_STICKER_SCALE = 1.5;

const MEME = 'Anton, Impact, "Arial Black", sans-serif';
const BODY = '"Geist Variable", system-ui, -apple-system, "Segoe UI", sans-serif';

export const TEXT_STYLES = [
  { id: 'classic', name: 'Classic', hint: 'White block letters with a black outline' },
  { id: 'caption', name: 'Caption', hint: 'Text in a white bar above and below the picture' },
  { id: 'subtitle', name: 'Subtitle', hint: 'Yellow movie subtitles' },
];
export const MEME_SHAPES = [
  { id: 'original', name: 'Original' },
  { id: 'square', name: 'Square', ratio: 1 },
  { id: 'portrait', name: '4:5', ratio: 4 / 5 },
];

// ── Sources ───────────────────────────────────────────────
// A source is { frames: [image], delays: [ms], w, h, animated, name }.
const sizeOf = (img) => ({ w: img.naturalWidth || img.videoWidth || img.width, h: img.naturalHeight || img.videoHeight || img.height });

async function still(img, name) {
  const { w, h } = sizeOf(img);
  return { frames: [img], delays: [0], w, h, animated: false, name };
}

/** Load a maker source. spec: { kind: 'photo'|'burst'|'clip'|'meme'|'upload', ... } */
export async function loadSource(spec) {
  if (spec.kind === 'photo') return still(await loadImage(spec.src), spec.name);
  if (spec.kind === 'burst') {
    const imgs = (await Promise.all(spec.frames.map((f) => loadImage(f).catch(() => null)))).filter(Boolean);
    // Boomerang: forward then back, like the strip's GIF.
    const seq = [...imgs, ...imgs.slice(1, -1).reverse()];
    const { w, h } = sizeOf(imgs[0]);
    return { frames: seq, delays: seq.map(() => 90), w, h, animated: seq.length > 1, name: spec.name };
  }
  if (spec.kind === 'clip') {
    const imgs = (await Promise.all(spec.clip.frames.map((f) => loadImage(f).catch(() => null)))).filter(Boolean);
    const { w, h } = sizeOf(imgs[0]);
    return { frames: imgs, delays: imgs.map(() => Math.round(1000 / spec.clip.fps)), w, h, animated: imgs.length > 1, name: spec.name };
  }
  // Meme templates and uploads: animated GIF/MP4 are decoded into frames, stills load as images.
  const item = spec.item;
  if (isAnimated(item)) {
    const anim = await decodeAnimated(item, { maxFrames: 60 });
    const { w, h } = sizeOf(anim.frames[0]);
    return { frames: anim.frames, delays: anim.delays, w, h, animated: anim.frames.length > 1, name: item.name };
  }
  const img = spec.kind === 'upload' ? await loadImage(item.url) : await loadMemeImage(item.url);
  return still(img, item.name);
}

// ── Layout ────────────────────────────────────────────────
function upperLines(ctx, text, maxW) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width <= maxW || !line) line = t;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

// Largest font size (from `start` down) where `text` fits in maxW in at most maxLines lines.
function fit(ctx, text, font, start, min, maxW, maxLines) {
  let size = start, lines = [];
  for (; size >= min; size -= Math.max(1, size * 0.04)) {
    ctx.font = font(size);
    lines = upperLines(ctx, text, maxW);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxW)) break;
  }
  return { size: Math.max(size, min), lines: lines.slice(0, maxLines) };
}

const measureCtx = () => document.createElement('canvas').getContext('2d');

/**
 * Output layout for a source + options, in output pixels.
 * opts: { shape, style, top, bottom, textScale }  long: longest side of the picture area
 */
export function memeLayout(src, opts, long = 1080) {
  const shape = MEME_SHAPES.find((s) => s.id === opts.shape) || MEME_SHAPES[0];
  const ratio = shape.ratio || src.w / src.h;
  const imgW = Math.round(ratio >= 1 ? long : long * ratio);
  const imgH = Math.round(ratio >= 1 ? long / ratio : long);
  // Source crop (center) to the chosen shape.
  let sw = src.w, sh = src.h;
  if (sw / sh > ratio) sw = sh * ratio; else sh = sw / ratio;
  const crop = { x: (src.w - sw) / 2, y: (src.h - sh) / 2, w: sw, h: sh };

  const top = (opts.top || '').trim(), bottom = (opts.bottom || '').trim();
  const k = opts.textScale || 1;
  const ctx = measureCtx();
  const L = { W: imgW, H: imgH, crop, img: { x: 0, y: 0, w: imgW, h: imgH }, texts: [] };

  if (opts.style === 'caption') {
    // White bars with dark, left-aligned text (the modern "caption" meme).
    const pad = imgW * 0.045, size = imgW * 0.058 * k;
    const font = (s) => `600 ${s}px ${BODY}`;
    const bar = (text) => {
      if (!text) return null;
      const f = fit(ctx, text, font, size, size * 0.6, imgW - pad * 2, 5);
      return { ...f, h: f.lines.length * f.size * 1.25 + pad * 1.6 };
    };
    const a = bar(top), b = bar(bottom);
    L.img.y = a ? a.h : 0;
    L.H = imgH + (a?.h || 0) + (b?.h || 0);
    if (a) L.texts.push({ kind: 'bar', ...a, x: pad, y: pad * 0.8, w: imgW, barY: 0, font });
    if (b) L.texts.push({ kind: 'bar', ...b, x: pad, y: L.img.y + imgH + pad * 0.8, w: imgW, barY: L.img.y + imgH, font });
    return L;
  }

  const subtitle = opts.style === 'subtitle';
  const font = subtitle ? (s) => `700 ${s}px ${BODY}` : (s) => `${s}px ${MEME}`;
  const start = imgW * (subtitle ? 0.06 : 0.115) * k;
  const maxW = imgW * 0.92;
  const caseFn = (t) => (subtitle ? t : t.toUpperCase());
  if (top) L.texts.push({ kind: 'over', at: 'top', ...fit(ctx, caseFn(top), font, start, start * 0.45, maxW, 3), font, subtitle });
  if (bottom) L.texts.push({ kind: 'over', at: 'bottom', ...fit(ctx, caseFn(bottom), font, start, start * 0.45, maxW, 3), font, subtitle });
  return L;
}

// ── Drawing ───────────────────────────────────────────────
function drawText(ctx, L, t) {
  ctx.save();
  ctx.font = t.font(t.size);
  ctx.textBaseline = 'top';
  if (t.kind === 'bar') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, t.barY, t.w, t.h);
    ctx.fillStyle = '#111111';
    ctx.textAlign = 'left';
    t.lines.forEach((l, i) => ctx.fillText(l, t.x, t.y + i * t.size * 1.25));
    ctx.restore();
    return;
  }
  const lh = t.size * (t.subtitle ? 1.2 : 1.02);
  const blockH = t.lines.length * lh;
  const margin = L.img.h * 0.035;
  const y0 = t.at === 'top' ? L.img.y + margin : L.img.y + L.img.h - margin - blockH;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, t.size * (t.subtitle ? 0.16 : 0.13));
  ctx.strokeStyle = '#000000';
  ctx.fillStyle = t.subtitle ? '#ffe14d' : '#ffffff';
  t.lines.forEach((l, i) => {
    const y = y0 + i * lh;
    ctx.strokeText(l, L.W / 2, y);
    ctx.fillText(l, L.W / 2, y);
  });
  ctx.restore();
}

function drawStickers(ctx, L, stickers, images) {
  for (const s of stickers || []) {
    ctx.save();
    ctx.translate(s.x * L.W, s.y * L.H);
    ctx.rotate(((s.rot || 0) * Math.PI) / 180);
    const size = s.size * L.W;
    if (isDrawnSticker(s)) {
      drawStickerAt(ctx, s, size * MAKER_STICKER_SCALE);
    } else if (s.url) {
      const img = images?.[s.id];
      if (img) {
        const { w, h } = sizeOf(img);
        const iw = size * MAKER_STICKER_SCALE;
        ctx.drawImage(img, -iw / 2, (-iw * h) / w / 2, iw, (iw * h) / w);
      }
    } else {
      ctx.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.emoji, 0, 0);
    }
    ctx.restore();
  }
}

/**
 * Draw one frame of the meme. `scale` shrinks everything (the preview draws at screen size).
 * opts: { filterId, stickers, stickerImages, skipStickers }
 */
export function drawMeme(ctx, L, src, frameIndex, opts, scale = 1) {
  const img = src.frames[frameIndex % src.frames.length];
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, L.W, L.H);
  ctx.drawImage(img, L.crop.x, L.crop.y, L.crop.w, L.crop.h, L.img.x, L.img.y, L.img.w, L.img.h);
  ctx.restore();
  if (opts.filterId && opts.filterId !== 'color') {
    applyFilter(ctx, Math.round(L.img.x * scale), Math.round(L.img.y * scale), Math.round(L.img.w * scale), Math.round(L.img.h * scale), opts.filterId);
  }
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  for (const t of L.texts) drawText(ctx, L, t);
  if (!opts.skipStickers) drawStickers(ctx, L, opts.stickers, opts.stickerImages);
  ctx.restore();
}

async function stickerImages(stickers) {
  const out = {};
  await Promise.all((stickers || []).filter((s) => s.url).map(async (s) => {
    try { out[s.id] = await loadMemeImage(s.url); } catch { /* skip a sticker that won't load */ }
  }));
  return out;
}

/** Export: a PNG for stills, a looping GIF for animated sources. Returns { blob, ext }. */
export async function exportMeme(src, opts, { onProgress } = {}) {
  await document.fonts.load(`60px Anton`).catch(() => {});
  const images = await stickerImages(opts.stickers);
  if (!src.animated) {
    const L = memeLayout(src, opts, 1080);
    const c = document.createElement('canvas');
    c.width = L.W;
    c.height = L.H;
    drawMeme(c.getContext('2d', { willReadFrequently: true }), L, src, 0, { ...opts, stickerImages: images });
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    return { blob, ext: 'png' };
  }
  // GIF: smaller frames keep the file shareable (about 1-4 MB).
  const L = memeLayout(src, opts, 480);
  const c = document.createElement('canvas');
  c.width = Math.round(L.W);
  c.height = Math.round(L.H);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const gif = GIFEncoder();
  const n = Math.min(src.frames.length, 72);
  let palette = null;
  for (let i = 0; i < n; i++) {
    drawMeme(ctx, L, src, i, { ...opts, stickerImages: images });
    const { data } = ctx.getImageData(0, 0, c.width, c.height);
    if (!palette) palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), c.width, c.height, { palette: i === 0 ? palette : undefined, delay: Math.max(20, src.delays[i] || 90) });
    onProgress?.((i + 1) / n);
    if (i % 4 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  gif.finish();
  return { blob: new Blob([gif.bytes()], { type: 'image/gif' }), ext: 'gif' };
}
