// Live DOM version of the strip. Uses the exact layout from lib/strip.js (in % / cqw units)
// so previews match the exported PNG. Colour, filter, and stamp changes animate.
// `layout` comes from layoutFor()/designLayout(); it defaults to the classic 4-photo strip.
import { useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FILTERS, todayLabel } from '../config.js';
import { APERTURE_PATH, IMAGE_STICKER_SCALE, STRIP, boothColors, boothFooterMetrics, boothMeta, paletteById, sprocketHoles, stripSubtitle } from '../lib/strip.js';
import FilterLayers from './FilterLayers.jsx';
import { StickerHandles, StickerImage, rotateKey } from './StickerPanel.jsx';
import { frameInset, innerRect, photoRadius, tiltFor } from '../lib/frames.js';
import { duration, easing } from '../motion/tokens.js';
import { MemeImg } from './ui.jsx';
import { designLayerUrl } from '../lib/designs.js';

// Unit helpers for a layout: strip px -> % of the strip box, or cqw for sizes.
function units(L) {
  const px = (v) => `${(v / L.W) * 100}%`;
  const py = (v) => `${(v / L.H) * 100}%`;
  const fs = (v) => `${(v / L.W) * 100}cqw`;
  return { px, py, fs, box: (r) => ({ left: px(r.x), top: py(r.y), width: px(r.w), height: py(r.h) }) };
}

const crossfade = `background-color ${duration.screen}s ease, color ${duration.screen}s ease`;

export default function StripView({
  shots = [], memes = [], paletteId, customBg, frameId, filterId, header, footer, dateStamp, mode, designId = null,
  captions = [], stickers = [], selectedSticker = null, onSelectSticker, onMoveSticker, onChangeSticker, stickerSizeRange,
  placeholderPhoto, className = '', children, layout = STRIP,
}) {
  const L = layout;
  const { W, H } = L;
  const { px, py, fs, box } = units(L);
  const rootRef = useRef(null);
  const pal = paletteById(paletteId, customBg);
  const css = FILTERS.find((f) => f.id === filterId)?.css || 'none';
  const inset = frameInset(frameId);

  return (
    <div
      ref={rootRef}
      onPointerDown={(e) => { if (onSelectSticker && e.target === e.currentTarget) onSelectSticker(null); }}
      className={`strip strip-${frameId} ${className}`}
      style={{ aspectRatio: `${W} / ${H}`, '--strip-ar': W / H, background: pal.css, color: pal.ink, transition: crossfade, '--ink': pal.ink, '--neon': pal.neon, '--strip-bg': pal.bg }}
    >
      {designId && <DesignLayer L={L} designId={designId} layer="back" pal={pal} />}
      {frameId === 'film' && <Sprockets color={pal.ink} L={L} />}

      {!L.booth && <div className="strip-header" style={{ height: py(L.headerH), left: px(L.rail), right: px(L.rail) }}>
        <div className="strip-title" style={{ fontSize: fs(L.titleSize) }}>{header || ' '}</div>
        <div className="strip-sub" style={{ fontSize: fs(L.subSize) }}>{stripSubtitle(mode)}</div>
      </div>}

      {L.cells.map((cell, i) => (
        L.kinds.map((kind) => {
          const rect = cell[kind];
          const inner = innerRect(rect, frameId);
          const shot = shots[i];
          const meme = memes[i];
          const radii = photoRadius(frameId, inner);
          const tilt = tiltFor(frameId, i, kind);
          return (
            <div key={`${kind}${i}`} className={`strip-cell frame-${frameId}`}
              style={{ ...box(rect), padding: inset ? fs(inset) : 0, transform: tilt ? `rotate(${tilt}deg)` : undefined }}>
              {frameId === 'scrapbook' && <><span className="tape tape-l" /><span className="tape tape-r" /></>}
              <div className="strip-img" style={{
                borderRadius: radii ? radii.map(fs).join(' ') : '50%',
                background: `color-mix(in srgb, ${pal.ink} 12%, transparent)`,
              }}>
                {kind === 'photo' && (shot?.src || placeholderPhoto) && (
                  <img src={shot?.src || placeholderPhoto} alt={`Photo ${i + 1}`} draggable={false}
                    style={{ filter: css, transition: `filter ${duration.screen * 1.5}s ${'ease'}` }} />
                )}
                {kind === 'photo' && <FilterLayers filterId={filterId} />}
                {kind === 'photo' && captions[i]?.trim() && (
                  <span className="strip-caption" style={{ fontSize: fs(inner.h * 0.13), WebkitTextStrokeWidth: fs(inner.h * 0.018) }}>{captions[i]}</span>
                )}
                {kind === 'meme' && meme && <MemeImg url={meme.url} alt={meme.name} />}
                {kind === 'meme' && !meme && <span className="strip-q" style={{ fontSize: fs(inner.h * 0.3) }}>?</span>}
              </div>
            </div>
          );
        })
      ))}

      {L.booth ? <BoothFooter L={L} pal={pal} header={header} footer={footer} dateStamp={dateStamp} /> : (
        <div className="strip-footer" style={{
          top: py(H - L.footerH), height: py(L.footerH - 30 * L.k), fontSize: fs(L.footSize),
          left: px(L.rail), right: dateStamp ? px(L.rail + 230 * L.k) : px(L.rail),
        }}>
          {footer}
        </div>
      )}

      <AnimatePresence>
        {dateStamp && !L.booth && (
          <motion.div
            key="stamp"
            className="strip-stamp"
            style={{ left: px(L.stamp.x), top: py(L.stamp.y), fontSize: fs(30 * L.k), color: pal.accent, borderColor: pal.accent, borderWidth: fs(4 * L.k) }}
            initial={{ scale: 2.2, y: '-70%', x: '-50%', rotate: -8, opacity: 0 }}
            animate={{ scale: [2.2, 0.92, 1], scaleY: [1, 0.8, 1], y: '-50%', x: '-50%', rotate: -8, opacity: [0, 1, 0.92] }}
            exit={{ opacity: 0, scale: 0.8, transition: { duration: duration.micro } }}
            transition={{ duration: duration.stamp, ease: easing.out, times: [0, 0.6, 1] }}
          >
            {todayLabel()}
          </motion.div>
        )}
      </AnimatePresence>

      {designId && <DesignLayer L={L} designId={designId} layer="front" pal={pal} />}

      {stickers.map((st) => (
        <Sticker key={st.id} sticker={st} rootRef={rootRef} L={L} selected={selectedSticker === st.id}
          onSelect={onSelectSticker} onMove={onMoveSticker} onChange={onChangeSticker} sizeRange={stickerSizeRange} />
      ))}

      {children}
    </div>
  );
}

// Photobooth footer (same metrics as the canvas version in lib/strip.js): tear line, aperture mark +
// tilted title pill, and the counter line.
function BoothFooter({ L, pal, header, footer, dateStamp }) {
  const { px, py, fs } = units(L);
  const m = boothFooterMetrics(L);
  const c = boothColors(pal);
  const meta = boothMeta({ footer, count: L.cells.length, dateStamp });
  return (
    <>
      <div className="booth-tear" style={{ top: py(m.tearY - m.line / 2), left: px(L.rail), right: px(L.rail), borderTopWidth: fs(m.line) }} />
      <div className="booth-brand" style={{ top: py(m.cy - m.pillH / 2), height: py(m.pillH), gap: fs(m.gap) }}>
        <span className="booth-mark" style={{ width: fs(m.mark), height: fs(m.mark), background: c.bg, color: c.fg }}>
          <svg viewBox="0 0 256 256" width="62%" height="62%" aria-hidden="true"><path d={APERTURE_PATH} fill="currentColor" /></svg>
        </span>
        <span className="booth-pill" style={{
          background: c.bg, color: c.fg, fontSize: fs(m.size), height: fs(m.pillH), padding: `0 ${fs(m.padX)}`,
          borderRadius: fs(m.pillH / 2), transform: `rotate(${m.rot}deg)`, maxWidth: fs(m.maxBrand - m.mark - m.gap),
        }}>{header || 'MEMETWIN'}</span>
      </div>
      <div className="booth-meta" style={{ top: py(m.metaY), left: px(L.rail), right: px(L.rail), fontSize: fs(m.meta) }}>{meta}</div>
    </>
  );
}

// Emoji sticker positioned in strip units; draggable when onMove is provided.
function Sticker({ sticker, rootRef, L, selected, onSelect, onMove, onChange, sizeRange }) {
  const { W, H } = L;
  const { px, py, fs } = units(L);
  const editable = !!onMove;
  const drag = useRef(null);
  const toStrip = (e) => {
    const r = rootRef.current.getBoundingClientRect();
    return {
      x: Math.min(W, Math.max(0, ((e.clientX - r.left) / r.width) * W)),
      y: Math.min(H, Math.max(0, ((e.clientY - r.top) / r.height) * H)),
    };
  };
  const down = (e) => {
    if (!editable) return;
    e.stopPropagation();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* synthetic or already released */ }
    drag.current = { el: e.currentTarget, pos: null };
    onSelect?.(sticker.id);
  };
  const move = (e) => {
    if (!drag.current) return;
    const p = toStrip(e);
    drag.current.pos = p;
    drag.current.el.style.left = px(p.x);
    drag.current.el.style.top = py(p.y);
  };
  const up = () => {
    if (drag.current?.pos) onMove(sticker.id, drag.current.pos);
    drag.current = null;
  };
  return (
    <span
      className={`strip-sticker ${sticker.url || sticker.art || sticker.style ? 'is-image' : ''} ${editable ? 'is-editable' : ''} ${selected ? 'is-selected' : ''}`}
      style={{
        left: px(sticker.x), top: py(sticker.y),
        ...(sticker.url || sticker.art || sticker.style ? { width: fs(sticker.size * IMAGE_STICKER_SCALE) } : { fontSize: fs(sticker.size) }),
        transform: `translate(-50%, -50%) rotate(${sticker.rot || 0}deg)`,
      }}
      data-sticker=""
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      role={editable ? 'button' : undefined}
      aria-label={editable ? `Sticker ${sticker.emoji}. Drag to move.` : undefined}
      tabIndex={editable ? 0 : undefined}
      onKeyDown={(e) => {
        if (!editable) return;
        if (onChange && rotateKey(e, sticker, (patch) => onChange(sticker.id, patch))) return;
        const step = e.shiftKey ? 40 : 10;
        const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
        if (d) { e.preventDefault(); onMove(sticker.id, { x: sticker.x + d[0], y: sticker.y + d[1] }); }
      }}
    >
      <StickerImage sticker={sticker} />
      {editable && selected && onChange && sizeRange && (
        <StickerHandles sticker={sticker} min={sizeRange[0]} max={sizeRange[1]} onChange={(patch) => onChange(sticker.id, patch)} />
      )}
    </span>
  );
}

// A design's decorations as an image over (or under) the cells: the exact drawing used for the PNG.
function DesignLayer({ L, designId, layer, pal }) {
  const url = useMemo(() => designLayerUrl(L, designId, layer, pal), [L, designId, layer, pal.bg, pal.ink]); // eslint-disable-line react-hooks/exhaustive-deps
  return url ? <img className={`strip-design is-${layer}`} src={url} alt="" aria-hidden="true" draggable={false} /> : null;
}

function Sprockets({ color, L }) {
  const { px, py } = units(L);
  const { holeW, holeH, ys } = sprocketHoles(L);
  return (
    <>
      {[0, 1].map((side) => (
        <div key={side} className="sprockets" style={{ left: side ? px(L.W - L.rail) : 0, width: px(L.rail) }}>
          {ys.map((y) => (
            <span key={y} style={{ top: py(y), height: py(holeH), width: `${(holeW / L.rail) * 100}%`, background: color, transition: crossfade }} />
          ))}
        </div>
      ))}
    </>
  );
}

// Colourful sample "photo" for the setup preview, with N little people (filters are visible on it).
export function samplePhoto(n) {
  const colors = ['#e9785f', '#5f8fc4', '#f2c14e', '#7bb38a', '#c97bb8', '#e59a4c', '#4f6aa8'];
  const w = 400, h = 300;
  const gap = w / (n + 1);
  const people = Array.from({ length: n }, (_, i) => {
    const x = gap * (i + 1);
    const y = 175 + (i % 2) * 14;
    const c = colors[i % colors.length];
    return `<circle cx="${x}" cy="${y}" r="${Math.min(26, gap * 0.32)}" fill="${c}"/><rect x="${x - Math.min(34, gap * 0.42)}" y="${y + 26}" width="${Math.min(68, gap * 0.84)}" height="140" rx="30" fill="${c}"/>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#bfe0f2"/><circle cx="330" cy="70" r="36" fill="#ffd25e"/><rect y="230" width="${w}" height="70" fill="#9bcf8f"/>${people}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
