// Client for /api/gifs: GIF + sticker search (GIPHY/Tenor when configured, curated list otherwise).
import { isVideo } from './anim.js';
import { bestFit } from './memes.js';

export const PROVIDER_CREDIT = {
  giphy: 'Powered by GIPHY',
  tenor: 'Powered by Tenor',
  null: 'Curated GIFs from Imgflip. Add a GIPHY or Tenor key for full search.',
};

export async function fetchGifs({ type = 'gifs', q = '', limit = 24, category = '' } = {}) {
  const params = new URLSearchParams({ type, q, limit: String(limit), category });
  const res = await fetch(`/api/gifs?${params}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'GIF search is unavailable right now.');
  return data;
}

// Shape a GIF/sticker result like a meme so it works everywhere memes do.
export function toMeme(item, category = 'gif') {
  const format = isVideo(item) ? 'mp4' : 'gif';
  return { name: item.name, url: item.url, preview: item.preview, category: item.category || category, animated: true, format, kind: item.kind || 'gif', ...(item.people && { people: item.people, crowd: !!item.crowd }) };
}

// One animated reference for a pose category (e.g. "shocked"), avoiding URLs already used.
export async function gifFor(category, label, exclude = [], groupSize) {
  // Providers search by phrase; the curated list is filtered by category on the server.
  const { items } = await fetchGifs({ type: 'gifs', q: searchPhrase(category, label), limit: 24, category });
  const fresh = items.filter((g) => !exclude.includes(g.url));
  // Curated GIFs know their people count; provider results don't, so this keeps them all.
  const pool = bestFit(fresh, groupSize);
  if (!pool.length) return null;
  return toMeme(pool[Math.floor(Math.random() * Math.min(pool.length, 12))], category);
}

// Search phrase per category for GIPHY/Tenor.
function searchPhrase(category, label) {
  return { 'side-eye': 'side eye', tongue: 'tongue out', karate: 'karate', hug: 'group hug', panic: 'panic' }[category] || `${(label || category).toLowerCase()} reaction`;
}
