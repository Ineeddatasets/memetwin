// Live preview of a filter's extras (tint, vignette, grain) as overlay layers on top of a photo or the
// camera. The CSS part goes on the <img>/<video> itself (filterById(id).css). lib/filters.js does the
// same math per pixel for the exported PNG.
import { filterById } from '../config.js';

const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.95' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E")`;

export default function FilterLayers({ filterId }) {
  const f = filterById(filterId);
  if (!f.tint && !f.vignette && !f.grain) return null;
  return (
    <span className="filter-layers" aria-hidden="true">
      {f.tint && <span style={{ background: f.tint[0], opacity: f.tint[1], mixBlendMode: f.tint[2] || 'normal' }} />}
      {f.vignette > 0 && <span style={{ background: `radial-gradient(ellipse farthest-corner at center, transparent 45%, rgba(0,0,0,${f.vignette}) 100%)` }} />}
      {f.grain > 0 && <span style={{ backgroundImage: GRAIN, opacity: Math.min(0.5, f.grain * 3.2), mixBlendMode: 'overlay' }} />}
    </span>
  );
}
