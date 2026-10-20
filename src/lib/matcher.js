// AI meme matcher (Classic mode): reads each photo's expression and pose, then ranks the curated
// memes by how alike they look, instead of matching by pose category only. All on this device.
//
// data/meme-features.json holds pre-computed face/pose features for the curated memes (null = cartoon
// or object, nothing to compare). Memes added later are analyzed once on the device and cached.
import shipped from '../../data/meme-features.json';
import { fitTier } from './memes.js';

const CACHE_KEY = 'memetwin:features';

function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); } catch { return {}; }
}
function writeCache(c) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch { /* storage full or blocked */ }
}

// Stored form { f: vector|null, p: features|null } -> the { face: [], pose: [] } shape match.js compares.
const toTarget = (f) => f && { face: f.f ? [f.f] : [], pose: f.p && Object.keys(f.p).length ? [f.p] : [] };

async function featuresFor(meme, match, cache) {
  if (meme.url in shipped) return toTarget(shipped[meme.url]);
  if (meme.url in cache) return toTarget(cache[meme.url]);
  let f = null;
  try {
    const t = await match.memeTarget(meme);
    if (!t.error) f = { f: t.face[0] || null, p: t.pose[0] || null };
  } catch { return null; } // couldn't load: try again next time
  cache[meme.url] = f;
  return toTarget(f);
}

/**
 * Rank memes for every photo.
 * @returns per slot { pick: { meme, score } | null, alternatives: [{ meme, score }], error?: string }
 */
export async function suggestMemes({ shots, library, groupSize = 1, onProgress }) {
  const match = await import('./match.js');
  onProgress?.({ stage: 'models' });
  await match.loadMatchModels();

  // Curated memes only: they have known people counts and features.
  const pool = library.filter((m) => m.source === 'library' && m.url);
  const cache = readCache();
  const feats = [];
  for (const [k, m] of pool.entries()) {
    const t = await featuresFor(m, match, cache);
    if (t && (t.face.length || t.pose.length)) feats.push([m, t]);
    if (!(m.url in shipped)) onProgress?.({ stage: 'memes', done: k + 1, total: pool.length });
  }
  writeCache(cache);

  const ranked = [];
  for (const [i, shot] of shots.entries()) {
    onProgress?.({ stage: 'photos', done: i, total: shots.length });
    if (!shot) { ranked.push({ error: 'No photo yet.' }); continue; }
    const P = await match.photoFeatures(shot.src);
    if (!P.face.length && !P.pose.length) { ranked.push({ error: 'Nobody detected in this photo.' }); continue; }
    const list = feats
      .map(([meme, t]) => {
        const score = match.similarity(t, P, groupSize);
        // Small nudge toward memes made for this many people.
        return score == null ? null : { meme, score, rank: score - 4 * Math.min(fitTier(meme, groupSize), 3) };
      })
      .filter(Boolean)
      .sort((a, b) => b.rank - a.rank);
    ranked.push({ list });
  }
  onProgress?.({ stage: 'photos', done: shots.length, total: shots.length });

  // Give every photo its own meme: the most confident photo picks first.
  const used = new Set();
  const picks = Array(shots.length).fill(null);
  const order = ranked.map((r, i) => [i, r.list?.[0]?.rank ?? -Infinity]).sort((a, b) => b[1] - a[1]);
  for (const [i] of order) {
    const pick = ranked[i].list?.find((c) => !used.has(c.meme.url));
    if (pick) { picks[i] = pick; used.add(pick.meme.url); }
  }
  return ranked.map((r, i) => (r.error ? { pick: null, alternatives: [], error: r.error } : {
    pick: picks[i],
    alternatives: r.list.filter((c) => c.meme.url !== picks[i]?.meme.url).slice(0, 3),
  }));
}
