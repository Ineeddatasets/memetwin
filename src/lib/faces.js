// Glossy 3D emoticon faces, drawn in code (original art, sharp at any size, nothing to download).
// Each face is built from parts: a shiny ball, eyes, brows, a mouth, and extras like cartoon glove hands,
// tears, hearts or shades. Same { id, name, w, h, draw } shape as ART in lib/stickers.js.
const W = 200, H = 200, CX = 100, CY = 104, R = 70;

const COLORS = {
  yellow: { light: '#fff7a8', mid: '#ffcf24', dark: '#f09a00', edge: '#b86400', ink: '#4a2600' },
  blue: { light: '#b5ecff', mid: '#36a2ff', dark: '#0d63dd', edge: '#06378f', ink: '#04204f' },
  red: { light: '#ffc2a8', mid: '#ff5a36', dark: '#d81e12', edge: '#8c0a06', ink: '#3d0400' },
  green: { light: '#e2ffb0', mid: '#9be04a', dark: '#4f9e1c', edge: '#2c650c', ink: '#1a3a05' },
  purple: { light: '#e9c8ff', mid: '#a95cff', dark: '#6a22d6', edge: '#3e0e8c', ink: '#1f0547' },
  pink: { light: '#ffd6ea', mid: '#ff8cc6', dark: '#e2479b', edge: '#a41b63', ink: '#4a0628' },
};
const MOUTH = '#7a1622', TONGUE = '#ff6f86', TEAR = '#5fc8ff', HEART = '#ff2f6d';

// ── Small helpers ─────────────────────────────────────────
function ell(c, x, y, rx, ry, fill, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}
function stroke(c, color, lw, draw) {
  c.beginPath();
  draw();
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
}
function shape(c, fill, outline, lw, draw) {
  c.beginPath();
  draw();
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (outline) { c.strokeStyle = outline; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); }
}
function heartPath(c, x, y, s) {
  c.moveTo(x, y + s * 0.9);
  c.bezierCurveTo(x - s * 1.4, y, x - s * 0.9, y - s * 1.1, x, y - s * 0.4);
  c.bezierCurveTo(x + s * 0.9, y - s * 1.1, x + s * 1.4, y, x, y + s * 0.9);
}
function heart(c, x, y, s, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  const g = c.createRadialGradient(-s * 0.4, -s * 0.5, s * 0.1, 0, 0, s * 1.3);
  g.addColorStop(0, '#ff9fbf'); g.addColorStop(0.5, HEART); g.addColorStop(1, '#b8003c');
  shape(c, g, '#8a0030', s * 0.08, () => heartPath(c, 0, 0, s));
  ell(c, -s * 0.45, -s * 0.35, s * 0.22, s * 0.13, 'rgba(255,255,255,0.75)', -0.6);
  c.restore();
}
function starPath(c, x, y, r) {
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
}
function drop(c, x, y, s) {
  const g = c.createLinearGradient(x, y - s, x, y + s * 1.2);
  g.addColorStop(0, '#bff0ff'); g.addColorStop(1, '#1f9be8');
  shape(c, g, '#1477c2', s * 0.12, () => {
    c.moveTo(x, y - s);
    c.bezierCurveTo(x + s, y, x + s * 0.8, y + s * 1.2, x, y + s * 1.2);
    c.bezierCurveTo(x - s * 0.8, y + s * 1.2, x - s, y, x, y - s);
  });
  ell(c, x - s * 0.3, y + s * 0.35, s * 0.18, s * 0.26, 'rgba(255,255,255,0.8)');
}

// ── The shiny ball ────────────────────────────────────────
function ball(c, k) {
  const g = c.createRadialGradient(CX - R * 0.35, CY - R * 0.4, R * 0.08, CX, CY, R * 1.02);
  g.addColorStop(0, k.light); g.addColorStop(0.45, k.mid); g.addColorStop(0.86, k.dark); g.addColorStop(1, k.edge);
  ell(c, CX, CY, R, R, g);
  // Bounce light along the bottom, then the glossy top highlight.
  const b = c.createRadialGradient(CX, CY + R * 0.95, 0, CX, CY + R * 0.95, R * 0.7);
  b.addColorStop(0, 'rgba(255,255,255,0.35)'); b.addColorStop(1, 'rgba(255,255,255,0)');
  ell(c, CX, CY + R * 0.7, R * 0.7, R * 0.3, b);
  const t = c.createLinearGradient(0, CY - R * 0.95, 0, CY - R * 0.25);
  t.addColorStop(0, 'rgba(255,255,255,0.9)'); t.addColorStop(1, 'rgba(255,255,255,0)');
  ell(c, CX - R * 0.05, CY - R * 0.6, R * 0.6, R * 0.33, t);
}

// ── Eyes (centers at CX ± 25, ey) ─────────────────────────
const EY = CY - 14, EX = 25;
function eyeWhite(c, x, y, rx, ry) {
  const g = c.createLinearGradient(0, y - ry, 0, y + ry);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d9e2ec');
  ell(c, x, y, rx, ry, g);
  c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1.5; c.stroke();
}
function pupil(c, x, y, r, iris) {
  if (iris) {
    const g = c.createRadialGradient(x, y + r * 0.3, 0, x, y, r * 1.6);
    g.addColorStop(0, '#9fe3ff'); g.addColorStop(1, iris);
    ell(c, x, y, r * 1.6, r * 1.6, g);
  }
  ell(c, x, y, r, r, '#120a05');
  ell(c, x - r * 0.4, y - r * 0.45, r * 0.38, r * 0.38, '#fff');
}
const EYES = {
  round: (c) => { for (const s of [-1, 1]) { eyeWhite(c, CX + s * EX, EY, 13, 17); pupil(c, CX + s * EX + 2, EY + 3, 7); } },
  big: (c) => { for (const s of [-1, 1]) { eyeWhite(c, CX + s * EX, EY - 2, 16, 21); pupil(c, CX + s * EX + s * 1, EY + 2, 6.5, '#1e6fd9'); } },
  wide: (c) => { for (const s of [-1, 1]) { eyeWhite(c, CX + s * EX, EY - 2, 17, 21); pupil(c, CX + s * EX, EY - 2, 4.5); } },
  roll: (c) => { for (const s of [-1, 1]) { eyeWhite(c, CX + s * EX, EY, 14, 17); pupil(c, CX + s * EX + 3, EY - 9, 7); } },
  side: (c, k) => {
    for (const s of [-1, 1]) {
      eyeWhite(c, CX + s * EX, EY + 2, 15, 13);
      pupil(c, CX + s * EX + 8, EY + 6, 6.5);
      // Heavy lid over the top half.
      c.save(); c.beginPath(); c.ellipse(CX + s * EX, EY + 2, 16, 14, 0, 0, Math.PI * 2); c.clip();
      ell(c, CX + s * EX, EY - 9, 20, 13, k.dark);
      c.restore();
      stroke(c, k.ink, 3.5, () => { c.moveTo(CX + s * EX - 16, EY + 2); c.lineTo(CX + s * EX + 16, EY + 1); });
    }
  },
  happy: (c, k) => { for (const s of [-1, 1]) stroke(c, k.ink, 6, () => c.arc(CX + s * EX, EY + 8, 12, Math.PI * 1.1, Math.PI * 1.9)); },
  closed: (c, k) => { for (const s of [-1, 1]) stroke(c, k.ink, 5.5, () => c.arc(CX + s * EX, EY - 2, 12, Math.PI * 0.15, Math.PI * 0.85)); },
  squint: (c, k) => {
    for (const s of [-1, 1]) stroke(c, k.ink, 6, () => { c.moveTo(CX + s * EX - s * 11, EY - 9); c.lineTo(CX + s * EX + s * 9, EY); c.lineTo(CX + s * EX - s * 11, EY + 9); });
  },
  wink: (c, k) => {
    eyeWhite(c, CX - EX, EY, 13, 17); pupil(c, CX - EX + 2, EY + 3, 7);
    stroke(c, k.ink, 6, () => c.arc(CX + EX, EY + 8, 12, Math.PI * 1.1, Math.PI * 1.9));
  },
  dead: (c, k) => {
    for (const s of [-1, 1]) stroke(c, k.ink, 6, () => { const x = CX + s * EX; c.moveTo(x - 9, EY - 9); c.lineTo(x + 9, EY + 9); c.moveTo(x + 9, EY - 9); c.lineTo(x - 9, EY + 9); });
  },
  hearts: (c) => { heart(c, CX - EX, EY + 2, 17, -0.15); heart(c, CX + EX, EY + 2, 17, 0.15); },
  stars: (c) => {
    for (const s of [-1, 1]) {
      const g = c.createRadialGradient(CX + s * EX - 4, EY - 4, 1, CX + s * EX, EY, 20);
      g.addColorStop(0, '#fffbd0'); g.addColorStop(0.5, '#ffd21f'); g.addColorStop(1, '#ff8a00');
      shape(c, g, '#b35a00', 2.5, () => starPath(c, CX + s * EX, EY, 20));
    }
  },
  teary: (c) => {
    for (const s of [-1, 1]) {
      eyeWhite(c, CX + s * EX, EY, 17, 21);
      pupil(c, CX + s * EX, EY + 3, 11);
      ell(c, CX + s * EX + 4, EY + 6, 4, 4, '#fff');
      ell(c, CX + s * EX, EY + 17, 14, 4, 'rgba(120,210,255,0.85)');
    }
  },
  shades: (c) => {
    const g = c.createLinearGradient(0, EY - 14, 0, EY + 16);
    g.addColorStop(0, '#3b3f48'); g.addColorStop(0.5, '#0b0c10'); g.addColorStop(1, '#22252c');
    for (const s of [-1, 1]) shape(c, g, '#000', 2, () => c.ellipse(CX + s * 27, EY + 1, 24, 15, s * -0.08, 0, Math.PI * 2));
    stroke(c, '#0b0c10', 6, () => { c.moveTo(CX - 6, EY - 6); c.lineTo(CX + 6, EY - 6); c.moveTo(CX - 50, EY - 4); c.lineTo(CX - R + 2, EY - 10); c.moveTo(CX + 50, EY - 4); c.lineTo(CX + R - 2, EY - 10); });
    for (const s of [-1, 1]) ell(c, CX + s * 27 - 9, EY - 5, 8, 3.5, 'rgba(255,255,255,0.55)', -0.3);
  },
};

const BROWS = {
  angry: (c, k) => { for (const s of [-1, 1]) stroke(c, k.ink, 7, () => { c.moveTo(CX + s * 42, EY - 26); c.lineTo(CX + s * 10, EY - 14); }); },
  worried: (c, k) => { for (const s of [-1, 1]) stroke(c, k.ink, 6, () => { c.moveTo(CX + s * 40, EY - 18); c.quadraticCurveTo(CX + s * 26, EY - 22, CX + s * 12, EY - 32); }); },
  raised: (c, k) => {
    stroke(c, k.ink, 6, () => { c.moveTo(CX - 40, EY - 22); c.lineTo(CX - 12, EY - 22); });
    stroke(c, k.ink, 6, () => { c.moveTo(CX + 12, EY - 30); c.quadraticCurveTo(CX + 28, EY - 40, CX + 42, EY - 30); });
  },
  happy: (c, k) => { for (const s of [-1, 1]) stroke(c, k.ink, 5, () => c.arc(CX + s * EX, EY - 14, 14, Math.PI * 1.2, Math.PI * 1.8)); },
};

// ── Mouths (around my = CY + 30) ──────────────────────────
const MY = CY + 30;
function openMouth(c, k, draw, { teeth = true, tongue = true } = {}) {
  c.save();
  shape(c, MOUTH, k.ink, 4, draw);
  c.clip();
  if (tongue) ell(c, CX, MY + 26, 26, 16, TONGUE);
  if (teeth) { c.fillStyle = '#fff'; c.fillRect(CX - 50, MY - 30, 100, 16 + 12); }
  c.restore();
  shape(c, null, k.ink, 4, draw);
}
const MOUTHS = {
  smile: (c, k) => stroke(c, k.ink, 6, () => c.arc(CX, MY - 18, 30, Math.PI * 0.2, Math.PI * 0.8)),
  grin: (c, k) => {
    const d = () => { c.moveTo(CX - 40, MY - 6); c.quadraticCurveTo(CX, MY + 4, CX + 40, MY - 6); c.quadraticCurveTo(CX, MY + 40, CX - 40, MY - 6); };
    openMouth(c, k, d);
  },
  laugh: (c, k) => {
    const d = () => { c.moveTo(CX - 42, MY - 10); c.quadraticCurveTo(CX, MY - 2, CX + 42, MY - 10); c.quadraticCurveTo(CX + 30, MY + 40, CX, MY + 40); c.quadraticCurveTo(CX - 30, MY + 40, CX - 42, MY - 10); };
    openMouth(c, k, d);
  },
  teeth: (c, k) => {
    // Clenched grimace: a wide rounded bar of teeth.
    shape(c, '#fff', k.ink, 4, () => c.roundRect(CX - 44, MY - 12, 88, 30, 14));
    stroke(c, '#9aa4b0', 2, () => {
      c.moveTo(CX - 42, MY + 3); c.lineTo(CX + 42, MY + 3);
      for (let x = -30; x <= 30; x += 15) { c.moveTo(CX + x, MY - 10); c.lineTo(CX + x, MY + 16); }
    });
  },
  o: (c, k) => openMouth(c, k, () => c.ellipse(CX, MY + 6, 13, 17, 0, 0, Math.PI * 2), { teeth: false }),
  small: (c, k) => openMouth(c, k, () => c.ellipse(CX, MY + 4, 7, 8, 0, 0, Math.PI * 2), { teeth: false, tongue: false }),
  wail: (c, k) => {
    const d = () => { c.moveTo(CX - 30, MY + 26); c.quadraticCurveTo(CX - 26, MY - 22, CX, MY - 22); c.quadraticCurveTo(CX + 26, MY - 22, CX + 30, MY + 26); c.quadraticCurveTo(CX, MY + 20, CX - 30, MY + 26); };
    openMouth(c, k, d, { teeth: false });
  },
  flat: (c, k) => stroke(c, k.ink, 6, () => { c.moveTo(CX - 20, MY + 4); c.lineTo(CX + 20, MY + 4); }),
  frown: (c, k) => stroke(c, k.ink, 6, () => c.arc(CX, MY + 30, 24, Math.PI * 1.25, Math.PI * 1.75)),
  wavy: (c, k) => stroke(c, k.ink, 5.5, () => { c.moveTo(CX - 26, MY + 4); for (let i = 0; i < 4; i++) c.quadraticCurveTo(CX - 26 + i * 13 + 6.5, MY + (i % 2 ? 12 : -4), CX - 26 + (i + 1) * 13, MY + 4); }),
  smirk: (c, k) => stroke(c, k.ink, 6, () => { c.moveTo(CX - 18, MY + 6); c.quadraticCurveTo(CX + 14, MY + 10, CX + 28, MY - 6); }),
  kiss: (c, k) => stroke(c, k.ink, 6, () => { c.moveTo(CX - 4, MY - 8); c.quadraticCurveTo(CX + 14, MY - 4, CX + 2, MY + 4); c.quadraticCurveTo(CX + 16, MY + 10, CX - 2, MY + 16); }),
  tongue: (c, k) => {
    stroke(c, k.ink, 6, () => c.arc(CX, MY - 18, 30, Math.PI * 0.2, Math.PI * 0.8));
    shape(c, TONGUE, '#c2334d', 3, () => { c.moveTo(CX - 4, MY + 9); c.lineTo(CX + 22, MY + 6); c.quadraticCurveTo(CX + 26, MY + 34, CX + 10, MY + 32); c.quadraticCurveTo(CX - 4, MY + 30, CX - 4, MY + 9); });
    stroke(c, '#c2334d', 2.5, () => { c.moveTo(CX + 10, MY + 10); c.lineTo(CX + 11, MY + 22); });
  },
};

// ── Cartoon glove hands ───────────────────────────────────
// Drawn in their own frame (wrist at 0,0, fingers pointing up), in three passes so every part shares one outline.
function capsule(c, x1, y1, x2, y2, w) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = w; c.lineCap = 'round'; c.stroke(); }
const HANDS = {
  open: [['p', -15, -12, 15, -12, 34], ['f', -13, -24, -19, -50, 10], ['f', -4, -26, -5, -56, 10], ['f', 5, -26, 7, -55, 10], ['f', 13, -24, 19, -47, 9.5], ['f', -16, -10, -32, -28, 11]],
  thumb: [['p', -10, -10, 14, -10, 36], ['f', -6, -22, -6, -52, 13]],
  fist: [['p', -10, -12, 12, -12, 36]],
  peace: [['p', -8, -10, 12, -10, 34], ['f', -6, -22, -14, -54, 10], ['f', 4, -24, 10, -56, 10]],
  point: [['p', -8, -10, 12, -10, 34], ['f', -4, -24, -4, -58, 10]],
};
function hand(c, x, y, rot, pose = 'open', size = 1, flip = false) {
  const parts = HANDS[pose];
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(flip ? -size : size, size);
  const fill = c.createLinearGradient(-30, -50, 25, 10);
  fill.addColorStop(0, '#ffffff'); fill.addColorStop(0.6, '#f1f4f8'); fill.addColorStop(1, '#bcc6d2');
  // Cuff.
  const cuff = () => { c.beginPath(); c.roundRect(-16, -4, 32, 14, 6); };
  c.strokeStyle = '#5d6b7a';
  for (const [, x1, y1, x2, y2, w] of parts) capsule(c, x1, y1, x2, y2, w + 6);
  cuff(); c.lineWidth = 6; c.stroke();
  c.strokeStyle = fill;
  for (const [, x1, y1, x2, y2, w] of parts) capsule(c, x1, y1, x2, y2, w);
  cuff(); c.fillStyle = fill; c.fill();
  // Creases on fists, a glint on the palm.
  if (pose !== 'open') stroke(c, '#9aa6b4', 2, () => { for (const yy of [-22, -12, -2]) { c.moveTo(4, yy); c.lineTo(22, yy); } });
  ell(c, -8, -20, 5, 9, 'rgba(255,255,255,0.9)', 0.3);
  stroke(c, '#9aa6b4', 2, () => { c.moveTo(-12, 3); c.lineTo(12, 3); });
  c.restore();
}

// ── Extras ────────────────────────────────────────────────
const EXTRAS = {
  blush: () => (c) => { for (const s of [-1, 1]) { const g = c.createRadialGradient(CX + s * 44, CY + 10, 0, CX + s * 44, CY + 10, 16); g.addColorStop(0, 'rgba(255,70,110,0.65)'); g.addColorStop(1, 'rgba(255,70,110,0)'); ell(c, CX + s * 44, CY + 10, 16, 11, g); } },
  joy: () => (c) => { drop(c, CX - 52, EY + 20, 9); drop(c, CX + 52, EY + 20, 9); drop(c, CX - 64, EY + 4, 6); drop(c, CX + 64, EY + 4, 6); },
  streams: () => (c) => {
    for (const s of [-1, 1]) {
      const g = c.createLinearGradient(0, EY + 10, 0, CY + R);
      g.addColorStop(0, 'rgba(95,200,255,0.95)'); g.addColorStop(1, 'rgba(30,140,230,0.95)');
      shape(c, g, '#1477c2', 2, () => { c.moveTo(CX + s * 14, EY + 12); c.quadraticCurveTo(CX + s * 30, CY + 40, CX + s * 26, CY + R + 6); c.lineTo(CX + s * 40, CY + R + 6); c.quadraticCurveTo(CX + s * 42, CY + 30, CX + s * 34, EY + 12); });
    }
  },
  tear: () => (c) => drop(c, CX + 40, EY + 26, 9),
  sweat: () => (c) => drop(c, CX + 56, CY - 50, 11),
  sweats: () => (c) => { drop(c, CX + 58, CY - 46, 10); drop(c, CX - 60, CY - 36, 8); drop(c, CX + 72, CY - 18, 6); },
  hearts: () => (c) => { heart(c, 170, 46, 17, 0.3); heart(c, 34, 150, 15, -0.3); heart(c, 168, 160, 13, 0.25); },
  heart: () => (c) => heart(c, 166, 52, 18, 0.25),
  steam: () => (c) => {
    for (const s of [-1, 1]) {
      c.save(); c.globalAlpha = 0.92;
      for (const [dx, dy, r] of [[0, 0, 12], [s * 10, -12, 10], [s * 20, -22, 8]]) ell(c, CX + s * 62 + dx, CY - 52 + dy, r, r, '#f4f6fa');
      c.restore();
    }
  },
  zzz: () => (c) => {
    c.fillStyle = '#5a7cff'; c.strokeStyle = '#fff'; c.lineWidth = 4; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [x, y, s] of [[150, 46, 22], [168, 26, 16], [182, 12, 12]]) { c.font = `900 ${s}px "Arial Black", sans-serif`; c.strokeText('Z', x, y); c.fillText('Z', x, y); }
  },
  halo: () => (c) => {
    c.save(); c.shadowColor = 'rgba(255,220,80,0.9)'; c.shadowBlur = 10;
    stroke(c, '#ffd84a', 8, () => c.ellipse(CX, CY - R - 8, 44, 11, 0, 0, Math.PI * 2));
    c.restore();
    stroke(c, '#fff6c2', 2.5, () => c.ellipse(CX, CY - R - 9, 44, 11, 0, Math.PI * 1.1, Math.PI * 1.6));
  },
  horns: () => (c) => {
    for (const s of [-1, 1]) {
      const g = c.createLinearGradient(CX + s * 30, CY - 40, CX + s * 58, CY - 100);
      g.addColorStop(0, '#d81e12'); g.addColorStop(1, '#ff8a6a');
      shape(c, g, '#6d0703', 3, () => { c.moveTo(CX + s * 26, CY - R + 14); c.quadraticCurveTo(CX + s * 58, CY - R - 10, CX + s * 60, CY - R - 34); c.quadraticCurveTo(CX + s * 60, CY - R + 4, CX + s * 54, CY - R + 34); });
    }
  },
  partyhat: () => (c) => {
    c.save(); c.translate(CX + 16, CY - R + 10); c.rotate(0.3);
    const g = c.createLinearGradient(-26, 0, 26, 0);
    g.addColorStop(0, '#5a3cff'); g.addColorStop(1, '#2bd9ff');
    shape(c, g, '#20107a', 3, () => { c.moveTo(-26, 0); c.lineTo(0, -64); c.lineTo(26, 0); });
    for (const [x, y] of [[-8, -14], [8, -30], [-2, -44]]) ell(c, x, y, 4, 4, '#ffe14d');
    ell(c, 0, -66, 9, 9, '#ff3b8a');
    c.restore();
  },
  sparkles: () => (c) => {
    for (const [x, y, r] of [[30, 40, 14], [172, 58, 11], [176, 160, 9]]) shape(c, '#ffe14d', '#e0a800', 2, () => { c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); });
  },
  chatter: () => (c) => {
    c.save(); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 3; c.lineCap = 'round';
    for (const s of [-1, 1]) { c.beginPath(); for (const d of [0, 8, 16]) { c.moveTo(CX + s * (R + 4 + d), CY - 10 + d); c.lineTo(CX + s * (R + 4 + d), CY + 10 + d); } c.stroke(); }
    c.restore();
  },
  // Hands.
  thumbs: () => (c) => { hand(c, 36, 168, -0.25, 'thumb', 0.95); hand(c, 164, 168, 0.25, 'thumb', 0.95, true); },
  thumb: () => (c) => hand(c, 166, 176, 0.2, 'thumb', 0.9, true),
  giggle: () => (c) => hand(c, 74, 172, 0.95, 'open', 0.9),
  palm: () => (c) => hand(c, 132, 124, -0.55, 'open', 1.05, true),
  chin: () => (c) => hand(c, 74, 196, 0.25, 'point', 0.85),
  headgrab: () => (c) => { hand(c, 34, 76, -0.9, 'open', 0.85); hand(c, 166, 76, 0.9, 'open', 0.85, true); },
  handsup: () => (c) => { hand(c, 22, 140, -0.35, 'open', 0.8); hand(c, 178, 140, 0.35, 'open', 0.8, true); },
  salute: () => (c) => hand(c, 18, 96, -1.0, 'open', 0.8),
  peace: () => (c) => hand(c, 170, 178, 0.15, 'peace', 0.9, true),
  hearthands: () => (c) => { heart(c, CX, 182, 15); hand(c, 70, 196, 0.6, 'fist', 0.7); hand(c, 130, 196, -0.6, 'fist', 0.7, true); },
};

// ── Assemble ──────────────────────────────────────────────
// { id, name, color, eyes, brows?, mouth, under?: extras drawn before the face, over?: extras drawn on top }
const SPECS = [
  { id: 'f-lol', name: 'Crying laughing', eyes: 'happy', brows: 'happy', mouth: 'laugh', over: ['joy'] },
  { id: 'f-thumbs', name: 'Thumbs up', eyes: 'big', mouth: 'laugh', over: ['thumbs'] },
  { id: 'f-cool', name: 'Cool', eyes: 'shades', mouth: 'grin', over: ['salute', 'thumb'] },
  { id: 'f-giggle', name: 'Holding it in', color: 'blue', eyes: 'happy', mouth: 'flat', over: ['sweats', 'giggle'] },
  { id: 'f-shy', name: 'Giggle', eyes: 'happy', brows: 'happy', mouth: 'smile', over: ['blush', 'hearts', 'giggle'] },
  { id: 'f-love', name: 'In love', eyes: 'closed', mouth: 'smile', over: ['blush', 'hearts'] },
  { id: 'f-kiss', name: 'Blowing a kiss', eyes: 'closed', mouth: 'kiss', over: ['blush', 'heart', 'hearthands'] },
  { id: 'f-hearteyes', name: 'Heart eyes', eyes: 'hearts', mouth: 'laugh' },
  { id: 'f-stars', name: 'Star struck', eyes: 'stars', mouth: 'laugh', over: ['sparkles'] },
  { id: 'f-shook', name: 'Shook', eyes: 'wide', brows: 'worried', mouth: 'small', over: ['blush', 'headgrab'] },
  { id: 'f-omg', name: 'OMG', eyes: 'wide', mouth: 'o', over: ['sweat'] },
  { id: 'f-panic', name: 'Panic', eyes: 'squint', brows: 'worried', mouth: 'wail', over: ['handsup'] },
  { id: 'f-sob', name: 'Sobbing', eyes: 'closed', brows: 'worried', mouth: 'wail', over: ['streams'] },
  { id: 'f-bluesob', name: 'Big sad', color: 'blue', eyes: 'squint', brows: 'worried', mouth: 'wail', over: ['streams'] },
  { id: 'f-pleading', name: 'Pleading', eyes: 'teary', brows: 'worried', mouth: 'small' },
  { id: 'f-sideeye', name: 'Side eye', eyes: 'side', mouth: 'flat' },
  { id: 'f-hmm', name: 'Hmm', eyes: 'roll', brows: 'raised', mouth: 'wavy', over: ['chin'] },
  { id: 'f-facepalm', name: 'Facepalm', eyes: 'closed', brows: 'worried', mouth: 'frown', over: ['palm'] },
  { id: 'f-smirk', name: 'Smirk', eyes: 'side', brows: 'raised', mouth: 'smirk' },
  { id: 'f-cringe', name: 'Cringe grin', color: 'blue', eyes: 'round', brows: 'worried', mouth: 'teeth', over: ['sweat'] },
  { id: 'f-awkward', name: 'Awkward', eyes: 'round', mouth: 'teeth', over: ['sweats'] },
  { id: 'f-nervous', name: 'Nervous', eyes: 'wide', brows: 'worried', mouth: 'wavy', over: ['sweat'] },
  { id: 'f-silly', name: 'Silly', eyes: 'wink', mouth: 'tongue' },
  { id: 'f-peace', name: 'Peace', eyes: 'wink', mouth: 'grin', over: ['peace'] },
  { id: 'f-dead', name: 'I’m dead', eyes: 'dead', mouth: 'tongue' },
  { id: 'f-sleepy', name: 'Sleepy', eyes: 'closed', mouth: 'small', over: ['zzz'] },
  { id: 'f-angel', name: 'Angel', eyes: 'happy', mouth: 'smile', over: ['blush'], under: ['halo'] },
  { id: 'f-party', name: 'Party', eyes: 'happy', brows: 'happy', mouth: 'laugh', over: ['partyhat', 'sparkles'] },
  { id: 'f-fuming', name: 'Fuming', color: 'red', eyes: 'round', brows: 'angry', mouth: 'teeth', over: ['steam'] },
  { id: 'f-devil', name: 'Devil', color: 'purple', eyes: 'side', brows: 'angry', mouth: 'smirk', under: ['horns'] },
  { id: 'f-sick', name: 'Sick', color: 'green', eyes: 'closed', brows: 'worried', mouth: 'wavy', over: ['sweat'] },
  { id: 'f-freezing', name: 'Freezing', color: 'blue', eyes: 'wide', brows: 'worried', mouth: 'teeth', over: ['chatter'] },
  { id: 'f-blueshy', name: 'Shy', color: 'blue', eyes: 'big', mouth: 'smile', over: ['blush'] },
  { id: 'f-pinklove', name: 'Smitten', color: 'pink', eyes: 'hearts', mouth: 'smile', over: ['hearts'] },
  { id: 'f-bluelol', name: 'Wheeze', color: 'blue', eyes: 'squint', mouth: 'laugh', over: ['joy'] },
  { id: 'f-rage', name: 'Rage', color: 'red', eyes: 'squint', brows: 'angry', mouth: 'wail', over: ['steam'] },
];

function drawFace(c, f) {
  const k = COLORS[f.color || 'yellow'];
  for (const e of f.under || []) EXTRAS[e]()(c, k);
  ball(c, k);
  EYES[f.eyes](c, k);
  if (f.brows) BROWS[f.brows](c, k);
  MOUTHS[f.mouth](c, k);
  for (const e of f.over || []) EXTRAS[e]()(c, k);
}

// Hands, hats and horns reach past the 200 x 200 design box, so each face measures its drawn bounds once
// and uses them as its sticker box: nothing gets clipped and every face fills its tile.
const PAD = 4, M = 100;
function bounds(f) {
  if (f.box) return f.box;
  const c = document.createElement('canvas');
  c.width = W + 2 * M;
  c.height = H + 2 * M;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.translate(M, M);
  drawFace(ctx, f);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  f.box = { x: x0 - M - PAD, y: y0 - M - PAD, w: x1 - x0 + 1 + 2 * PAD, h: y1 - y0 + 1 + 2 * PAD };
  return f.box;
}

export const FACES = SPECS.map((f) => ({
  id: f.id,
  name: f.name,
  get w() { return bounds(f).w; },
  get h() { return bounds(f).h; },
  draw: (c) => {
    const b = bounds(f);
    c.save();
    c.translate(-b.x, -b.y);
    drawFace(c, f);
    c.restore();
  },
}));
