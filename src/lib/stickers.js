// Fun stickers drawn in code (original art, sharp at any size, nothing to download):
//   art  - meme gear: deal-with-it shades, gold chain, crown, laser eye, clown nose...
//          and glossy 3D emoticon faces (lib/faces.js)
//   text - speech/thought bubbles, a comic burst, labels and big meme words (editable text)
// Both the strip renderer (lib/strip.js), the Meme Maker (lib/memeMaker.js) and the live previews use
// drawStickerAt(), so stickers look the same on screen and in the saved file.
import { FACES } from './faces.js';

const ANTON = 'Anton, Impact, "Arial Black", sans-serif';
const BODY = '"Geist Variable", system-ui, -apple-system, "Segoe UI", sans-serif';

// ── Helpers ───────────────────────────────────────────────
function path(ctx, d, fill, stroke, lw) {
  const p = new Path2D(d);
  if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 3; ctx.lineJoin = 'round'; ctx.stroke(p); }
}
function circle(ctx, x, y, r, fill, stroke, lw) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 3; ctx.stroke(); }
}
function drop(ctx, x, y, s, fill) {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.bezierCurveTo(x + s, y, x + s * 0.8, y + s * 1.2, x, y + s * 1.2);
  ctx.bezierCurveTo(x - s * 0.8, y + s * 1.2, x - s, y, x, y - s);
  ctx.fillStyle = fill;
  ctx.fill();
  circle(ctx, x - s * 0.3, y + s * 0.35, s * 0.18, 'rgba(255,255,255,0.75)');
}
function line(ctx, x1, y1, x2, y2, stroke, lw) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.stroke();
}

// ── Art stickers: { id, name, w, h, draw(ctx) } in their own unit box ──
export const ART = [
  { id: 'shades', name: 'Deal with it', w: 120, h: 34, draw: (c) => {
    c.fillStyle = '#111';
    c.fillRect(0, 0, 120, 8);
    for (const x of [6, 66]) {
      c.fillRect(x, 8, 48, 12); c.fillRect(x + 6, 20, 36, 7); c.fillRect(x + 12, 27, 24, 7);
      c.fillStyle = '#fff'; c.fillRect(x + 8, 10, 6, 6); c.fillRect(x + 16, 16, 6, 5); c.fillStyle = '#111';
    }
  } },
  { id: 'chain', name: 'Gold chain', w: 120, h: 112, draw: (c) => {
    for (let t = 0; t <= 1.0001; t += 1 / 16) {
      const x = 8 + 104 * t, y = 8 + 66 * (1 - (2 * t - 1) ** 2);
      circle(c, x, y, 5.5, '#f5c542', '#a87a12', 2.5);
    }
    circle(c, 60, 92, 18, '#f5c542', '#a87a12', 3);
    c.fillStyle = '#7a5608'; c.font = `bold 24px ${BODY}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 60, 93);
  } },
  { id: 'crown', name: 'Crown', w: 100, h: 72, draw: (c) => {
    path(c, 'M6 66 L10 16 L30 40 L50 6 L70 40 L90 16 L94 66 Z', '#f5c542', '#a87a12', 3);
    c.fillStyle = '#e0a800'; c.fillRect(6, 54, 88, 12);
    circle(c, 30, 60, 4.5, '#e3262f'); circle(c, 50, 60, 4.5, '#2f7bff'); circle(c, 70, 60, 4.5, '#e3262f');
    for (const [x, y] of [[10, 16], [50, 6], [90, 16]]) circle(c, x, y, 5, '#fff3b0', '#a87a12', 2);
  } },
  { id: 'partyhat', name: 'Party hat', w: 74, h: 100, draw: (c) => {
    c.save();
    c.beginPath(); c.moveTo(37, 8); c.lineTo(68, 90); c.lineTo(6, 90); c.closePath();
    c.fillStyle = '#ff4fa3'; c.fill(); c.clip();
    for (let k = -2; k < 8; k++) line(c, -10, 20 + k * 18, 90, -10 + k * 18 + 40, k % 2 ? '#ffd34d' : '#41d1ff', 7);
    c.restore();
    c.beginPath(); c.ellipse(37, 90, 33, 7, 0, 0, Math.PI * 2); c.fillStyle = '#ffd34d'; c.fill();
    circle(c, 37, 8, 8, '#ffd34d', '#e09d00', 2);
  } },
  { id: 'halo', name: 'Halo', w: 100, h: 40, draw: (c) => {
    c.beginPath(); c.ellipse(50, 20, 42, 12, 0, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(255,220,80,0.45)'; c.lineWidth = 14; c.stroke();
    c.strokeStyle = '#ffd34d'; c.lineWidth = 6; c.stroke();
  } },
  { id: 'horns', name: 'Devil horns', w: 120, h: 60, draw: (c) => {
    const horn = 'M18 58 C6 32 14 10 32 2 C28 22 34 40 44 56 Z';
    path(c, horn, '#e3262f', '#8b0f14', 2.5);
    c.save(); c.translate(120, 0); c.scale(-1, 1); path(c, horn, '#e3262f', '#8b0f14', 2.5); c.restore();
  } },
  { id: 'laser', name: 'Laser eye', w: 170, h: 44, draw: (c) => {
    line(c, 22, 22, 170, 22, 'rgba(255,30,30,0.35)', 20);
    line(c, 22, 22, 170, 22, '#ff2a2a', 9);
    line(c, 22, 22, 170, 22, '#fff', 3);
    circle(c, 22, 22, 20, 'rgba(255,40,40,0.45)');
    circle(c, 22, 22, 11, '#ff2a2a');
    circle(c, 22, 22, 6, '#fff');
  } },
  { id: 'clownnose', name: 'Clown nose', w: 60, h: 60, draw: (c) => {
    circle(c, 30, 30, 27, '#e3262f', '#9c1017', 2);
    circle(c, 21, 20, 7, 'rgba(255,255,255,0.75)');
  } },
  { id: 'mustache', name: 'Mustache', w: 120, h: 46, draw: (c) => {
    path(c, 'M60 14 C50 2 28 2 16 16 C8 26 0 26 0 18 C0 34 26 44 46 34 C54 30 58 24 60 22 C62 24 66 30 74 34 C94 44 120 34 120 18 C120 26 112 26 104 16 C92 2 70 2 60 14 Z', '#2b1d14');
  } },
  { id: 'tears', name: 'Crying', w: 60, h: 100, draw: (c) => {
    drop(c, 30, 14, 12, '#4fb4ff'); drop(c, 24, 48, 10, '#4fb4ff'); drop(c, 33, 78, 9, '#4fb4ff');
  } },
  { id: 'sweat', name: 'Sweat drop', w: 50, h: 66, draw: (c) => drop(c, 25, 22, 20, '#6cc6ff') },
  { id: 'blush', name: 'Blush', w: 120, h: 40, draw: (c) => {
    for (const x of [25, 95]) { c.beginPath(); c.ellipse(x, 20, 22, 12, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(255,105,140,0.55)'; c.fill(); }
  } },
  { id: 'catears', name: 'Cat ears', w: 120, h: 52, draw: (c) => {
    const ear = (x, flip) => {
      c.save(); c.translate(x, 0); if (flip) c.scale(-1, 1);
      path(c, 'M0 50 L8 2 L40 34 Z', '#2b2b33', '#111', 2); path(c, 'M8 42 L12 14 L30 32 Z', '#ff9cc0');
      c.restore();
    };
    ear(6, false); ear(114, true);
  } },
  { id: 'bow', name: 'Bow', w: 100, h: 52, draw: (c) => {
    path(c, 'M50 26 L6 4 L6 48 Z', '#ff4fa3', '#c41e6e', 2.5);
    path(c, 'M50 26 L94 4 L94 48 Z', '#ff4fa3', '#c41e6e', 2.5);
    circle(c, 50, 26, 10, '#ff7dbd', '#c41e6e', 2.5);
  } },
  { id: 'heart', name: 'Heart', w: 100, h: 90, draw: (c) => path(c, 'M50 86 C20 62 3 45 3 27 C3 12 14 3 28 3 C39 3 46 10 50 18 C54 10 61 3 72 3 C86 3 97 12 97 27 C97 45 80 62 50 86 Z', '#ff3b5c', '#b0102e', 3) },
  { id: 'sparkle', name: 'Sparkle', w: 100, h: 100, draw: (c) => {
    const star = 'M50 0 C54 36 64 46 100 50 C64 54 54 64 50 100 C46 64 36 54 0 50 C36 46 46 36 50 0 Z';
    path(c, star, '#ffd34d', '#e09d00', 2);
    c.save(); c.translate(70, 6); c.scale(0.3, 0.3); path(c, star, '#fff6c4'); c.restore();
  } },
  { id: 'fire', name: 'Fire', w: 80, h: 100, draw: (c) => {
    path(c, 'M40 98 C14 98 4 78 8 60 C12 44 26 38 24 18 C38 26 46 40 44 54 C50 46 54 38 52 28 C66 40 76 56 74 72 C72 88 60 98 40 98 Z', '#ff6a1f');
    path(c, 'M40 96 C28 96 22 86 24 76 C26 66 34 62 34 50 C42 58 46 66 44 74 C50 70 52 64 52 58 C58 66 60 74 58 82 C56 92 48 96 40 96 Z', '#ffd34d');
  } },
  { id: 'star', name: 'Star', w: 100, h: 96, draw: (c) => path(c, 'M50 4 L62 36 L96 37 L69 58 L79 92 L50 72 L21 92 L31 58 L4 37 L38 36 Z', '#ffd34d', '#e0a800', 3) },
  { id: 'circle', name: 'Red circle', w: 100, h: 100, draw: (c) => {
    c.beginPath(); c.ellipse(50, 50, 44, 40, -0.15, 0.2, Math.PI * 2 + 0.05);
    c.strokeStyle = '#ff1e1e'; c.lineWidth = 6; c.lineCap = 'round'; c.stroke();
  } },
  { id: 'arrow', name: 'Red arrow', w: 120, h: 60, draw: (c) => path(c, 'M2 24 L78 24 L78 6 L118 30 L78 54 L78 36 L2 36 Z', '#ff1e1e', '#a30000', 2) },
];

// ── Text stickers ─────────────────────────────────────────
export const TEXT_STYLES = {
  bubble: { name: 'Speech bubble', text: 'wait what' },
  thought: { name: 'Thought bubble', text: 'is this the one?' },
  burst: { name: 'Burst', text: 'POW!' },
  label: { name: 'Label', text: 'main character' },
  word: { name: 'Word art', text: 'LOL' },
};
// Emoji tab, by mood. (Emoji draw with the device's own emoji font.)
export const EMOJI_SETS = [
  { name: 'Faces', list: ['😂', '🤣', '😭', '😍', '🥰', '😘', '😎', '🤩', '🥳', '😜', '🤪', '😏', '😳', '🥺', '😱', '😬', '🙄', '😤', '😡', '🤬', '🤯', '😴', '🤤', '🤢', '🤮', '🥶', '🥵', '😇', '🤠', '🤡', '🤓', '🧐', '🤫', '🤭', '🫣', '🫢', '😶‍🌫️', '🫠', '💀', '👻', '👽', '🤖', '😈', '💩'] },
  { name: 'Hands', list: ['👍', '👎', '👏', '🙌', '🙏', '✌️', '🤞', '🤟', '🤘', '👌', '🤌', '👉', '👈', '☝️', '💪', '🫶', '🤙', '👋', '🫡', '🫵'] },
  { name: 'Love', list: ['❤️', '🩷', '🧡', '💛', '💚', '💙', '💜', '🖤', '💕', '💖', '💘', '💔', '💋', '😻', '🌹'] },
  { name: 'Party', list: ['🎉', '🎊', '🥳', '🎈', '🎂', '🍾', '🥂', '🎁', '🪩', '🎤', '🎧', '🎮', '🏆', '🥇', '👑'] },
  { name: 'Things', list: ['🕶️', '🧢', '🎀', '💍', '💎', '💸', '💰', '📸', '🍕', '🍔', '🍟', '🌮', '🍩', '🧋', '☕', '🍿', '🥑', '🍓'] },
  { name: 'Effects', list: ['🔥', '✨', '⭐', '🌟', '💥', '💫', '💯', '💢', '💦', '💨', '💤', '💬', '💭', '❗', '❓', '‼️', '⁉️', '🚨', '⚡', '🌈'] },
  { name: 'Animals', list: ['🐸', '🐶', '🐱', '🐵', '🙈', '🙉', '🙊', '🐷', '🦆', '🐧', '🦄', '🐻', '🐼', '🐨', '🦖', '🐍', '🦋', '🐌'] },
];

export const WORDS = ['LOL', 'OMG', 'BRUH', 'SUS', 'NO WAY', 'SLAY', 'W', 'L', 'IYKYK', 'FR FR', 'CAUGHT IN 4K', 'ICONIC'];
export const WORD_COLORS = ['#ffe14d', '#ffffff', '#ff6fb5', '#5ce1ff', '#7dff8a', '#ff5a3c'];

const measureCtx = () => (measureCtx.c ||= document.createElement('canvas').getContext('2d'));
function wrap(ctx, text, maxW) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const t = line ? `${line} ${w}` : w;
      if (ctx.measureText(t).width <= maxW || !line) line = t;
      else { lines.push(line); line = w; }
    }
    lines.push(line);
  }
  return lines.filter((l, i, a) => l || a.length === 1).slice(0, 4);
}

// Layout of a text sticker in units: { w, h, draw(ctx) }.
function textLayout(s) {
  const style = s.style || 'bubble';
  const text = (s.text ?? TEXT_STYLES[style]?.text ?? '').trim() || ' ';
  const ctx = measureCtx();
  if (style === 'word') {
    const size = 64;
    ctx.font = `${size}px ${ANTON}`;
    const lines = wrap(ctx, text.toUpperCase(), 520);
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 24;
    const h = lines.length * size * 1.05 + 20;
    return { w, h, draw: (c) => {
      c.font = `${size}px ${ANTON}`; c.textAlign = 'center'; c.textBaseline = 'top'; c.lineJoin = 'round';
      lines.forEach((l, i) => {
        const y = 10 + i * size * 1.05;
        c.lineWidth = 12; c.strokeStyle = '#111'; c.strokeText(l, w / 2, y);
        c.fillStyle = s.color || '#ffe14d'; c.fillText(l, w / 2, y);
      });
    } };
  }
  const burst = style === 'burst';
  const size = burst ? 46 : 34;
  const font = burst ? `${size}px ${ANTON}` : `700 ${size}px ${BODY}`;
  ctx.font = font;
  const lines = wrap(ctx, burst ? text.toUpperCase() : text, 340);
  const tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const th = lines.length * size * 1.2;
  const pad = style === 'label' ? 18 : burst ? 46 : 26;
  const bw = tw + pad * 2, bh = th + (style === 'label' ? 22 : pad * 1.3);
  const tail = style === 'bubble' ? 30 : style === 'thought' ? 34 : 0;
  const w = bw + 8, h = bh + tail + 8;
  const ink = style === 'label' ? '#ffffff' : burst ? '#c4161c' : '#111111';
  return { w, h, draw: (c) => {
    c.save();
    c.translate(4, 4);
    c.lineJoin = 'round';
    if (style === 'bubble') {
      c.beginPath();
      c.roundRect(0, 0, bw, bh, 26);
      c.moveTo(bw * 0.22, bh - 2); c.lineTo(bw * 0.14, bh + tail); c.lineTo(bw * 0.38, bh - 2);
      c.fillStyle = '#fff'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#111'; c.stroke();
      c.fillRect(bw * 0.22 + 3, bh - 6, bw * 0.16 - 6, 8); // hide the seam between bubble and tail
    } else if (style === 'thought') {
      c.beginPath(); c.roundRect(0, 0, bw, bh, bh / 2);
      c.fillStyle = '#fff'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#111'; c.stroke();
      circle(c, bw * 0.22, bh + 10, 9, '#fff', '#111', 4);
      circle(c, bw * 0.14, bh + tail - 6, 6, '#fff', '#111', 4);
    } else if (burst) {
      const cx = bw / 2, cy = bh / 2, n = 14;
      c.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? 0.78 : 1;
        c.lineTo(cx + Math.cos(a) * (bw / 2) * r, cy + Math.sin(a) * (bh / 2) * r);
      }
      c.closePath();
      c.fillStyle = '#ffe14d'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#c4161c'; c.stroke();
    } else {
      c.beginPath(); c.roundRect(0, 0, bw, bh, bh / 2);
      c.fillStyle = s.color || '#111'; c.fill();
    }
    c.font = font; c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
    lines.forEach((l, i) => c.fillText(l, bw / 2, bh / 2 - th / 2 + size * 0.6 + i * size * 1.2));
    c.restore();
  } };
}

const artById = (id) => ART.find((a) => a.id === id) || FACES.find((a) => a.id === id);
const layoutCache = new Map();
function layoutOf(s) {
  if (s.art) { const a = artById(s.art); return a ? { w: a.w, h: a.h, draw: a.draw } : null; }
  const key = JSON.stringify([s.style, s.text, s.color]);
  if (!layoutCache.has(key)) { layoutCache.set(key, textLayout(s)); if (layoutCache.size > 200) layoutCache.delete(layoutCache.keys().next().value); }
  return layoutCache.get(key);
}

export const isDrawnSticker = (s) => !!(s && (s.art || s.style));

/** Draw a drawn sticker centered on the current origin, `width` px wide. Returns its height. */
export function drawStickerAt(ctx, s, width) {
  const lay = layoutOf(s);
  if (!lay) return 0;
  const k = width / lay.w;
  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-lay.w / 2, -lay.h / 2);
  lay.draw(ctx);
  ctx.restore();
  return lay.h * k;
}

/** Height / width of a drawn sticker (for previews). */
export function stickerAspect(s) {
  const lay = layoutOf(s);
  return lay ? lay.h / lay.w : 1;
}

// Preview images for the DOM (sticker tray + draggable stickers): the same drawing, cached.
const previewCache = new Map();
export function stickerPreviewUrl(s, width = 240) {
  const key = JSON.stringify([s.art, s.style, s.text, s.color, width]);
  if (previewCache.has(key)) return previewCache.get(key);
  const lay = layoutOf(s);
  if (!lay) return '';
  const c = document.createElement('canvas');
  c.width = width;
  c.height = Math.max(1, Math.round((width * lay.h) / lay.w));
  const ctx = c.getContext('2d');
  ctx.translate(c.width / 2, c.height / 2);
  drawStickerAt(ctx, s, width);
  const url = c.toDataURL('image/png');
  // Only cache once the sticker fonts are ready, so previews never stay in a fallback font.
  if (s.art || (document.fonts?.check?.(`20px Anton`) && document.fonts?.check?.(`700 20px "Geist Variable"`))) previewCache.set(key, url);
  return url;
}

export function stickerFontsReady() {
  return Promise.all([document.fonts.load(`64px Anton`), document.fonts.load(`700 34px "Geist Variable"`)]).catch(() => {});
}

// ── Uploaded images as stickers ───────────────────────────
// PNG/WebP keep transparency; big images are scaled down (max 900 px). Animated GIFs stay animated.
export async function fileToSticker(file) {
  if (!file.type.startsWith('image/')) throw new Error('Pick an image (PNG, JPG, WebP or GIF).');
  if (file.size > 15 * 1024 * 1024) throw new Error('That image is over 15 MB. Try a smaller one.');
  const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  const name = file.name.replace(/\.[^.]+$/, '');
  if (file.type === 'image/gif') return { url: dataUrl, animated: true, format: 'gif', name };
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('That image couldn’t be opened.')); i.src = dataUrl; });
  const s = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s);
  c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const keepAlpha = file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/svg+xml';
  return { url: c.toDataURL(keepAlpha ? 'image/png' : 'image/jpeg', 0.9), name, upload: true };
}
