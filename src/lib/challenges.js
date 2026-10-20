// Weekly challenges + badges. Everyone gets the same 3 challenges each week (seeded by the week),
// progress counts every printed strip, and badges are kept forever. Stored only in this browser.
import library from '../../data/memes.json';
import { mulberry32, readStreak, seedFrom, todayKey } from './daily.js';

const WEEK_KEY = 'memetwin:week';
const BADGE_KEY = 'memetwin:badges';

// ISO week, e.g. "2026-W42" (weeks start on Monday).
export function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const year = t.getUTCFullYear();
  const week = Math.ceil(((t - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

// Days left until the challenges reset (next Monday).
export function daysLeft(d = new Date()) {
  const day = d.getDay() || 7;
  return 8 - day;
}

// ── Challenge templates ───────────────────────────────────
// `count(ev, params)` = progress one printed strip adds. `perDay` counts at most once a day.
// `distinct(ev)` = progress is the number of different values seen this week.
const CATEGORIES = Object.entries(library.categories).map(([id, c]) => ({ id, label: c.label }));
const TEMPLATES = [
  {
    id: 'category',
    make: (rand) => { const c = CATEGORIES[Math.floor(rand() * CATEGORIES.length)]; return { title: `Recreate 3 ${c.label.toLowerCase()} memes`, goal: 3, params: { cat: c.id } }; },
    count: (ev, p) => ev.memes.filter((m) => m?.category === p.cat).length,
  },
  { id: 'spider', title: 'Recreate 2 Spider-Man memes', goal: 2, count: (ev) => ev.memes.filter((m) => /spider/i.test(m?.name || '')).length },
  { id: 'score80', title: 'Hit 80% on the match meter', goal: 1, count: (ev) => (ev.scores.some((s) => s >= 80) ? 1 : 0) },
  { id: 'twins', title: 'Get 3 photos above 70% alike', goal: 3, count: (ev) => ev.scores.filter((s) => s >= 70).length },
  { id: 'crowd', title: 'Make a strip with 4 or more friends', goal: 1, count: (ev) => (ev.groupSize >= 4 ? 1 : 0) },
  { id: 'battle', title: 'Finish a Battle', goal: 1, count: (ev) => (ev.mode === 'battle' ? 1 : 0) },
  { id: 'strips', title: 'Print 3 strips', goal: 3, count: () => 1 },
  { id: 'daily', title: 'Play Meme of the Day on 3 days', goal: 3, perDay: true, count: (ev) => (ev.mode === 'daily' ? 1 : 0) },
  { id: 'video', title: 'Make a video remake', goal: 1, count: (ev) => (ev.clips > 0 ? 1 : 0) },
  { id: 'gifs', title: 'Mimic 3 GIFs', goal: 3, count: (ev) => ev.memes.filter((m) => m?.animated).length },
  { id: 'five', title: 'Make a 5-photo strip', goal: 1, count: (ev) => (ev.shots >= 5 ? 1 : 0) },
  { id: 'packs', title: 'Try 2 different theme packs', goal: 2, distinct: (ev) => ev.packId },
  { id: 'shapes', title: 'Print in 2 different sizes', goal: 2, distinct: (ev) => ev.outputSize },
];

/** This week's 3 challenges: [{ id, title, goal, params }]. Same for everyone. */
export function weeklyChallenges(key = weekKey()) {
  const rand = mulberry32(seedFrom('memetwin-week:' + key));
  const pool = TEMPLATES.slice();
  const out = [];
  while (out.length < 3 && pool.length) {
    const t = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    out.push({ id: t.id, ...(t.make ? t.make(rand) : { title: t.title, goal: t.goal, params: {} }) });
  }
  return out;
}

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
}
function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

function readWeek(key = weekKey()) {
  const w = readJson(WEEK_KEY, null);
  return w?.week === key ? w : { week: key, progress: {}, seen: {} };
}

const valueOf = (w, id) => {
  const v = w.progress[id];
  return Array.isArray(v) ? v.length : v || 0;
};

/** Challenges with progress: [{ ...challenge, value, done }]. */
export function challengeStatus() {
  const w = readWeek();
  return weeklyChallenges(w.week).map((c) => {
    const value = Math.min(c.goal, valueOf(w, c.id));
    return { ...c, value, done: value >= c.goal };
  });
}

// ── Badges ────────────────────────────────────────────────
// `test(stats, ev)` decides whether the badge unlocks after a strip. Icons are Phosphor names.
export const BADGES = [
  { id: 'first', name: 'First strip', hint: 'Print your first strip', icon: 'Camera', test: (s) => s.strips >= 1 },
  { id: 'regular', name: 'Regular', hint: 'Print 10 strips', icon: 'Stack', test: (s) => s.strips >= 10 },
  { id: 'fullhouse', name: 'Full house', hint: 'Fit 7 people in one strip', icon: 'UsersThree', test: (s, ev) => ev.groupSize >= 7 },
  { id: 'sharp', name: 'Sharpshooter', hint: 'Score 90% or more on a photo', icon: 'Crosshair', test: (s, ev) => ev.scores.some((x) => x >= 90) },
  { id: 'scholar', name: 'Meme scholar', hint: 'Recreate 25 different memes', icon: 'GraduationCap', test: (s) => s.memes.length >= 25 },
  { id: 'director', name: 'Director', hint: 'Make a video remake', icon: 'FilmSlate', test: (s, ev) => ev.clips > 0 },
  { id: 'warrior', name: 'Battle tested', hint: 'Finish a Battle', icon: 'Sword', test: (s, ev) => ev.mode === 'battle' },
  { id: 'onfire', name: 'On fire', hint: 'Keep a 7-day Meme of the Day streak', icon: 'Fire', test: () => readStreak().count >= 7 },
  { id: 'champ', name: 'Challenge champ', hint: 'Finish all 3 weekly challenges', icon: 'Trophy', test: () => challengeStatus().every((c) => c.done) },
  { id: 'longdistance', name: 'Long distance', hint: 'Make a strip with a friend far away', icon: 'GlobeHemisphereWest', test: (s, ev) => !!ev.remote },
];

export function badgeStatus() {
  const b = readJson(BADGE_KEY, { unlocked: {} });
  return BADGES.map((x) => ({ ...x, unlockedAt: b.unlocked?.[x.id] || null }));
}

/**
 * Count one printed strip toward challenges and badges.
 * ev: { mode, groupSize, shots, memes: [{ name, category, animated }], scores: [n], packId, outputSize, clips, remote }
 * @returns {{ challenges: [{ ...challenge, value, done, gained, justDone }], badges: [newly unlocked badge] }}
 */
export function recordStrip(ev) {
  const w = readWeek();
  const before = challengeStatus();
  const day = todayKey();
  for (const c of weeklyChallenges(w.week)) {
    const t = TEMPLATES.find((x) => x.id === c.id);
    if (t.distinct) {
      const v = t.distinct(ev);
      if (v == null) continue;
      const list = Array.isArray(w.progress[c.id]) ? w.progress[c.id] : [];
      if (!list.includes(v)) w.progress[c.id] = [...list, v];
      continue;
    }
    const add = t.count(ev, c.params || {});
    if (!add) continue;
    if (t.perDay) {
      const seen = w.seen[c.id] || [];
      if (seen.includes(day)) continue;
      w.seen[c.id] = [...seen, day];
    }
    w.progress[c.id] = (w.progress[c.id] || 0) + add;
  }
  writeJson(WEEK_KEY, w);
  const after = challengeStatus();
  const challenges = after.map((c, i) => ({ ...c, gained: c.value - before[i].value, justDone: c.done && !before[i].done }));

  const b = readJson(BADGE_KEY, { unlocked: {}, stats: { strips: 0, memes: [] } });
  b.unlocked ||= {};
  b.stats ||= { strips: 0, memes: [] };
  b.stats.strips += 1;
  for (const m of ev.memes) if (m?.name && !b.stats.memes.includes(m.name)) b.stats.memes.push(m.name);
  b.stats.memes = b.stats.memes.slice(-500);
  const fresh = [];
  for (const x of BADGES) {
    if (b.unlocked[x.id]) continue;
    let ok = false;
    try { ok = x.test(b.stats, ev); } catch { ok = false; }
    if (ok) { b.unlocked[x.id] = Date.now(); fresh.push(x); }
  }
  writeJson(BADGE_KEY, b);
  return { challenges, badges: fresh };
}

/** The strip event recordStrip() expects, built from the app state. */
export function stripEvent(state) {
  return {
    mode: state.mode,
    groupSize: state.groupSize,
    shots: state.shots.filter(Boolean).length,
    memes: state.memes.map((m) => m && { name: m.name, category: m.category, animated: !!(m.animated || /\.(gif|mp4)/i.test(m.url || '')) }),
    scores: state.scores.map((s) => (typeof s?.score === 'number' ? s.score : null)).filter((s) => s != null),
    packId: state.packId || 'none',
    outputSize: state.outputSize,
    clips: (state.clips || []).filter(Boolean).length,
    remote: !!state.remote?.code,
  };
}
