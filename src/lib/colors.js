// Color helpers: hex/RGB conversion, readable text color, and solid/gradient strip backgrounds
// that render identically in CSS (live preview) and on canvas (PNG/GIF export).
import { PALETTE } from '../config.js';

export const DARK_INK = '#1b2130';
export const LIGHT_INK = '#fbf8f2';

export function hexToRgb(hex) {
  let h = String(hex || '').replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex({ r, g, b }) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function isHex(v) {
  return !!hexToRgb(v);
}

function luminance(hex) {
  const { r, g, b } = hexToRgb(hex) || { r: 0, g: 0, b: 0 };
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

// Pick dark or light text for a set of background colors (uses the worst case across stops).
export function autoInk(stops) {
  const worst = (ink) => Math.min(...stops.map((s) => contrast(ink, s)));
  return worst(DARK_INK) >= worst(LIGHT_INK) ? DARK_INK : LIGHT_INK;
}

const ACCENT = '#d9381e';

/**
 * Resolve the strip background for a palette id, or the custom background when id === 'custom'.
 * Returns { id, stops, angle, gradient, bg, ink, accent, neon, css }.
 */
export function resolvePalette(paletteId, customBg) {
  let base;
  if (paletteId === 'custom' && customBg) {
    const gradient = customBg.type === 'gradient';
    const stops = gradient ? [customBg.from, customBg.to].filter(isHex) : [customBg.color].filter(isHex);
    const safe = stops.length ? stops : ['#f6ecd9'];
    const ink = customBg.ink === 'dark' ? DARK_INK : customBg.ink === 'light' ? LIGHT_INK : autoInk(safe);
    base = { id: 'custom', stops: safe, angle: customBg.angle ?? 160, ink, accent: null };
  } else {
    const p = PALETTE.find((x) => x.id === paletteId) || PALETTE[0];
    const stops = p.gradient || [p.bg];
    base = { id: p.id, stops, angle: p.angle ?? 160, ink: p.ink || autoInk(stops), accent: p.accent || null, neon: p.neon };
  }
  const gradient = base.stops.length > 1;
  const bg = base.stops[0];
  // Stamp/badge accent: brand red unless it would be hard to read on this background.
  const accent = base.accent || (Math.min(...base.stops.map((s) => contrast(ACCENT, s))) >= 2.4 ? ACCENT : base.ink);
  const css = gradient ? `linear-gradient(${base.angle}deg, ${base.stops.join(', ')})` : bg;
  return { ...base, gradient, bg, accent, neon: base.neon || '#ff4fa3', css };
}

// Canvas fill for the whole W x H strip, matching CSS linear-gradient(angle) semantics.
export function canvasBackground(ctx, pal, W, H) {
  if (!pal.gradient) return pal.bg;
  const a = (pal.angle * Math.PI) / 180;
  const dx = Math.sin(a), dy = -Math.cos(a);
  const half = (Math.abs(W * dx) + Math.abs(H * dy)) / 2;
  const cx = W / 2, cy = H / 2;
  const g = ctx.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
  pal.stops.forEach((s, i) => g.addColorStop(i / (pal.stops.length - 1), s));
  return g;
}
