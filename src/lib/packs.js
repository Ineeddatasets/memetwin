// Theme packs (data/packs.json): colors, default text, stickers and themed pose prompts.
import packData from '../../data/packs.json';

const year = String(new Date().getFullYear());
const fill = (t) => (t || '').replaceAll('{year}', year);

export const PACKS = packData.packs.map((p) => ({ ...p, header: fill(p.header), footer: fill(p.footer) }));
export const DEFAULT_STICKERS = packData.defaultStickers;

export function packById(id) {
  return PACKS.find((p) => p.id === id) || null;
}

export function stickersFor(packId) {
  const pack = packById(packId);
  return pack ? [...pack.stickers, ...DEFAULT_STICKERS.slice(0, 6)] : DEFAULT_STICKERS;
}
