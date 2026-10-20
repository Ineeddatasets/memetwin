// Meme of the Day: everyone gets the same 4 memes each day. No server needed:
// the date seeds a small PRNG that picks from the curated library.
import { SHOTS } from '../config.js';
import { bestFit, categoryFit } from './memes.js';

export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function seedFrom(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministic poses + memes for a given day. Uses curated memes only so it is the same for everyone
// with the same group size (bigger groups get memes with more people in them).
export function dailyChallenge(library, key = todayKey(), groupSize = 1) {
  const rand = mulberry32(seedFrom('memetwin:' + key));
  const curated = library.memes.filter((m) => m.source === 'library');
  let categories = [...new Set(library.poses.map((p) => p.category))]
    .filter((c) => curated.some((m) => m.category === c))
    .sort();
  const fitting = categories.filter((c) => categoryFit(curated, c, groupSize) <= 1);
  if (fitting.length >= SHOTS) categories = fitting;
  const chosen = [];
  while (chosen.length < SHOTS && categories.length) {
    chosen.push(categories.splice(Math.floor(rand() * categories.length), 1)[0]);
  }
  const poses = chosen.map((c) => library.poses.find((p) => p.category === c));
  const memes = chosen.map((c) => {
    const pool = bestFit(curated.filter((m) => m.category === c), groupSize).sort((a, b) => a.url.localeCompare(b.url));
    return pool[Math.floor(rand() * pool.length)];
  });
  return { key, poses, memes };
}

// Streak: consecutive days with a printed daily strip. Stored only in this browser.
const STREAK_KEY = 'memetwin:daily';

export function readStreak() {
  try {
    const s = JSON.parse(localStorage.getItem(STREAK_KEY) || 'null');
    if (!s) return { count: 0, last: null };
    const yesterday = todayKey(new Date(Date.now() - 86400000));
    const alive = s.last === todayKey() || s.last === yesterday;
    return { count: alive ? s.count : 0, last: s.last };
  } catch {
    return { count: 0, last: null };
  }
}

export function recordDailyDone() {
  const today = todayKey();
  const s = readStreak();
  if (s.last === today) return s;
  const next = { count: s.count + 1, last: today };
  try { localStorage.setItem(STREAK_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  return next;
}
