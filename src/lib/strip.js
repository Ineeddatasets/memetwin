// Strip layouts + canvas renderer. The live DOM preview (StripView) uses the same layout,
// so what you see while customizing matches the exported PNG. Photos never leave the device.
import { CUSTOM_SIZE, OUTPUT_SIZES, SHOTS, shapeById, todayLabel } from '../config.js';
import { DARK_INK, canvasBackground, contrast, resolvePalette } from './colors.js';
import { FRAME_RADIUS, drawFrameBack, drawFrameFront, innerRect, photoPath, tiltFor } from './frames.js';

export { FRAME_RADIUS, innerRect };
import { applyFilter } from './filters.js';
import { drawStickerAt, isDrawnSticker } from './stickers.js';
import { loadImage, loadMemeImage } from './images.js';
import { decodeAnimated, isAnimated } from './anim.js';
import { drawDesign } from './designs.js';

const DISPLAY = '"Bricolage Grotesque Variable", system-ui, sans-serif';
const BODY = '"Geist Variable", system-ui, sans-serif';
const MEME = 'Anton, Impact, "Arial Black", sans-serif';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Build a layout: `count` pairs of [photo | meme] with a header on top and a footer at the bottom.
 * Fixed sizes (prints, square, story, custom) fit the pairs as large as possible, using more than one
 * column of pairs when that gives bigger photos. The classic strip (H = null) grows in height instead.
 * Every value is in output pixels; `k` is the scale relative to the classic 1200 px strip.
 */
function makeLayout({ W, H = null, ratio = 4 / 3, count = SHOTS, memes = true }) {
  const k = clamp((H ? Math.min(W, H) : W) / 1200, 0.4, 2);
  // "Photobooth" mode (no memes): one photo per row, thin borders, and the title + date in a footer band.
  const booth = !memes;
  const per = booth ? 1 : 2; // cells per pair
  const rail = (booth ? 40 : 64) * k, pad = (booth ? 0 : 40) * k, colGap = 24 * k, rowGap = (booth ? 18 : 28) * k, pairGap = 44 * k;
  const headerH = (booth ? 40 : 170) * k, footerH = (booth ? 230 : 150) * k;
  const areaW = W - (rail + pad) * 2;

  // Each pair is [photo | meme] side by side, or (tall pages with few photos) the meme stacked under the photo.
  let cols = 1, stacked = false, cellW = booth ? areaW : (areaW - colGap) / 2, cellH = cellW / ratio;
  if (H) {
    const areaH = H - headerH - footerH;
    let best = -1;
    for (const stack of booth ? [false] : [false, true]) {
      for (let c = 1; c <= count; c++) {
        const rows = Math.ceil(count / c);
        const wFit = stack ? (areaW - (c - 1) * pairGap) / c : (areaW - (c - 1) * pairGap - c * (per - 1) * colGap) / (per * c);
        const hFit = stack ? (areaH - (rows - 1) * rowGap - rows * colGap) / (2 * rows) : (areaH - (rows - 1) * rowGap) / rows;
        const w = Math.min(wFit, hFit * ratio);
        // Side by side wins ties: it reads as "you | your twin".
        if (w > 0 && w * (w / ratio) > best * (stack ? 1.15 : 1) + 1) { best = w * (w / ratio); cols = c; stacked = stack; cellW = w; cellH = w / ratio; }
      }
    }
  }
  cellW = Math.floor(cellW); cellH = Math.floor(cellH);
  const rows = Math.ceil(count / cols);
  const pairW = stacked || booth ? cellW : cellW * 2 + colGap;
  const pairH = stacked ? cellH * 2 + colGap : cellH;
  const gridH = rows * pairH + (rows - 1) * rowGap;
  const height = Math.round(H ?? headerH + gridH + footerH);
  const top = headerH + (height - headerH - footerH - gridH) / 2;

  const cells = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols), col = i % cols;
    const inRow = Math.min(cols, count - row * cols); // a short last row is centered
    const x0 = (W - (inRow * pairW + (inRow - 1) * pairGap)) / 2 + col * (pairW + pairGap);
    const y = top + row * (pairH + rowGap);
    if (booth) return { photo: { x: x0, y, w: cellW, h: cellH } };
    return stacked
      ? { photo: { x: x0, y, w: cellW, h: cellH }, meme: { x: x0, y: y + cellH + colGap, w: cellW, h: cellH } }
      : { photo: { x: x0, y, w: cellW, h: cellH }, meme: { x: x0 + cellW + colGap, y, w: cellW, h: cellH } };
  });
  const footerTop = height - footerH;
  return {
    W, H: height, k, rail, pad, cols, rows, stacked, booth, kinds: booth ? ['photo'] : ['photo', 'meme'], colW: cellW, cellH, headerH, footerH, cells,
    titleSize: 92 * k, subSize: 22 * k, footSize: 40 * k,
    stamp: { x: W - rail - pad - 120 * k, y: footerTop + footerH / 2 },
  };
}

const layoutCache = new Map();
export function sizeById(id) { return OUTPUT_SIZES.find((s) => s.id === id) || OUTPUT_SIZES[0]; }
export const clampCustom = (v) => clamp(Math.round(Number(v) || 0), CUSTOM_SIZE.min, CUSTOM_SIZE.max);

/** Layout for an output size id, photo shape id, number of photos and (for 'custom') a { w, h } size. */
export function layoutFor({ sizeId = 'strip', shapeId = 'landscape', count = SHOTS, custom, memes = true } = {}) {
  const size = sizeById(sizeId);
  const W = size.id === 'custom' ? clampCustom(custom?.w ?? CUSTOM_SIZE.default.w) : size.W;
  const H = size.id === 'custom' ? clampCustom(custom?.h ?? CUSTOM_SIZE.default.h) : size.H;
  const key = `${W}x${H}:${shapeId}:${count}:${memes ? 'm' : 'b'}`;
  if (!layoutCache.has(key)) layoutCache.set(key, makeLayout({ W, H, ratio: shapeById(shapeId).ratio, count, memes }));
  return layoutCache.get(key);
}

// The layout the user designs on (Customize preview, stickers): their chosen size, shape and photo count.
export function designLayout(state) {
  return layoutFor({ sizeId: state.outputSize, shapeId: state.photoShape, count: state.shots?.length || SHOTS, custom: state.customSize, memes: state.mode !== 'photobooth' });
}
// The same strip as a 9:16 Story.
export function storyLayout(state) {
  return layoutFor({ sizeId: 'story', shapeId: state.photoShape, count: state.shots?.length || SHOTS, memes: state.mode !== 'photobooth' });
}

// Default layout (landing page previews).
export const STRIP = layoutFor();

export function stripSubtitle(mode) {
  return {
    memeFirst: 'YOUR REMAKE  /  THE ORIGINAL',
    daily: 'MEME OF THE DAY  /  THE ORIGINAL',
    battle: 'THE BATTLE  /  THE ORIGINAL',
    photobooth: '',
  }[mode] ?? 'YOU  /  YOUR MEME TWIN';
}

// Resolved strip colors for a preset palette id or 'custom' (+ customBg).
export function paletteById(id, customBg) {
  return resolvePalette(id, customBg);
}

// Text badges drawn on each photo: team names + winner (battle) and match scores.
export function cellBadges({ mode, teams, votes, scores, shots }) {
  return Array.from({ length: shots?.length || SHOTS }, (_, i) => {
    const out = [];
    if (mode === 'battle' && teams) {
      const round = Math.floor(i / 2), team = i % 2;
      const v = votes?.[round] || [0, 0];
      const won = v[team] > v[1 - team];
      out.push({ text: won ? `${teams[team]} won` : teams[team], strong: won });
    }
    const s = scores?.[i];
    if (s && typeof s.score === 'number') out.push({ text: `${s.score}% match` });
    return out;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// Draw `img` to cover the rect (center crop), optionally filtered, clipped to the frame's photo shape.
function drawCover(ctx, img, rect, frameId, filterId) {
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(rect.w));
  off.height = Math.max(1, Math.round(rect.h));
  const o = off.getContext('2d');
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const s = Math.max(rect.w / iw, rect.h / ih);
  const dw = iw * s, dh = ih * s;
  o.drawImage(img, (rect.w - dw) / 2, (rect.h - dh) / 2, dw, dh);
  if (filterId) applyFilter(o, 0, 0, off.width, off.height, filterId);
  ctx.save();
  photoPath(ctx, rect, frameId);
  ctx.clip();
  ctx.drawImage(off, rect.x, rect.y);
  ctx.restore();
}

function drawPlaceholder(ctx, rect, frameId, ink, label) {
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = ink;
  photoPath(ctx, rect, frameId);
  ctx.fill();
  ctx.globalAlpha = 0.6;
  ctx.font = `600 28px ${BODY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);
  ctx.restore();
}

export function sprocketHoles(L) {
  const holeW = 26 * L.k, holeH = 18 * L.k, step = 46 * L.k;
  const ys = [];
  for (let y = 24 * L.k; y + holeH < L.H - 12 * L.k; y += step) ys.push(y);
  return { holeW, holeH, ys };
}

function drawSprockets(ctx, L, color) {
  const { holeW, holeH, ys } = sprocketHoles(L);
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.85;
  for (const y of ys) {
    for (const x of [(L.rail - holeW) / 2, L.W - L.rail + (L.rail - holeW) / 2]) {
      roundRect(ctx, x, y, holeW, holeH, 5 * L.k);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawStamp(ctx, text, color, cx, cy, k = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.scale(k, k);
  ctx.font = `700 30px ${BODY}`;
  const tw = ctx.measureText(text).width;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.9;
  roundRect(ctx, -tw / 2 - 20, -28, tw + 40, 56, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 2);
  ctx.restore();
}

// Classic meme caption: white, black outline, uppercase, along the bottom of the photo.
export function wrapCaption(ctx, text, maxWidth) {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth || !line) line = test;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

function drawCaption(ctx, text, rect) {
  if (!text?.trim()) return;
  const maxW = rect.w * 0.92;
  let size = rect.h * 0.16;
  let lines;
  ctx.save();
  for (; size > rect.h * 0.07; size -= 2) {
    ctx.font = `${size}px ${MEME}`;
    lines = wrapCaption(ctx, text, maxW);
    if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= maxW)) break;
  }
  lines = lines.slice(0, 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size * 0.14);
  ctx.strokeStyle = '#111';
  ctx.fillStyle = '#fff';
  const lh = size * 1.02;
  lines.forEach((l, k) => {
    const y = rect.y + rect.h - rect.h * 0.04 - (lines.length - 1 - k) * lh;
    ctx.strokeText(l, rect.x + rect.w / 2, y);
    ctx.fillText(l, rect.x + rect.w / 2, y);
  });
  ctx.restore();
}

function drawBadges(ctx, badges, rect, accent) {
  if (!badges?.length) return;
  ctx.save();
  ctx.font = `700 ${Math.round(rect.h * 0.075)}px ${BODY}`;
  ctx.textBaseline = 'middle';
  let x = rect.x + rect.w * 0.035;
  const y = rect.y + rect.h * 0.1;
  const h = rect.h * 0.13;
  for (const b of badges) {
    const w = ctx.measureText(b.text).width + h * 0.9;
    ctx.fillStyle = b.strong ? accent : 'rgba(20, 24, 33, 0.78)';
    roundRect(ctx, x, y - h / 2, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(b.text, x + h * 0.45, y + 1);
    x += w + h * 0.25;
  }
  ctx.restore();
}

// Map a point placed on one layout to another layout (keeps stickers on the same photo or meme).
export function mapPoint(x, y, from, to) {
  if (to === from) return { x, y, k: 1 };
  for (let i = 0; i < Math.min(from.cells.length, to.cells.length); i++) {
    for (const kind of ['photo', 'meme']) {
      const a = from.cells[i][kind], b = to.cells[i][kind];
      if (!a || !b) continue;
      if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) {
        return { x: b.x + ((x - a.x) / a.w) * b.w, y: b.y + ((y - a.y) / a.h) * b.h, k: b.w / a.w };
      }
    }
  }
  return { x: (x / from.W) * to.W, y: (y / from.H) * to.H, k: to.W / from.W };
}

// Image stickers (GIF/PNG) are drawn this many strip units wide per 1 unit of `size`.
export const IMAGE_STICKER_SCALE = 1.5;

function drawStickers(ctx, stickers, from, L, images = {}) {
  for (const s of stickers || []) {
    const p = mapPoint(s.x, s.y, from, L);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(((s.rot || 0) * Math.PI) / 180);
    if (isDrawnSticker(s)) {
      drawStickerAt(ctx, s, s.size * IMAGE_STICKER_SCALE * p.k);
      ctx.restore();
      continue;
    }
    if (s.url) {
      const img = images[s.id];
      if (img) {
        const w = s.size * IMAGE_STICKER_SCALE * p.k;
        const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
        const h = (w * ih) / iw;
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
      }
      ctx.restore();
      continue;
    }
    ctx.font = `${s.size * p.k}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.emoji, 0, 0);
    ctx.restore();
  }
}

async function loadFonts() {
  await Promise.all([
    document.fonts.load(`800 92px ${DISPLAY}`),
    document.fonts.load(`600 40px ${BODY}`),
    document.fonts.load(`700 30px ${BODY}`),
    document.fonts.load(`40px Anton`),
  ]).catch(() => {});
}

// Load a meme/sticker: animated ones are decoded (still = middle frame, anim = all frames).
async function loadVisual(item) {
  if (!item) return { still: null, anim: null };
  if (isAnimated(item)) {
    try {
      const anim = await decodeAnimated(item);
      return { still: anim.frames[Math.floor(anim.frames.length / 2)], anim };
    } catch { /* fall back to a plain image load */ }
  }
  return { still: await loadMemeImage(item.url).catch(() => null), anim: null };
}

// Load every image a render needs once (photos, memes, stickers, and optional burst frames).
export async function prepareAssets({ shots, memes, bursts, stickers }, { withBursts = false } = {}) {
  await loadFonts();
  const imageStickers = (stickers || []).filter((s) => s.url);
  const [photos, memeVis, stickerVis, burstImgs] = await Promise.all([
    Promise.all(shots.map((s) => (s ? loadImage(s.src).catch(() => null) : null))),
    Promise.all(memes.map(loadVisual)),
    Promise.all(imageStickers.map(loadVisual)),
    withBursts
      ? Promise.all((bursts || []).map((b) => (b?.length ? Promise.all(b.map((f) => loadImage(f).catch(() => null))) : null)))
      : null,
  ]);
  return {
    photos,
    memes: memeVis.map((v) => v.still),
    memeAnims: memeVis.map((v) => v.anim),
    stickers: Object.fromEntries(imageStickers.map((s, i) => [s.id, stickerVis[i].still])),
    stickerAnims: Object.fromEntries(imageStickers.map((s, i) => [s.id, stickerVis[i].anim])),
    bursts: burstImgs,
  };
}

// Draw a full strip/story onto ctx. `override` swaps in per-frame images for the boomerang GIF:
// { photos: [img], memes: [img], stickers: { id: img } } (an array is treated as photos).
export function drawStrip(ctx, L, data, assets, override = null) {
  const ov = Array.isArray(override) ? { photos: override } : override || {};
  const { paletteId, customBg, frameId, filterId, header, footer, dateStamp, mode, captions, stickers } = data;
  const pal = paletteById(paletteId, customBg);
  const badges = cellBadges(data);
  const bgFill = canvasBackground(ctx, pal, L.W, L.H);

  ctx.fillStyle = bgFill;
  ctx.fillRect(0, 0, L.W, L.H);
  drawDesign(ctx, L, data.designId, 'back', pal);
  if (frameId === 'film') drawSprockets(ctx, L, pal.ink);

  // Header (photobooth mode puts the title in the footer band instead)
  if (!L.booth) {
  ctx.fillStyle = pal.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `800 ${L.titleSize}px ${DISPLAY}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '-2px';
  ctx.fillText(header || ' ', L.W / 2, L.headerH - L.titleSize * 0.6, L.W - L.rail * 2 - 60 * L.k);
  ctx.globalAlpha = 0.55;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.font = `600 ${L.subSize}px ${BODY}`;
  ctx.fillText(stripSubtitle(mode), L.W / 2, L.headerH - 18 * L.k, L.W - L.rail * 2);
  ctx.globalAlpha = 1;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }

  L.cells.forEach((cell, i) => {
    for (const kind of L.kinds) {
      const img = kind === 'photo' ? (ov.photos?.[i] || assets.photos[i]) : (ov.memes?.[i] || assets.memes[i]);
      const rect = cell[kind];
      const tilt = tiltFor(frameId, i, kind);
      ctx.save();
      if (tilt) {
        ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2);
        ctx.rotate((tilt * Math.PI) / 180);
        ctx.translate(-(rect.x + rect.w / 2), -(rect.y + rect.h / 2));
      }
      drawFrameBack(ctx, rect, frameId, pal, bgFill);
      const inner = innerRect(rect, frameId);
      if (img) drawCover(ctx, img, inner, frameId, kind === 'photo' ? filterId : null);
      else drawPlaceholder(ctx, inner, frameId, pal.ink, kind === 'photo' ? 'No photo' : 'Meme missing');
      if (kind === 'photo') {
        drawCaption(ctx, captions?.[i], inner);
        drawBadges(ctx, badges[i], inner, pal.accent);
      }
      drawFrameFront(ctx, rect, inner, frameId, pal, i);
      ctx.restore();
    }
  });

  drawDesign(ctx, L, data.designId, 'front', pal);
  drawStickers(ctx, stickers, designLayout(data), L, { ...assets.stickers, ...ov.stickers });

  if (L.booth) { drawBoothFooter(ctx, L, pal, header, footer, dateStamp); return; }

  // Footer
  const footY = L.H - L.footerH / 2 + L.footSize * 0.35;
  ctx.fillStyle = pal.ink;
  ctx.textAlign = 'center';
  ctx.font = `600 ${L.footSize}px ${BODY}`;
  ctx.fillText(footer || '', dateStamp ? L.W / 2 - 110 * L.k : L.W / 2, footY, L.W - L.rail * 2 - 340 * L.k);
  if (dateStamp) drawStamp(ctx, todayLabel(), pal.accent, L.stamp.x, L.stamp.y, L.k);
}

// Photobooth footer, MemeTwin's own design: a dashed "ticket" tear line, the aperture mark beside the
// title in a tilted accent pill (the same move as the "meme twin." headline), and a counter line under
// it: FOOTER · 4 SHOTS · DD.MM.YYYY. The live preview (StripView BoothFooter) uses the same metrics.
// Phosphor Icons "Aperture" (bold), 256 x 256 viewBox, MIT licensed. Also used for the app icons.
export const APERTURE_PATH = 'M204.41,51.63a108,108,0,1,0,0,152.74A107.38,107.38,0,0,0,204.41,51.63Zm-17,17A83.85,83.85,0,0,1,196.26,79L169,111.09l-23.3-65.21A83.52,83.52,0,0,1,187.43,68.6Zm-118.85,0a83.44,83.44,0,0,1,51.11-24.2l14.16,39.65L65.71,71.61C66.64,70.59,67.59,69.59,68.58,68.6ZM48,153.7a84.48,84.48,0,0,1,3.4-60.3L92.84,101Zm20.55,33.7A83.94,83.94,0,0,1,59.74,177L87,144.91l23.3,65.21A83.53,83.53,0,0,1,68.58,187.4Zm36.36-63.61,15.18-17.85,23.06,4.21,7.88,22.06-15.17,17.85-23.06-4.21Zm82.49,63.61a83.49,83.49,0,0,1-51.11,24.2L122.15,172l68.14,12.44C189.36,185.41,188.41,186.41,187.43,187.4ZM163.16,155,208,102.3a84.43,84.43,0,0,1-3.41,60.3Z';

export function boothDate(d = new Date()) {
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}
export function boothFooterMetrics(L) {
  const k = L.k;
  const top = L.H - L.footerH;
  const pillH = 78 * k;
  const cy = top + L.footerH * 0.46;
  return {
    k, top, cy, pillH,
    tearY: top + 16 * k, line: 2.5 * k, dash: 12 * k, dashGap: 9 * k,
    size: 50 * k, padX: 30 * k, rot: -3,
    mark: 78 * k, gap: 14 * k,
    meta: 21 * k, metaY: cy + pillH / 2 + 46 * k,
    maxBrand: L.W * 0.66,
  };
}
// Pill + mark colors: the palette's accent (MemeTwin tomato when it has none). White text like the
// app's own pills whenever it's readable at this size (3:1 for large bold text), dark ink otherwise.
export function boothColors(pal) {
  const bg = pal.accent || '#d9381e';
  return { bg, fg: contrast('#fffdfc', bg) >= 3 ? '#fffdfc' : DARK_INK };
}
export function boothMeta({ footer, count, dateStamp }) {
  return [footer?.trim(), `${count} ${count === 1 ? 'SHOT' : 'SHOTS'}`, dateStamp ? boothDate() : null].filter(Boolean).join('  ·  ').toUpperCase();
}
function drawBoothFooter(ctx, L, pal, header, footer, dateStamp) {
  const m = boothFooterMetrics(L);
  const c = boothColors(pal);
  const text = header || 'MEMETWIN';
  ctx.save();

  // Tear line
  ctx.strokeStyle = pal.ink;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = m.line;
  ctx.setLineDash([m.dash, m.dashGap]);
  ctx.beginPath();
  ctx.moveTo(L.rail, m.tearY);
  ctx.lineTo(L.W - L.rail, m.tearY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Mark + pill, centered together
  ctx.font = `800 ${m.size}px ${DISPLAY}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '-1px';
  const maxText = m.maxBrand - m.mark - m.gap - m.padX * 2;
  const tw = Math.min(ctx.measureText(text).width, maxText);
  const pillW = tw + m.padX * 2;
  const x0 = (L.W - (m.mark + m.gap + pillW)) / 2;

  const mx = x0 + m.mark / 2;
  ctx.fillStyle = c.bg;
  ctx.beginPath();
  ctx.arc(mx, m.cy, m.mark / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(mx, m.cy);
  const s = (m.mark * 0.62) / 256;
  ctx.scale(s, s);
  ctx.translate(-128, -128);
  ctx.fillStyle = c.fg;
  ctx.fill(new Path2D(APERTURE_PATH));
  ctx.restore();

  ctx.save();
  ctx.translate(x0 + m.mark + m.gap + pillW / 2, m.cy);
  ctx.rotate((m.rot * Math.PI) / 180);
  ctx.fillStyle = c.bg;
  roundRect(ctx, -pillW / 2, -m.pillH / 2, pillW, m.pillH, m.pillH / 2);
  ctx.fill();
  ctx.fillStyle = c.fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, m.size * 0.06, maxText);
  ctx.restore();
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  // Counter line
  const meta = boothMeta({ footer, count: L.cells.length, dateStamp });
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.7;
  ctx.font = `600 ${m.meta}px ${BODY}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${m.meta * 0.18}px`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(meta, L.W / 2, m.metaY, L.W - L.rail * 2 - 20 * m.k);
  ctx.restore();
}

/**
 * Render the finished strip to a canvas: in the chosen size ('design') or as a 9:16 Story.
 * @param {'design'|'story'} format
 */
export async function renderStrip(data, format = 'design') {
  const L = format === 'story' ? storyLayout(data) : designLayout(data);
  const assets = await prepareAssets(data);
  const canvas = document.createElement('canvas');
  canvas.width = L.W;
  canvas.height = L.H;
  drawStrip(canvas.getContext('2d'), L, data, assets);
  return canvas;
}

export function canvasToBlob(canvas, type = 'image/png') {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), type));
}

// Picker thumbnail for a strip design: a 3-pair strip with soft sample "photos", drawn the same way as exports.
const thumbs = new Map();
export function designThumbUrl(design, width = 150) {
  if (thumbs.has(design.id)) return thumbs.get(design.id);
  const L = makeLayout({ W: 1200, ratio: 4 / 3, count: 3, memes: true });
  const pal = resolvePalette(design.look.paletteId, design.look.customBg);
  const frameId = design.look.frameId;
  const s = width / L.W;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.round(L.H * s);
  const ctx = canvas.getContext('2d');
  ctx.scale(s, s);
  const bgFill = canvasBackground(ctx, pal, L.W, L.H);
  ctx.fillStyle = bgFill;
  ctx.fillRect(0, 0, L.W, L.H);
  drawDesign(ctx, L, design.id, 'back', pal);
  if (frameId === 'film') drawSprockets(ctx, L, pal.ink);
  ctx.fillStyle = pal.ink;
  roundRect(ctx, L.W * 0.28, L.headerH * 0.32, L.W * 0.44, L.titleSize * 0.6, 24);
  ctx.fill();
  const mono = /bw|noir|sepia/.test(design.look.filterId || '');
  L.cells.forEach((cell, i) => {
    for (const kind of L.kinds) {
      const rect = cell[kind];
      const tilt = tiltFor(frameId, i, kind);
      ctx.save();
      if (tilt) { ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2); ctx.rotate((tilt * Math.PI) / 180); ctx.translate(-(rect.x + rect.w / 2), -(rect.y + rect.h / 2)); }
      drawFrameBack(ctx, rect, frameId, pal, bgFill);
      const inner = innerRect(rect, frameId);
      ctx.save();
      photoPath(ctx, inner, frameId);
      ctx.clip();
      const g = ctx.createLinearGradient(0, inner.y, 0, inner.y + inner.h);
      const tones = mono ? ['#d8d8d8', '#7a7a7a'] : kind === 'photo' ? ['#bfe0f2', '#9bcf8f'] : ['#ffd3b0', '#f08a6b'];
      g.addColorStop(0, tones[0]); g.addColorStop(1, tones[1]);
      ctx.fillStyle = g;
      ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
      ctx.fillStyle = mono ? '#555' : kind === 'photo' ? '#e9785f' : '#7a3b2e';
      ctx.beginPath(); ctx.arc(inner.x + inner.w / 2, inner.y + inner.h * 0.48, inner.h * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.roundRect(inner.x + inner.w * 0.34, inner.y + inner.h * 0.66, inner.w * 0.32, inner.h * 0.5, inner.h * 0.15); ctx.fill();
      ctx.restore();
      drawFrameFront(ctx, rect, inner, frameId, pal, i);
      ctx.restore();
    }
  });
  drawDesign(ctx, L, design.id, 'front', pal);
  const url = canvas.toDataURL('image/png');
  thumbs.set(design.id, url);
  return url;
}
