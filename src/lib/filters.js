// Per-pixel photo filters for the PNG export (ctx.filter isn't supported in every browser, e.g. older Safari).
// Applies the same recipe as the live preview (config.js FILTERS + components/FilterLayers.jsx):
// CSS filter functions with the spec's color matrices, then tint, vignette and grain.
import { filterById } from '../config.js';

const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

// 3x3 color matrices from the Filter Effects spec (sRGB, 0-255).
function matrix(name, a) {
  const i = 1 - a;
  if (name === 'grayscale') return [
    0.2126 + 0.7874 * i, 0.7152 - 0.7152 * i, 0.0722 - 0.0722 * i,
    0.2126 - 0.2126 * i, 0.7152 + 0.2848 * i, 0.0722 - 0.0722 * i,
    0.2126 - 0.2126 * i, 0.7152 - 0.7152 * i, 0.0722 + 0.9278 * i,
  ];
  if (name === 'sepia') return [
    0.393 + 0.607 * i, 0.769 - 0.769 * i, 0.189 - 0.189 * i,
    0.349 - 0.349 * i, 0.686 + 0.314 * i, 0.168 - 0.168 * i,
    0.272 - 0.272 * i, 0.534 - 0.534 * i, 0.131 + 0.869 * i,
  ];
  if (name === 'saturate') return [
    0.213 + 0.787 * a, 0.715 - 0.715 * a, 0.072 - 0.072 * a,
    0.213 - 0.213 * a, 0.715 + 0.285 * a, 0.072 - 0.072 * a,
    0.213 - 0.213 * a, 0.715 - 0.715 * a, 0.072 + 0.928 * a,
  ];
  if (name === 'hue-rotate') {
    const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    return [
      0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
      0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283,
      0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
    ];
  }
  return null;
}

const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);

// Blend one channel (0-1): base a with color b.
function blend(mode, a, b) {
  if (mode === 'multiply') return a * b;
  if (mode === 'screen') return 1 - (1 - a) * (1 - b);
  if (mode === 'soft-light') {
    if (b <= 0.5) return a - (1 - 2 * b) * a * (1 - a);
    const d = a <= 0.25 ? ((16 * a - 12) * a + 4) * a : Math.sqrt(a);
    return a + (2 * b - 1) * (d - a);
  }
  return b; // normal
}

export function applyFilter(ctx, x, y, w, h, filterId) {
  const f = filterById(filterId);
  if (!f.ops?.length && !f.tint && !f.vignette && !f.grain) return;
  const img = ctx.getImageData(x, y, w, h);
  const d = img.data;
  const ops = (f.ops || []).map(([n, v]) => ({ n, v, m: matrix(n, v) }));
  const tint = f.tint && { c: hex(f.tint[0]), a: f.tint[1], mode: f.tint[2] || 'normal' };
  const vig = f.vignette || 0, grain = f.grain || 0;
  const cx = w / 2, cy = h / 2;

  for (let p = 0, idx = 0; p < d.length; p += 4, idx++) {
    let r = d[p], g = d[p + 1], b = d[p + 2];
    for (const o of ops) {
      if (o.m) {
        const m = o.m;
        const nr = m[0] * r + m[1] * g + m[2] * b, ng = m[3] * r + m[4] * g + m[5] * b, nb = m[6] * r + m[7] * g + m[8] * b;
        r = clamp(nr); g = clamp(ng); b = clamp(nb);
      } else if (o.n === 'brightness') {
        r = clamp(r * o.v); g = clamp(g * o.v); b = clamp(b * o.v);
      } else if (o.n === 'contrast') {
        const k = o.v, off = (0.5 - 0.5 * k) * 255;
        r = clamp(r * k + off); g = clamp(g * k + off); b = clamp(b * k + off);
      }
    }
    if (tint) {
      const ch = [r / 255, g / 255, b / 255];
      for (let k = 0; k < 3; k++) ch[k] += (blend(tint.mode, ch[k], tint.c[k]) - ch[k]) * tint.a;
      r = clamp(ch[0] * 255); g = clamp(ch[1] * 255); b = clamp(ch[2] * 255);
    }
    if (vig) {
      // Same falloff as the preview: radial-gradient(ellipse farthest-corner, transparent 45%, black vig 100%).
      const px = idx % w, py = (idx / w) | 0;
      const dx = (px - cx) / cx, dy = (py - cy) / cy;
      const dist = Math.sqrt(dx * dx + dy * dy) / Math.SQRT2;
      const a = dist <= 0.45 ? 0 : vig * Math.min(1, (dist - 0.45) / 0.55);
      r *= 1 - a; g *= 1 - a; b *= 1 - a;
    }
    if (grain) {
      const n = (Math.random() * 2 - 1) * grain * 110;
      r = clamp(r + n); g = clamp(g + n); b = clamp(b + n);
    }
    d[p] = r; d[p + 1] = g; d[p + 2] = b;
  }
  ctx.putImageData(img, x, y);
}
