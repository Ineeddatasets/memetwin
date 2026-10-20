// MemeTwin API: meme library (local JSON + live Imgflip popular list) and a CORS-safe image proxy.
// Mounted into the Vite dev server (vite.config.js) and the production server (server/index.js).
import express from 'express';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gifProvider, searchGifs } from './gifs.js';
import { createRooms } from './rooms.js';
import { createFeedback } from './feedback.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MEMES_FILE = path.join(ROOT, 'data', 'memes.json');
const POSES_FILE = path.join(ROOT, 'data', 'poses.json');
const CACHE_DIR = path.join(ROOT, 'server', '.cache');

const IMGFLIP_URL = 'https://api.imgflip.com/get_memes';
const IMGFLIP_TTL_MS = 6 * 60 * 60 * 1000; // refresh the popular list every 6 hours
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 8000;

let imgflipCache = { at: 0, memes: [] };

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

async function getImgflipMemes() {
  if (Date.now() - imgflipCache.at < IMGFLIP_TTL_MS) return imgflipCache.memes;
  try {
    const res = await fetch(IMGFLIP_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    const json = await res.json();
    if (!json.success) throw new Error('Imgflip returned success=false');
    imgflipCache = {
      at: Date.now(),
      memes: json.data.memes.map((m) => ({ name: m.name, url: m.url })),
    };
  } catch (err) {
    console.warn('[memetwin] Imgflip unavailable, using local library only:', err.message);
    imgflipCache.at = Date.now() - IMGFLIP_TTL_MS + 5 * 60 * 1000; // retry in 5 min
  }
  return imgflipCache.memes;
}

// Sort a live Imgflip meme into a category by matching the category keywords against its name.
function categorize(name, categories) {
  const lower = name.toLowerCase();
  for (const [key, cat] of Object.entries(categories)) {
    if (cat.keywords?.some((k) => lower.includes(k.toLowerCase()))) return key;
  }
  return null;
}

// Very small SSRF guard: only public http(s) hosts.
function isAllowedUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { return false; }
  if (!['http:', 'https:'].includes(u.protocol)) return false;
  const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return false;
  if (isIP(host)) {
    if (/^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return false;
    if (host === '::1' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) return false;
  }
  return true;
}

export function createApi() {
  const api = express.Router();

  api.get('/api/memes', async (_req, res) => {
    try {
      const [library, poseData, live] = await Promise.all([readJson(MEMES_FILE), readJson(POSES_FILE), getImgflipMemes()]);
      const seen = new Set();
      const memes = [];
      for (const m of library.memes) {
        seen.add(m.url);
        memes.push({ ...m, source: 'library' });
      }
      for (const m of live) {
        if (seen.has(m.url)) continue;
        seen.add(m.url);
        memes.push({ ...m, category: categorize(m.name, library.categories), source: 'imgflip' });
      }
      res.set('Cache-Control', 'no-store');
      res.json({ categories: library.categories, poses: poseData.poses, memes, live: live.length > 0, gifProvider: gifProvider() });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/gifs?type=gifs|stickers&q=<search>  -> { provider, items: [{ id, name, url, preview, kind }] }
  api.get('/api/gifs', async (req, res) => {
    const type = req.query.type === 'stickers' ? 'stickers' : 'gifs';
    const q = String(req.query.q || '').trim().slice(0, 60);
    const limit = Math.min(36, Math.max(1, Number(req.query.limit) || 24));
    const category = String(req.query.category || '').slice(0, 30);
    try {
      res.set('Cache-Control', 'no-store');
      res.json(await searchGifs({ type, q, limit, category }));
    } catch (err) {
      res.status(502).json({ error: 'GIF search is unavailable right now.', detail: err.message });
    }
  });

  // GET /api/img?url=<encoded>  -> streams the image with CORS headers; caches on disk.
  api.get('/api/img', async (req, res) => {
    const url = String(req.query.url || '');
    if (!isAllowedUrl(url)) return res.status(400).json({ error: 'Invalid image URL' });

    const key = createHash('sha1').update(url).digest('hex');
    const dataPath = path.join(CACHE_DIR, key);
    const metaPath = dataPath + '.json';
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Cache-Control', 'public, max-age=604800');

    try {
      const meta = await readJson(metaPath);
      const body = await readFile(dataPath);
      return res.type(meta.type).send(body);
    } catch { /* not cached yet */ }

    try {
      const upstream = await fetch(url, {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: { 'User-Agent': 'MemeTwin/1.0 (+meme proxy)' },
        redirect: 'follow',
      });
      if (!upstream.ok) return res.status(502).json({ error: `Upstream ${upstream.status}` });
      const type = (upstream.headers.get('content-type') || '').split(';')[0].trim();
      // Images, plus short MP4 loops (GIF templates are often served as MP4).
      if (!type.startsWith('image/') && type !== 'video/mp4') return res.status(415).json({ error: 'That link is not an image' });
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length > MAX_IMAGE_BYTES) return res.status(413).json({ error: 'Image too large' });

      await mkdir(CACHE_DIR, { recursive: true });
      await Promise.all([writeFile(dataPath, buf), writeFile(metaPath, JSON.stringify({ url, type }))]);
      res.type(type).send(buf);
    } catch (err) {
      res.status(502).json({ error: 'Could not fetch image: ' + err.message });
    }
  });

  // Remote friends mode: room codes + message relay (server/rooms.js).
  api.use(createRooms());

  // Feedback form -> owner's inbox or chat webhook (server/feedback.js).
  api.use(createFeedback());

  return api;
}
