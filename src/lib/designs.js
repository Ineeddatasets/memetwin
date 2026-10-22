// Strip designs: a ready-made look (background, frame, sometimes a filter) plus decorations drawn in two
// layers: "back" (under the photos: paper texture, torn paper, grid lines, marquee bulbs) and "front"
// (over the photos: film markings, keepsakes, tape, pen doodles). All original art drawn in code.
// The export (lib/strip.js drawStrip) and the live preview (StripView, as images) use the same drawing.
const BODY = '"Geist Variable", system-ui, sans-serif';

// ── Helpers ───────────────────────────────────────────────
// Small seeded random, so a design looks the same on screen, in the PNG and on every redraw.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s) => [...s].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);

// Outer box of each photo + meme pair.
function rows(L) {
  return L.cells.map((cell) => {
    const parts = L.kinds.map((k) => cell[k]);
    const x = Math.min(...parts.map((r) => r.x)), y = Math.min(...parts.map((r) => r.y));
    return { x, y, r: Math.max(...parts.map((r) => r.x + r.w)), b: Math.max(...parts.map((r) => r.y + r.h)) };
  });
}
const allRects = (L) => L.cells.flatMap((cell) => L.kinds.map((k) => cell[k]));
// Space between the strip edge and the sprocket holes (film frame), for edge markings.
const railMargin = (L) => Math.max(4 * L.k, (L.rail - 26 * L.k) / 2);

function at(c, x, y, rot, draw) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  draw();
  c.restore();
}
function shadowed(c, blur, dy, draw, color = 'rgba(0,0,0,0.28)') {
  c.save();
  c.shadowColor = color;
  c.shadowBlur = blur;
  c.shadowOffsetY = dy;
  draw();
  c.restore();
}
function speckle(c, L, rand, count, colors, size) {
  for (let i = 0; i < count; i++) {
    c.fillStyle = colors[i % colors.length];
    c.globalAlpha = 0.05 + rand() * 0.12;
    const s = size * (0.4 + rand());
    c.fillRect(rand() * L.W, rand() * L.H, s, s * (0.5 + rand() * 1.5));
  }
  c.globalAlpha = 1;
}
// Wobbly pen line through points (hand-drawn look).
function pen(c, pts, color, lw) {
  c.save();
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
  c.restore();
}
function heartPath(c, s) {
  c.beginPath();
  c.moveTo(0, s * 0.35);
  c.bezierCurveTo(-s * 0.55, -s * 0.05, -s * 0.35, -s * 0.5, 0, -s * 0.22);
  c.bezierCurveTo(s * 0.35, -s * 0.5, s * 0.55, -s * 0.05, 0, s * 0.35);
}
function starPath(c, r, inner, points = 5) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points, rr = i % 2 ? inner : r;
    c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath();
}

// ── Keepsakes (Memories), drawn around 0,0 at size s ─────────
function flower(c, s) {
  for (let i = 0; i < 5; i++) {
    at(c, 0, 0, (i * Math.PI * 2) / 5, () => {
      const g = c.createLinearGradient(0, 0, 0, -s * 0.55);
      g.addColorStop(0, '#ffd27a'); g.addColorStop(0.35, '#ff9a8a'); g.addColorStop(1, '#e8505b');
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, -s * 0.27, s * 0.17, s * 0.27, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(160,30,50,0.35)'; c.lineWidth = s * 0.012;
      c.beginPath(); c.moveTo(0, -s * 0.06); c.lineTo(0, -s * 0.46); c.stroke();
    });
  }
  c.fillStyle = '#ffd34d';
  c.beginPath(); c.arc(0, 0, s * 0.09, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#b35a00';
  for (let i = 0; i < 7; i++) { const a = i * 0.9; c.beginPath(); c.arc(Math.cos(a) * s * 0.05, Math.sin(a) * s * 0.05, s * 0.016, 0, Math.PI * 2); c.fill(); }
}
function goldStar(c, s) {
  const g = c.createLinearGradient(-s * 0.4, -s * 0.5, s * 0.4, s * 0.5);
  g.addColorStop(0, '#fff2b0'); g.addColorStop(0.45, '#e2b13c'); g.addColorStop(1, '#9a6a14');
  c.fillStyle = g; c.strokeStyle = '#7d540c'; c.lineWidth = s * 0.018;
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 8;
    const rr = i % 2 ? s * 0.09 : i % 4 === 0 ? s * 0.52 : s * 0.3;
    c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath(); c.fill(); c.stroke();
}
function waxSeal(c, s) {
  const pts = [1, 0.93, 1.04, 0.95, 1.06, 0.97, 1.02, 0.92, 1.05, 0.96, 1.03, 0.94, 1.07, 0.95];
  const g = c.createRadialGradient(-s * 0.12, -s * 0.14, s * 0.05, 0, 0, s * 0.5);
  g.addColorStop(0, '#f06475'); g.addColorStop(0.55, '#b81d36'); g.addColorStop(1, '#7c0c1f');
  c.fillStyle = g;
  c.beginPath();
  pts.forEach((p, i) => { const a = (i / pts.length) * Math.PI * 2; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * s * 0.46 * p, Math.sin(a) * s * 0.46 * p); });
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(90,5,20,0.55)'; c.lineWidth = s * 0.03;
  c.beginPath(); c.arc(0, 0, s * 0.3, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#8e1024';
  at(c, 0, s * 0.02, 0, () => { heartPath(c, s * 0.34); c.fill(); });
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.beginPath(); c.ellipse(-s * 0.16, -s * 0.2, s * 0.09, s * 0.04, -0.6, 0, Math.PI * 2); c.fill();
}
function pocketWatch(c, s) {
  c.fillStyle = '#c99a3d'; c.strokeStyle = '#7a5520'; c.lineWidth = s * 0.02;
  c.beginPath(); c.arc(0, -s * 0.52, s * 0.07, 0, Math.PI * 2); c.stroke();
  c.fillRect(-s * 0.05, -s * 0.5, s * 0.1, s * 0.07);
  const rim = c.createLinearGradient(-s * 0.4, -s * 0.4, s * 0.4, s * 0.4);
  rim.addColorStop(0, '#f6dc96'); rim.addColorStop(0.5, '#c99a3d'); rim.addColorStop(1, '#8a6224');
  c.fillStyle = rim;
  c.beginPath(); c.arc(0, 0, s * 0.45, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#fbf3df';
  c.beginPath(); c.arc(0, 0, s * 0.36, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#3a2c1a';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6, r1 = s * (i % 3 ? 0.31 : 0.28);
    c.lineWidth = s * (i % 3 ? 0.012 : 0.022);
    c.beginPath(); c.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); c.lineTo(Math.cos(a) * s * 0.34, Math.sin(a) * s * 0.34); c.stroke();
  }
  c.lineCap = 'round';
  c.lineWidth = s * 0.03; c.beginPath(); c.moveTo(0, 0); c.lineTo(s * 0.12, -s * 0.12); c.stroke();
  c.lineWidth = s * 0.02; c.beginPath(); c.moveTo(0, 0); c.lineTo(-s * 0.05, -s * 0.25); c.stroke();
  c.fillStyle = '#3a2c1a'; c.beginPath(); c.arc(0, 0, s * 0.025, 0, Math.PI * 2); c.fill();
}
function cassette(c, s) {
  const w = s, h = s * 0.64;
  c.fillStyle = '#d8c6a0'; c.strokeStyle = '#5e4e34'; c.lineWidth = s * 0.02;
  c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, s * 0.05); c.fill(); c.stroke();
  c.fillStyle = '#f5ecd8';
  c.beginPath(); c.roundRect(-w * 0.42, -h * 0.4, w * 0.84, h * 0.5, s * 0.02); c.fill();
  c.strokeStyle = '#d9604c'; c.lineWidth = s * 0.012;
  for (const y of [-h * 0.3, -h * 0.22]) { c.beginPath(); c.moveTo(-w * 0.36, y); c.lineTo(w * 0.36, y); c.stroke(); }
  c.fillStyle = '#3b3128';
  c.beginPath(); c.roundRect(-w * 0.26, -h * 0.12, w * 0.52, h * 0.2, s * 0.03); c.fill();
  for (const x of [-w * 0.16, w * 0.16]) {
    c.fillStyle = '#efe6d3'; c.beginPath(); c.arc(x, -h * 0.02, s * 0.055, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#3b3128'; c.beginPath(); c.arc(x, -h * 0.02, s * 0.022, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = '#b9a47c';
  c.beginPath(); c.moveTo(-w * 0.3, h / 2); c.lineTo(-w * 0.24, h * 0.3); c.lineTo(w * 0.24, h * 0.3); c.lineTo(w * 0.3, h / 2); c.closePath(); c.fill();
  c.fillStyle = '#6b5a3e';
  for (const [x, y] of [[-0.45, -0.4], [0.45, -0.4], [-0.45, 0.4], [0.45, 0.4]]) { c.beginPath(); c.arc(x * w, y * h, s * 0.018, 0, Math.PI * 2); c.fill(); }
}
function tape(c, w, h, color, stripes) {
  c.save();
  c.beginPath();
  c.moveTo(-w / 2, -h / 2);
  for (let i = 0; i <= 4; i++) c.lineTo(-w / 2 + (i % 2 ? h * 0.08 : 0), -h / 2 + (h * i) / 4);
  c.lineTo(w / 2, h / 2);
  for (let i = 4; i >= 0; i--) c.lineTo(w / 2 - (i % 2 ? h * 0.08 : 0), -h / 2 + (h * i) / 4);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  if (stripes) {
    c.clip();
    c.strokeStyle = stripes; c.lineWidth = h * 0.18;
    for (let x = -w; x < w; x += h * 0.5) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + h, -h); c.stroke(); }
  }
  c.restore();
}

// ── Pen doodles (Study notes) ───────────────────────────────
const DOODLES = [
  (c, s, col) => { c.strokeStyle = col; c.lineWidth = s * 0.08; c.lineJoin = 'round'; starPath(c, s * 0.5, s * 0.22); c.stroke(); },
  (c, s, col) => { c.strokeStyle = col; c.lineWidth = s * 0.08; heartPath(c, s * 1.1); c.stroke(); },
  (c, s, col) => { // spiral
    c.strokeStyle = col; c.lineWidth = s * 0.07; c.lineCap = 'round'; c.beginPath();
    for (let t = 0; t < 14; t += 0.2) { const r = t * s * 0.035; c[t ? 'lineTo' : 'moveTo'](Math.cos(t) * r, Math.sin(t) * r); }
    c.stroke();
  },
  (c, s, col) => { // sparkle
    c.strokeStyle = col; c.lineWidth = s * 0.08; c.lineCap = 'round'; c.beginPath();
    c.moveTo(0, -s * 0.5); c.lineTo(0, s * 0.5); c.moveTo(-s * 0.5, 0); c.lineTo(s * 0.5, 0);
    c.moveTo(-s * 0.25, -s * 0.25); c.lineTo(s * 0.25, s * 0.25); c.moveTo(s * 0.25, -s * 0.25); c.lineTo(-s * 0.25, s * 0.25); c.stroke();
  },
  (c, s, col) => { // smiley
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = s * 0.07;
    c.beginPath(); c.arc(0, 0, s * 0.45, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(-s * 0.15, -s * 0.1, s * 0.05, 0, Math.PI * 2); c.arc(s * 0.15, -s * 0.1, s * 0.05, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(0, s * 0.02, s * 0.24, 0.3, Math.PI - 0.3); c.stroke();
  },
];
const PENS = ['#ff5d8f', '#3d8bff', '#ffa31a', '#19a974', '#8b5cf6'];

// ── The designs ───────────────────────────────────────────
// look: what selecting the design sets (the user can still change anything afterwards).
export const DESIGNS = [
  {
    id: 'negative', name: 'Negative 400', desc: 'Black film with amber edge markings',
    look: { paletteId: 'custom', customBg: { type: 'solid', color: '#121212', ink: 'light' }, frameId: 'film' },
    front(c, L) {
      const m = railMargin(L), fs = Math.min(13 * L.k, m * 1.3);
      c.save();
      c.fillStyle = '#f0a443';
      c.font = `700 ${fs}px ${BODY}`;
      c.textBaseline = 'middle';
      if ('letterSpacing' in c) c.letterSpacing = `${fs * 0.15}px`;
      // Left edge: film stock name, repeated.
      for (let y = 60 * L.k; y < L.H - 60 * L.k; y += 420 * L.k) at(c, m / 2, y, -Math.PI / 2, () => { c.textAlign = 'center'; c.fillText('MEMETWIN 400  ▸  SAFETY', 0, 0); });
      // Right edge: frame numbers beside each pair, half numbers between.
      rows(L).forEach((r, i) => {
        at(c, L.W - m / 2, (r.y + r.b) / 2, Math.PI / 2, () => { c.textAlign = 'center'; c.fillText(`${i + 1}  ▸`, 0, 0); });
        at(c, L.W - m / 2, r.b + 14 * L.k, Math.PI / 2, () => { c.textAlign = 'center'; c.fillText(`${i + 1}A`, 0, 0); });
      });
      c.restore();
    },
  },
  {
    id: 'contact', name: 'Contact sheet', desc: 'Photographer proof sheet with red grease pencil',
    look: { paletteId: 'custom', customBg: { type: 'solid', color: '#f4f3ef', ink: 'dark' }, frameId: 'film', filterId: 'bw' },
    front(c, L) {
      const m = railMargin(L), fs = Math.min(12 * L.k, m * 1.3);
      c.save();
      c.fillStyle = 'rgba(30,30,30,0.6)';
      c.font = `700 ${fs}px ${BODY}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      rows(L).forEach((r, i) => at(c, L.W - m / 2, (r.y + r.b) / 2, Math.PI / 2, () => c.fillText(`${i + 1}  ▸  ${i + 1}A`, 0, 0)));
      c.restore();
      const red = '#e3342f', lw = 7 * L.k;
      const p = L.cells[0].photo;
      // The "keeper": a loose double loop around the first photo.
      for (const [d, a] of [[0, 1], [9 * L.k, 0.7]]) {
        c.save(); c.globalAlpha = a; c.strokeStyle = red; c.lineWidth = lw; c.lineCap = 'round';
        c.beginPath();
        c.ellipse(p.x + p.w / 2 + d, p.y + p.h / 2 - d / 2, p.w * 0.56 + d, p.h * 0.6, -0.04, 0.2, Math.PI * 2 + 0.05);
        c.stroke(); c.restore();
      }
      if (L.cells[1]) { // a check mark
        const q = L.cells[1].photo, x = q.x + q.w - 30 * L.k, y = q.y + 30 * L.k, s = 46 * L.k;
        pen(c, [[x - s, y], [x - s * 0.55, y + s * 0.5], [x + s * 0.4, y - s * 0.6]], red, lw * 1.1);
      }
      if (L.cells[2]) { // a quick star
        const q = L.cells[2].photo;
        at(c, q.x + 40 * L.k, q.y + 40 * L.k, -0.2, () => { c.strokeStyle = red; c.lineWidth = lw * 0.8; c.lineJoin = 'round'; starPath(c, 32 * L.k, 13 * L.k); c.stroke(); });
      }
    },
  },
  {
    id: 'memories', name: 'Memories', desc: 'Film with keepsakes: flower, wax seal, watch, cassette',
    look: { paletteId: 'custom', customBg: { type: 'solid', color: '#f7f1e6', ink: 'dark' }, frameId: 'film' },
    back(c, L, pal, rand) { speckle(c, L, rand, Math.round((L.W * L.H) / 9000), ['#8a7350', '#b9a37a'], 3 * L.k); },
    front(c, L, pal, rand) {
      const items = [flower, goldStar, waxSeal, pocketWatch, cassette];
      const rs = rows(L);
      rs.forEach((r, i) => {
        const s = Math.max(90 * L.k, Math.min((r.b - r.y) * 0.62, 250 * L.k));
        const right = i % 2 === 0;
        // Overlap the photo corner, but stay inside the strip (photobooth rows run nearly edge to edge).
        const x = Math.min(L.W - s * 0.5, Math.max(s * 0.5, right ? r.r - s * 0.08 : r.x + s * 0.08));
        const y = right ? r.y + s * 0.18 : r.b - s * 0.18;
        shadowed(c, 10 * L.k, 4 * L.k, () => at(c, x, y, (rand() - 0.5) * 0.8, () => items[i % items.length](c, s)), 'rgba(40,25,10,0.3)');
      });
      // A strip of washi tape across the top.
      at(c, L.rail + 30 * L.k, (L.booth ? 20 : 34) * L.k, -0.7, () => tape(c, 190 * L.k, 44 * L.k, 'rgba(242,170,160,0.85)', 'rgba(255,255,255,0.35)'));
    },
  },
  {
    id: 'aged', name: 'Old booth', desc: 'Aged paper, coffee stains and a fold, in sepia',
    look: { paletteId: 'custom', customBg: { type: 'solid', color: '#eadcbc', ink: 'dark' }, frameId: 'plain', filterId: 'sepia' },
    back(c, L, pal, rand) {
      speckle(c, L, rand, Math.round((L.W * L.H) / 5000), ['#7a5c34', '#a07c4a', '#5c4426'], 3.4 * L.k);
      const edge = (x0, y0, x1, y1) => {
        const g = c.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, 'rgba(120,80,30,0.45)'); g.addColorStop(1, 'rgba(120,80,30,0)');
        c.fillStyle = g; c.fillRect(0, 0, L.W, L.H);
      };
      const d = 90 * L.k;
      edge(0, 0, d, 0); edge(L.W, 0, L.W - d, 0); edge(0, 0, 0, d); edge(0, L.H, 0, L.H - d);
    },
    front(c, L, pal, rand) {
      // Coffee rings, partly over the photos.
      for (let i = 0; i < 2; i++) {
        const x = L.W * (0.2 + rand() * 0.6), y = L.H * (0.2 + rand() * 0.6), r = (70 + rand() * 50) * L.k;
        c.save();
        c.globalAlpha = 0.22;
        c.strokeStyle = '#7a4a1c'; c.lineWidth = 7 * L.k;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 1.7); c.stroke();
        c.lineWidth = 2.5 * L.k; c.beginPath(); c.arc(x + 4 * L.k, y + 3 * L.k, r * 0.93, 0.5, Math.PI * 2); c.stroke();
        c.restore();
      }
      // A fold across the strip: a dark crease with a light edge.
      const y = L.H * (0.35 + rand() * 0.3);
      c.save();
      c.globalAlpha = 0.3; c.fillStyle = '#5a4020'; c.fillRect(0, y, L.W, 2.5 * L.k);
      c.globalAlpha = 0.45; c.fillStyle = '#fff6e0'; c.fillRect(0, y + 2.5 * L.k, L.W, 2.5 * L.k);
      c.restore();
    },
  },
  {
    id: 'noir', name: 'Black booth', desc: 'Classic black strip, white-bordered black & white photos',
    look: { paletteId: 'custom', customBg: { type: 'solid', color: '#0d0d0e', ink: 'light' }, frameId: 'polaroid', filterId: 'noir' },
    back(c, L) {
      const g = c.createLinearGradient(0, 0, L.W, L.H * 0.4);
      g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(0.5, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, L.W, L.H);
    },
  },
  {
    id: 'instant', name: 'Instant', desc: 'Clean white card with a hand-drawn heart',
    look: { paletteId: 'custom', customBg: { type: 'solid', color: '#fbfbf8', ink: 'dark' }, frameId: 'plain' },
    back(c, L) {
      for (const [x0, x1] of [[0, 26 * L.k], [L.W, L.W - 26 * L.k]]) {
        const g = c.createLinearGradient(x0, 0, x1, 0);
        g.addColorStop(0, 'rgba(0,0,0,0.07)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.fillRect(0, 0, L.W, L.H);
      }
    },
    front(c, L) {
      const s = 70 * L.k, x = L.rail + (L.booth ? 70 : 90) * L.k, y = L.H - (L.booth ? L.footerH * 0.5 : L.footerH * 0.42);
      at(c, x, y, -0.12, () => {
        c.strokeStyle = '#2b2b2b'; c.lineWidth = 4.5 * L.k; c.lineJoin = 'round'; c.lineCap = 'round';
        heartPath(c, s); c.stroke();
        c.beginPath(); c.moveTo(-s * 0.08, -s * 0.26); c.bezierCurveTo(-s * 0.3, -s * 0.55, -s * 0.62, -s * 0.15, -s * 0.05, s * 0.4); c.stroke();
      });
    },
  },
  {
    id: 'torn', name: 'Torn paper', desc: 'Photos on ripped paper over kraft, with masking tape',
    look: { paletteId: 'custom', customBg: { type: 'solid', color: '#c9a37d', ink: 'dark' }, frameId: 'plain' },
    back(c, L, pal, rand) {
      speckle(c, L, rand, Math.round((L.W * L.H) / 4000), ['#8c6a46', '#e3c9a6', '#6e5236'], 3 * L.k);
      const m = 14 * L.k, step = 14 * L.k, j = 7 * L.k;
      for (const r of allRects(L)) {
        const x0 = r.x - m, y0 = r.y - m, x1 = r.x + r.w + m, y1 = r.y + r.h + m;
        const pts = [];
        for (let x = x0; x < x1; x += step) pts.push([x, y0 + (rand() - 0.5) * j]);
        for (let y = y0; y < y1; y += step) pts.push([x1 + (rand() - 0.5) * j, y]);
        for (let x = x1; x > x0; x -= step) pts.push([x, y1 + (rand() - 0.5) * j]);
        for (let y = y1; y > y0; y -= step) pts.push([x0 + (rand() - 0.5) * j, y]);
        // Each piece sits at its own slight angle, so they read as separate torn scraps.
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2, tilt = ((rand() - 0.5) * 3 * Math.PI) / 180;
        shadowed(c, 12 * L.k, 4 * L.k, () => at(c, cx, cy, tilt, () => {
          c.fillStyle = '#fbf8f1';
          c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x - cx, y - cy) : c.moveTo(x - cx, y - cy))); c.closePath(); c.fill();
        }), 'rgba(50,30,10,0.35)');
      }
    },
    front(c, L, pal, rand) {
      for (const cell of L.cells) {
        const p = cell.photo;
        at(c, p.x + p.w / 2, p.y - 4 * L.k, (rand() - 0.5) * 0.12, () => tape(c, Math.min(170 * L.k, p.w * 0.45), 44 * L.k, 'rgba(240,228,200,0.85)'));
      }
    },
  },
  {
    id: 'grid', name: 'Study notes', desc: 'Grid paper, taped prints and pen doodles',
    look: { paletteId: 'custom', customBg: { type: 'solid', color: '#fbfaf4', ink: 'dark' }, frameId: 'scrapbook' },
    back(c, L) {
      const g = 36 * L.k;
      c.save();
      c.strokeStyle = 'rgba(80,140,210,0.22)'; c.lineWidth = 1.6 * L.k;
      c.beginPath();
      for (let x = g; x < L.W; x += g) { c.moveTo(x, 0); c.lineTo(x, L.H); }
      for (let y = g; y < L.H; y += g) { c.moveTo(0, y); c.lineTo(L.W, y); }
      c.stroke();
      c.strokeStyle = 'rgba(230,70,70,0.55)'; c.lineWidth = 2.4 * L.k;
      for (const x of [L.rail * 0.55, L.rail * 0.55 + 6 * L.k]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, L.H); c.stroke(); }
      c.restore();
    },
    front(c, L, pal, rand) {
      const s = Math.min(58 * L.k, L.rail * 0.9);
      let n = 0;
      rows(L).forEach((r) => {
        for (const [x, y] of [[L.rail * 0.5 + s * 0.15, (r.y + r.b) / 2], [L.W - L.rail * 0.5, r.y + (r.b - r.y) * 0.25]]) {
          at(c, x, y, (rand() - 0.5) * 0.6, () => DOODLES[n % DOODLES.length](c, s, PENS[n % PENS.length]));
          n++;
        }
      });
    },
  },
  {
    id: 'marquee', name: 'Marquee', desc: 'Cinema red with glowing bulbs around the edge',
    look: { paletteId: 'custom', customBg: { type: 'gradient', from: '#4a0f1a', to: '#24060c', angle: 180, ink: 'light' }, frameId: 'rounded' },
    back(c, L) {
      const inset = L.rail * 0.5, step = 44 * L.k, r = 6.5 * L.k;
      c.save();
      c.strokeStyle = 'rgba(232,176,74,0.7)'; c.lineWidth = 3 * L.k;
      c.strokeRect(inset, inset, L.W - inset * 2, L.H - inset * 2);
      const bulbs = [];
      const w = L.W - inset * 2, h = L.H - inset * 2;
      const nx = Math.max(2, Math.round(w / step)), ny = Math.max(2, Math.round(h / step));
      for (let i = 0; i <= nx; i++) { const x = inset + (w * i) / nx; bulbs.push([x, inset], [x, L.H - inset]); }
      for (let i = 1; i < ny; i++) { const y = inset + (h * i) / ny; bulbs.push([inset, y], [L.W - inset, y]); }
      for (const [x, y] of bulbs) {
        const g = c.createRadialGradient(x, y, 0, x, y, r * 3);
        g.addColorStop(0, 'rgba(255,214,120,0.75)'); g.addColorStop(1, 'rgba(255,214,120,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 3, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#fff4c8'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    },
  },
];

export const designById = (id) => DESIGNS.find((d) => d.id === id) || null;

/** Draw one layer ('back' or 'front') of a design onto a strip-unit canvas. */
export function drawDesign(ctx, L, designId, layer, pal) {
  const d = designById(designId);
  if (!d?.[layer]) return;
  ctx.save();
  d[layer](ctx, L, pal, rng(hash(`${d.id}|${layer}|${Math.round(L.W)}|${Math.round(L.H)}`)));
  ctx.restore();
}

// Live preview: the same layer as a transparent image (cached), laid over the DOM strip.
const cache = new Map();
export function designLayerUrl(L, designId, layer, pal, width = 720) {
  const d = designById(designId);
  if (!d?.[layer]) return null;
  const key = [designId, layer, L.W, L.H, L.cells.length, L.cols, L.stacked, L.booth, pal.bg, pal.ink, width].join('|');
  if (cache.has(key)) return cache.get(key);
  const s = Math.min(1, width / L.W);
  const c = document.createElement('canvas');
  c.width = Math.round(L.W * s);
  c.height = Math.round(L.H * s);
  const ctx = c.getContext('2d');
  ctx.scale(s, s);
  drawDesign(ctx, L, designId, layer, pal);
  const url = c.toDataURL('image/png');
  cache.set(key, url);
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  return url;
}
