// `npm run check-memes`: verifies every image URL in data/memes.json still loads.
import { readFile } from 'node:fs/promises';

const { memes, categories } = JSON.parse(await readFile(new URL('../data/memes.json', import.meta.url), 'utf8'));
let broken = 0;

await Promise.all(memes.map(async (m) => {
  try {
    const res = await fetch(m.url, { method: 'HEAD', signal: AbortSignal.timeout(8000) });
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !type.startsWith('image/')) throw new Error(`${res.status} ${type}`);
  } catch (err) {
    broken++;
    console.log(`BROKEN  ${m.name}  ${m.url}  (${err.message})`);
  }
}));

for (const key of Object.keys(categories)) {
  const n = memes.filter((m) => m.category === key).length;
  if (n < 5) console.log(`WARNING category "${key}" only has ${n} memes`);
}
console.log(`${memes.length - broken}/${memes.length} memes OK`);

// Curated animated references (data/gifs.json)
const { gifs } = JSON.parse(await readFile(new URL('../data/gifs.json', import.meta.url), 'utf8'));
let badGifs = 0;
await Promise.all(gifs.map(async (g) => {
  try {
    const res = await fetch(g.url, { method: 'HEAD', signal: AbortSignal.timeout(10000) });
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !(type.startsWith('image/') || type === 'video/mp4')) throw new Error(`${res.status} ${type}`);
  } catch (err) {
    badGifs++;
    console.log(`BROKEN GIF  ${g.name}  ${g.url}  (${err.message})`);
  }
}));
console.log(`${gifs.length - badGifs}/${gifs.length} curated GIFs OK`);
