// App-level settings that aren't motion (see src/motion/tokens.js for animation).

// Default photos per strip. Classic and Meme first let people pick 1 to 5; Battle (2 rounds x 2 teams)
// and Meme of the Day always use 4.
export const SHOTS = 4;
export const SHOT_COUNTS = [1, 2, 3, 4, 5];
// Tries per pose: the camera snaps this many takes in a row, then you keep the best one.
export const TAKE_COUNTS = [1, 2, 3, 4, 5];
export const TAKE_COUNTDOWN = 3; // seconds between tries

// Live match meter (camera): auto-snap goals, and how long auto-snap waits before falling back to a countdown.
export const MATCH_GOALS = [
  { value: 60, label: 'Easy' },
  { value: 72, label: 'Normal' },
  { value: 84, label: 'Hard' },
];
export const MATCH_TIMEOUT_MS = 20000;

// Video remakes: clip length, frame rate and size (longest side) recorded for each animated meme.
export const CLIP = { seconds: 3, fps: 12, longSide: 640 };

// Shape of each photo (and its meme twin) on the strip. `ratio` = width / height.
export const PHOTO_SHAPES = [
  { id: 'landscape', name: 'Landscape', ratio: 4 / 3, label: '4:3' },
  { id: 'square', name: 'Square', ratio: 1, label: '1:1' },
  { id: 'portrait', name: 'Portrait', ratio: 3 / 4, label: '3:4' },
  { id: 'wide', name: 'Wide', ratio: 16 / 9, label: '16:9' },
];

// Output (print) sizes in pixels. H null = height grows with the number of photos (classic strip).
// 4x6 sizes are 300 dpi, so they print sharp at a photo kiosk.
export const OUTPUT_SIZES = [
  { id: 'strip', name: 'Photo strip', hint: 'Classic tall strip', W: 1200, H: null },
  { id: 'print4x6', name: '4×6 print', hint: '1200 × 1800 px, prints at 4 × 6 in', W: 1200, H: 1800 },
  { id: 'print6x4', name: '6×4 print', hint: '1800 × 1200 px, prints at 6 × 4 in', W: 1800, H: 1200 },
  { id: 'square', name: 'Square post', hint: '1080 × 1080 px, for Instagram posts', W: 1080, H: 1080 },
  { id: 'story', name: 'Story', hint: '1080 × 1920 px, for Stories and TikTok', W: 1080, H: 1920 },
  { id: 'custom', name: 'Custom', hint: 'Any size you like', W: null, H: null },
];
export const CUSTOM_SIZE = { min: 400, max: 4000, default: { w: 1500, h: 2100 } };
export const GROUP_SIZES = [1, 2, 3, 4, 5, 6, 7];
export const TIMER_OPTIONS = [3, 5, 10, 15];
export const DEFAULT_TIMER = 5;

// Photos are captured with this many pixels on their longest side, in the chosen shape.
export const PHOTO_LONG_SIDE = 1280;
// Real photobooths print un-mirrored; set true to save photos exactly as the mirrored preview.
export const MIRROR_SAVED_PHOTOS = false;

// Strip backgrounds. Solids use `bg`; gradients use `gradient` stops + `angle` (CSS degrees).
// `ink` = text color on that background (computed automatically when omitted).
// Pick "Custom" in the app for any RGB color or your own gradient (see lib/colors.js).
export const PALETTE = [
  // Solids
  { id: 'cream', name: 'Cream',      bg: '#f6ecd9', ink: '#2c3a57', accent: '#d9604c' },
  { id: 'blue',  name: 'Dusty blue', bg: '#9fb6cd', ink: '#1f2d48', accent: '#f6ecd9' },
  { id: 'navy',  name: 'Navy',       bg: '#24324f', ink: '#f6ecd9', accent: '#f2b8b5' },
  { id: 'blush', name: 'Blush pink', bg: '#efc4c1', ink: '#3b2a3a', accent: '#24324f' },
  { id: 'mint', name: 'Mint', bg: '#c4e8d4', ink: '#1d3a2e' },
  { id: 'lilac', name: 'Lilac', bg: '#d9cbf2', ink: '#2e2448' },
  { id: 'butter', name: 'Butter', bg: '#ffe7a3', ink: '#3a2c12' },
  { id: 'charcoal', name: 'Charcoal', bg: '#2a2d35', ink: '#f4f1ea', accent: '#ff7a5c' },
  { id: 'pumpkin', name: 'Pumpkin', bg: '#f2862e', ink: '#1c1410', accent: '#1c1410' },
  { id: 'pine', name: 'Pine', bg: '#1f4a3a', ink: '#f6ecd9', accent: '#e8b04a' },
  { id: 'confetti', name: 'Sunflower', bg: '#ffd84d', ink: '#2a2140', accent: '#d9381e' },
  { id: 'cap', name: 'Cap & gown', bg: '#1d2a5c', ink: '#f6ecd9', accent: '#e8b04a' },
  // Gradients
  { id: 'sunset', name: 'Sunset', gradient: ['#ff9a8b', '#ff6a88', '#ff99ac'], angle: 160 },
  { id: 'peach', name: 'Peach', gradient: ['#ffecd2', '#fcb69f'], angle: 135 },
  { id: 'rose', name: 'Rose', gradient: ['#ffd1dc', '#ff8fab'], angle: 160 },
  { id: 'candy', name: 'Cotton candy', gradient: ['#fbc2eb', '#a6c1ee'], angle: 150 },
  { id: 'lavender', name: 'Lavender sky', gradient: ['#e0c3fc', '#8ec5fc'], angle: 140 },
  { id: 'ocean', name: 'Ocean', gradient: ['#4facfe', '#00d4e0'], angle: 165 },
  { id: 'lime', name: 'Lime soda', gradient: ['#d4fc79', '#96e6a1'], angle: 150 },
  { id: 'golden', name: 'Golden hour', gradient: ['#f6d365', '#fda085'], angle: 160 },
  { id: 'pitch', name: 'Pitch', gradient: ['#11998e', '#38ef7d'], angle: 165 },
  { id: 'dusk', name: 'Dusk', gradient: ['#2b5876', '#4e4376'], angle: 160, neon: '#ff5edf' },
  { id: 'midnight', name: 'Midnight', gradient: ['#141e30', '#243b55'], angle: 170, neon: '#ffd34d' },
  { id: 'aurora', name: 'Aurora', gradient: ['#00c9a7', '#845ec2', '#ff6f91'], angle: 150 },
];

// Frame styles (Setup screen). Drawing lives in lib/frames.js (canvas) + styles.css (preview).
export const FRAMES = [
  { id: 'plain',     name: 'Plain',     desc: 'Clean square photos, like a real photobooth' },
  { id: 'film',      name: 'Film',      desc: 'Sprocket holes down the sides' },
  { id: 'polaroid',  name: 'Polaroid',  desc: 'Chunky white photo borders' },
  { id: 'rounded',   name: 'Soft',      desc: 'Rounded corners, no fuss' },
  { id: 'comic',     name: 'Comic',     desc: 'Bold ink outlines with a pop-art shadow' },
  { id: 'scrapbook', name: 'Scrapbook', desc: 'Tilted prints held on with tape' },
  { id: 'stamp',     name: 'Postage',   desc: 'Perforated postage-stamp edges' },
  { id: 'arch',      name: 'Arch',      desc: 'Retro arched windows' },
  { id: 'oval',      name: 'Oval',      desc: 'Old-school oval portraits' },
  { id: 'neon',      name: 'Neon',      desc: 'Glowing neon-sign outlines' },
  { id: 'doodle',    name: 'Doodle',    desc: 'Hand-drawn sketchy outlines' },
];

// Photo filters. Each is a recipe:
//   ops      CSS filter functions in order ([name, amount]): brightness, contrast, saturate, sepia, grayscale, hue-rotate (deg)
//   tint     a color laid over the photo: [hex, opacity, blend] (blend: normal | multiply | screen | soft-light)
//   vignette darkened edges (0-1), grain film noise (0-1)
// Live previews use `css` plus overlay layers (components/FilterLayers.jsx); the PNG export applies the
// same recipe per pixel (lib/filters.js), so what you see is what you print.
const filterCss = (ops = []) => (ops.length ? ops.map(([n, v]) => (n === 'hue-rotate' ? `hue-rotate(${v}deg)` : `${n}(${v})`)).join(' ') : 'none');
const FILTER_DEFS = [
  { id: 'color',      name: 'Original' },
  { id: 'booth',      name: 'Photobooth', ops: [['brightness', 1.06], ['contrast', 0.92], ['saturate', 0.88]], tint: ['#b9c8ff', 0.14, 'soft-light'] },
  { id: 'bw',         name: 'B&W',        ops: [['grayscale', 1], ['contrast', 1.1]] },
  { id: 'noir',       name: 'Noir',       ops: [['grayscale', 1], ['contrast', 1.45], ['brightness', 0.95]], vignette: 0.45, grain: 0.07 },
  { id: 'sepia',      name: 'Sepia',      ops: [['sepia', 0.85], ['contrast', 1.05], ['brightness', 1.02]] },
  { id: 'vintage',    name: 'Vintage',    ops: [['sepia', 0.35], ['saturate', 0.85], ['contrast', 0.9], ['brightness', 1.05]], tint: ['#ffe8c4', 0.16, 'normal'], grain: 0.05 },
  { id: 'film',       name: 'Film',       ops: [['contrast', 1.12], ['saturate', 1.15], ['sepia', 0.15]], vignette: 0.35, grain: 0.06 },
  { id: 'disposable', name: 'Disposable', ops: [['brightness', 1.12], ['contrast', 1.15], ['saturate', 1.1]], tint: ['#fff1b8', 0.22, 'soft-light'], vignette: 0.22, grain: 0.1 },
  { id: 'golden',     name: 'Golden hour', ops: [['sepia', 0.2], ['saturate', 1.25]], tint: ['#ff9d4d', 0.28, 'soft-light'] },
  { id: 'cool',       name: 'Cool',       ops: [['saturate', 0.95], ['brightness', 1.03]], tint: ['#9cc8ff', 0.3, 'multiply'] },
  { id: 'dreamy',     name: 'Dreamy',     ops: [['brightness', 1.1], ['contrast', 0.85], ['saturate', 0.8]], tint: ['#ffc8e6', 0.22, 'screen'] },
  { id: 'pop',        name: 'Pop',        ops: [['saturate', 1.6], ['contrast', 1.1], ['brightness', 1.03]] },
  { id: 'lomo',       name: 'Lomo',       ops: [['saturate', 1.35], ['contrast', 1.2]], vignette: 0.6 },
];
export const FILTERS = FILTER_DEFS.map((d) => ({ ...d, css: filterCss(d.ops) }));
export const filterById = (id) => FILTERS.find((f) => f.id === id) || FILTERS[0];

export function groupTip(size) {
  if (size >= 6) return 'Step back or zoom out so everyone fits.';
  if (size >= 4) return 'Squeeze in close and stagger heights.';
  if (size >= 2) return 'Get cozy, shoulder to shoulder!';
  return 'Center yourself in the frame and ham it up.';
}

export function todayLabel(d = new Date()) {
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
}

// Role cards for memes without their own "roles" list (see data/memes.json).
export const GENERIC_ROLES = [
  'the main character',
  'the dramatic one',
  'the photobomber',
  'the one who missed the memo',
  'the overacting extra',
  'the calm one in the chaos',
  'the director',
];

// Event / kiosk mode defaults.
export const KIOSK_IDLE_SECONDS = 45;   // back to the attract screen after this long without a tap
export const KIOSK_RESET_SECONDS = 40;  // result screen auto-resets for the next group

// Burst frames captured around each shot for the boomerang GIF.
export const BURST = { frames: 10, intervalMs: 90, longSide: 400 };

// Pixel size of a photo in a given shape (longest side = `long`).
export function shapeById(id) { return PHOTO_SHAPES.find((s) => s.id === id) || PHOTO_SHAPES[0]; }
export function photoDims(shapeId, long = PHOTO_LONG_SIDE) {
  const r = shapeById(shapeId).ratio;
  return r >= 1 ? { width: long, height: Math.round(long / r) } : { width: Math.round(long * r), height: long };
}
