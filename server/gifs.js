// GIF + sticker search for things to mimic. Uses GIPHY or Tenor when an API key is set in .env
// (GIPHY_API_KEY or TENOR_API_KEY); otherwise serves the curated list in data/gifs.json.
// Requests go through this server, so the GIF service never sees users' IP addresses.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GIFS_FILE = path.join(ROOT, 'data', 'gifs.json');
const CACHE_TTL_MS = 10 * 60 * 1000;
const TIMEOUT_MS = 8000;

try { process.loadEnvFile?.(path.join(ROOT, '.env')); } catch { /* no .env file */ }

const cache = new Map();

export function gifProvider() {
  if (process.env.GIPHY_API_KEY) return 'giphy';
  if (process.env.TENOR_API_KEY) return 'tenor';
  return null;
}

async function curated(q, category) {
  try {
    const { gifs } = JSON.parse(await readFile(GIFS_FILE, 'utf8'));
    const needle = q.toLowerCase();
    const list = category
      ? gifs.filter((g) => g.category === category)
      : needle ? gifs.filter((g) => g.name.toLowerCase().includes(needle) || (g.category || '').includes(needle)) : gifs;
    return list.map((g, i) => ({ id: `c${i}-${g.url}`, name: g.name, url: g.url, preview: g.url, category: g.category, people: g.people, crowd: g.crowd, kind: 'gif' }));
  } catch {
    return [];
  }
}

function giphyUrl(type, q, limit) {
  const base = `https://api.giphy.com/v1/${type}/${q ? 'search' : 'trending'}`;
  const params = new URLSearchParams({ api_key: process.env.GIPHY_API_KEY, limit: String(limit), rating: 'pg', lang: 'en' });
  if (q) params.set('q', q);
  return `${base}?${params}`;
}

function normalizeGiphy(data, kind) {
  return (data.data || []).map((d) => ({
    id: d.id,
    name: d.title?.replace(/\s*GIF( by .*)?$/i, '') || (kind === 'sticker' ? 'Sticker' : 'GIF'),
    url: d.images?.downsized_medium?.url || d.images?.original?.url,
    preview: d.images?.fixed_width_small?.url || d.images?.fixed_height_small?.url || d.images?.downsized?.url,
    kind,
  })).filter((g) => g.url);
}

function tenorUrl(type, q, limit) {
  const base = `https://tenor.googleapis.com/v2/${q ? 'search' : 'featured'}`;
  const params = new URLSearchParams({
    key: process.env.TENOR_API_KEY, client_key: 'memetwin', limit: String(limit),
    contentfilter: 'medium', media_filter: type === 'stickers' ? 'gif_transparent,tinygif_transparent' : 'gif,tinygif,mediumgif',
  });
  if (type === 'stickers') params.set('searchfilter', 'sticker');
  if (q) params.set('q', q);
  return `${base}?${params}`;
}

function normalizeTenor(data, kind) {
  return (data.results || []).map((r) => {
    const m = r.media_formats || {};
    const full = kind === 'sticker' ? m.gif_transparent : (m.mediumgif || m.gif);
    const small = kind === 'sticker' ? m.tinygif_transparent : m.tinygif;
    return { id: r.id, name: r.content_description || (kind === 'sticker' ? 'Sticker' : 'GIF'), url: full?.url, preview: small?.url || full?.url, kind };
  }).filter((g) => g.url);
}

/** @returns {{ provider: string|null, items: object[] }} */
export async function searchGifs({ type = 'gifs', q = '', limit = 24, category = '' }) {
  const provider = gifProvider();
  const kind = type === 'stickers' ? 'sticker' : 'gif';
  if (!provider) return { provider: null, items: type === 'stickers' ? [] : (await curated(q, category)).slice(0, limit) };

  const key = `${provider}:${type}:${q.toLowerCase()}:${limit}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return { provider, items: hit.items };

  const url = provider === 'giphy' ? giphyUrl(type, q, limit) : tenorUrl(type, q, limit);
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${provider} responded ${res.status}`);
  const data = await res.json();
  const items = provider === 'giphy' ? normalizeGiphy(data, kind) : normalizeTenor(data, kind);
  cache.set(key, { at: Date.now(), items });
  if (cache.size > 300) cache.delete(cache.keys().next().value);
  return { provider, items };
}
