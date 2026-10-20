// Boomerang GIF: replays each shot's burst forward then backward, drawn into the full strip,
// while animated memes and GIF stickers play alongside. Encoded in the browser with gifenc.
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { designLayout, drawStrip, prepareAssets } from './strip.js';
import { frameAt, isAnimated } from './anim.js';

export function hasBursts(bursts) {
  return (bursts || []).some((b) => b && b.length > 1);
}

// Boomerang is available when photos have motion bursts or something on the strip is animated.
export function canMakeGif({ bursts, memes, stickers }) {
  return hasBursts(bursts) || (memes || []).some(isAnimated) || (stickers || []).some((s) => s.url && s.animated);
}

export async function renderBoomerangGif(data, { delayMs = 90, onProgress } = {}) {
  const L = designLayout(data);
  // About 600k pixels per frame (half size for the classic strip) keeps the file shareable.
  const scale = Math.min(0.5, Math.sqrt(600000 / (L.W * L.H)));
  const assets = await prepareAssets(data, { withBursts: true });
  const lengths = (assets.bursts || []).map((b) => (b ? b.filter(Boolean).length : 0));
  const n = Math.max(0, ...lengths);
  const anims = [...(assets.memeAnims || []), ...Object.values(assets.stickerAnims || {})].filter(Boolean);
  if (n < 2 && !anims.length) throw new Error('Nothing on this strip moves yet.');

  // Photos: 0, 1, ..., n-1, n-2, ..., 1 (loops back to 0 seamlessly).
  const seq = n >= 2 ? [...Array(n).keys(), ...Array.from({ length: Math.max(0, n - 2) }, (_, k) => n - 2 - k)] : [0];
  // Long enough for one boomerang loop and at least one pass of the longest animation (capped for file size).
  const longest = Math.max(0, ...anims.map((a) => a.total));
  const total = Math.min(48, Math.max(seq.length, Math.ceil(longest / delayMs)));

  const W = Math.round(L.W * scale), H = Math.round(L.H * scale);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const gif = GIFEncoder();
  let palette = null;

  for (let k = 0; k < total; k++) {
    const t = k * delayMs;
    const f = seq[k % seq.length];
    const override = {
      photos: (assets.bursts || []).map((b) => (b?.length ? b[Math.min(f, b.length - 1)] : null)),
      memes: (assets.memeAnims || []).map((a) => (a ? frameAt(a, t) : null)),
      stickers: Object.fromEntries(Object.entries(assets.stickerAnims || {}).filter(([, a]) => a).map(([id, a]) => [id, frameAt(a, t)])),
    };
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawStrip(ctx, L, data, assets, override);
    const { data: px } = ctx.getImageData(0, 0, W, H);
    if (!palette) palette = quantize(px, 256); // one global palette keeps colors steady between frames
    gif.writeFrame(applyPalette(px, palette), W, H, { palette: k === 0 ? palette : undefined, delay: delayMs });
    onProgress?.((k + 1) / total);
    await new Promise((r) => setTimeout(r, 0)); // keep the UI responsive
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}
