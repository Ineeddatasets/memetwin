// Meme library: loads from the API (local JSON + live Imgflip), falls back to the bundled JSON.
import fallbackLibrary from '../../data/memes.json';
import fallbackPoses from '../../data/poses.json';
import { SHOTS } from '../config.js';

export async function loadLibrary() {
  try {
    const res = await fetch('/api/memes');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return { status: 'ready', ...data };
  } catch (err) {
    console.warn('Meme API unavailable, using bundled library:', err.message);
    return {
      status: 'ready',
      categories: fallbackLibrary.categories,
      poses: fallbackPoses.poses,
      memes: fallbackLibrary.memes.map((m) => ({ ...m, source: 'library' })),
      live: false,
    };
  }
}

const shuffled = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---- Group fit: how well a meme suits the number of people in the shot ----
// Memes (and curated GIFs) carry `people` (default 1) and optional `crowd` (any group that size or bigger).
// Live Imgflip memes and GIPHY/Tenor results don't say, so their count is unknown.

export function peopleOf(m) {
  if (!m) return null;
  if (m.people != null) return { n: m.people, crowd: !!m.crowd };
  return m.source === 'library' ? { n: 1, crowd: false } : null;
}

// 0 = perfect fit, higher = worse. Unknown counts rank last.
export const UNKNOWN_FIT = 9;
export function fitTier(m, groupSize) {
  const p = peopleOf(m);
  if (!p || !groupSize) return UNKNOWN_FIT;
  if (p.crowd && groupSize >= p.n) return 0;
  return Math.abs(p.n - groupSize);
}

export const fitsGroup = (m, groupSize) => fitTier(m, groupSize) === 0;

// Short label for a meme's people count, e.g. "Solo", "Duo", "3 people", "3+ people".
export function peopleLabel(m) {
  const p = peopleOf(m);
  if (!p) return '';
  if (p.crowd) return `${p.n}+ people`;
  return p.n === 1 ? 'Solo' : p.n === 2 ? 'Duo' : `${p.n} people`;
}

// Stable sort: best fit first, original order otherwise.
export function sortByFit(list, groupSize) {
  return list.map((m, i) => [fitTier(m, groupSize), i, m]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
}

// Keep only the best-fitting items of a list (all of them if none has a known count).
export function bestFit(list, groupSize) {
  if (!groupSize || !list.length) return list;
  const best = Math.min(...list.map((m) => fitTier(m, groupSize)));
  return list.filter((m) => fitTier(m, groupSize) === best);
}

// Best fit any curated meme in a category can reach for this group size.
export function categoryFit(memes, category, groupSize) {
  const pool = memes.filter((m) => m.category === category && m.source !== 'imgflip');
  return pool.length ? Math.min(...pool.map((m) => fitTier(m, groupSize))) : UNKNOWN_FIT;
}

// Picks `count` random poses (default SHOTS), each from a different category.
// With `memes` + `groupSize`, categories that have memes fitting the group are drawn first.
export function drawPoses(poses, count = SHOTS, { memes, groupSize } = {}) {
  const seen = new Set();
  const out = [];
  let ordered = shuffled(poses);
  if (memes?.length && groupSize) {
    const fit = {};
    for (const p of ordered) fit[p.category] ??= categoryFit(memes, p.category, groupSize);
    // Exact fits first, then off by one person, then the rest; random order within each band.
    const band = (p) => Math.min(fit[p.category], 2);
    ordered = ordered.map((p, i) => [band(p), i, p]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
  }
  for (const p of ordered) {
    if (seen.has(p.category)) continue;
    seen.add(p.category);
    out.push(p);
    if (out.length === count) break;
  }
  return out;
}

export function memesInCategory(memes, category) {
  return memes.filter((m) => m.category === category);
}

// Random meme from a category, avoiding `excludeUrls` when possible.
// `curatedOnly` limits the pool to data/memes.json (used for the first automatic match).
// `groupSize` picks among the memes that best fit the number of people.
export function pickMeme(memes, category, excludeUrls = [], { curatedOnly = false, groupSize } = {}) {
  let pool = memesInCategory(memes, category);
  if (curatedOnly && pool.some((m) => m.source === 'library')) pool = pool.filter((m) => m.source === 'library');
  const fresh = pool.filter((m) => !excludeUrls.includes(m.url));
  const from = bestFit(fresh.length ? fresh : pool, groupSize);
  return from.length ? from[Math.floor(Math.random() * from.length)] : null;
}

export function searchMemes(memes, categories, query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return memes.filter((m) => {
    const label = categories[m.category]?.label?.toLowerCase() || '';
    return m.name.toLowerCase().includes(q) || label.includes(q) || (m.category || '').includes(q);
  });
}

// Every external image goes through our proxy so the canvas export isn't CORS-tainted.
export function memeSrc(url) {
  if (!url || url.startsWith('data:') || url.startsWith('blob:')) return url;
  return `/api/img?url=${encodeURIComponent(url)}`;
}
