// Production server: serves the built app (dist/) plus the meme API.
// Run `npm run build` first, then `npm start`.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi } from './api.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.env.PORT || 3000;

const app = express();
app.set('trust proxy', 1); // one hop: Render's proxy (so req.protocol is https and IPs can't be spoofed)
app.use(createApi());
app.use(express.static(path.join(ROOT, 'dist'), { index: false }));

// Link previews need absolute URLs: fill in the site address (SITE_URL, Render's own URL, or this request's host).
const html = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'), 'utf8');
const origin = (req) => (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
app.get('*', (req, res) => res.type('html').send(html.replaceAll('__SITE_URL__', origin(req))));

app.listen(PORT, () => console.log(`MemeTwin running at http://localhost:${PORT}`));
